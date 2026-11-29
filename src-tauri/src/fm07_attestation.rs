use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
  collections::HashSet,
  ffi::OsString,
  fmt,
  future::{poll_fn, Future},
  io,
  path::Path,
  pin::pin,
  sync::mpsc,
  task::Poll,
  thread::{self, JoinHandle},
  time::Duration,
};
use tauri::{AppHandle, Manager};
use tokio::{
  io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt},
  net::windows::named_pipe::ServerOptions,
  sync::watch,
  time::timeout,
};

const SESSION_ENV: &str = "YU_FM07_CERT_SESSION";
const TOKEN_ENV: &str = "YU_FM07_CERT_TOKEN";
const PIPE_PREFIX: &str = r"\\.\pipe\yu-fm07-attest-";
const PRIMARY_WEBVIEW_LABEL: &str = "main";
const MAX_REQUEST_BYTES: usize = 4 * 1024;
const MAX_RESPONSE_BYTES: usize = 64 * 1024;
const MAX_REQUESTS_PER_SESSION: usize = 256;
// Rolling named-pipe endpoints. Needed at once: the instance serving the current
// connection, the pre-created instance for the next one, and one dropped instance
// whose OS handle the Tokio/mio runtime may still hold until its pending I/O
// completes. With two, the pre-create fails with ERROR_PIPE_BUSY (231) (reproduced
// in the standalone transport reproduction). Serving stays strictly serial.
const PIPE_MAX_INSTANCES: usize = 3;
const MAX_PROCESS_INFOS: usize = 2_048;
const CLIENT_IO_TIMEOUT: Duration = Duration::from_secs(5);
const CALLBACK_TIMEOUT: Duration = Duration::from_secs(5);

struct Credentials {
  session_id: String,
  token_digest: [u8; 32],
}

impl Credentials {
  fn from_values(session_id: Option<&str>, token: Option<&str>) -> Option<Self> {
    let session_id = session_id?;
    let token = token?;
    if !valid_session(session_id) || !valid_token(token) {
      return None;
    }

    Some(Self {
      session_id: session_id.to_owned(),
      token_digest: digest_token(token),
    })
  }

  fn pipe_name(&self) -> String {
    format!("{PIPE_PREFIX}{}", self.session_id)
  }
}

fn valid_session(value: &str) -> bool {
  (32..=64).contains(&value.len())
    && value
      .bytes()
      .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
}

fn valid_token(value: &str) -> bool {
  (43..=128).contains(&value.len()) && value.bytes().all(is_url_safe_ascii)
}

fn valid_nonce(value: &str) -> bool {
  (16..=128).contains(&value.len()) && value.bytes().all(is_url_safe_ascii)
}

fn is_url_safe_ascii(byte: u8) -> bool {
  byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-'
}

fn digest_token(token: &str) -> [u8; 32] {
  Sha256::digest(token.as_bytes()).into()
}

fn token_matches(expected_digest: &[u8; 32], candidate: &str) -> bool {
  if !valid_token(candidate) {
    return false;
  }
  let candidate_digest = digest_token(candidate);
  let mut difference = 0u8;
  for index in 0..expected_digest.len() {
    difference |= expected_digest[index] ^ candidate_digest[index];
  }
  difference == 0
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Request {
  schema_version: u8,
  op: String,
  session_id: String,
  token: String,
  nonce: String,
  request_sequence: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AttestationResponse {
  schema_version: u8,
  source: &'static str,
  session_id: String,
  request_nonce: String,
  request_sequence: u64,
  response_sequence: u64,
  host_pid: u32,
  webview_label: String,
  browser_process_id: u32,
  user_data_folder: String,
  process_infos: Vec<ProcessInfo>,
  api_capabilities: ApiCapabilities,
  // Build identity of the running binary (bundled_mods::build_sha). The formal D5
  // gate compares it with the recorded source HEAD on every A and B response.
  build_sha: &'static str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ApiCapabilities {
  environment7: bool,
  environment8: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ProcessInfo {
  pid: u32,
  kind: String,
}

struct RuntimeFacts {
  browser_process_id: u32,
  user_data_folder: String,
  process_infos: Vec<ProcessInfo>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum ErrorCode {
  RequestTooLarge,
  InvalidRequest,
  InvalidJson,
  WrongSchema,
  WrongOperation,
  AuthenticationFailed,
  ReplayOrStaleSequence,
  ClientTimeout,
  WebviewTimeout,
  ApiUnavailable,
  MalformedAttestation,
}

impl ErrorCode {
  fn as_str(self) -> &'static str {
    match self {
      Self::RequestTooLarge => "REQUEST_TOO_LARGE",
      Self::InvalidRequest => "INVALID_REQUEST",
      Self::InvalidJson => "INVALID_JSON",
      Self::WrongSchema => "WRONG_SCHEMA",
      Self::WrongOperation => "WRONG_OPERATION",
      Self::AuthenticationFailed => "AUTHENTICATION_FAILED",
      Self::ReplayOrStaleSequence => "REPLAY_OR_STALE_SEQUENCE",
      Self::ClientTimeout => "CLIENT_TIMEOUT",
      Self::WebviewTimeout => "WEBVIEW2_ATTESTATION_TIMEOUT",
      Self::ApiUnavailable => "WEBVIEW2_ATTESTATION_API_UNAVAILABLE",
      Self::MalformedAttestation => "ATTESTATION_MALFORMED",
    }
  }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ErrorResponse<'a> {
  schema_version: u8,
  error: &'static str,
  #[serde(skip_serializing_if = "Option::is_none")]
  session_id: Option<&'a str>,
  #[serde(skip_serializing_if = "Option::is_none")]
  request_nonce: Option<&'a str>,
  #[serde(skip_serializing_if = "Option::is_none")]
  request_sequence: Option<u64>,
  #[serde(skip_serializing_if = "Option::is_none")]
  response_sequence: Option<u64>,
}

#[derive(Default)]
struct RequestSequence {
  last: Option<u64>,
}

impl RequestSequence {
  fn reserve(&mut self, sequence: u64) -> Result<(), ErrorCode> {
    if sequence == 0 || self.last.is_some_and(|last| sequence <= last) {
      return Err(ErrorCode::ReplayOrStaleSequence);
    }
    self.last = Some(sequence);
    Ok(())
  }
}

// Bounds the number of connection attempts for one bridge lifetime. When the
// budget is spent, serve() returns, the only pipe instance is dropped, and
// later connection attempts fail because no listener exists.
struct RequestBudget {
  admitted: usize,
  limit: usize,
}

impl Default for RequestBudget {
  fn default() -> Self {
    Self::with_limit(MAX_REQUESTS_PER_SESSION)
  }
}

impl RequestBudget {
  fn with_limit(limit: usize) -> Self {
    Self { admitted: 0, limit }
  }

  fn admit(&mut self) -> bool {
    if self.admitted >= self.limit {
      return false;
    }
    self.admitted += 1;
    true
  }
}

fn parse_request(bytes: &[u8]) -> Result<Request, ErrorCode> {
  if bytes.len() > MAX_REQUEST_BYTES {
    return Err(ErrorCode::RequestTooLarge);
  }
  if bytes.is_empty() {
    return Err(ErrorCode::InvalidRequest);
  }
  serde_json::from_slice(bytes).map_err(|_| ErrorCode::InvalidJson)
}

fn checked_request_length(length: u32) -> Result<usize, ErrorCode> {
  let length = length as usize;
  if length == 0 {
    return Err(ErrorCode::InvalidRequest);
  }
  if length > MAX_REQUEST_BYTES {
    return Err(ErrorCode::RequestTooLarge);
  }
  Ok(length)
}

fn authorize_request(
  request: &Request,
  credentials: &Credentials,
  sequence: &mut RequestSequence,
) -> Result<(), ErrorCode> {
  if request.session_id != credentials.session_id
    || !token_matches(&credentials.token_digest, &request.token)
  {
    return Err(ErrorCode::AuthenticationFailed);
  }
  if request.schema_version != 1 {
    return Err(ErrorCode::WrongSchema);
  }
  if request.op != "snapshot" {
    return Err(ErrorCode::WrongOperation);
  }
  if !valid_nonce(&request.nonce) {
    return Err(ErrorCode::InvalidRequest);
  }
  sequence.reserve(request.request_sequence)
}

fn encode_error(code: ErrorCode, request: Option<&Request>) -> Vec<u8> {
  let response = ErrorResponse {
    schema_version: 1,
    error: code.as_str(),
    session_id: request.map(|value| value.session_id.as_str()),
    request_nonce: request.map(|value| value.nonce.as_str()),
    request_sequence: request.map(|value| value.request_sequence),
    response_sequence: request.map(|value| value.request_sequence),
  };
  serde_json::to_vec(&response)
    .ok()
    .filter(|bytes| bytes.len() <= MAX_RESPONSE_BYTES)
    .unwrap_or_else(|| br#"{"schemaVersion":1,"error":"ATTESTATION_MALFORMED"}"#.to_vec())
}

fn encode_attestation(
  response: &AttestationResponse,
  request: &Request,
) -> Vec<u8> {
  serde_json::to_vec(response)
    .ok()
    .filter(|bytes| bytes.len() <= MAX_RESPONSE_BYTES)
    .unwrap_or_else(|| encode_error(ErrorCode::MalformedAttestation, Some(request)))
}

fn validate_runtime_facts(
  facts: RuntimeFacts,
) -> Result<RuntimeFacts, ErrorCode> {
  if facts.browser_process_id == 0
    || facts.user_data_folder.is_empty()
    || !Path::new(&facts.user_data_folder).is_absolute()
    || facts.process_infos.len() > MAX_PROCESS_INFOS
  {
    return Err(ErrorCode::MalformedAttestation);
  }

  let mut seen_pids = HashSet::with_capacity(facts.process_infos.len());
  let mut browser_pids = Vec::new();
  for process in &facts.process_infos {
    if process.pid == 0 || !seen_pids.insert(process.pid) {
      return Err(ErrorCode::MalformedAttestation);
    }
    if process.kind == "browser" {
      browser_pids.push(process.pid);
    }
  }
  if browser_pids.as_slice() != [facts.browser_process_id] {
    return Err(ErrorCode::MalformedAttestation);
  }
  Ok(facts)
}

fn callback_result<T>(
  receiver: &mpsc::Receiver<T>,
  wait: Duration,
) -> Result<T, ErrorCode> {
  receiver.recv_timeout(wait).map_err(|error| match error {
    mpsc::RecvTimeoutError::Timeout => ErrorCode::WebviewTimeout,
    mpsc::RecvTimeoutError::Disconnected => ErrorCode::ApiUnavailable,
  })
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ConfigurationError;

impl fmt::Display for ConfigurationError {
  fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
    formatter.write_str("FM07_CERTIFICATION_CONFIGURATION_ERROR")
  }
}

impl std::error::Error for ConfigurationError {}

// NOT_REQUESTED: neither variable is present, so no bridge resources are created.
// ACTIVE: both variables are present and valid.
// CONFIGURATION_ERROR: any other combination. It is never downgraded to inactive.
fn resolve_credentials(
  session: Option<OsString>,
  token: Option<OsString>,
) -> Result<Option<Credentials>, ConfigurationError> {
  match (session, token) {
    (None, None) => Ok(None),
    (Some(session), Some(token)) => {
      Credentials::from_values(session.to_str(), token.to_str())
        .map(Some)
        .ok_or(ConfigurationError)
    }
    _ => Err(ConfigurationError),
  }
}

fn activate_with<T>(
  session: Option<OsString>,
  token: Option<OsString>,
  start: impl FnOnce(Credentials) -> Option<T>,
) -> Result<Option<T>, ConfigurationError> {
  match resolve_credentials(session, token)? {
    None => Ok(None),
    Some(credentials) => start(credentials).map(Some).ok_or(ConfigurationError),
  }
}

pub struct BridgeHandle {
  shutdown_tx: watch::Sender<bool>,
  worker: Option<JoinHandle<()>>,
}

// Bounded wait for the worker to report its one-shot startup outcome.
const STARTUP_READY_TIMEOUT: Duration = Duration::from_secs(5);

// Reported exactly once by the worker. Any value other than Ready fails the
// certification-mode startup closed.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum StartupError {
  ThreadSpawn,
  RuntimeBuild,
  ListenerCreate,
  Timeout,
  WorkerExitedBeforeReady,
}

type StartupSender = mpsc::SyncSender<Result<(), StartupError>>;

impl BridgeHandle {
  fn spawn(app: AppHandle, credentials: Credentials) -> Option<Self> {
    Self::spawn_with_ready_timeout(STARTUP_READY_TIMEOUT, move |startup, shutdown_rx| {
      run_worker(app, credentials, startup, shutdown_rx);
    })
    .ok()
  }

  // A thread that was created is not treated as a started bridge. The caller
  // is released only after the worker reports Ready, and that is sent only
  // after the named pipe listener exists. On any other outcome the handle is
  // dropped here, which signals shutdown and joins the worker, so no listener
  // is left behind.
  fn spawn_with_ready_timeout<F>(wait: Duration, worker_body: F) -> Result<Self, StartupError>
  where
    F: FnOnce(StartupSender, watch::Receiver<bool>) + Send + 'static,
  {
    let (shutdown_tx, shutdown_rx) = watch::channel(false);
    let (startup_tx, startup_rx) = mpsc::sync_channel(1);
    let worker = thread::Builder::new()
      .name("fm07-attestation".to_owned())
      .spawn(move || worker_body(startup_tx, shutdown_rx))
      .map_err(|_| StartupError::ThreadSpawn)?;
    let handle = Self {
      shutdown_tx,
      worker: Some(worker),
    };
    await_startup(&startup_rx, wait)?;
    Ok(handle)
  }

  pub fn shutdown(mut self) {
    self.stop();
  }

  fn stop(&mut self) {
    let _ = self.shutdown_tx.send(true);
    if let Some(worker) = self.worker.take() {
      let _ = worker.join();
    }
  }
}

impl Drop for BridgeHandle {
  fn drop(&mut self) {
    self.stop();
  }
}

fn await_startup(
  receiver: &mpsc::Receiver<Result<(), StartupError>>,
  wait: Duration,
) -> Result<(), StartupError> {
  match receiver.recv_timeout(wait) {
    Ok(outcome) => outcome,
    Err(mpsc::RecvTimeoutError::Timeout) => Err(StartupError::Timeout),
    Err(mpsc::RecvTimeoutError::Disconnected) => Err(StartupError::WorkerExitedBeforeReady),
  }
}

fn run_worker(
  app: AppHandle,
  credentials: Credentials,
  startup: StartupSender,
  shutdown_rx: watch::Receiver<bool>,
) {
  let telemetry = Telemetry {
    started: std::time::Instant::now(),
  };
  let Ok(runtime) = tokio::runtime::Builder::new_current_thread()
    .enable_io()
    .enable_time()
    .build()
  else {
    telemetry.event(Stage::RuntimeBuildFailure, 0, None, None);
    let _ = startup.send(Err(StartupError::RuntimeBuild));
    telemetry.event(Stage::WorkerTerminalExit, 0, None, Some("startup-failure"));
    return;
  };
  let exit = runtime.block_on(serve(app, credentials, startup, shutdown_rx, telemetry));
  // The failure itself was already reported at its stage. The terminal event
  // records the class of exit, so a normal shutdown is never confused with a
  // transport defect.
  match exit {
    ServeExit::ShutdownRequested => {
      telemetry.event(Stage::WorkerTerminalExit, 0, None, Some("shutdown-requested"))
    }
    ServeExit::StartupAbandoned => {
      telemetry.event(Stage::WorkerTerminalExit, 0, None, Some("startup-abandoned"))
    }
    ServeExit::RequestBudgetExhausted => {
      telemetry.event(Stage::WorkerTerminalExit, 0, None, Some("request-budget-exhausted"))
    }
    ServeExit::TransportFailure(failure) => {
      telemetry.event(
        Stage::WorkerTerminalExit,
        failure.connection,
        None,
        Some(
          format!(
            "transport-failure stage={} kind={:?} raw={:?}",
            failure.stage.as_str(),
            failure.kind,
            failure.raw_os_error
          )
          .as_str(),
        ),
      )
    }
  }
}

pub fn start_if_configured(app: AppHandle) -> Result<Option<BridgeHandle>, ConfigurationError> {
  activate_with(
    std::env::var_os(SESSION_ENV),
    std::env::var_os(TOKEN_ENV),
    |credentials| BridgeHandle::spawn(app, credentials),
  )
}

async fn operation_or_shutdown<F>(
  receiver: &mut watch::Receiver<bool>,
  operation: F,
) -> Option<F::Output>
where
  F: Future,
{
  if *receiver.borrow() {
    return None;
  }
  let shutdown = receiver.changed();
  let mut shutdown = pin!(shutdown);
  let mut operation = pin!(operation);
  poll_fn(|context| {
    if shutdown.as_mut().poll(context).is_ready() {
      return Poll::Ready(None);
    }
    operation.as_mut().poll(context).map(Some)
  })
  .await
}

// Terminal diagnostics. Each event is one stderr line, `FM07_ATTEST_BRIDGE_EVENT`
// followed by JSON. Only the stage name, the connection ordinal, a time offset, an
// io::ErrorKind, a raw OS error, and a fixed outcome/code label are emitted.
// Tokens, session IDs, UDF paths, request bytes and response bodies never are.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Stage {
  ListenerReady,
  ListenerCreateFailure,
  RuntimeBuildFailure,
  NextInstancePrecreated,
  NextInstanceCreateFailure,
  BeforeConnect,
  ConnectSuccess,
  ConnectFailure,
  RequestReadStart,
  RequestReadTimeout,
  RequestReadIoFailure,
  RequestFrameRejected,
  RequestAccepted,
  ResponseBuild,
  ResponseWriteStart,
  ResponseWriteTimeout,
  ResponseWriteIoFailure,
  ResponseWriteComplete,
  WaitCloseStart,
  ClientEofObserved,
  UnexpectedClientData,
  WaitCloseTimeout,
  WaitCloseIoFailure,
  DisconnectStart,
  DisconnectSuccess,
  DisconnectFailure,
  NextListenStart,
  ShutdownRequested,
  StartupAbandoned,
  RequestBudgetExhausted,
  WorkerTerminalExit,
}

impl Stage {
  fn as_str(self) -> &'static str {
    match self {
      Self::ListenerReady => "LISTENER_READY",
      Self::ListenerCreateFailure => "LISTENER_CREATE_FAILURE",
      Self::RuntimeBuildFailure => "RUNTIME_BUILD_FAILURE",
      Self::NextInstancePrecreated => "NEXT_INSTANCE_PRECREATED",
      Self::NextInstanceCreateFailure => "NEXT_INSTANCE_CREATE_FAILURE",
      Self::BeforeConnect => "BEFORE_CONNECT",
      Self::ConnectSuccess => "CONNECT_SUCCESS",
      Self::ConnectFailure => "CONNECT_FAILURE",
      Self::RequestReadStart => "REQUEST_READ_START",
      Self::RequestReadTimeout => "REQUEST_READ_TIMEOUT",
      Self::RequestReadIoFailure => "REQUEST_READ_IO_FAILURE",
      Self::RequestFrameRejected => "REQUEST_FRAME_REJECTED",
      Self::RequestAccepted => "REQUEST_ACCEPTED",
      Self::ResponseBuild => "RESPONSE_BUILD",
      Self::ResponseWriteStart => "RESPONSE_WRITE_START",
      Self::ResponseWriteTimeout => "RESPONSE_WRITE_TIMEOUT",
      Self::ResponseWriteIoFailure => "RESPONSE_WRITE_IO_FAILURE",
      Self::ResponseWriteComplete => "RESPONSE_WRITE_COMPLETE",
      Self::WaitCloseStart => "WAIT_CLOSE_START",
      Self::ClientEofObserved => "CLIENT_EOF_OBSERVED",
      Self::UnexpectedClientData => "UNEXPECTED_CLIENT_DATA",
      Self::WaitCloseTimeout => "WAIT_CLOSE_TIMEOUT",
      Self::WaitCloseIoFailure => "WAIT_CLOSE_IO_FAILURE",
      Self::DisconnectStart => "DISCONNECT_START",
      Self::DisconnectSuccess => "DISCONNECT_SUCCESS",
      Self::DisconnectFailure => "DISCONNECT_FAILURE",
      Self::NextListenStart => "NEXT_LISTEN_START",
      Self::ShutdownRequested => "SHUTDOWN_REQUESTED",
      Self::StartupAbandoned => "STARTUP_ABANDONED",
      Self::RequestBudgetExhausted => "REQUEST_BUDGET_EXHAUSTED",
      Self::WorkerTerminalExit => "WORKER_TERMINAL_EXIT",
    }
  }
}

#[derive(Clone, Copy)]
struct Telemetry {
  started: std::time::Instant,
}

// Test-only record of every emitted stage on the current thread. Each test runs on
// its own thread, so the ordering assertions read the real emitted sequence.
#[cfg(test)]
thread_local! {
  static RECORDED_STAGES: std::cell::RefCell<Vec<(Stage, u64)>> =
    const { std::cell::RefCell::new(Vec::new()) };
}

impl Telemetry {
  fn event(
    self,
    stage: Stage,
    connection: u64,
    error: Option<&io::Error>,
    detail: Option<&str>,
  ) {
    #[cfg(test)]
    RECORDED_STAGES.with(|events| events.borrow_mut().push((stage, connection)));
    let line = serde_json::json!({
      "stage": stage.as_str(),
      "connection": connection,
      "tMs": self.started.elapsed().as_millis() as u64,
      "errorKind": error.map(|value| format!("{:?}", value.kind())),
      "rawOsError": error.and_then(|value| value.raw_os_error()),
      "detail": detail,
    });
    eprintln!("FM07_ATTEST_BRIDGE_EVENT {line}");
  }
}

// Typed transport failure: the stage, connection ordinal and io detail at the point
// where the worker stopped. Shutdown and budget exhaustion are not failures.
#[derive(Debug)]
struct ServeFailure {
  stage: Stage,
  connection: u64,
  kind: Option<io::ErrorKind>,
  raw_os_error: Option<i32>,
}

#[derive(Debug)]
enum ServeExit {
  ShutdownRequested,
  RequestBudgetExhausted,
  StartupAbandoned,
  TransportFailure(ServeFailure),
}

fn fail_io(telemetry: Telemetry, stage: Stage, connection: u64, error: &io::Error) -> ServeExit {
  telemetry.event(stage, connection, Some(error), None);
  ServeExit::TransportFailure(ServeFailure {
    stage,
    connection,
    kind: Some(error.kind()),
    raw_os_error: error.raw_os_error(),
  })
}

fn fail_timeout(telemetry: Telemetry, stage: Stage, connection: u64) -> ServeExit {
  telemetry.event(stage, connection, None, None);
  ServeExit::TransportFailure(ServeFailure {
    stage,
    connection,
    kind: None,
    raw_os_error: None,
  })
}

// The logical bridge lifetime (authentication, RequestSequence, RequestBudget, the
// pipe name) is owned by serve_transport's loop. The OS pipe instance that serves a
// connection is rotated per connection; see PIPE_MAX_INSTANCES for why.
async fn serve(
  app: AppHandle,
  credentials: Credentials,
  startup: StartupSender,
  shutdown_rx: watch::Receiver<bool>,
  telemetry: Telemetry,
) -> ServeExit {
  let pipe_name = credentials.pipe_name();
  serve_transport(
    &pipe_name,
    startup,
    shutdown_rx,
    telemetry,
    MAX_REQUESTS_PER_SESSION,
    |request_bytes, sequence| handle_request(&app, &credentials, sequence, request_bytes),
  )
  .await
}

async fn serve_transport<H>(
  pipe_name: &str,
  startup: StartupSender,
  mut shutdown_rx: watch::Receiver<bool>,
  telemetry: Telemetry,
  request_limit: usize,
  mut handler: H,
) -> ServeExit
where
  H: FnMut(&[u8], &mut RequestSequence) -> Vec<u8>,
{
  let create = |first: bool| {
    ServerOptions::new()
      .first_pipe_instance(first)
      .max_instances(PIPE_MAX_INSTANCES)
      .reject_remote_clients(true)
      .create(pipe_name)
  };
  let mut server = match create(true) {
    Ok(server) => server,
    Err(error) => {
      let _ = startup.send(Err(StartupError::ListenerCreate));
      return fail_io(telemetry, Stage::ListenerCreateFailure, 0, &error);
    }
  };
  // The listener exists and can accept a client from this point on. If the
  // caller already gave up (timeout), the receiver is gone and this returns,
  // dropping the listener.
  telemetry.event(Stage::ListenerReady, 0, None, None);
  if startup.send(Ok(())).is_err() {
    telemetry.event(Stage::StartupAbandoned, 0, None, None);
    return ServeExit::StartupAbandoned;
  }

  let mut sequence = RequestSequence::default();
  let mut budget = RequestBudget::with_limit(request_limit);
  loop {
    if !budget.admit() {
      let connection = budget.admitted as u64;
      telemetry.event(Stage::RequestBudgetExhausted, connection, None, None);
      return ServeExit::RequestBudgetExhausted;
    }
    let connection = budget.admitted as u64;
    if *shutdown_rx.borrow() {
      telemetry.event(Stage::ShutdownRequested, connection, None, None);
      return ServeExit::ShutdownRequested;
    }

    telemetry.event(Stage::BeforeConnect, connection, None, None);
    let Some(connect_result) = operation_or_shutdown(&mut shutdown_rx, server.connect()).await
    else {
      telemetry.event(Stage::ShutdownRequested, connection, None, None);
      return ServeExit::ShutdownRequested;
    };
    if let Err(error) = connect_result {
      return fail_io(telemetry, Stage::ConnectFailure, connection, &error);
    }
    telemetry.event(Stage::ConnectSuccess, connection, None, None);

    // Only now, with this connection's client secured on `server`, create the endpoint
    // for the next connection. It is listening while this request is served, so the
    // pipe name never has a gap. Creating it earlier, before `server` had a client,
    // let a client be matched to an instance other than the one being served.
    let next = match create(false) {
      Ok(next) => next,
      Err(error) => return fail_io(telemetry, Stage::NextInstanceCreateFailure, connection, &error),
    };
    telemetry.event(Stage::NextInstancePrecreated, connection, None, None);

    telemetry.event(Stage::RequestReadStart, connection, None, None);
    let Some(read_result) = operation_or_shutdown(
      &mut shutdown_rx,
      timeout(CLIENT_IO_TIMEOUT, read_request_frame(&mut server)),
    )
    .await
    else {
      telemetry.event(Stage::ShutdownRequested, connection, None, None);
      return ServeExit::ShutdownRequested;
    };
    let response = match read_result {
      Err(_) => {
        telemetry.event(Stage::RequestReadTimeout, connection, None, None);
        encode_error(ErrorCode::ClientTimeout, None)
      }
      Ok(Err(FrameError::Io(error))) => {
        telemetry.event(Stage::RequestReadIoFailure, connection, Some(&error), None);
        encode_error(ErrorCode::InvalidRequest, None)
      }
      Ok(Err(FrameError::Code(code))) => {
        telemetry.event(Stage::RequestFrameRejected, connection, None, Some(code.as_str()));
        encode_error(code, None)
      }
      Ok(Ok(request_bytes)) => {
        telemetry.event(Stage::RequestAccepted, connection, None, None);
        handler(&request_bytes, &mut sequence)
      }
    };
    telemetry.event(Stage::ResponseBuild, connection, None, None);

    telemetry.event(Stage::ResponseWriteStart, connection, None, None);
    let Some(write_result) = operation_or_shutdown(
      &mut shutdown_rx,
      timeout(
        CLIENT_IO_TIMEOUT,
        write_response_frame(&mut server, &response),
      ),
    )
    .await
    else {
      telemetry.event(Stage::ShutdownRequested, connection, None, None);
      return ServeExit::ShutdownRequested;
    };
    match write_result {
      Err(_) => return fail_timeout(telemetry, Stage::ResponseWriteTimeout, connection),
      Ok(Err(error)) => {
        return fail_io(telemetry, Stage::ResponseWriteIoFailure, connection, &error)
      }
      Ok(Ok(())) => telemetry.event(Stage::ResponseWriteComplete, connection, None, None),
    }

    telemetry.event(Stage::WaitCloseStart, connection, None, None);
    let close_result = operation_or_shutdown(
      &mut shutdown_rx,
      timeout(CLIENT_IO_TIMEOUT, wait_for_client_close(&mut server)),
    )
    .await;
    // Observation only: as before, the worker proceeds to disconnect on timeout or
    // io failure; the only return here is shutdown.
    match close_result {
      None => {
        telemetry.event(Stage::ShutdownRequested, connection, None, None);
        return ServeExit::ShutdownRequested;
      }
      Some(Err(_)) => telemetry.event(Stage::WaitCloseTimeout, connection, None, None),
      Some(Ok(Err(error))) => {
        telemetry.event(Stage::WaitCloseIoFailure, connection, Some(&error), None)
      }
      Some(Ok(Ok(CloseObservation::Eof))) => {
        telemetry.event(Stage::ClientEofObserved, connection, None, None)
      }
      Some(Ok(Ok(CloseObservation::UnexpectedData))) => {
        telemetry.event(Stage::UnexpectedClientData, connection, None, None)
      }
    }

    telemetry.event(Stage::DisconnectStart, connection, None, None);
    match server.disconnect() {
      Ok(()) => telemetry.event(Stage::DisconnectSuccess, connection, None, None),
      Err(error) => return fail_io(telemetry, Stage::DisconnectFailure, connection, &error),
    }

    // Promote the pre-created endpoint. The used endpoint is dropped here, and the
    // runtime may keep its OS handle briefly; PIPE_MAX_INSTANCES leaves room for that.
    drop(std::mem::replace(&mut server, next));
    telemetry.event(Stage::NextListenStart, connection, None, None);
  }
}

// A frame failure keeps the io detail for telemetry. The response mapping is
// unchanged: an io failure is INVALID_REQUEST, a framing rule is its own code.
#[derive(Debug)]
enum FrameError {
  Code(ErrorCode),
  Io(io::Error),
}

async fn read_request_frame<R>(reader: &mut R) -> Result<Vec<u8>, FrameError>
where
  R: AsyncRead + Unpin,
{
  let mut prefix = [0u8; 4];
  reader
    .read_exact(&mut prefix)
    .await
    .map_err(FrameError::Io)?;
  let length = checked_request_length(u32::from_be_bytes(prefix)).map_err(FrameError::Code)?;
  let mut bytes = vec![0u8; length];
  reader
    .read_exact(&mut bytes)
    .await
    .map_err(FrameError::Io)?;
  Ok(bytes)
}

async fn write_response_frame<W>(writer: &mut W, response: &[u8]) -> io::Result<()>
where
  W: AsyncWrite + Unpin,
{
  if response.len() > MAX_RESPONSE_BYTES {
    return Err(io::Error::new(
      io::ErrorKind::InvalidData,
      "attestation response exceeds limit",
    ));
  }
  let length = u32::try_from(response.len())
    .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "response length overflow"))?;
  writer.write_all(&length.to_be_bytes()).await?;
  writer.write_all(response).await?;
  writer.flush().await
}

// What the one-byte probe observed. A zero-length read is the client's EOF; a
// received byte is unexpected client data. Both are distinct from io failure and
// from the timeout reported by the caller.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum CloseObservation {
  Eof,
  UnexpectedData,
}

async fn wait_for_client_close<R>(reader: &mut R) -> io::Result<CloseObservation>
where
  R: AsyncRead + Unpin,
{
  let mut extra_byte = [0u8; 1];
  match reader.read(&mut extra_byte).await? {
    0 => Ok(CloseObservation::Eof),
    _ => Ok(CloseObservation::UnexpectedData),
  }
}

fn handle_request(
  app: &AppHandle,
  credentials: &Credentials,
  sequence: &mut RequestSequence,
  bytes: &[u8],
) -> Vec<u8> {
  let request = match parse_request(bytes) {
    Ok(request) => request,
    Err(code) => return encode_error(code, None),
  };
  if let Err(code) = authorize_request(&request, credentials, sequence) {
    return encode_error(code, Some(&request));
  }

  let facts = match collect_primary_webview_facts(app) {
    Ok(facts) => facts,
    Err(code) => return encode_error(code, Some(&request)),
  };
  let facts = match validate_runtime_facts(facts) {
    Ok(facts) => facts,
    Err(code) => return encode_error(code, Some(&request)),
  };
  encode_attestation(
    &AttestationResponse {
      schema_version: 1,
      source: "WEBVIEW2_ENVIRONMENT_ATTESTATION",
      session_id: credentials.session_id.clone(),
      request_nonce: request.nonce.clone(),
      request_sequence: request.request_sequence,
      response_sequence: request.request_sequence,
      host_pid: std::process::id(),
      webview_label: PRIMARY_WEBVIEW_LABEL.to_owned(),
      browser_process_id: facts.browser_process_id,
      user_data_folder: facts.user_data_folder,
      process_infos: facts.process_infos,
      api_capabilities: ApiCapabilities {
        environment7: true,
        environment8: true,
      },
      build_sha: crate::bundled_mods::build_sha(),
    },
    &request,
  )
}

fn collect_primary_webview_facts(app: &AppHandle) -> Result<RuntimeFacts, ErrorCode> {
  let webview = app
    .get_webview_window(PRIMARY_WEBVIEW_LABEL)
    .ok_or(ErrorCode::ApiUnavailable)?;
  let (sender, receiver) = mpsc::sync_channel(1);
  webview
    .with_webview(move |platform| {
      let _ = sender.send(read_platform_facts(platform));
    })
    .map_err(|_| ErrorCode::ApiUnavailable)?;
  callback_result(&receiver, CALLBACK_TIMEOUT)?
}

fn read_platform_facts(
  platform: tauri::webview::PlatformWebview,
) -> Result<RuntimeFacts, ErrorCode> {
  use webview2_com::{
    CoTaskMemPWSTR,
    Microsoft::Web::WebView2::Win32::{
      COREWEBVIEW2_PROCESS_KIND, COREWEBVIEW2_PROCESS_KIND_BROWSER,
      COREWEBVIEW2_PROCESS_KIND_GPU, COREWEBVIEW2_PROCESS_KIND_PPAPI_BROKER,
      COREWEBVIEW2_PROCESS_KIND_PPAPI_PLUGIN, COREWEBVIEW2_PROCESS_KIND_RENDERER,
      COREWEBVIEW2_PROCESS_KIND_SANDBOX_HELPER, COREWEBVIEW2_PROCESS_KIND_UTILITY,
      ICoreWebView2Environment7, ICoreWebView2Environment8,
    },
  };
  use windows::core::{Interface, PWSTR};

  let environment = platform.environment();
  let (environment7, environment8) = require_environment_interfaces(
    environment
      .cast::<ICoreWebView2Environment7>()
      .map_err(|_| ()),
    environment
      .cast::<ICoreWebView2Environment8>()
      .map_err(|_| ()),
  )?;

  let mut raw_user_data_folder = PWSTR::null();
  let user_data_folder_result = unsafe {
    environment7.UserDataFolder(&mut raw_user_data_folder)
  };
  let user_data_folder = CoTaskMemPWSTR::from(raw_user_data_folder);
  user_data_folder_result.map_err(|_| ErrorCode::ApiUnavailable)?;
  let user_data_folder = user_data_folder.to_string();

  let controller = platform.controller();
  let core_webview = unsafe { controller.CoreWebView2() }
    .map_err(|_| ErrorCode::ApiUnavailable)?;
  let mut browser_process_id = 0u32;
  unsafe { core_webview.BrowserProcessId(&mut browser_process_id) }
    .map_err(|_| ErrorCode::ApiUnavailable)?;

  let process_collection = unsafe { environment8.GetProcessInfos() }
    .map_err(|_| ErrorCode::ApiUnavailable)?;
  let mut count = 0u32;
  unsafe { process_collection.Count(&mut count) }
    .map_err(|_| ErrorCode::ApiUnavailable)?;
  if count as usize > MAX_PROCESS_INFOS {
    return Err(ErrorCode::MalformedAttestation);
  }

  let mut process_infos = Vec::with_capacity(count as usize);
  for index in 0..count {
    let process = unsafe { process_collection.GetValueAtIndex(index) }
      .map_err(|_| ErrorCode::ApiUnavailable)?;
    let mut pid = 0i32;
    let mut kind = COREWEBVIEW2_PROCESS_KIND::default();
    unsafe { process.ProcessId(&mut pid) }.map_err(|_| ErrorCode::ApiUnavailable)?;
    unsafe { process.Kind(&mut kind) }.map_err(|_| ErrorCode::ApiUnavailable)?;
    if pid <= 0 {
      return Err(ErrorCode::MalformedAttestation);
    }
    let kind = if kind == COREWEBVIEW2_PROCESS_KIND_BROWSER {
      "browser".to_owned()
    } else if kind == COREWEBVIEW2_PROCESS_KIND_RENDERER {
      "renderer".to_owned()
    } else if kind == COREWEBVIEW2_PROCESS_KIND_UTILITY {
      "utility".to_owned()
    } else if kind == COREWEBVIEW2_PROCESS_KIND_GPU {
      "gpu".to_owned()
    } else if kind == COREWEBVIEW2_PROCESS_KIND_PPAPI_BROKER {
      "ppapi_broker".to_owned()
    } else if kind == COREWEBVIEW2_PROCESS_KIND_PPAPI_PLUGIN {
      "ppapi_plugin".to_owned()
    } else if kind == COREWEBVIEW2_PROCESS_KIND_SANDBOX_HELPER {
      "sandbox_helper".to_owned()
    } else {
      format!("unknown:{}", kind.0)
    };
    process_infos.push(ProcessInfo {
      pid: pid as u32,
      kind,
    });
  }

  Ok(RuntimeFacts {
    browser_process_id,
    user_data_folder,
    process_infos,
  })
}

fn require_interface<T>(result: Result<T, ()>) -> Result<T, ErrorCode> {
  result.map_err(|_| ErrorCode::ApiUnavailable)
}

fn require_environment_interfaces<E7, E8>(
  environment7: Result<E7, ()>,
  environment8: Result<E8, ()>,
) -> Result<(E7, E8), ErrorCode> {
  Ok((
    require_interface(environment7)?,
    require_interface(environment8)?,
  ))
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
  };

  const SESSION: &str = "0123456789abcdef0123456789abcdef";
  const TOKEN: &str = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopq";
  const NONCE: &str = "nonce_0123456789";

  fn credentials() -> Credentials {
    Credentials::from_values(Some(SESSION), Some(TOKEN)).unwrap()
  }

  fn request_json(
    schema_version: u8,
    operation: &str,
    token: &str,
    sequence: u64,
  ) -> Vec<u8> {
    format!(
      r#"{{"schemaVersion":{schema_version},"op":"{operation}","sessionId":"{SESSION}","token":"{token}","nonce":"{NONCE}","requestSequence":{sequence}}}"#
    )
    .into_bytes()
  }

  fn valid_processes(browser_pid: u32) -> Vec<ProcessInfo> {
    vec![
      ProcessInfo {
        pid: browser_pid,
        kind: "browser".to_owned(),
      },
      ProcessInfo {
        pid: browser_pid + 1,
        kind: "renderer".to_owned(),
      },
    ]
  }

  fn os(value: &str) -> Option<OsString> {
    Some(OsString::from(value))
  }

  #[test]
  fn neither_env_is_not_requested_and_starts_nothing() {
    let mut start_count = 0;
    let started = activate_with(None, None, |_| {
      start_count += 1;
      Some(())
    });
    assert_eq!(started, Ok(None));
    assert_eq!(start_count, 0);
  }

  #[test]
  fn session_only_is_configuration_error() {
    let mut start_count = 0;
    let started = activate_with(os(SESSION), None, |_| {
      start_count += 1;
      Some(())
    });
    assert_eq!(started, Err(ConfigurationError));
    assert_eq!(start_count, 0);
  }

  #[test]
  fn token_only_is_configuration_error() {
    let mut start_count = 0;
    let started = activate_with(None, os(TOKEN), |_| {
      start_count += 1;
      Some(())
    });
    assert_eq!(started, Err(ConfigurationError));
    assert_eq!(start_count, 0);
  }

  #[test]
  fn malformed_session_env_is_configuration_error() {
    let overlong_session = "a".repeat(65);
    for session in ["not-a-session", "", overlong_session.as_str()] {
      let started = activate_with(os(session), os(TOKEN), |_| Some(()));
      assert_eq!(started, Err(ConfigurationError));
    }
  }

  #[test]
  fn malformed_token_env_is_configuration_error() {
    let overlong_token = "B".repeat(129);
    for token in ["", "short-token", overlong_token.as_str()] {
      let started = activate_with(os(SESSION), os(token), |_| Some(()));
      assert_eq!(started, Err(ConfigurationError));
    }
  }

  #[test]
  fn non_unicode_env_value_is_configuration_error() {
    use std::os::windows::ffi::OsStringExt;
    let unpaired_surrogate = OsString::from_wide(&[0xD800]);
    assert_eq!(
      activate_with(Some(unpaired_surrogate), os(TOKEN), |_| Some(())),
      Err(ConfigurationError)
    );
  }

  #[test]
  fn start_failure_is_configuration_error() {
    assert_eq!(
      activate_with(os(SESSION), os(TOKEN), |_| None::<()>),
      Err(ConfigurationError)
    );
  }

  #[test]
  fn both_valid_env_is_active_and_starts_once() {
    let mut start_count = 0;
    let started = activate_with(os(SESSION), os(TOKEN), |_| {
      start_count += 1;
      Some(())
    });
    assert_eq!(started, Ok(Some(())));
    assert_eq!(start_count, 1);
  }

  #[test]
  fn missing_token_is_rejected() {
    assert!(Credentials::from_values(Some(SESSION), None).is_none());
  }

  #[test]
  fn request_budget_admits_256_requests_then_stays_closed() {
    let mut budget = RequestBudget::default();
    for request_number in 1..=MAX_REQUESTS_PER_SESSION {
      assert!(budget.admit(), "request {request_number} must be admitted");
    }
    assert_eq!(MAX_REQUESTS_PER_SESSION, 256);
    let admitted_after_limit = (0..1_000).filter(|_| budget.admit()).count();
    assert_eq!(admitted_after_limit, 0);
  }

  #[test]
  fn snapshot_sequence_is_accepted_through_request_256_and_closed_at_257() {
    let credentials = credentials();
    let mut sequence = RequestSequence::default();
    let mut budget = RequestBudget::default();
    for request_sequence in 1..=256u64 {
      assert!(budget.admit(), "request {request_sequence} must be admitted");
      let request = parse_request(&request_json(1, "snapshot", TOKEN, request_sequence)).unwrap();
      assert_eq!(authorize_request(&request, &credentials, &mut sequence), Ok(()));
    }
    assert!(!budget.admit());
  }

  #[test]
  fn wrong_token_is_rejected() {
    let request = parse_request(&request_json(1, "snapshot", &"B".repeat(43), 1)).unwrap();
    let mut sequence = RequestSequence::default();
    assert_eq!(
      authorize_request(&request, &credentials(), &mut sequence),
      Err(ErrorCode::AuthenticationFailed)
    );
  }

  #[test]
  fn equal_sequence_is_rejected_as_replay() {
    let credentials = credentials();
    let mut sequence = RequestSequence::default();
    let first = parse_request(&request_json(1, "snapshot", TOKEN, 17)).unwrap();
    authorize_request(&first, &credentials, &mut sequence).unwrap();
    let repeated = parse_request(&request_json(1, "snapshot", TOKEN, 17)).unwrap();
    assert_eq!(
      authorize_request(&repeated, &credentials, &mut sequence),
      Err(ErrorCode::ReplayOrStaleSequence)
    );
  }

  #[test]
  fn stale_sequence_is_rejected() {
    let credentials = credentials();
    let mut sequence = RequestSequence::default();
    let newer = parse_request(&request_json(1, "snapshot", TOKEN, 18)).unwrap();
    authorize_request(&newer, &credentials, &mut sequence).unwrap();
    let stale = parse_request(&request_json(1, "snapshot", TOKEN, 17)).unwrap();
    assert_eq!(
      authorize_request(&stale, &credentials, &mut sequence),
      Err(ErrorCode::ReplayOrStaleSequence)
    );
  }

  #[test]
  fn oversized_request_length_is_rejected() {
    assert_eq!(
      checked_request_length((MAX_REQUEST_BYTES + 1) as u32),
      Err(ErrorCode::RequestTooLarge)
    );
    assert!(matches!(
      parse_request(&vec![b'x'; MAX_REQUEST_BYTES + 1]),
      Err(ErrorCode::RequestTooLarge)
    ));
  }

  #[test]
  fn invalid_json_is_rejected() {
    assert!(matches!(parse_request(b"{"), Err(ErrorCode::InvalidJson)));
  }

  #[test]
  fn wrong_schema_is_rejected() {
    let request = parse_request(&request_json(2, "snapshot", TOKEN, 1)).unwrap();
    assert_eq!(
      authorize_request(&request, &credentials(), &mut RequestSequence::default()),
      Err(ErrorCode::WrongSchema)
    );
  }

  #[test]
  fn wrong_operation_is_rejected() {
    let request = parse_request(&request_json(1, "anything-else", TOKEN, 1)).unwrap();
    assert_eq!(
      authorize_request(&request, &credentials(), &mut RequestSequence::default()),
      Err(ErrorCode::WrongOperation)
    );
  }

  #[test]
  fn callback_timeout_fails_closed() {
    let (_sender, receiver) = mpsc::sync_channel::<()>(1);
    assert_eq!(
      callback_result(&receiver, Duration::from_millis(1)),
      Err(ErrorCode::WebviewTimeout)
    );
  }

  #[test]
  fn duplicate_process_pid_is_malformed() {
    let mut process_infos = valid_processes(100);
    process_infos[1].pid = 100;
    assert_eq!(
      validate_runtime_facts(RuntimeFacts {
        browser_process_id: 100,
        user_data_folder: r"C:\fm07\udf".to_owned(),
        process_infos,
      })
      .map(|_| ()),
      Err(ErrorCode::MalformedAttestation)
    );
  }

  #[test]
  fn missing_browser_process_id_is_malformed() {
    assert_eq!(
      validate_runtime_facts(RuntimeFacts {
        browser_process_id: 0,
        user_data_folder: r"C:\fm07\udf".to_owned(),
        process_infos: valid_processes(100),
      })
      .map(|_| ()),
      Err(ErrorCode::MalformedAttestation)
    );
  }

  #[test]
  fn browser_process_id_must_match_browser_kind() {
    assert_eq!(
      validate_runtime_facts(RuntimeFacts {
        browser_process_id: 101,
        user_data_folder: r"C:\fm07\udf".to_owned(),
        process_infos: valid_processes(100),
      })
      .map(|_| ()),
      Err(ErrorCode::MalformedAttestation)
    );
  }

  #[test]
  fn environment7_unavailable_fails_closed() {
    assert_eq!(
      require_environment_interfaces::<(), ()>(Err(()), Ok(())),
      Err(ErrorCode::ApiUnavailable)
    );
  }

  #[test]
  fn environment8_unavailable_fails_closed() {
    assert_eq!(
      require_environment_interfaces::<(), ()>(Ok(()), Err(())),
      Err(ErrorCode::ApiUnavailable)
    );
  }

  #[test]
  fn graceful_shutdown_notifies_waiting_worker() {
    let runtime = tokio::runtime::Builder::new_current_thread()
      .enable_time()
      .build()
      .unwrap();
    let (sender, mut receiver) = watch::channel(false);
    let waiter = runtime.spawn(async move {
      operation_or_shutdown(&mut receiver, std::future::pending::<()>())
        .await
        .is_none()
    });
    sender.send(true).unwrap();
    assert!(runtime.block_on(waiter).unwrap());
  }

  #[test]
  fn response_contains_only_runtime_attestation_fields() {
    let response = AttestationResponse {
      schema_version: 1,
      source: "WEBVIEW2_ENVIRONMENT_ATTESTATION",
      session_id: SESSION.to_owned(),
      request_nonce: NONCE.to_owned(),
      request_sequence: 1,
      response_sequence: 1,
      host_pid: 9,
      webview_label: "main".to_owned(),
      browser_process_id: 100,
      user_data_folder: r"C:\fm07\udf".to_owned(),
      process_infos: valid_processes(100),
      api_capabilities: ApiCapabilities {
        environment7: true,
        environment8: true,
      },
      build_sha: crate::bundled_mods::build_sha(),
    };
    let json = String::from_utf8(serde_json::to_vec(&response).unwrap()).unwrap();
    for forbidden in [
      "memory",
      "parentPid",
      "creationTime",
      "ownership",
      "cleanup",
      "pass",
      "certification",
      "formal",
      "token",
    ] {
      assert!(!json.contains(forbidden));
    }
  }

  fn attestation_with(build_sha: &'static str, processes: Vec<ProcessInfo>) -> AttestationResponse {
    AttestationResponse {
      schema_version: 1,
      source: "WEBVIEW2_ENVIRONMENT_ATTESTATION",
      session_id: SESSION.to_owned(),
      request_nonce: NONCE.to_owned(),
      request_sequence: 1,
      response_sequence: 1,
      host_pid: 9,
      webview_label: PRIMARY_WEBVIEW_LABEL.to_owned(),
      browser_process_id: 100,
      user_data_folder: r"C:\fm07\udf".to_owned(),
      process_infos: processes,
      api_capabilities: ApiCapabilities {
        environment7: true,
        environment8: true,
      },
      build_sha,
    }
  }

  #[test]
  fn success_response_carries_build_sha_under_camel_case_field_name() {
    let sha = crate::bundled_mods::build_sha();
    let value: serde_json::Value =
      serde_json::from_slice(&serde_json::to_vec(&attestation_with(sha, valid_processes(100))).unwrap()).unwrap();
    assert_eq!(value["buildSha"], serde_json::Value::String(sha.to_owned()));
    assert!(value.get("build_sha").is_none(), "snake_case key must not leak into the wire format");
  }

  #[test]
  fn response_build_sha_is_the_bundled_build_identity() {
    // The value is read from the single source (bundled_mods::build_sha), never recomputed here.
    let sha = crate::bundled_mods::build_sha();
    let value: serde_json::Value =
      serde_json::from_slice(&serde_json::to_vec(&attestation_with(sha, valid_processes(100))).unwrap()).unwrap();
    assert_eq!(value["buildSha"].as_str(), Some(crate::bundled_mods::build_sha()));
  }

  #[test]
  fn response_with_build_sha_stays_below_the_response_size_limit() {
    let processes: Vec<ProcessInfo> = (0..32)
      .map(|index| ProcessInfo {
        pid: 100 + index,
        kind: "renderer".to_owned(),
      })
      .collect();
    let bytes = serde_json::to_vec(&attestation_with(crate::bundled_mods::build_sha(), processes)).unwrap();
    assert!(bytes.len() < MAX_RESPONSE_BYTES, "response is {} bytes", bytes.len());
  }

  // Deterministic startup-boundary tests. They inject the worker body, so no
  // machine-global named pipe is created or disturbed.
  #[test]
  fn startup_ready_releases_caller_and_worker_stops_on_drop() {
    let handle = BridgeHandle::spawn_with_ready_timeout(
      Duration::from_secs(5),
      |startup, shutdown_rx| {
        startup.send(Ok(())).unwrap();
        while !*shutdown_rx.borrow() {
          thread::sleep(Duration::from_millis(1));
        }
      },
    );
    assert!(handle.is_ok(), "ready worker must release the caller");
    // Dropping the handle signals shutdown and joins the worker; this returns
    // only if the worker observed shutdown and exited.
    drop(handle);
  }

  #[test]
  fn startup_listener_error_fails_closed_and_joins_worker() {
    let exited = Arc::new(AtomicBool::new(false));
    let worker_exited = exited.clone();
    let result = BridgeHandle::spawn_with_ready_timeout(
      Duration::from_secs(5),
      move |startup, _shutdown_rx| {
        let _ = startup.send(Err(StartupError::ListenerCreate));
        worker_exited.store(true, Ordering::SeqCst);
      },
    );
    assert_eq!(result.err(), Some(StartupError::ListenerCreate));
    // The error path drops the handle, which joins the worker before returning.
    assert!(exited.load(Ordering::SeqCst));
  }

  #[test]
  fn startup_runtime_error_fails_closed() {
    let result = BridgeHandle::spawn_with_ready_timeout(
      Duration::from_secs(5),
      |startup, _shutdown_rx| {
        let _ = startup.send(Err(StartupError::RuntimeBuild));
      },
    );
    assert_eq!(result.err(), Some(StartupError::RuntimeBuild));
  }

  #[test]
  fn startup_timeout_fails_closed_and_joins_worker() {
    let exited = Arc::new(AtomicBool::new(false));
    let worker_exited = exited.clone();
    let result = BridgeHandle::spawn_with_ready_timeout(
      Duration::from_millis(20),
      move |_startup, shutdown_rx| {
        // Never reports; keeps its sender alive so the wait is a true timeout.
        while !*shutdown_rx.borrow() {
          thread::sleep(Duration::from_millis(1));
        }
        worker_exited.store(true, Ordering::SeqCst);
      },
    );
    assert_eq!(result.err(), Some(StartupError::Timeout));
    assert!(exited.load(Ordering::SeqCst));
  }

  #[test]
  fn worker_exit_before_ready_fails_closed() {
    let result = BridgeHandle::spawn_with_ready_timeout(
      Duration::from_secs(5),
      |_startup, _shutdown_rx| {},
    );
    assert_eq!(result.err(), Some(StartupError::WorkerExitedBeforeReady));
  }

  // Transport regression tests. Real named pipes, one unique name per test, serial
  // clients. serve_transport is driven with a fake handler, so no WebView2 or
  // AppHandle is needed and no machine-global pipe is touched.
  fn unique_pipe_name(tag: &str) -> String {
    static COUNTER: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
    let index = COUNTER.fetch_add(1, Ordering::SeqCst);
    format!(r"\\.\pipe\yu-fm07-transport-test-{tag}-{}-{index}", std::process::id())
  }

  fn test_telemetry() -> Telemetry {
    Telemetry {
      started: std::time::Instant::now(),
    }
  }

  fn test_local_set_runtime() -> (tokio::runtime::Runtime, tokio::task::LocalSet) {
    let runtime = tokio::runtime::Builder::new_current_thread()
      .enable_io()
      .enable_time()
      .build()
      .unwrap();
    (runtime, tokio::task::LocalSet::new())
  }

  // The request body is a decimal RequestSequence value. The response reports
  // whether that value was admitted, so a replay is visible to the client.
  fn sequence_handler(bytes: &[u8], sequence: &mut RequestSequence) -> Vec<u8> {
    let value: u64 = std::str::from_utf8(bytes).unwrap().parse().unwrap();
    let accepted = sequence.reserve(value).is_ok();
    format!(r#"{{"sequence":{value},"accepted":{accepted}}}"#).into_bytes()
  }

  async fn wait_for_startup(receiver: &mpsc::Receiver<Result<(), StartupError>>) {
    loop {
      match receiver.try_recv() {
        Ok(outcome) => {
          outcome.unwrap();
          return;
        }
        Err(mpsc::TryRecvError::Empty) => tokio::task::yield_now().await,
        Err(mpsc::TryRecvError::Disconnected) => panic!("startup channel closed"),
      }
    }
  }

  async fn client_round_trip(name: &str, body: &[u8]) -> String {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::windows::named_pipe::ClientOptions;

    let mut client = ClientOptions::new().open(name).unwrap();
    client
      .write_all(&(body.len() as u32).to_be_bytes())
      .await
      .unwrap();
    client.write_all(body).await.unwrap();
    client.flush().await.unwrap();
    let mut prefix = [0u8; 4];
    client.read_exact(&mut prefix).await.unwrap();
    let mut response = vec![0u8; u32::from_be_bytes(prefix) as usize];
    client.read_exact(&mut response).await.unwrap();
    // The client closes only after the full response, as the bridge expects.
    drop(client);
    String::from_utf8(response).unwrap()
  }

  #[test]
  fn sequential_connections_share_one_transport_lifetime() {
    let (runtime, local) = test_local_set_runtime();
    local.block_on(&runtime, async {
      let name = unique_pipe_name("sequential");
      let (startup_tx, startup_rx) = mpsc::sync_channel(1);
      let (shutdown_tx, shutdown_rx) = watch::channel(false);
      let server_name = name.clone();
      let server = tokio::task::spawn_local(async move {
        serve_transport(&server_name, startup_tx, shutdown_rx, test_telemetry(), 16, sequence_handler)
          .await
      });
      wait_for_startup(&startup_rx).await;

      for sequence in 1..=3u64 {
        let response = client_round_trip(&name, sequence.to_string().as_bytes()).await;
        assert_eq!(response, format!(r#"{{"sequence":{sequence},"accepted":true}}"#));
      }
      // A replay on a later connection is rejected: the sequence survived rotation.
      let replay = client_round_trip(&name, b"2").await;
      assert!(replay.contains(r#""accepted":false"#), "{replay}");

      assert!(!server.is_finished(), "a client EOF must not end the worker");
      shutdown_tx.send(true).unwrap();
      let exit = server.await.unwrap();
      assert!(matches!(exit, ServeExit::ShutdownRequested), "{exit:?}");
    });
  }

  #[test]
  fn shutdown_while_waiting_is_not_a_transport_failure() {
    let (runtime, local) = test_local_set_runtime();
    local.block_on(&runtime, async {
      let name = unique_pipe_name("shutdown");
      let (startup_tx, startup_rx) = mpsc::sync_channel(1);
      let (shutdown_tx, shutdown_rx) = watch::channel(false);
      let server = tokio::task::spawn_local(async move {
        serve_transport(&name, startup_tx, shutdown_rx, test_telemetry(), 16, sequence_handler).await
      });
      wait_for_startup(&startup_rx).await;
      shutdown_tx.send(true).unwrap();
      let exit = server.await.unwrap();
      assert!(matches!(exit, ServeExit::ShutdownRequested), "{exit:?}");
    });
  }

  #[test]
  fn request_budget_is_not_reset_by_connection_rotation() {
    let (runtime, local) = test_local_set_runtime();
    local.block_on(&runtime, async {
      let name = unique_pipe_name("budget");
      let (startup_tx, startup_rx) = mpsc::sync_channel(1);
      let (_shutdown_tx, shutdown_rx) = watch::channel(false);
      let server_name = name.clone();
      let server = tokio::task::spawn_local(async move {
        serve_transport(&server_name, startup_tx, shutdown_rx, test_telemetry(), 2, sequence_handler)
          .await
      });
      wait_for_startup(&startup_rx).await;
      assert!(client_round_trip(&name, b"1").await.contains(r#""accepted":true"#));
      assert!(client_round_trip(&name, b"2").await.contains(r#""accepted":true"#));
      // Two connections used the whole budget. The loop stops without waiting for a
      // third client, and that stop is a budget stop, not a transport failure.
      let exit = server.await.unwrap();
      assert!(matches!(exit, ServeExit::RequestBudgetExhausted), "{exit:?}");
    });
  }

  #[test]
  fn transport_failure_keeps_stage_connection_and_io_kind() {
    let error = io::Error::new(io::ErrorKind::BrokenPipe, "synthetic");
    match fail_io(test_telemetry(), Stage::ResponseWriteIoFailure, 7, &error) {
      ServeExit::TransportFailure(failure) => {
        assert_eq!(failure.stage, Stage::ResponseWriteIoFailure);
        assert_eq!(failure.connection, 7);
        assert_eq!(failure.kind, Some(io::ErrorKind::BrokenPipe));
        assert_eq!(failure.raw_os_error, None);
      }
      other => panic!("unexpected exit {other:?}"),
    }
    assert_eq!(Stage::RequestReadIoFailure.as_str(), "REQUEST_READ_IO_FAILURE");
    assert_eq!(Stage::NextInstanceCreateFailure.as_str(), "NEXT_INSTANCE_CREATE_FAILURE");
  }

  // Ordering regression. Real pipes; stage order is read from RECORDED_STAGES.
  fn recorded_stages() -> Vec<(Stage, u64)> {
    RECORDED_STAGES.with(|events| events.borrow().clone())
  }

  fn stage_position(events: &[(Stage, u64)], stage: Stage, connection: u64) -> usize {
    events
      .iter()
      .position(|event| *event == (stage, connection))
      .unwrap_or_else(|| panic!("missing {stage:?} for connection {connection}"))
  }

  // Open like the .NET client: wait only while the name is busy (ERROR_PIPE_BUSY). Any
  // other failure, including NotFound (a listener gap), is reported, not retried.
  async fn open_client(name: &str) -> tokio::net::windows::named_pipe::NamedPipeClient {
    use tokio::net::windows::named_pipe::ClientOptions;
    let started = std::time::Instant::now();
    loop {
      match ClientOptions::new().open(name) {
        Ok(client) => return client,
        Err(error)
          if error.raw_os_error() == Some(231) && started.elapsed() < Duration::from_secs(5) =>
        {
          tokio::time::sleep(Duration::from_millis(2)).await;
        }
        Err(error) => panic!("client open failed: {error:?}"),
      }
    }
  }

  async fn send_request(client: &mut tokio::net::windows::named_pipe::NamedPipeClient, body: &[u8]) {
    use tokio::io::AsyncWriteExt;
    client.write_all(&(body.len() as u32).to_be_bytes()).await.unwrap();
    client.write_all(body).await.unwrap();
    client.flush().await.unwrap();
  }

  async fn read_response(client: &mut tokio::net::windows::named_pipe::NamedPipeClient) -> String {
    use tokio::io::AsyncReadExt;
    let mut prefix = [0u8; 4];
    client.read_exact(&mut prefix).await.unwrap();
    let mut response = vec![0u8; u32::from_be_bytes(prefix) as usize];
    client.read_exact(&mut response).await.unwrap();
    String::from_utf8(response).unwrap()
  }

  // Waits, on this thread, until the server has emitted `stage` for `connection`.
  async fn wait_for_stage(stage: Stage, connection: u64) {
    let started = std::time::Instant::now();
    while !recorded_stages().contains(&(stage, connection)) {
      assert!(started.elapsed() < Duration::from_secs(5), "timed out waiting for {stage:?}({connection})");
      tokio::time::sleep(Duration::from_millis(1)).await;
    }
  }

  // Whether the OS lists this pipe name. The directory lists names, not instances, so
  // this is a name-level residue check. Read-only: nothing connects.
  fn pipe_name_listed(name: &str) -> bool {
    let tail = name.strip_prefix(r"\\.\pipe\").unwrap_or(name);
    std::fs::read_dir(r"\\.\pipe\")
      .map(|entries| entries.filter_map(Result::ok).any(|entry| entry.file_name() == tail))
      .unwrap_or(false)
  }

  #[test]
  fn precreate_follows_current_connect_for_every_connection() {
    let (runtime, local) = test_local_set_runtime();
    local.block_on(&runtime, async {
      let name = unique_pipe_name("order");
      let (startup_tx, startup_rx) = mpsc::sync_channel(1);
      let (shutdown_tx, shutdown_rx) = watch::channel(false);
      let server_name = name.clone();
      let server = tokio::task::spawn_local(async move {
        serve_transport(&server_name, startup_tx, shutdown_rx, test_telemetry(), 16, sequence_handler)
          .await
      });
      wait_for_startup(&startup_rx).await;

      for sequence in 1..=2u64 {
        let response = client_round_trip(&name, sequence.to_string().as_bytes()).await;
        assert_eq!(response, format!(r#"{{"sequence":{sequence},"accepted":true}}"#));
      }
      // Shut down only after connection 2 has fully completed (EOF and disconnect), so
      // every stage of both connections has been emitted before the stop.
      wait_for_stage(Stage::NextListenStart, 2).await;
      shutdown_tx.send(true).unwrap();
      server.await.unwrap();

      let events = recorded_stages();
      for connection in 1..=2u64 {
        let order = [
          Stage::BeforeConnect,
          Stage::ConnectSuccess,
          Stage::NextInstancePrecreated,
          Stage::RequestReadStart,
          Stage::RequestAccepted,
          Stage::ResponseWriteComplete,
          Stage::ClientEofObserved,
          Stage::DisconnectSuccess,
          Stage::NextListenStart,
        ];
        let positions: Vec<usize> = order
          .iter()
          .map(|stage| stage_position(&events, *stage, connection))
          .collect();
        assert!(
          positions.windows(2).all(|pair| pair[0] < pair[1]),
          "connection {connection} out of order: {positions:?}"
        );
      }
    });
  }

  #[test]
  fn overlapping_second_client_is_served_by_promoted_listener_in_sequence() {
    let (runtime, local) = test_local_set_runtime();
    local.block_on(&runtime, async {
      let name = unique_pipe_name("overlap");
      let (startup_tx, startup_rx) = mpsc::sync_channel(1);
      let (shutdown_tx, shutdown_rx) = watch::channel(false);
      let server_name = name.clone();
      // Budget 3: connections 1 and 2 are the overlap; connection 3 is the replay.
      let server = tokio::task::spawn_local(async move {
        serve_transport(&server_name, startup_tx, shutdown_rx, test_telemetry(), 3, sequence_handler)
          .await
      });
      wait_for_startup(&startup_rx).await;

      // Client 1 is secured on the current instance, and only then is the next
      // instance created by the server.
      let mut client1 = open_client(&name).await;
      wait_for_stage(Stage::NextInstancePrecreated, 1).await;

      // Client 2 connects while client 1 is still open. It can only reach the
      // listening next instance; the server has not yet called connect() for it.
      let mut client2 = open_client(&name).await;
      assert!(
        !recorded_stages().contains(&(Stage::ConnectSuccess, 2)),
        "client 2 must be pre-connected before the server's connect() for connection 2"
      );

      // Client 1 finishes normally.
      send_request(&mut client1, b"1").await;
      assert!(read_response(&mut client1).await.contains(r#""accepted":true"#));
      drop(client1);

      // Promotion: the server serves client 2 on the instance it pre-created.
      send_request(&mut client2, b"2").await;
      assert!(read_response(&mut client2).await.contains(r#""accepted":true"#));
      drop(client2);

      // Replay of sequence 1 on connection 3: rejected, so the sequence continued.
      let mut replay = open_client(&name).await;
      send_request(&mut replay, b"1").await;
      assert!(read_response(&mut replay).await.contains(r#""accepted":false"#));
      drop(replay);

      // Budget 3 is spent across the rotation: the loop stops without a fourth client.
      let exit = server.await.unwrap();
      assert!(matches!(exit, ServeExit::RequestBudgetExhausted), "{exit:?}");

      let events = recorded_stages();
      assert!(!events.iter().any(|(stage, _)| matches!(
        stage,
        Stage::ConnectFailure | Stage::RequestReadIoFailure | Stage::ResponseWriteIoFailure | Stage::NextInstanceCreateFailure
      )));
      let _ = shutdown_tx;
    });
  }

  #[test]
  fn shutdown_while_request_is_pending_with_next_precreated_is_not_a_failure() {
    let (runtime, local) = test_local_set_runtime();
    local.block_on(&runtime, async {
      let name = unique_pipe_name("shutdown-mid");
      let (startup_tx, startup_rx) = mpsc::sync_channel(1);
      let (shutdown_tx, shutdown_rx) = watch::channel(false);
      let server_name = name.clone();
      let server = tokio::task::spawn_local(async move {
        serve_transport(&server_name, startup_tx, shutdown_rx, test_telemetry(), 16, sequence_handler)
          .await
      });
      wait_for_startup(&startup_rx).await;

      // Current client is connected and the next instance exists; no request is sent.
      let client1 = open_client(&name).await;
      wait_for_stage(Stage::NextInstancePrecreated, 1).await;
      assert!(pipe_name_listed(&name), "the pipe name must be listed while listening");

      shutdown_tx.send(true).unwrap();
      let exit = server.await.unwrap();
      assert!(matches!(exit, ServeExit::ShutdownRequested), "{exit:?}");
      assert!(
        !recorded_stages().iter().any(|(stage, _)| *stage == Stage::RequestAccepted),
        "no request was accepted; shutdown must not be reported as a request"
      );
      drop(client1);
      assert!(!pipe_name_listed(&name), "pipe residue after shutdown and client close");
    });
  }
}

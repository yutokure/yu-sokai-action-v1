mod bundled_mods;
mod developer_console;
#[cfg(windows)]
mod fm07_attestation;
mod music_stream;
mod startup_diagnostics;
mod windows_integrity;

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
pub fn run_music_file_worker() {
  // Deliberately not traced: the parent spawns this helper once per file read,
  // so writing here would rotate the product's startup trace away. The helper
  // speaks a length-prefixed protocol over stdin/stdout and must stay silent.
  music_stream::run_file_worker_process();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  // Measure before anything else so the trace can say what the process actually
  // is: version, build SHA, session, integrity level, image label, and whether
  // the save / WebView2 directories are writable. Measurement never changes
  // state and never escalates.
  let environment = std::sync::Arc::new(startup_diagnostics::probe_environment());

  // Release builds ship no console and no log plugin, so this trace is the only
  // startup evidence the shipped artifact can leave behind. It is a no-op when
  // diagnostics are unavailable, and it never fails the startup path.
  let boot = startup_diagnostics::BootTrace::begin("desktop-gui", &environment);
  if let Some(trace) = &boot {
    trace.stage("music-stream-server", "initialising");
  }

  // The observer starts before the Tauri builder on purpose: a hang inside
  // `build()` used to leave no trace at all. It only observes, records and
  // notifies — it can neither exit the process nor query Tauri windows.
  let boot_state = startup_diagnostics::BootState::new();
  startup_diagnostics::spawn_observer(boot.clone(), environment.clone(), boot_state.clone());

  #[cfg(windows)]
  let fm07_attestation_for_lifecycle = std::sync::Arc::new(std::sync::Mutex::new(None));
  #[cfg(windows)]
  let fm07_attestation_for_setup = fm07_attestation_for_lifecycle.clone();

  let music_stream_state = music_stream::MusicStreamState::default();
  #[cfg(not(any(target_os = "android", target_os = "ios")))]
  let music_stream_server = match music_stream::MusicStreamServer::start(music_stream_state.clone()) {
    Ok(server) => {
      if let Some(trace) = &boot {
        trace.stage("music-stream-server", "listening");
      }
      server
    }
    Err(error) => {
      log::error!("音楽loopback stream serverを起動できません: {error}");
      // Optional subsystem: the documented degraded mode is to continue.
      if let Some(trace) = &boot {
        trace.stage_error("music-stream-server", &error.to_string());
      }
      music_stream::MusicStreamServer::disabled(music_stream_state.clone())
    }
  };
  #[cfg(any(target_os = "android", target_os = "ios"))]
  let music_stream_server = music_stream::MusicStreamServer::disabled(music_stream_state.clone());
  let server_for_exit = music_stream_server.clone();
  let scan_state_for_exit = music_stream_state.clone();
  if let Some(trace) = &boot {
    trace.stage("tauri-builder", "configuring");
  }
  boot_state.set_phase(startup_diagnostics::BootPhase::Builder);
  let builder = tauri::Builder::default()
      .manage(music_stream_state.clone())
      .manage(music_stream_server)
      .plugin(tauri_plugin_fs::init())
      .plugin(tauri_plugin_persisted_scope::init())
      .plugin(tauri_plugin_dialog::init())
      .invoke_handler(tauri::generate_handler![
        bundled_mods::bundled_mod_index,
        bundled_mods::read_bundled_mod_file,
        bundled_mods::bundled_build_info,
        bundled_mods::probe_bundled_asset,
        developer_console::open_developer_console,
        music_stream::scan_music_folder,
        music_stream::register_music_folder,
        music_stream::cancel_music_folder_job,
        music_stream::get_music_folder_job_status,
        music_stream::revoke_music_folder,
        music_stream::get_music_stream_info,
        music_stream::get_music_file_identity,
        music_stream::get_music_file_identity_by_path
      ]);

  #[cfg(not(any(target_os = "android", target_os = "ios")))]
  let builder = builder.register_uri_scheme_protocol(
    music_stream::MUSIC_STREAM_SCHEME,
    move |_context, request| {
      music_stream::serve_music_request(&music_stream_state, request)
    },
  );

  let boot_for_setup = boot.clone();
  let state_for_setup = boot_state.clone();

  let app = builder
    .setup(move |app| {
      if let Some(trace) = &boot_for_setup {
        trace.stage("tauri-setup", "begin");
      }
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      #[cfg(windows)]
      {
        // A misconfigured diagnostic bridge stays fatal on purpose: silently
        // ignoring an authentication/configuration defect is not allowed. What
        // changes is that the failure is now recorded and shown instead of
        // disappearing into a console-less panic.
        match fm07_attestation::start_if_configured(app.handle().clone()) {
          Ok(bridge) => {
            let mut active_bridge = fm07_attestation_for_setup
              .lock()
              .map_err(|_| fm07_attestation::ConfigurationError)?;
            *active_bridge = bridge;
          }
          Err(error) => match &boot_for_setup {
            Some(trace) => startup_diagnostics::report_fatal(
              trace,
              "tauri-setup",
              &format!("FM07 bridge configuration error: {error}"),
              startup_diagnostics::EXIT_TAURI_SETUP_FAILED,
            ),
            None => {
              return Err(Box::new(error) as Box<dyn std::error::Error>);
            }
          },
        }
      }
      if let Some(trace) = &boot_for_setup {
        trace.stage("tauri-setup", "ok");
      }
      state_for_setup.set_phase(startup_diagnostics::BootPhase::SetupDone);
      Ok(())
    })
    .build(tauri::generate_context!());

  let app = match app {
    Ok(app) => app,
    Err(error) => {
      let code = match &boot {
        Some(trace) => trace.fatal("tauri-build", &error.to_string(), startup_diagnostics::EXIT_TAURI_BUILD_FAILED),
        None => startup_diagnostics::EXIT_TAURI_BUILD_FAILED,
      };
      std::process::exit(code);
    }
  };

  if let Some(trace) = &boot {
    trace.stage("tauri-build", "ok");
  }
  boot_state.set_phase(startup_diagnostics::BootPhase::Built);

  let boot_for_loop = boot.clone();
  let state_for_loop = boot_state.clone();
  app.run(move |app_handle, event| {
    // Window state is sampled here, on the main thread, and published through
    // atomics. The observer never calls into Tauri, and a failed visibility
    // query stays UNKNOWN instead of becoming "no window".
    match &event {
      tauri::RunEvent::Ready => {
        if let Some(trace) = &boot_for_loop {
          trace.stage("event-loop", "ready");
        }
        if state_for_loop.phase() < startup_diagnostics::BootPhase::LoopRunning {
          state_for_loop.set_phase(startup_diagnostics::BootPhase::LoopRunning);
        }
        state_for_loop.note_window(startup_diagnostics::sample_window(app_handle));
      }
      tauri::RunEvent::ExitRequested { code, .. } => {
        if let Some(trace) = &boot_for_loop {
          trace.stage("event-loop", "exit-requested");
        }
        // The runtime supplies a code only for programmatic exits; a user
        // close passes None. Either way this is a normal shutdown path, so a
        // window that disappears afterwards is not reported as a crash.
        state_for_loop.note_exit(*code);
        state_for_loop.note_close_requested();
        state_for_loop.set_phase(startup_diagnostics::BootPhase::ShuttingDown);
      }
      tauri::RunEvent::WindowEvent { label, event: window_event, .. } => {
        match window_event {
          tauri::WindowEvent::CloseRequested { .. } => {
            if let Some(trace) = &boot_for_loop {
              trace.stage("window", &format!("close-requested label={label}"));
            }
            state_for_loop.note_close_requested();
          }
          tauri::WindowEvent::Destroyed => {
            if let Some(trace) = &boot_for_loop {
              trace.stage("window", &format!("destroyed label={label}"));
            }
          }
          _ => {}
        }
        state_for_loop.note_window(startup_diagnostics::sample_window(app_handle));
      }
      _ => {}
    }
    if matches!(event, tauri::RunEvent::Exit) {
      state_for_loop.set_phase(startup_diagnostics::BootPhase::ShuttingDown);
      if let Some(trace) = &boot_for_loop {
        trace.stage(
          "shutdown",
          &format!(
            "normal close_requested={} window={} exit_code={}",
            state_for_loop.close_requested(),
            state_for_loop.window().name(),
            state_for_loop
              .exit_code()
              .map(|code| code.to_string())
              .unwrap_or_else(|| String::from("unknown"))
          ),
        );
      }
      state_for_loop.set_phase(startup_diagnostics::BootPhase::Exited);
      server_for_exit.shutdown();
      music_stream::shutdown_music_scan_jobs(&scan_state_for_exit);
      #[cfg(windows)]
      if let Ok(mut active_bridge) = fm07_attestation_for_lifecycle.lock() {
        if let Some(bridge) = active_bridge.take() {
          bridge.shutdown();
        }
      }
    }
  });
}

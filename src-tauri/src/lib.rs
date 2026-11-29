mod bundled_mods;
#[cfg(windows)]
mod fm07_attestation;
mod music_stream;

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
pub fn run_music_file_worker() {
  music_stream::run_file_worker_process();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  #[cfg(windows)]
  let fm07_attestation_for_lifecycle = std::sync::Arc::new(std::sync::Mutex::new(None));
  #[cfg(windows)]
  let fm07_attestation_for_setup = fm07_attestation_for_lifecycle.clone();

  let music_stream_state = music_stream::MusicStreamState::default();
  #[cfg(not(any(target_os = "android", target_os = "ios")))]
  let music_stream_server = match music_stream::MusicStreamServer::start(music_stream_state.clone()) {
    Ok(server) => server,
    Err(error) => {
      log::error!("音楽loopback stream serverを起動できません: {error}");
      music_stream::MusicStreamServer::disabled(music_stream_state.clone())
    }
  };
  #[cfg(any(target_os = "android", target_os = "ios"))]
  let music_stream_server = music_stream::MusicStreamServer::disabled(music_stream_state.clone());
  let server_for_exit = music_stream_server.clone();
  let scan_state_for_exit = music_stream_state.clone();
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

  let app = builder
    .setup(move |app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      #[cfg(windows)]
      {
        let bridge = fm07_attestation::start_if_configured(app.handle().clone())?;
        let mut active_bridge = fm07_attestation_for_setup
          .lock()
          .map_err(|_| fm07_attestation::ConfigurationError)?;
        *active_bridge = bridge;
      }
      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application");
  app.run(move |_app, event| {
    if matches!(event, tauri::RunEvent::Exit) {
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

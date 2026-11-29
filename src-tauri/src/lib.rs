mod adblock;

use std::collections::HashSet;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{Manager, Url};

struct EmbedHosts(Mutex<HashSet<String>>);

// compatibility mode: when on, the navigation guard lets embedded players
// load from any http(s) host. Some sources chain their real player through
// nested iframes on hosts no allowlist can predict, and blocking those
// hosts is what made several servers refuse to play no matter what the
// frontend toggled.
struct CompatFlag(AtomicBool);

fn is_app_url(url: &Url) -> bool {
  match url.scheme() {
    "tauri" => true,
    "about" => url.as_str() == "about:blank",
    "http" => cfg!(debug_assertions) && url.host_str() == Some("localhost") && url.port() == Some(1420),
    "https" => url.host_str() == Some("tauri.localhost"),
    _ => false,
  }
}

fn base_embed_hosts() -> HashSet<String> {
  [
    "peachify.net",
    "embed.vidrift.net",
    "ythd.org",
    "vidlink.pro",
    "vidfast.vc",
    "vidora.su",
    "vidsrc.to",
    "vidsrc.net",
    "player.vidzee.wtf",
    "2embed.cc",
    "www.2embed.cc",
    "vidsrc.me",
    "vidsrc.sh",
    "vidsrc.pm",
    "vidprime.top",
    "vixsrc.to",
    "vidrock.net",
    "multiembed.mov",
    "streamingnow.mov",
    "streamsrcs.2embed.cc",
    "vidjoy.pro",
    "vidsrc.app",
    "vidsrc.buzz",
    "vidhub.icu",
    "vidsrc.su",
    "spencerdevs.xyz",
    "cinemaos.tech",
    "mapple.fun",
    "vidnest.fun",
    "autoembed.me",
    "moviesapi.to",
    "nontongo.win",
    "www.nontongo.win",
    "www.viduki.net",
    "viduki.net",
    "youtube.com",
    "www.youtube.com",
    "youtube-nocookie.com",
    "www.youtube-nocookie.com",
  ]
  .into_iter()
  .map(String::from)
  .collect()
}

#[tauri::command]
fn set_embed_hosts(hosts: Vec<String>, state: tauri::State<EmbedHosts>) {
  *state.0.lock().unwrap() = hosts.into_iter().collect();
}

#[tauri::command]
fn set_compat_mode(enabled: bool, state: tauri::State<CompatFlag>) {
  state.0.store(enabled, Ordering::SeqCst);
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
  let parsed = Url::parse(url.trim()).map_err(|_| "Invalid URL".to_string())?;
  if !matches!(parsed.scheme(), "http" | "https") {
    return Err("Only http and https URLs are allowed".to_string());
  }
  #[cfg(target_os = "macos")]
  let mut cmd = {
    let mut c = std::process::Command::new("open");
    c.arg(parsed.as_str());
    c
  };
  #[cfg(target_os = "linux")]
  let mut cmd = {
    let mut c = std::process::Command::new("xdg-open");
    c.arg(parsed.as_str());
    c
  };
  #[cfg(target_os = "windows")]
  let mut cmd = {
    let mut c = std::process::Command::new("cmd");
    c.args(["/C", "start", "", parsed.as_str()]);
    c
  };
  cmd.spawn().map(|_| ()).map_err(|e| e.to_string())
}

// Every deep-link navigation lands here, so Nova can verify (and audit) where the app actually went.
#[tauri::command]
fn log_nav(url: String) {
  use std::io::Write;
  let home = std::env::var("HOME").unwrap_or_default();
  let line = format!("{} {}\n", chrono_stub_now(), url);
  let _ = std::fs::OpenOptions::new()
    .create(true)
    .append(true)
    .open(format!("{home}/.nova/cryonex-nav.log"))
    .and_then(|mut f| f.write_all(line.as_bytes()));
}

fn chrono_stub_now() -> String {
  std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .map(|d| d.as_millis().to_string())
    .unwrap_or_default()
}

fn effects_config() -> tauri::utils::config::WindowEffectsConfig {
  tauri::utils::config::WindowEffectsConfig {
    effects: vec![tauri::utils::WindowEffect::UnderWindowBackground],
    state: Some(tauri::utils::WindowEffectState::Active),
    ..Default::default()
  }
}

// Reads the real NSWindow state: opacity flag plus the count of blur subviews.
#[cfg(target_os = "macos")]
fn vibrancy_state(window: &tauri::WebviewWindow) -> String {
  use objc2::msg_send;
  use objc2::runtime::AnyObject;
  unsafe {
    let Ok(ns_window_ptr) = window.ns_window() else {
      return "no ns_window".to_string();
    };
    let ns_window = ns_window_ptr as *mut AnyObject;
    let is_opaque: bool = msg_send![ns_window, isOpaque];
    let content: *mut AnyObject = msg_send![ns_window, contentView];
    if content.is_null() {
      return format!("isOpaque={is_opaque} contentView=null");
    }
    let subviews: *mut AnyObject = msg_send![content, subviews];
    let count: usize = msg_send![subviews, count];
    let mut blur_views = 0usize;
    for index in 0..count {
      let view: *mut AnyObject = msg_send![subviews, objectAtIndex: index];
      let class: *mut AnyObject = msg_send![view, class];
      let class_name: *mut AnyObject = msg_send![class, className];
      let utf8: *const std::ffi::c_char = msg_send![class_name, UTF8String];
      if !utf8.is_null() {
        let name = std::ffi::CStr::from_ptr(utf8).to_string_lossy();
        if name.contains("VisualEffect") || name.contains("GlassEffect") {
          blur_views += 1;
        }
      }
    }
    format!("isOpaque={is_opaque} contentSubviews={count} blurViews={blur_views}")
  }
}

// WKWebView occlusion detection misreports the transparent vibrancy window as
// hidden: visibilityState freezes entrance animations at opacity 0 and posters
// stay blank until an interaction jogs the window. Private SPI, guarded by
// respondsToSelector so a future macOS that drops it degrades gracefully.
#[cfg(target_os = "macos")]
fn disable_occlusion_detection(wk_webview: *mut std::ffi::c_void) {
  use objc2::msg_send;
  use objc2::runtime::AnyObject;
  unsafe {
    let view = wk_webview as *mut AnyObject;
    if view.is_null() {
      return;
    }
    // the private setter is underscore-prefixed; the plain selector never
    // responds, which silently skipped the fix in 0.1.2
    let responds: bool =
      msg_send![view, respondsToSelector: objc2::sel!(_setWindowOcclusionDetectionEnabled:)];
    let marker = if responds {
      let _: () = msg_send![view, _setWindowOcclusionDetectionEnabled: false];
      "occlusion disabled"
    } else {
      "occlusion SPI unavailable"
    };
    // release builds have no log plugin; leave a file trail for verification
    if let Ok(home) = std::env::var("HOME") {
      use std::io::Write;
      let _ = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(format!("{home}/.nova/cryonex-occlusion.log"))
        .and_then(|mut f| writeln!(f, "{marker}"));
    }
  }
}

#[tauri::command]
fn set_adblock(enabled: bool, window: tauri::WebviewWindow) {
  // compatibility mode runs the whole native blocker off at runtime
  let _ = window.with_webview(move |_webview| adblock::set_enabled(enabled));
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_deep_link::init())
    .manage(EmbedHosts(Mutex::new(base_embed_hosts())))
    .manage(CompatFlag(AtomicBool::new(false)))
    .invoke_handler(tauri::generate_handler![
      set_embed_hosts,
      log_nav,
      set_adblock,
      set_compat_mode,
      open_external_url
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      // create: false in tauri.conf.json so containment hooks attach at build time
      let config = app
        .config()
        .app
        .windows
        .iter()
        .find(|w| !w.create)
        .expect("main window must be declared with create: false in tauri.conf.json");

      let handle = app.handle().clone();
      let window = tauri::WebviewWindowBuilder::from_config(app.handle(), config)?
        // wry fires this for every frame load, iframes included: allow app
        // pages plus the synced embed host list, cancel everything else.
        // Compatibility mode relaxes it to any http(s) host so nested
        // player iframes survive; popups stay denied either way.
        .on_navigation(move |url| {
          let compat = handle
            .state::<CompatFlag>()
            .0
            .load(Ordering::SeqCst);
          if compat {
            return matches!(url.scheme(), "http" | "https") || is_app_url(&url);
          }
          is_app_url(&url)
            || handle
              .state::<EmbedHosts>()
              .0
              .lock()
              .unwrap()
              .contains(url.host_str().unwrap_or_default())
        })
        // embed players' window.open popups are denied natively, iframes stay functional
        .on_new_window(|_url, _features| tauri::webview::NewWindowResponse::Deny)
        // from_config is not trusted to carry effects, so vibrancy is chained explicitly
        .effects(effects_config())
        .build()?;

      // prove the native blur layer exists; retry once through the runtime API if not
      #[cfg(target_os = "macos")]
      {
        let mut state = vibrancy_state(&window);
        log::info!("vibrancy initial: {state}");
        if state.contains("blurViews=0") {
          if let Err(e) = window.set_effects(Some(effects_config())) {
            log::warn!("vibrancy retry failed: {e}");
          }
          state = vibrancy_state(&window);
          log::info!("vibrancy after retry: {state}");
        }
      }

      // native content blocker rules reach the cross-origin player iframes, no frontend filter can
      #[cfg(target_os = "macos")]
      if let Err(e) = window.with_webview(|webview| {
        adblock::install(webview.controller());
        disable_occlusion_detection(webview.inner());
      }) {
        log::warn!("adblock: could not reach platform webview: {e}");
      }
      #[cfg(not(target_os = "macos"))]
      let _ = &window;

      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}

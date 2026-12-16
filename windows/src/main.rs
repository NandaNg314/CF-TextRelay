#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod config;
mod hotkey;
mod i18n;
mod tray;
mod url_policy;
mod win_util;

use std::time::{Duration, Instant};

use config::{AppConfig, MIN_WINDOW_HEIGHT, MIN_WINDOW_WIDTH};
use global_hotkey::{GlobalHotKeyEvent, GlobalHotKeyManager, HotKeyState};
use hotkey::HotkeyPreset;
use i18n::LanguagePreference;
use tao::dpi::{LogicalSize, PhysicalPosition};
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::platform::windows::WindowExtWindows;
use tao::window::{Icon as WindowIcon, Theme, Window, WindowBuilder};
use tray::{
    NativeTray, CMD_AUTOSTART_TOGGLE, CMD_HOTKEY_ALT_Q, CMD_HOTKEY_ALT_SHIFT_SPACE,
    CMD_HOTKEY_CTRL_ALT_V, CMD_HOTKEY_TOGGLE, CMD_LANG_AUTO, CMD_LANG_EN, CMD_LANG_ZH,
    CMD_OPEN_BROWSER, CMD_OPEN_DATA_DIR, CMD_QUIT, CMD_RELOAD, CMD_TOGGLE_VISIBILITY,
};
use url_policy::{decide_navigation, NavigationDecision};
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2_19, ICoreWebView2_3, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
};
use webview2_com::TrySuspendCompletedHandler;
use win_util::WindowHookSignal;
use windows_core::Interface;
use wry::{
    NewWindowResponse, WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows,
    WebViewExtWindows,
};

const ICON_WINDOW_PNG: &[u8] = include_bytes!("../assets/icon-256.png");
const WEBVIEW2_DOWNLOAD_URL: &str =
    "https://developer.microsoft.com/en-us/microsoft-edge/webview2/#download-section";

#[derive(Debug, Clone)]
enum UserEvent {
    GlobalHotKey(GlobalHotKeyEvent),
    TrayLeftClick,
    TrayRightClick,
    TaskbarCreated,
    RetryTrayRegister,
    SuspendWebView(u64),
    WakeFromSecondInstance,
    QuitRequested,
}

#[derive(Debug, Default, PartialEq, Eq)]
struct CliOptions {
    minimized: bool,
    quit_running: bool,
    smoke_test: bool,
    server: Option<String>,
}

impl CliOptions {
    fn parse() -> Self {
        Self::parse_from(std::env::args().skip(1))
    }

    fn parse_from<I>(args: I) -> Self
    where
        I: IntoIterator<Item = String>,
    {
        let mut opts = Self::default();
        let mut iter = args.into_iter();
        while let Some(arg) = iter.next() {
            match arg.as_str() {
                "--minimized" | "/minimized" => opts.minimized = true,
                "--quit" | "/quit" => opts.quit_running = true,
                "--smoke-test" => opts.smoke_test = true,
                "--server" | "/server" => {
                    opts.server = iter
                        .next()
                        .map(|v| v.trim().to_string())
                        .filter(|v| !v.is_empty());
                }
                _ => {
                    if let Some(value) = arg.strip_prefix("--server=") {
                        let trimmed = value.trim();
                        if !trimmed.is_empty() {
                            opts.server = Some(trimmed.to_string());
                        }
                    }
                }
            }
        }
        opts
    }
}

fn load_window_icon() -> WindowIcon {
    let img = image::load_from_memory(ICON_WINDOW_PNG)
        .expect("embedded PNG asset must be valid")
        .into_rgba8();
    let (w, h) = img.dimensions();
    WindowIcon::from_rgba(img.into_raw(), w, h).expect("valid window icon RGBA")
}

/// 托盘左键点击决策：仅当窗口可见、未最小化且正处前台（或刚因点托盘失焦 <320ms）才隐藏，否则直接前置弹出
fn should_hide_on_tray_click(
    is_visible: bool,
    is_minimized: bool,
    window_focused: bool,
    unfocused_elapsed: Option<Duration>,
) -> bool {
    if !is_visible || is_minimized {
        return false;
    }
    if window_focused {
        return true;
    }
    unfocused_elapsed.is_some_and(|d| d < Duration::from_millis(320))
}

/// 判定某个延迟挂起回调是否仍然有效：仅当世代号匹配且窗口仍处于隐藏或最小化态才允许挂起
fn should_commit_webview_suspend(
    event_gen: u64,
    current_gen: u64,
    is_visible: bool,
    is_minimized: bool,
) -> bool {
    event_gen == current_gen && (!is_visible || is_minimized)
}

fn notify_webview_tray_state(webview: Option<&WebView>, hidden: bool) {
    if let Some(wv) = webview {
        let js = if hidden {
            "window.__textRelayOnTrayStateChange && window.__textRelayOnTrayStateChange(true);"
        } else {
            "window.__textRelayOnTrayStateChange && window.__textRelayOnTrayStateChange(false);"
        };
        let _ = wv.evaluate_script(js);
    }
}

/// 切换 WebView2 内存档位（低内存模式可促使 Chromium 在隐藏进托盘时主动释放显存与缓存）
fn set_webview_memory_low(wv: &WebView, low: bool) {
    let core = wv.webview();
    if let Ok(wv19) = core.cast::<ICoreWebView2_19>() {
        let level = if low {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
        } else {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
        };
        unsafe {
            let _ = wv19.SetMemoryUsageTargetLevel(level);
        }
    }
}

/// 隐藏 WebView2 控制器并切低内存模式：立即切断 DirectComposition / GPU 帧提交（防 180Hz 后台空烧）
fn park_webview_for_background(webview: Option<&WebView>) {
    if let Some(wv) = webview {
        let _ = wv.set_visible(false);
        set_webview_memory_low(wv, true);
    }
}

/// 调用微软官方 ICoreWebView2_3::TrySuspend 彻底冻结后台 Renderer 与定时器（须在 set_visible(false) 之后调用）
fn try_suspend_webview(webview: Option<&WebView>) {
    if let Some(wv) = webview {
        let _ = wv.set_visible(false);
        set_webview_memory_low(wv, true);
        let core = wv.webview();
        if let Ok(wv3) = core.cast::<ICoreWebView2_3>() {
            let handler = TrySuspendCompletedHandler::create(Box::new(|_, _| Ok(())));
            unsafe {
                let _ = wv3.TrySuspend(&handler);
            }
        }
    }
}

/// 唤起窗口前先恢复 WebView2 进程、恢复正常内存档位并重新开启控制器可见性
fn resume_webview_for_foreground(webview: Option<&WebView>) {
    if let Some(wv) = webview {
        let core = wv.webview();
        if let Ok(wv3) = core.cast::<ICoreWebView2_3>() {
            unsafe {
                let _ = wv3.Resume();
            }
        }
        set_webview_memory_low(wv, false);
        let _ = wv.set_visible(true);
    }
}

fn schedule_delayed_suspend(
    proxy: tao::event_loop::EventLoopProxy<UserEvent>,
    suspend_gen: &mut u64,
    delay_ms: u64,
) {
    *suspend_gen = suspend_gen.wrapping_add(1);
    let target_gen = *suspend_gen;
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(delay_ms));
        let _ = proxy.send_event(UserEvent::SuspendWebView(target_gen));
    });
}

fn show_and_focus_window(
    window: &Window,
    webview: Option<&WebView>,
    suspend_gen: &mut u64,
) {
    *suspend_gen = suspend_gen.wrapping_add(1);
    resume_webview_for_foreground(webview);
    window.set_visible(true);
    window.set_minimized(false);
    // 短暂置顶再取消，绕过 Windows 托盘点击后的前台锁，确保窗口稳稳弹至最前
    window.set_always_on_top(true);
    window.set_always_on_top(false);
    win_util::restore_and_focus_hwnd(window.hwnd());
    window.set_focus();
    notify_webview_tray_state(webview, false);
}

fn hide_window_to_tray(
    window: &Window,
    webview: Option<&WebView>,
    cfg: &mut AppConfig,
    proxy: tao::event_loop::EventLoopProxy<UserEvent>,
    suspend_gen: &mut u64,
) {
    save_window_geometry(window, cfg);
    notify_webview_tray_state(webview, true);
    park_webview_for_background(webview);
    window.set_visible(false);
    // 延迟 220ms 执行 TrySuspend，既确保停轮询脚本执行完毕，又彻底冻结后台 GPU/Renderer
    schedule_delayed_suspend(proxy, suspend_gen, 220);
}

fn save_window_geometry(window: &Window, cfg: &mut AppConfig) {
    if window.is_minimized() || window.is_maximized() {
        return;
    }
    let scale = window.scale_factor().max(1.0);
    let inner = window.inner_size().to_logical::<u32>(scale);
    if inner.width >= MIN_WINDOW_WIDTH && inner.height >= MIN_WINDOW_HEIGHT {
        cfg.window_width = inner.width;
        cfg.window_height = inner.height;
    }
    if let Ok(pos) = window.outer_position() {
        cfg.window_x = Some(pos.x);
        cfg.window_y = Some(pos.y);
    }
    cfg.sanitize();
    let _ = cfg.save();
}

fn main() {
    let cli = CliOptions::parse();

    // --quit：仅向已有实例发送优雅退出消息，供安装包升级/卸载或脚本使用
    if cli.quit_running {
        win_util::broadcast_quit();
        return;
    }

    let mut cfg = AppConfig::load();
    if let Some(server) = cli.server.as_deref() {
        let trimmed = server.trim().trim_end_matches('/');
        if trimmed.starts_with("https://") || trimmed.starts_with("http://") {
            cfg.server_url = trimmed.to_string();
            cfg.sanitize();
            let _ = cfg.save();
        }
    }
    let sys_lang = win_util::system_language_id();
    let mut strings = cfg.language.resolve(sys_lang).strings();

    // 单实例锁：重复启动时自动前置唤醒已有实例并静默退出
    let _instance_guard = match win_util::SingleInstanceGuard::try_acquire() {
        Some(guard) => guard,
        None => {
            win_util::broadcast_wake();
            return;
        }
    };

    // 检测 Edge WebView2 Runtime 是否安装
    if !win_util::is_webview2_runtime_installed() {
        if win_util::ask_ok_cancel(strings.err_webview2_title, strings.err_webview2_body) {
            win_util::open_external(WEBVIEW2_DOWNLOAD_URL);
        }
        return;
    }

    // 同步注册表开机自启动真实状态；若已开启则刷新为当前 exe 路径
    let reg_autostart = win_util::is_autostart_enabled();
    if cfg.launch_at_login != reg_autostart {
        cfg.launch_at_login = reg_autostart;
        let _ = cfg.save();
    } else if reg_autostart {
        let _ = win_util::set_autostart(true);
    }

    if !AppConfig::config_path().exists() {
        let _ = cfg.save();
    }

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();

    let proxy_hotkey = event_loop.create_proxy();
    GlobalHotKeyEvent::set_event_handler(Some(move |event| {
        let _ = proxy_hotkey.send_event(UserEvent::GlobalHotKey(event));
    }));

    let start_visible = !cli.minimized && !cli.smoke_test;
    let is_dark = win_util::is_system_dark_mode();
    win_util::apply_native_menu_theme(is_dark);

    let mut window_builder = WindowBuilder::new()
        .with_title(strings.app_title)
        .with_inner_size(LogicalSize::new(cfg.window_width, cfg.window_height))
        .with_min_inner_size(LogicalSize::new(MIN_WINDOW_WIDTH, MIN_WINDOW_HEIGHT))
        .with_window_icon(Some(load_window_icon()))
        .with_visible(start_visible);

    if let (Some(x), Some(y)) = (cfg.window_x, cfg.window_y) {
        window_builder = window_builder.with_position(PhysicalPosition::new(x, y));
    }

    let window = window_builder
        .build(&event_loop)
        .expect("failed to build main window");

    win_util::apply_titlebar_theme(window.hwnd(), is_dark);

    // 挂载主窗口消息钩子：统一承接系统托盘点击、Explorer 重启恢复、单实例唤醒与退出
    let proxy_hook = event_loop.create_proxy();
    win_util::install_window_hook(window.hwnd(), move |sig| {
        let ev = match sig {
            WindowHookSignal::Wake => UserEvent::WakeFromSecondInstance,
            WindowHookSignal::Quit => UserEvent::QuitRequested,
            WindowHookSignal::TrayLeftClick => UserEvent::TrayLeftClick,
            WindowHookSignal::TrayRightClick => UserEvent::TrayRightClick,
            WindowHookSignal::TaskbarCreated => UserEvent::TaskbarCreated,
        };
        let _ = proxy_hook.send_event(ev);
    });

    // 初始化独立持久化 WebView2 上下文（永久保留 Auth v2 HttpOnly Cookie）
    let data_dir = AppConfig::webview_data_dir();
    let _ = std::fs::create_dir_all(&data_dir);
    let mut web_context = WebContext::new(Some(data_dir));

    let server_for_nav = cfg.server_url.clone();
    let server_for_new_win = cfg.server_url.clone();
    let bg_rgba = if is_dark {
        (9, 9, 11, 255)
    } else {
        (245, 245, 247, 255)
    };

    let webview = WebViewBuilder::new_with_web_context(&mut web_context)
        .with_url(&cfg.server_url)
        .with_background_color(bg_rgba)
        .with_clipboard(true)
        .with_visible(start_visible)
        .with_additional_browser_args("--enable-features=CalculateNativeWinOcclusion")
        .with_navigation_handler(move |uri: String| {
            match decide_navigation(&uri, &server_for_nav) {
                NavigationDecision::AllowInApp => true,
                NavigationDecision::OpenExternalBrowser => {
                    win_util::open_external(&uri);
                    false
                }
                NavigationDecision::Block => false,
            }
        })
        .with_new_window_req_handler(move |uri: String, _features| {
            match decide_navigation(&uri, &server_for_new_win) {
                NavigationDecision::AllowInApp | NavigationDecision::OpenExternalBrowser => {
                    win_util::open_external(&uri);
                }
                NavigationDecision::Block => {}
            }
            NewWindowResponse::Deny
        })
        .build(&window)
        .expect("failed to initialize WebView2");

    // 全局快捷键管理器：默认 hotkey_enabled = false，不注册任何系统热键
    let hotkey_manager = GlobalHotKeyManager::new().ok();
    let mut active_hotkey = None;
    if cfg.hotkey_enabled {
        if let Some(mgr) = hotkey_manager.as_ref() {
            let hk = cfg.hotkey_preset.to_hotkey();
            if mgr.register(hk).is_ok() {
                active_hotkey = Some(hk);
            } else {
                cfg.hotkey_enabled = false;
                let _ = cfg.save();
            }
        }
    }

    // 注册纯原生 Windows 系统托盘图标；若开机抢跑时任务栏尚未就绪则自动退避补注册，绝不崩溃
    let initial_tooltip = strings.format_tooltip(cfg.hotkey_enabled, cfg.hotkey_preset.label());
    let tray_icon = NativeTray::new(window.hwnd(), &initial_tooltip);
    if !tray_icon.is_registered() && !cli.smoke_test {
        let proxy_retry = event_loop.create_proxy();
        std::thread::spawn(move || {
            for delay_ms in [500u64, 1500, 3500, 7000] {
                std::thread::sleep(Duration::from_millis(delay_ms));
                if proxy_retry.send_event(UserEvent::RetryTrayRegister).is_err() {
                    break;
                }
            }
        });
    }

    if cli.smoke_test {
        let proxy_smoke = event_loop.create_proxy();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(1200));
            let _ = proxy_smoke.send_event(UserEvent::QuitRequested);
        });
    }

    let mut is_visible = start_visible;
    let mut was_minimized = false;
    let mut window_focused = start_visible;
    let mut last_unfocused_at: Option<Instant> = None;
    let mut tray_holder = Some(tray_icon);
    let mut webview_holder = Some(webview);
    let mut last_tray_toggle: Option<Instant> = None;
    let mut suspend_gen: u64 = 0;
    let suspend_proxy = event_loop.create_proxy();

    if !start_visible {
        notify_webview_tray_state(webview_holder.as_ref(), true);
        park_webview_for_background(webview_holder.as_ref());
        // 开机静默进托盘：等待 1.8s 完成基础初始化后立即 TrySuspend，确保开机零后台 GPU/CPU 占用
        if !cli.smoke_test {
            schedule_delayed_suspend(suspend_proxy.clone(), &mut suspend_gen, 1800);
        }
    }

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;

        match event {
            // 监听窗口最小化/还原：最小化到任务栏时同样关闭 WebView2 可见性并休眠，还原时瞬时唤醒
            Event::WindowEvent {
                event: WindowEvent::Resized(_),
                ..
            } => {
                let now_min = window.is_minimized();
                if now_min != was_minimized {
                    was_minimized = now_min;
                    if now_min {
                        notify_webview_tray_state(webview_holder.as_ref(), true);
                        park_webview_for_background(webview_holder.as_ref());
                        schedule_delayed_suspend(suspend_proxy.clone(), &mut suspend_gen, 220);
                    } else if is_visible {
                        suspend_gen = suspend_gen.wrapping_add(1);
                        resume_webview_for_foreground(webview_holder.as_ref());
                        notify_webview_tray_state(webview_holder.as_ref(), false);
                    }
                }
            }

            // 追踪主窗口聚焦状态，区分“窗口在前台点击托盘”与“窗口被遮挡点击托盘”
            Event::WindowEvent {
                event: WindowEvent::Focused(focused),
                ..
            } => {
                window_focused = focused;
                if focused {
                    last_unfocused_at = None;
                } else {
                    last_unfocused_at = Some(Instant::now());
                }
            }

            // 关闭窗口按钮 ×：不退出进程，保存几何、隐藏到系统托盘并彻底休眠 WebView2
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                hide_window_to_tray(
                    &window,
                    webview_holder.as_ref(),
                    &mut cfg,
                    suspend_proxy.clone(),
                    &mut suspend_gen,
                );
                is_visible = false;
                window_focused = false;
            }

            // 跟随 Windows 系统深浅色切换，实时同步原生窗口标题栏与深色托盘菜单
            Event::WindowEvent {
                event: WindowEvent::ThemeChanged(theme),
                ..
            } => {
                let dark = matches!(theme, Theme::Dark);
                win_util::apply_titlebar_theme(window.hwnd(), dark);
                win_util::apply_native_menu_theme(dark);
            }

            // Explorer 任务栏重启后自动恢复托盘图标
            Event::UserEvent(UserEvent::TaskbarCreated) => {
                if let Some(tray) = tray_holder.as_mut() {
                    let tip = strings.format_tooltip(cfg.hotkey_enabled, cfg.hotkey_preset.label());
                    tray.re_register(&tip);
                }
            }

            // 开机自启早于任务栏就绪时的延迟补注册
            Event::UserEvent(UserEvent::RetryTrayRegister) => {
                if let Some(tray) = tray_holder.as_mut() {
                    if !tray.is_registered() {
                        let tip =
                            strings.format_tooltip(cfg.hotkey_enabled, cfg.hotkey_preset.label());
                        let _ = tray.ensure_registered(&tip);
                    }
                }
            }

            // 延迟挂起回调：仅当窗口仍隐藏或最小化且世代号未过期时真正执行 TrySuspend
            Event::UserEvent(UserEvent::SuspendWebView(ev_gen)) => {
                if should_commit_webview_suspend(ev_gen, suspend_gen, is_visible, window.is_minimized()) {
                    try_suspend_webview(webview_holder.as_ref());
                }
            }

            // 单实例二次启动：前置唤醒主窗口并立即同步
            Event::UserEvent(UserEvent::WakeFromSecondInstance) => {
                show_and_focus_window(&window, webview_holder.as_ref(), &mut suspend_gen);
                is_visible = true;
                was_minimized = false;
                window_focused = true;
                last_unfocused_at = None;
            }

            // 收到优雅退出指令
            Event::UserEvent(UserEvent::QuitRequested) => {
                save_window_geometry(&window, &mut cfg);
                if let (Some(mgr), Some(hk)) = (hotkey_manager.as_ref(), active_hotkey.take()) {
                    let _ = mgr.unregister(hk);
                }
                let _ = tray_holder.take();
                let _ = webview_holder.take();
                *control_flow = ControlFlow::Exit;
            }

            // 左键单击托盘图标：被遮挡时一键置顶前置，仅当前前台再点才隐藏（260ms 防抖兼容双击习惯）
            Event::UserEvent(UserEvent::TrayLeftClick) => {
                let now = Instant::now();
                if last_tray_toggle
                    .is_some_and(|prev| now.duration_since(prev) < Duration::from_millis(260))
                {
                    return;
                }
                last_tray_toggle = Some(now);

                let unfocused_elapsed = last_unfocused_at.map(|t| t.elapsed());
                if should_hide_on_tray_click(
                    is_visible,
                    window.is_minimized(),
                    window_focused,
                    unfocused_elapsed,
                ) {
                    hide_window_to_tray(
                        &window,
                        webview_holder.as_ref(),
                        &mut cfg,
                        suspend_proxy.clone(),
                        &mut suspend_gen,
                    );
                    is_visible = false;
                    window_focused = false;
                } else {
                    show_and_focus_window(&window, webview_holder.as_ref(), &mut suspend_gen);
                    is_visible = true;
                    was_minimized = false;
                    window_focused = true;
                    last_unfocused_at = None;
                }
            }

            // 全局快捷键（仅在用户手动启用后生效）
            Event::UserEvent(UserEvent::GlobalHotKey(hk_event)) => {
                if hk_event.state == HotKeyState::Pressed
                    && active_hotkey.is_some_and(|hk| hk.id() == hk_event.id)
                {
                    if is_visible && !window.is_minimized() && window.is_focused() {
                        hide_window_to_tray(
                            &window,
                            webview_holder.as_ref(),
                            &mut cfg,
                            suspend_proxy.clone(),
                            &mut suspend_gen,
                        );
                        is_visible = false;
                        window_focused = false;
                    } else {
                        show_and_focus_window(&window, webview_holder.as_ref(), &mut suspend_gen);
                        is_visible = true;
                        was_minimized = false;
                        window_focused = true;
                        last_unfocused_at = None;
                    }
                }
            }

            // 右键托盘图标：弹出原生菜单并直接执行用户点选动作
            Event::UserEvent(UserEvent::TrayRightClick) => {
                let cmd = tray_holder
                    .as_ref()
                    .map(|t| t.show_context_menu(&cfg, strings, is_visible))
                    .unwrap_or(0);

                match cmd {
                    CMD_TOGGLE_VISIBILITY => {
                        if is_visible && !window.is_minimized() {
                            hide_window_to_tray(
                                &window,
                                webview_holder.as_ref(),
                                &mut cfg,
                                suspend_proxy.clone(),
                                &mut suspend_gen,
                            );
                            is_visible = false;
                            window_focused = false;
                        } else {
                            show_and_focus_window(&window, webview_holder.as_ref(), &mut suspend_gen);
                            is_visible = true;
                            was_minimized = false;
                            window_focused = true;
                            last_unfocused_at = None;
                        }
                    }

                    CMD_RELOAD => {
                        show_and_focus_window(&window, webview_holder.as_ref(), &mut suspend_gen);
                        if let Some(wv) = webview_holder.as_ref() {
                            let _ = wv.load_url(&cfg.server_url);
                        }
                        is_visible = true;
                        was_minimized = false;
                        window_focused = true;
                        last_unfocused_at = None;
                    }

                    CMD_HOTKEY_TOGGLE => {
                        let want_enable = !cfg.hotkey_enabled;
                        if want_enable {
                            let hk = cfg.hotkey_preset.to_hotkey();
                            let ok = hotkey_manager
                                .as_ref()
                                .is_some_and(|mgr| mgr.register(hk).is_ok());
                            if ok {
                                active_hotkey = Some(hk);
                                cfg.hotkey_enabled = true;
                                let _ = cfg.save();
                            } else {
                                cfg.hotkey_enabled = false;
                                win_util::show_alert(
                                    strings.err_hotkey_title,
                                    &strings.format_hotkey_conflict(cfg.hotkey_preset.label()),
                                    false,
                                );
                            }
                        } else {
                            if let (Some(mgr), Some(hk)) =
                                (hotkey_manager.as_ref(), active_hotkey.take())
                            {
                                let _ = mgr.unregister(hk);
                            }
                            cfg.hotkey_enabled = false;
                            let _ = cfg.save();
                        }
                        if let Some(tray) = tray_holder.as_ref() {
                            let tip = strings
                                .format_tooltip(cfg.hotkey_enabled, cfg.hotkey_preset.label());
                            tray.update_tooltip(&tip);
                        }
                    }

                    CMD_HOTKEY_ALT_Q | CMD_HOTKEY_CTRL_ALT_V | CMD_HOTKEY_ALT_SHIFT_SPACE => {
                        let new_preset = match cmd {
                            CMD_HOTKEY_CTRL_ALT_V => HotkeyPreset::CtrlAltV,
                            CMD_HOTKEY_ALT_SHIFT_SPACE => HotkeyPreset::AltShiftSpace,
                            _ => HotkeyPreset::AltQ,
                        };
                        if new_preset != cfg.hotkey_preset {
                            if cfg.hotkey_enabled {
                                let old_preset = cfg.hotkey_preset;
                                if let Some(mgr) = hotkey_manager.as_ref() {
                                    if let Some(old_hk) = active_hotkey.take() {
                                        let _ = mgr.unregister(old_hk);
                                    }
                                    let new_hk = new_preset.to_hotkey();
                                    if mgr.register(new_hk).is_ok() {
                                        active_hotkey = Some(new_hk);
                                        cfg.hotkey_preset = new_preset;
                                        let _ = cfg.save();
                                    } else {
                                        let rollback = old_preset.to_hotkey();
                                        if mgr.register(rollback).is_ok() {
                                            active_hotkey = Some(rollback);
                                        } else {
                                            cfg.hotkey_enabled = false;
                                            let _ = cfg.save();
                                        }
                                        win_util::show_alert(
                                            strings.err_hotkey_title,
                                            &strings.format_hotkey_conflict(new_preset.label()),
                                            false,
                                        );
                                    }
                                }
                            } else {
                                // 关闭状态下仅更新预设，不自动开启热键
                                cfg.hotkey_preset = new_preset;
                                let _ = cfg.save();
                            }
                            if let Some(tray) = tray_holder.as_ref() {
                                let tip = strings
                                    .format_tooltip(cfg.hotkey_enabled, cfg.hotkey_preset.label());
                                tray.update_tooltip(&tip);
                            }
                        }
                    }

                    CMD_AUTOSTART_TOGGLE => {
                        let want_enable = !cfg.launch_at_login;
                        match win_util::set_autostart(want_enable) {
                            Ok(()) => {
                                cfg.launch_at_login = want_enable;
                                let _ = cfg.save();
                            }
                            Err(_) => {
                                win_util::show_alert(
                                    strings.err_autostart_title,
                                    strings.err_autostart_body,
                                    true,
                                );
                            }
                        }
                    }

                    CMD_LANG_AUTO | CMD_LANG_ZH | CMD_LANG_EN => {
                        let next_lang = match cmd {
                            CMD_LANG_ZH => LanguagePreference::Zh,
                            CMD_LANG_EN => LanguagePreference::En,
                            _ => LanguagePreference::Auto,
                        };
                        if cfg.language != next_lang {
                            cfg.language = next_lang;
                            let _ = cfg.save();
                            strings = cfg.language.resolve(sys_lang).strings();
                            if let Some(tray) = tray_holder.as_ref() {
                                let tip = strings
                                    .format_tooltip(cfg.hotkey_enabled, cfg.hotkey_preset.label());
                                tray.update_tooltip(&tip);
                            }
                        }
                    }

                    CMD_OPEN_BROWSER => {
                        win_util::open_external(&cfg.server_url);
                    }

                    CMD_OPEN_DATA_DIR => {
                        let dir = AppConfig::config_dir();
                        let _ = std::fs::create_dir_all(&dir);
                        win_util::open_external(&dir.to_string_lossy());
                    }

                    CMD_QUIT => {
                        save_window_geometry(&window, &mut cfg);
                        if let (Some(mgr), Some(hk)) =
                            (hotkey_manager.as_ref(), active_hotkey.take())
                        {
                            let _ = mgr.unregister(hk);
                        }
                        let _ = tray_holder.take();
                        let _ = webview_holder.take();
                        *control_flow = ControlFlow::Exit;
                    }

                    _ => {}
                }
            }

            _ => {}
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tray_click_shows_when_occluded_and_hides_only_when_foreground() {
        // 隐藏或最小化 → 显示
        assert!(!should_hide_on_tray_click(false, false, false, None));
        assert!(!should_hide_on_tray_click(true, true, false, None));
        // 可见但已被别的窗口遮挡超过 320ms → 置顶显示，不隐藏
        assert!(!should_hide_on_tray_click(
            true,
            false,
            false,
            Some(Duration::from_millis(900))
        ));
        // 正在最前台，或刚因点击托盘任务栏而在 320ms 内失焦 → 隐藏到托盘
        assert!(should_hide_on_tray_click(true, false, true, None));
        assert!(should_hide_on_tray_click(
            true,
            false,
            false,
            Some(Duration::from_millis(80))
        ));
    }

    #[test]
    fn delayed_suspend_respects_generation_and_visibility() {
        // 隐藏到托盘且世代号一致 → 应执行 TrySuspend
        assert!(should_commit_webview_suspend(5, 5, false, false));
        // 最小化到任务栏且世代号一致 → 应执行 TrySuspend
        assert!(should_commit_webview_suspend(5, 5, true, true));
        // 世代号已被再次唤起覆盖 → 禁止误挂起
        assert!(!should_commit_webview_suspend(4, 5, false, false));
        // 窗口正处前台可见且未最小化 → 禁止挂起
        assert!(!should_commit_webview_suspend(5, 5, true, false));
    }

    #[test]
    fn cli_parses_server_override_and_flags() {
        let opts = CliOptions::parse_from(
            ["--minimized", "--server", "https://relay.example.com/"]
                .into_iter()
                .map(String::from),
        );
        assert!(opts.minimized);
        assert_eq!(opts.server.as_deref(), Some("https://relay.example.com/"));

        let opts_eq = CliOptions::parse_from(
            ["--server=https://relay.example.com", "--quit"]
                .into_iter()
                .map(String::from),
        );
        assert!(opts_eq.quit_running);
        assert_eq!(opts_eq.server.as_deref(), Some("https://relay.example.com"));
    }
}

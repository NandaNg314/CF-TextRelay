use std::ffi::c_void;
use std::path::Path;
use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicIsize, AtomicU32, Ordering};
use std::sync::OnceLock;

use windows_sys::Win32::Foundation::{
    CloseHandle, GetLastError, ERROR_ALREADY_EXISTS, ERROR_SUCCESS, HANDLE, HWND, LPARAM, LRESULT,
    WPARAM,
};
use windows_sys::Win32::Globalization::GetUserDefaultUILanguage;
use windows_sys::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_USE_IMMERSIVE_DARK_MODE};
use windows_sys::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows_sys::Win32::System::Registry::{
    RegCloseKey, RegCreateKeyExW, RegDeleteValueW, RegOpenKeyExW, RegQueryValueExW,
    RegSetValueExW, HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, KEY_WRITE, REG_DWORD,
    REG_OPTION_NON_VOLATILE, REG_SZ,
};
use windows_sys::Win32::System::Threading::CreateMutexW;
use windows_sys::Win32::UI::Shell::ShellExecuteW;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CallWindowProcW, IsIconic, MessageBoxW, PostMessageW, RegisterWindowMessageW,
    SetForegroundWindow, SetWindowLongPtrW, ShowWindow, GWLP_WNDPROC, HWND_BROADCAST, IDOK,
    MB_ICONERROR, MB_ICONWARNING, MB_OK, MB_OKCANCEL, SW_RESTORE, SW_SHOW, SW_SHOWNORMAL,
    WM_CONTEXTMENU, WM_LBUTTONUP, WM_RBUTTONUP, WNDPROC,
};

use crate::tray::WM_TRAY_CALLBACK;

const MUTEX_NAME: &str = "Local\\CFTextRelay_SingleInstance_Mutex_v1";
const WAKE_MSG_NAME: &str = "CFTextRelay_WakeUp_Msg_v1";
const QUIT_MSG_NAME: &str = "CFTextRelay_Quit_Msg_v1";
const TASKBAR_CREATED_MSG_NAME: &str = "TaskbarCreated";
const RUN_SUBKEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
const RUN_VALUE_NAME: &str = "CFTextRelay";
const PERSONALIZE_SUBKEY: &str =
    "Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize";

pub fn to_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

/// 单实例互斥锁守卫，释放时关闭句柄
pub struct SingleInstanceGuard {
    handle: HANDLE,
}

impl SingleInstanceGuard {
    pub fn try_acquire() -> Option<Self> {
        let wide = to_wide(MUTEX_NAME);
        unsafe {
            let handle = CreateMutexW(null(), 0, wide.as_ptr());
            if handle.is_null() {
                return None;
            }
            if GetLastError() == ERROR_ALREADY_EXISTS {
                CloseHandle(handle);
                return None;
            }
            Some(Self { handle })
        }
    }
}

impl Drop for SingleInstanceGuard {
    fn drop(&mut self) {
        if !self.handle.is_null() {
            unsafe {
                CloseHandle(self.handle);
            }
        }
    }
}

pub fn wake_message_id() -> u32 {
    static ID: AtomicU32 = AtomicU32::new(0);
    let cached = ID.load(Ordering::Relaxed);
    if cached != 0 {
        return cached;
    }
    let wide = to_wide(WAKE_MSG_NAME);
    let id = unsafe { RegisterWindowMessageW(wide.as_ptr()) };
    ID.store(id, Ordering::Relaxed);
    id
}

pub fn quit_message_id() -> u32 {
    static ID: AtomicU32 = AtomicU32::new(0);
    let cached = ID.load(Ordering::Relaxed);
    if cached != 0 {
        return cached;
    }
    let wide = to_wide(QUIT_MSG_NAME);
    let id = unsafe { RegisterWindowMessageW(wide.as_ptr()) };
    ID.store(id, Ordering::Relaxed);
    id
}

/// 向正在运行的旧实例发送前置唤醒消息
pub fn broadcast_wake() {
    let msg = wake_message_id();
    if msg != 0 {
        unsafe {
            PostMessageW(HWND_BROADCAST, msg, 0, 0);
        }
    }
}

/// 向正在运行的旧实例发送优雅退出消息
pub fn broadcast_quit() {
    let msg = quit_message_id();
    if msg != 0 {
        unsafe {
            PostMessageW(HWND_BROADCAST, msg, 0, 0);
        }
    }
}

pub fn taskbar_created_message_id() -> u32 {
    static ID: AtomicU32 = AtomicU32::new(0);
    let cached = ID.load(Ordering::Relaxed);
    if cached != 0 {
        return cached;
    }
    let wide = to_wide(TASKBAR_CREATED_MSG_NAME);
    let id = unsafe { RegisterWindowMessageW(wide.as_ptr()) };
    ID.store(id, Ordering::Relaxed);
    id
}

/// 窗口子类化转发给主事件循环的系统级事件
#[derive(Debug, Clone, Copy)]
pub enum WindowHookSignal {
    Wake,
    Quit,
    TrayLeftClick,
    TrayRightClick,
    TaskbarCreated,
}

type HookCallback = Box<dyn Fn(WindowHookSignal) + Send + Sync + 'static>;

static ORIG_WNDPROC: AtomicIsize = AtomicIsize::new(0);
static HOOK_CB: OnceLock<HookCallback> = OnceLock::new();

unsafe extern "system" fn ipc_wnd_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    if msg == WM_TRAY_CALLBACK {
        let mouse_msg = (lparam as u32) & 0xFFFF;
        if mouse_msg == WM_LBUTTONUP {
            if let Some(cb) = HOOK_CB.get() {
                cb(WindowHookSignal::TrayLeftClick);
            }
            return 0;
        }
        if mouse_msg == WM_RBUTTONUP || mouse_msg == WM_CONTEXTMENU {
            if let Some(cb) = HOOK_CB.get() {
                cb(WindowHookSignal::TrayRightClick);
            }
            return 0;
        }
        return 0;
    }

    let wake_id = wake_message_id();
    if wake_id != 0 && msg == wake_id {
        if let Some(cb) = HOOK_CB.get() {
            cb(WindowHookSignal::Wake);
        }
        return 0;
    }
    let quit_id = quit_message_id();
    if quit_id != 0 && msg == quit_id {
        if let Some(cb) = HOOK_CB.get() {
            cb(WindowHookSignal::Quit);
        }
        return 0;
    }
    let tb_id = taskbar_created_message_id();
    if tb_id != 0 && msg == tb_id {
        if let Some(cb) = HOOK_CB.get() {
            cb(WindowHookSignal::TaskbarCreated);
        }
    }

    let orig = ORIG_WNDPROC.load(Ordering::Relaxed);
    if orig != 0 {
        let proc_fn: WNDPROC = std::mem::transmute(orig);
        CallWindowProcW(proc_fn, hwnd, msg, wparam, lparam)
    } else {
        0
    }
}

/// 子类化主窗口，统一接收系统托盘回调、Explorer 重建、单实例唤醒与优雅退出消息
pub fn install_window_hook<F>(hwnd: isize, on_signal: F)
where
    F: Fn(WindowHookSignal) + Send + Sync + 'static,
{
    let _ = wake_message_id();
    let _ = quit_message_id();
    let _ = taskbar_created_message_id();
    let _ = HOOK_CB.set(Box::new(on_signal));

    unsafe {
        let prev = SetWindowLongPtrW(
            hwnd as HWND,
            GWLP_WNDPROC,
            ipc_wnd_proc as *const () as isize,
        );
        ORIG_WNDPROC.store(prev, Ordering::Relaxed);
    }
}

/// 获取当前用户默认 Windows 语言 ID
pub fn system_language_id() -> u16 {
    unsafe { GetUserDefaultUILanguage() }
}

/// 读取 Windows 系统当前是否处于应用深色模式
pub fn is_system_dark_mode() -> bool {
    let subkey = to_wide(PERSONALIZE_SUBKEY);
    let value = to_wide("AppsUseLightTheme");
    unsafe {
        let mut hkey: HKEY = null_mut();
        if RegOpenKeyExW(HKEY_CURRENT_USER, subkey.as_ptr(), 0, KEY_READ, &mut hkey) != ERROR_SUCCESS
        {
            return false;
        }
        let mut data: u32 = 1;
        let mut data_len: u32 = std::mem::size_of::<u32>() as u32;
        let mut reg_type: u32 = 0;
        let rc = RegQueryValueExW(
            hkey,
            value.as_ptr(),
            null_mut(),
            &mut reg_type,
            (&mut data as *mut u32).cast::<u8>(),
            &mut data_len,
        );
        RegCloseKey(hkey);
        rc == ERROR_SUCCESS && reg_type == REG_DWORD && data == 0
    }
}

/// 同步 Windows 10/11 原生窗口标题栏的深浅色主题
pub fn apply_titlebar_theme(hwnd: isize, dark: bool) {
    let flag: i32 = if dark { 1 } else { 0 };
    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd as HWND,
            DWMWA_USE_IMMERSIVE_DARK_MODE as u32,
            (&flag as *const i32).cast::<c_void>(),
            std::mem::size_of::<i32>() as u32,
        );
    }
}

/// 启用并刷新 Windows 10 1903+ / Windows 11 原生 Win32 弹出菜单深浅色主题
/// 通过 uxtheme.dll 序数 #135 (SetPreferredAppMode) 与 #136 (FlushMenuThemes) 动态加载，不兼容系统安全忽略
pub fn apply_native_menu_theme(dark: bool) {
    let dll = to_wide("uxtheme.dll");
    unsafe {
        let hmod = LoadLibraryW(dll.as_ptr());
        if hmod.is_null() {
            return;
        }
        // PreferredAppMode: 1 = AllowDark, 2 = ForceDark, 3 = ForceLight
        if let Some(raw_set) = GetProcAddress(hmod, 135usize as *const u8) {
            let set_mode: unsafe extern "system" fn(i32) -> i32 = std::mem::transmute(raw_set);
            set_mode(if dark { 2 } else { 3 });
        }
        if let Some(raw_flush) = GetProcAddress(hmod, 136usize as *const u8) {
            let flush: unsafe extern "system" fn() = std::mem::transmute(raw_flush);
            flush();
        }
    }
}

/// 恢复并尝试前置激活主窗口
pub fn restore_and_focus_hwnd(hwnd: isize) {
    let raw = hwnd as HWND;
    unsafe {
        if IsIconic(raw) != 0 {
            ShowWindow(raw, SW_RESTORE);
        } else {
            ShowWindow(raw, SW_SHOW);
        }
        SetForegroundWindow(raw);
    }
}

/// 检测系统是否已安装 Microsoft Edge WebView2 Runtime
pub fn is_webview2_runtime_installed() -> bool {
    const WEBVIEW2_GUID: &str = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
    let candidates: [(HKEY, String); 4] = [
        (
            HKEY_LOCAL_MACHINE,
            format!("SOFTWARE\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\{WEBVIEW2_GUID}"),
        ),
        (
            HKEY_LOCAL_MACHINE,
            format!("SOFTWARE\\Microsoft\\EdgeUpdate\\Clients\\{WEBVIEW2_GUID}"),
        ),
        (
            HKEY_CURRENT_USER,
            format!("Software\\Microsoft\\EdgeUpdate\\Clients\\{WEBVIEW2_GUID}"),
        ),
        (
            HKEY_CURRENT_USER,
            format!("Software\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\{WEBVIEW2_GUID}"),
        ),
    ];

    let pv_name = to_wide("pv");
    for (root, subkey) in candidates {
        let subkey_w = to_wide(&subkey);
        unsafe {
            let mut hkey: HKEY = null_mut();
            if RegOpenKeyExW(root, subkey_w.as_ptr(), 0, KEY_READ, &mut hkey) != ERROR_SUCCESS {
                continue;
            }
            let mut buf = [0u16; 128];
            let mut byte_len = (buf.len() * std::mem::size_of::<u16>()) as u32;
            let mut reg_type: u32 = 0;
            let rc = RegQueryValueExW(
                hkey,
                pv_name.as_ptr(),
                null_mut(),
                &mut reg_type,
                buf.as_mut_ptr().cast::<u8>(),
                &mut byte_len,
            );
            RegCloseKey(hkey);
            if rc == ERROR_SUCCESS && reg_type == REG_SZ && byte_len > 2 {
                let u16_len = (byte_len as usize / 2).saturating_sub(1);
                let version = String::from_utf16_lossy(&buf[..u16_len]);
                let trimmed = version.trim_end_matches('\0').trim();
                if !trimmed.is_empty() && trimmed != "0.0.0.0" {
                    return true;
                }
            }
        }
    }
    false
}

/// 读取当前用户开机自启动注册表项是否已启用
pub fn is_autostart_enabled() -> bool {
    let subkey = to_wide(RUN_SUBKEY);
    let name = to_wide(RUN_VALUE_NAME);
    unsafe {
        let mut hkey: HKEY = null_mut();
        if RegOpenKeyExW(HKEY_CURRENT_USER, subkey.as_ptr(), 0, KEY_READ, &mut hkey) != ERROR_SUCCESS
        {
            return false;
        }
        let mut reg_type: u32 = 0;
        let mut byte_len: u32 = 0;
        let rc = RegQueryValueExW(
            hkey,
            name.as_ptr(),
            null_mut(),
            &mut reg_type,
            null_mut(),
            &mut byte_len,
        );
        RegCloseKey(hkey);
        rc == ERROR_SUCCESS && reg_type == REG_SZ && byte_len > 2
    }
}

/// 构造带 --minimized 参数的自启动命令行
pub fn format_autostart_command(exe_path: &Path) -> String {
    format!("\"{}\" --minimized", exe_path.display())
}

/// 开启或关闭当前用户开机自启动（写入 HKCU\...\Run，免管理员权限）
pub fn set_autostart(enabled: bool) -> Result<(), String> {
    let subkey = to_wide(RUN_SUBKEY);
    let name = to_wide(RUN_VALUE_NAME);
    unsafe {
        let mut hkey: HKEY = null_mut();
        let rc = RegCreateKeyExW(
            HKEY_CURRENT_USER,
            subkey.as_ptr(),
            0,
            null(),
            REG_OPTION_NON_VOLATILE,
            KEY_WRITE,
            null(),
            &mut hkey,
            null_mut(),
        );
        if rc != ERROR_SUCCESS {
            return Err(format!("RegCreateKeyExW failed with code {rc}"));
        }

        let op_result = if enabled {
            let exe = std::env::current_exe()
                .map_err(|e| format!("current_exe failed: {e}"))?;
            let cmd = format_autostart_command(&exe);
            let cmd_w = to_wide(&cmd);
            let byte_len = (cmd_w.len() * std::mem::size_of::<u16>()) as u32;
            let set_rc = RegSetValueExW(
                hkey,
                name.as_ptr(),
                0,
                REG_SZ,
                cmd_w.as_ptr().cast::<u8>(),
                byte_len,
            );
            if set_rc == ERROR_SUCCESS {
                Ok(())
            } else {
                Err(format!("RegSetValueExW failed with code {set_rc}"))
            }
        } else {
            let del_rc = RegDeleteValueW(hkey, name.as_ptr());
            // 键值本就不存在也视为已关闭成功
            if del_rc == ERROR_SUCCESS || del_rc == 2 {
                Ok(())
            } else {
                Err(format!("RegDeleteValueW failed with code {del_rc}"))
            }
        };

        RegCloseKey(hkey);
        op_result
    }
}

/// 调用 Windows Shell 打开外部网址或本地目录
pub fn open_external(target: &str) {
    let verb = to_wide("open");
    let file = to_wide(target);
    unsafe {
        ShellExecuteW(
            null_mut(),
            verb.as_ptr(),
            file.as_ptr(),
            null(),
            null(),
            SW_SHOWNORMAL,
        );
    }
}

pub fn show_alert(title: &str, body: &str, is_error: bool) {
    let title_w = to_wide(title);
    let body_w = to_wide(body);
    let flags = MB_OK | if is_error { MB_ICONERROR } else { MB_ICONWARNING };
    unsafe {
        MessageBoxW(null_mut(), body_w.as_ptr(), title_w.as_ptr(), flags);
    }
}

pub fn ask_ok_cancel(title: &str, body: &str) -> bool {
    let title_w = to_wide(title);
    let body_w = to_wide(body);
    unsafe {
        MessageBoxW(
            null_mut(),
            body_w.as_ptr(),
            title_w.as_ptr(),
            MB_OKCANCEL | MB_ICONWARNING,
        ) == IDOK
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn autostart_command_quotes_path_with_minimized_flag() {
        let p = Path::new(r"C:\Program Files\CF-TextRelay\CF-TextRelay.exe");
        assert_eq!(
            format_autostart_command(p),
            r#""C:\Program Files\CF-TextRelay\CF-TextRelay.exe" --minimized"#
        );
    }

    #[test]
    fn native_menu_theme_does_not_crash() {
        // 实机调用 uxtheme.dll #135/#136 验证函数签名与调用约定无崩溃
        apply_native_menu_theme(true);
        apply_native_menu_theme(false);
        apply_native_menu_theme(is_system_dark_mode());
    }
}

use std::ptr::{null, null_mut};

use windows_sys::Win32::Foundation::{HWND, POINT};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::Shell::{
    Shell_NotifyIconW, NIF_ICON, NIF_MESSAGE, NIF_TIP, NIM_ADD, NIM_DELETE, NIM_MODIFY,
    NOTIFYICONDATAW,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    AppendMenuW, CreatePopupMenu, DestroyIcon, DestroyMenu, GetCursorPos, GetSystemMetrics,
    LoadIconW, LoadImageW, PostMessageW, SetForegroundWindow, TrackPopupMenuEx, HICON, HMENU,
    IDI_APPLICATION, IMAGE_ICON, LR_DEFAULTCOLOR, MF_CHECKED, MF_POPUP, MF_SEPARATOR, MF_STRING,
    MF_UNCHECKED, SM_CXSMICON, SM_CYSMICON, TPM_BOTTOMALIGN, TPM_LEFTALIGN, TPM_NONOTIFY,
    TPM_RETURNCMD, TPM_RIGHTBUTTON, WM_APP, WM_NULL,
};

use crate::config::AppConfig;
use crate::hotkey::HotkeyPreset;
use crate::i18n::{LanguagePreference, Strings};
use crate::win_util::to_wide;

/// 自定义系统托盘回调消息号
pub const WM_TRAY_CALLBACK: u32 = WM_APP + 101;
const TRAY_UID: u32 = 1;

// 原生右键菜单命令 ID（稳定枚举值，与文案隔离）
pub const CMD_TOGGLE_VISIBILITY: u32 = 1001;
pub const CMD_RELOAD: u32 = 1002;
pub const CMD_HOTKEY_TOGGLE: u32 = 1003;
pub const CMD_HOTKEY_ALT_Q: u32 = 1011;
pub const CMD_HOTKEY_CTRL_ALT_V: u32 = 1012;
pub const CMD_HOTKEY_ALT_SHIFT_SPACE: u32 = 1013;
pub const CMD_AUTOSTART_TOGGLE: u32 = 1020;
pub const CMD_LANG_AUTO: u32 = 1030;
pub const CMD_LANG_ZH: u32 = 1031;
pub const CMD_LANG_EN: u32 = 1032;
pub const CMD_OPEN_BROWSER: u32 = 1040;
pub const CMD_OPEN_DATA_DIR: u32 = 1041;
pub const CMD_QUIT: u32 = 1099;

/// 纯原生 Win32 系统托盘管理器（严格设置 NOTIFYICONDATAW.cbSize，兼容 Windows 10/11）
pub struct NativeTray {
    hwnd: HWND,
    hicon: HICON,
    owns_icon: bool,
    added: bool,
}

impl NativeTray {
    /// 创建原生托盘对象并尝试注册；若 Explorer 任务栏尚未就绪（如开机抢跑），不崩溃而等待重试或 TaskbarCreated
    pub fn new(hwnd: isize, initial_tooltip: &str) -> Self {
        let raw_hwnd = hwnd as HWND;
        let (hicon, owns_icon) = load_tray_hicon();

        let mut tray = Self {
            hwnd: raw_hwnd,
            hicon,
            owns_icon,
            added: false,
        };
        let _ = tray.add(initial_tooltip);
        tray
    }

    pub fn is_registered(&self) -> bool {
        self.added
    }

    pub fn ensure_registered(&mut self, tooltip: &str) -> bool {
        if self.added {
            return true;
        }
        self.add(tooltip).is_ok()
    }

    pub fn add(&mut self, tooltip: &str) -> Result<(), String> {
        let mut nid = self.base_nid(NIF_MESSAGE | NIF_ICON | NIF_TIP);
        nid.uCallbackMessage = WM_TRAY_CALLBACK;
        nid.hIcon = self.hicon;
        fill_tip(&mut nid.szTip, tooltip);

        let ok = unsafe { Shell_NotifyIconW(NIM_ADD, &nid) != 0 };
        if ok {
            self.added = true;
            Ok(())
        } else {
            Err(format!(
                "Shell_NotifyIconW(NIM_ADD) failed: {}",
                std::io::Error::last_os_error()
            ))
        }
    }

    /// Explorer 重启收到 TaskbarCreated 后重新注册托盘图标
    pub fn re_register(&mut self, tooltip: &str) {
        let _ = self.add(tooltip);
    }

    pub fn update_tooltip(&self, tooltip: &str) {
        if !self.added {
            return;
        }
        let mut nid = self.base_nid(NIF_TIP);
        fill_tip(&mut nid.szTip, tooltip);
        unsafe {
            let _ = Shell_NotifyIconW(NIM_MODIFY, &nid);
        }
    }

    pub fn remove(&mut self) {
        if !self.added {
            return;
        }
        let nid = self.base_nid(0);
        unsafe {
            let _ = Shell_NotifyIconW(NIM_DELETE, &nid);
        }
        self.added = false;
    }

    /// 在当前鼠标位置弹出原生右键菜单，并同步返回用户点选的命令 ID（取消则返回 0）
    pub fn show_context_menu(&self, cfg: &AppConfig, s: &Strings, is_visible: bool) -> u32 {
        unsafe {
            let hmenu = CreatePopupMenu();
            if hmenu.is_null() {
                return 0;
            }

            let toggle_text = if is_visible {
                s.menu_hide_window
            } else {
                s.menu_show_window
            };
            append_item(hmenu, CMD_TOGGLE_VISIBILITY, toggle_text, false);
            append_item(hmenu, CMD_RELOAD, s.menu_reload, false);
            append_sep(hmenu);

            let hk_text = format!("{} ({})", s.menu_hotkey_enable, cfg.hotkey_preset.label());
            append_item(hmenu, CMD_HOTKEY_TOGGLE, &hk_text, cfg.hotkey_enabled);

            // 快捷键组合子菜单
            let sub_hotkey = CreatePopupMenu();
            if !sub_hotkey.is_null() {
                append_item(
                    sub_hotkey,
                    CMD_HOTKEY_ALT_Q,
                    HotkeyPreset::AltQ.label(),
                    cfg.hotkey_preset == HotkeyPreset::AltQ,
                );
                append_item(
                    sub_hotkey,
                    CMD_HOTKEY_CTRL_ALT_V,
                    HotkeyPreset::CtrlAltV.label(),
                    cfg.hotkey_preset == HotkeyPreset::CtrlAltV,
                );
                append_item(
                    sub_hotkey,
                    CMD_HOTKEY_ALT_SHIFT_SPACE,
                    HotkeyPreset::AltShiftSpace.label(),
                    cfg.hotkey_preset == HotkeyPreset::AltShiftSpace,
                );
                append_submenu(hmenu, sub_hotkey, s.menu_hotkey_preset);
            }

            append_item(
                hmenu,
                CMD_AUTOSTART_TOGGLE,
                s.menu_launch_at_login,
                cfg.launch_at_login,
            );

            // 中英双语切换子菜单
            let sub_lang = CreatePopupMenu();
            if !sub_lang.is_null() {
                append_item(
                    sub_lang,
                    CMD_LANG_AUTO,
                    s.menu_lang_auto,
                    cfg.language == LanguagePreference::Auto,
                );
                append_item(
                    sub_lang,
                    CMD_LANG_ZH,
                    s.menu_lang_zh,
                    cfg.language == LanguagePreference::Zh,
                );
                append_item(
                    sub_lang,
                    CMD_LANG_EN,
                    s.menu_lang_en,
                    cfg.language == LanguagePreference::En,
                );
                append_submenu(hmenu, sub_lang, s.menu_language);
            }

            append_sep(hmenu);
            append_item(hmenu, CMD_OPEN_BROWSER, s.menu_open_in_browser, false);
            append_item(hmenu, CMD_OPEN_DATA_DIR, s.menu_open_data_dir, false);
            append_sep(hmenu);
            append_item(hmenu, CMD_QUIT, s.menu_quit, false);

            let mut pt = POINT { x: 0, y: 0 };
            GetCursorPos(&mut pt);

            // 微软官方文档要求：弹出托盘菜单前将所属窗口置前，菜单关闭后发送 WM_NULL
            SetForegroundWindow(self.hwnd);
            let cmd = TrackPopupMenuEx(
                hmenu,
                TPM_RIGHTBUTTON | TPM_BOTTOMALIGN | TPM_LEFTALIGN | TPM_RETURNCMD | TPM_NONOTIFY,
                pt.x,
                pt.y,
                self.hwnd,
                null(),
            ) as u32;
            PostMessageW(self.hwnd, WM_NULL, 0, 0);

            // DestroyMenu 会递归释放已挂载的 sub_hotkey / sub_lang 子菜单
            DestroyMenu(hmenu);
            cmd
        }
    }

    fn base_nid(&self, flags: u32) -> NOTIFYICONDATAW {
        let mut nid: NOTIFYICONDATAW = unsafe { std::mem::zeroed() };
        nid.cbSize = std::mem::size_of::<NOTIFYICONDATAW>() as u32;
        nid.hWnd = self.hwnd;
        nid.uID = TRAY_UID;
        nid.uFlags = flags;
        nid
    }
}

impl Drop for NativeTray {
    fn drop(&mut self) {
        self.remove();
        if self.owns_icon && !self.hicon.is_null() {
            unsafe {
                DestroyIcon(self.hicon);
            }
        }
    }
}

/// 从内嵌多分辨率 .ico 资源（ID=1）按当前系统 DPI 加载最锐利的小图标
fn load_tray_hicon() -> (HICON, bool) {
    unsafe {
        let hinst = GetModuleHandleW(null());
        let cx = GetSystemMetrics(SM_CXSMICON).max(16);
        let cy = GetSystemMetrics(SM_CYSMICON).max(16);
        let handle = LoadImageW(
            hinst,
            1usize as *const u16,
            IMAGE_ICON,
            cx,
            cy,
            LR_DEFAULTCOLOR,
        );
        if !handle.is_null() {
            return (handle as HICON, true);
        }
        let fallback = LoadIconW(null_mut(), IDI_APPLICATION);
        (fallback, false)
    }
}

fn fill_tip(buf: &mut [u16; 128], tooltip: &str) {
    let wide: Vec<u16> = tooltip.encode_utf16().take(127).collect();
    for (i, ch) in wide.iter().enumerate() {
        buf[i] = *ch;
    }
    buf[wide.len()] = 0;
}

unsafe fn append_item(menu: HMENU, cmd_id: u32, label: &str, checked: bool) {
    let text = to_wide(label);
    let flags = MF_STRING | if checked { MF_CHECKED } else { MF_UNCHECKED };
    AppendMenuW(menu, flags, cmd_id as usize, text.as_ptr());
}

unsafe fn append_submenu(parent: HMENU, child: HMENU, label: &str) {
    let text = to_wide(label);
    AppendMenuW(parent, MF_POPUP, child as usize, text.as_ptr());
}

unsafe fn append_sep(menu: HMENU) {
    AppendMenuW(menu, MF_SEPARATOR, 0, null());
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tooltip_buffer_truncates_safely_with_nul() {
        let mut buf = [0xFFFFu16; 128];
        let long = "A".repeat(200);
        fill_tip(&mut buf, &long);
        assert_eq!(buf[126], 'A' as u16);
        assert_eq!(buf[127], 0);
    }

    #[test]
    fn notify_icon_data_size_matches_win64_abi() {
        assert_eq!(std::mem::size_of::<NOTIFYICONDATAW>(), 976);
    }
}

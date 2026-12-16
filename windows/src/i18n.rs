use serde::{Deserialize, Serialize};

/// 用户语言偏好配置（持久化标识与展示文案分离）
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum LanguagePreference {
    #[default]
    Auto,
    Zh,
    En,
}

/// 解析后的实际界面语言
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ResolvedLanguage {
    Zh,
    En,
}

impl LanguagePreference {
    /// 根据系统 Windows LCID 解析实际界面语言（0x04 为中文主语言 ID）
    pub fn resolve(self, system_lang_id: u16) -> ResolvedLanguage {
        match self {
            LanguagePreference::Zh => ResolvedLanguage::Zh,
            LanguagePreference::En => ResolvedLanguage::En,
            LanguagePreference::Auto => {
                let primary_lang = system_lang_id & 0x03FF;
                if primary_lang == 0x04 {
                    ResolvedLanguage::Zh
                } else {
                    ResolvedLanguage::En
                }
            }
        }
    }
}

/// 集中式中英双语词典
#[derive(Debug, Clone, Copy)]
pub struct Strings {
    pub app_title: &'static str,
    pub menu_show_window: &'static str,
    pub menu_hide_window: &'static str,
    pub menu_reload: &'static str,
    pub menu_hotkey_enable: &'static str,
    pub menu_hotkey_preset: &'static str,
    pub menu_launch_at_login: &'static str,
    pub menu_language: &'static str,
    pub menu_lang_auto: &'static str,
    pub menu_lang_zh: &'static str,
    pub menu_lang_en: &'static str,
    pub menu_open_in_browser: &'static str,
    pub menu_open_data_dir: &'static str,
    pub menu_quit: &'static str,
    pub tooltip_hotkey_prefix: &'static str,
    pub tooltip_hotkey_off: &'static str,
    pub err_webview2_title: &'static str,
    pub err_webview2_body: &'static str,
    pub err_hotkey_title: &'static str,
    pub err_hotkey_conflict_tpl: &'static str,
    pub err_autostart_title: &'static str,
    pub err_autostart_body: &'static str,
}

const ZH_STRINGS: Strings = Strings {
    app_title: "CF-TextRelay",
    menu_show_window: "显示主窗口",
    menu_hide_window: "隐藏到托盘",
    menu_reload: "刷新页面",
    menu_hotkey_enable: "启用全局快捷键",
    menu_hotkey_preset: "快捷键组合",
    menu_launch_at_login: "开机自启动（静默进托盘）",
    menu_language: "语言 / Language",
    menu_lang_auto: "跟随系统",
    menu_lang_zh: "简体中文",
    menu_lang_en: "English",
    menu_open_in_browser: "在默认浏览器中打开",
    menu_open_data_dir: "打开数据与配置目录",
    menu_quit: "退出 CF-TextRelay",
    tooltip_hotkey_prefix: "CF-TextRelay — 快捷键：{hotkey}",
    tooltip_hotkey_off: "CF-TextRelay — 快捷键：已关闭",
    err_webview2_title: "缺少 Microsoft Edge WebView2 运行时",
    err_webview2_body: "本程序依赖系统内置的 Microsoft Edge WebView2 Runtime。\n点击“确定”将在浏览器中打开官方下载页面，安装完成后重新启动即可。",
    err_hotkey_title: "全局快捷键注册失败",
    err_hotkey_conflict_tpl: "快捷键 {hotkey} 已被其他程序占用，无法启用。\n请在托盘菜单“快捷键组合”中切换其他组合后重试。",
    err_autostart_title: "开机自启动设置失败",
    err_autostart_body: "无法写入当前用户自启动注册表项，请检查系统安全软件拦截设置。",
};

const EN_STRINGS: Strings = Strings {
    app_title: "CF-TextRelay",
    menu_show_window: "Show Window",
    menu_hide_window: "Hide to Tray",
    menu_reload: "Reload Page",
    menu_hotkey_enable: "Enable Global Hotkey",
    menu_hotkey_preset: "Hotkey Combination",
    menu_launch_at_login: "Launch at Login (Minimized)",
    menu_language: "Language / 语言",
    menu_lang_auto: "Follow System",
    menu_lang_zh: "简体中文",
    menu_lang_en: "English",
    menu_open_in_browser: "Open in Default Browser",
    menu_open_data_dir: "Open Data & Config Folder",
    menu_quit: "Quit CF-TextRelay",
    tooltip_hotkey_prefix: "CF-TextRelay — Hotkey: {hotkey}",
    tooltip_hotkey_off: "CF-TextRelay — Hotkey: Off",
    err_webview2_title: "Microsoft Edge WebView2 Runtime Required",
    err_webview2_body: "This app requires Microsoft Edge WebView2 Runtime.\nClick OK to open the official download page, then restart the app after installation.",
    err_hotkey_title: "Global Hotkey Registration Failed",
    err_hotkey_conflict_tpl: "The shortcut {hotkey} is already in use by another application.\nChoose another combination under 'Hotkey Combination' in the tray menu.",
    err_autostart_title: "Autostart Update Failed",
    err_autostart_body: "Unable to update the current-user Run registry entry. Please check your security software settings.",
};

impl ResolvedLanguage {
    pub fn strings(self) -> &'static Strings {
        match self {
            ResolvedLanguage::Zh => &ZH_STRINGS,
            ResolvedLanguage::En => &EN_STRINGS,
        }
    }
}

impl Strings {
    pub fn format_tooltip(&self, hotkey_enabled: bool, hotkey_label: &str) -> String {
        if hotkey_enabled {
            self.tooltip_hotkey_prefix.replace("{hotkey}", hotkey_label)
        } else {
            self.tooltip_hotkey_off.to_string()
        }
    }

    pub fn format_hotkey_conflict(&self, hotkey_label: &str) -> String {
        self.err_hotkey_conflict_tpl
            .replace("{hotkey}", hotkey_label)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_chinese_and_english_lcids() {
        assert_eq!(LanguagePreference::Auto.resolve(0x0804), ResolvedLanguage::Zh);
        assert_eq!(LanguagePreference::Auto.resolve(0x0404), ResolvedLanguage::Zh);
        assert_eq!(LanguagePreference::Auto.resolve(0x0409), ResolvedLanguage::En);
        assert_eq!(LanguagePreference::Zh.resolve(0x0409), ResolvedLanguage::Zh);
        assert_eq!(LanguagePreference::En.resolve(0x0804), ResolvedLanguage::En);
    }

    #[test]
    fn formats_tooltip_templates() {
        let zh = ResolvedLanguage::Zh.strings();
        assert_eq!(zh.format_tooltip(false, "Alt + Q"), "CF-TextRelay — 快捷键：已关闭");
        assert_eq!(zh.format_tooltip(true, "Alt + Q"), "CF-TextRelay — 快捷键：Alt + Q");

        let en = ResolvedLanguage::En.strings();
        assert_eq!(en.format_tooltip(false, "Alt + Q"), "CF-TextRelay — Hotkey: Off");
        assert_eq!(en.format_tooltip(true, "Alt + Q"), "CF-TextRelay — Hotkey: Alt + Q");
    }
}

use crate::hotkey::HotkeyPreset;
use crate::i18n::LanguagePreference;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

pub const DEFAULT_SERVER_URL: &str = "https://relay.example.com";
pub const DEFAULT_WINDOW_WIDTH: u32 = 1180;
pub const DEFAULT_WINDOW_HEIGHT: u32 = 780;
pub const MIN_WINDOW_WIDTH: u32 = 420;
pub const MIN_WINDOW_HEIGHT: u32 = 560;

/// 应用持久化配置（存放在 %APPDATA%\CF-TextRelay\config.json）
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(default)]
pub struct AppConfig {
    pub server_url: String,
    /// 全局快捷键默认关闭，避免与用户日常软件抢占组合键
    pub hotkey_enabled: bool,
    pub hotkey_preset: HotkeyPreset,
    pub launch_at_login: bool,
    pub language: LanguagePreference,
    pub window_width: u32,
    pub window_height: u32,
    pub window_x: Option<i32>,
    pub window_y: Option<i32>,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            server_url: DEFAULT_SERVER_URL.to_string(),
            hotkey_enabled: false,
            hotkey_preset: HotkeyPreset::AltQ,
            launch_at_login: false,
            language: LanguagePreference::Auto,
            window_width: DEFAULT_WINDOW_WIDTH,
            window_height: DEFAULT_WINDOW_HEIGHT,
            window_x: None,
            window_y: None,
        }
    }
}

impl AppConfig {
    /// 获取配置文件目录：%APPDATA%\CF-TextRelay
    pub fn config_dir() -> PathBuf {
        let base = std::env::var_os("APPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(std::env::temp_dir);
        base.join("CF-TextRelay")
    }

    /// 获取 WebView2 持久化数据目录：%LOCALAPPDATA%\CF-TextRelay\WebView2
    pub fn webview_data_dir() -> PathBuf {
        let base = std::env::var_os("LOCALAPPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(Self::config_dir);
        base.join("CF-TextRelay").join("WebView2")
    }

    pub fn config_path() -> PathBuf {
        Self::config_dir().join("config.json")
    }

    pub fn load() -> Self {
        Self::load_from_path(&Self::config_path())
    }

    pub fn load_from_path(path: &Path) -> Self {
        let Ok(raw) = fs::read_to_string(path) else {
            return Self::default();
        };
        let mut cfg = serde_json::from_str::<Self>(&raw).unwrap_or_default();
        cfg.sanitize();
        cfg
    }

    pub fn save(&self) -> std::io::Result<()> {
        self.save_to_path(&Self::config_path())
    }

    pub fn save_to_path(&self, path: &Path) -> std::io::Result<()> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        let mut clean = self.clone();
        clean.sanitize();
        let json = serde_json::to_string_pretty(&clean)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;

        // 写临时文件后再覆盖，避免异常中断写坏配置
        let tmp_path = path.with_extension("json.tmp");
        fs::write(&tmp_path, json)?;
        if path.exists() {
            let _ = fs::remove_file(path);
        }
        fs::rename(&tmp_path, path)?;
        Ok(())
    }

    /// 纠正异常字段与离屏窗口坐标
    pub fn sanitize(&mut self) {
        let trimmed = self.server_url.trim();
        if trimmed.is_empty()
            || (!trimmed.starts_with("https://") && !trimmed.starts_with("http://"))
        {
            self.server_url = DEFAULT_SERVER_URL.to_string();
        } else {
            self.server_url = trimmed.trim_end_matches('/').to_string();
        }

        self.window_width = self.window_width.clamp(MIN_WINDOW_WIDTH, 3840);
        self.window_height = self.window_height.clamp(MIN_WINDOW_HEIGHT, 2160);

        if let (Some(x), Some(y)) = (self.window_x, self.window_y) {
            if !(-3200..=7680).contains(&x) || !(-2000..=4320).contains(&y) {
                self.window_x = None;
                self.window_y = None;
            }
        } else {
            self.window_x = None;
            self.window_y = None;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_config_disables_hotkey() {
        let cfg = AppConfig::default();
        assert!(!cfg.hotkey_enabled, "全局快捷键必须默认关闭");
        assert_eq!(cfg.server_url, "https://relay.example.com");
        assert_eq!(cfg.hotkey_preset, HotkeyPreset::AltQ);
        assert_eq!(cfg.language, LanguagePreference::Auto);
    }

    #[test]
    fn partial_json_deserializes_with_safe_defaults() {
        let raw = r#"{"server_url": "https://relay.example.com/", "window_width": 100}"#;
        let mut cfg: AppConfig = serde_json::from_str(raw).unwrap();
        cfg.sanitize();
        assert!(!cfg.hotkey_enabled);
        assert_eq!(cfg.server_url, "https://relay.example.com");
        assert_eq!(cfg.window_width, MIN_WINDOW_WIDTH);
    }

    #[test]
    fn save_and_reload_roundtrip() {
        let dir = std::env::temp_dir().join("cf_text_relay_cfg_test");
        let path = dir.join("config.json");
        let _ = fs::remove_file(&path);

        let orig = AppConfig {
            hotkey_enabled: true,
            hotkey_preset: HotkeyPreset::CtrlAltV,
            launch_at_login: true,
            language: LanguagePreference::En,
            window_width: 1280,
            window_height: 820,
            window_x: Some(120),
            window_y: Some(90),
            ..AppConfig::default()
        };
        orig.save_to_path(&path).unwrap();
        let loaded = AppConfig::load_from_path(&path);
        assert_eq!(orig, loaded);

        let _ = fs::remove_dir_all(&dir);
    }
}

use global_hotkey::hotkey::{Code, HotKey, Modifiers};
use serde::{Deserialize, Serialize};

/// 可选的全局快捷键预设（启用后注册，关闭时彻底注销不占键）
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum HotkeyPreset {
    #[default]
    AltQ,
    CtrlAltV,
    AltShiftSpace,
}

impl HotkeyPreset {
    #[cfg(test)]
    pub const ALL: [HotkeyPreset; 3] = [
        HotkeyPreset::AltQ,
        HotkeyPreset::CtrlAltV,
        HotkeyPreset::AltShiftSpace,
    ];

    /// 菜单和提示文案使用的统一按键标签
    pub fn label(self) -> &'static str {
        match self {
            HotkeyPreset::AltQ => "Alt + Q",
            HotkeyPreset::CtrlAltV => "Ctrl + Alt + V",
            HotkeyPreset::AltShiftSpace => "Alt + Shift + Space",
        }
    }

    /// 转换为 global-hotkey 注册对象
    pub fn to_hotkey(self) -> HotKey {
        match self {
            HotkeyPreset::AltQ => HotKey::new(Some(Modifiers::ALT), Code::KeyQ),
            HotkeyPreset::CtrlAltV => {
                HotKey::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyV)
            }
            HotkeyPreset::AltShiftSpace => {
                HotKey::new(Some(Modifiers::ALT | Modifiers::SHIFT), Code::Space)
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn presets_produce_distinct_hotkeys_and_labels() {
        let mut ids = std::collections::HashSet::new();
        let mut labels = std::collections::HashSet::new();
        for preset in HotkeyPreset::ALL {
            assert!(ids.insert(preset.to_hotkey().id()));
            assert!(labels.insert(preset.label()));
        }
    }
}

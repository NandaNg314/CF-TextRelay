use url::Url;

/// WebView2 导航决策结果
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NavigationDecision {
    /// 允许在应用内 WebView2 中打开
    AllowInApp,
    /// 交由系统默认浏览器打开
    OpenExternalBrowser,
    /// 拦截不安全或未知协议
    Block,
}

/// 判定给定 URL 应在应用内导航还是唤起外部浏览器
pub fn decide_navigation(target_url: &str, server_url: &str) -> NavigationDecision {
    let trimmed = target_url.trim();
    if trimmed.is_empty() {
        return NavigationDecision::Block;
    }

    // 允许浏览器内部下载/预览用 blob:、data:、about:blank
    if trimmed.eq_ignore_ascii_case("about:blank")
        || trimmed.starts_with("blob:")
        || trimmed.starts_with("data:")
    {
        return NavigationDecision::AllowInApp;
    }

    let Ok(parsed) = Url::parse(trimmed) else {
        return NavigationDecision::Block;
    };

    match parsed.scheme() {
        "http" | "https" => {
            let target_host = parsed.host_str().unwrap_or("").to_ascii_lowercase();
            let server_host = Url::parse(server_url)
                .ok()
                .and_then(|u| u.host_str().map(|s| s.to_ascii_lowercase()))
                .unwrap_or_else(|| "relay.example.com".to_string());

            if target_host == server_host {
                NavigationDecision::AllowInApp
            } else {
                NavigationDecision::OpenExternalBrowser
            }
        }
        "mailto" => NavigationDecision::OpenExternalBrowser,
        _ => NavigationDecision::Block,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn allows_in_app_and_routes_external_to_browser() {
        let server = "https://relay.example.com";
        assert_eq!(
            decide_navigation("https://relay.example.com/", server),
            NavigationDecision::AllowInApp
        );
        assert_eq!(
            decide_navigation("https://relay.example.com/api/files/abc", server),
            NavigationDecision::AllowInApp
        );
        assert_eq!(
            decide_navigation("blob:https://relay.example.com/1234", server),
            NavigationDecision::AllowInApp
        );
        assert_eq!(
            decide_navigation("https://share.example.com/s/token123", server),
            NavigationDecision::OpenExternalBrowser
        );
        assert_eq!(
            decide_navigation("https://github.com/NandaNg314", server),
            NavigationDecision::OpenExternalBrowser
        );
        assert_eq!(
            decide_navigation("mailto:test@example.com", server),
            NavigationDecision::OpenExternalBrowser
        );
        assert_eq!(
            decide_navigation("javascript:alert(1)", server),
            NavigationDecision::Block
        );
    }
}

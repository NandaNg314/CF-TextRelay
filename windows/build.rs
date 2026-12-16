fn main() {
    println!("cargo:rerun-if-changed=assets/app.ico");
    println!("cargo:rerun-if-changed=assets/icon-256.png");

    #[cfg(target_os = "windows")]
    {
        let mut res = winresource::WindowsResource::new();
        res.set_icon("assets/app.ico");
        res.set("ProductName", "CF-TextRelay");
        res.set("FileDescription", "CF-TextRelay Desktop Client");
        res.set("CompanyName", "CF-TextRelay Contributors");
        res.set("OriginalFilename", "CF-TextRelay.exe");
        res.set("InternalName", "CF-TextRelay");
        res.set("LegalCopyright", "Copyright (c) 2026 CF-TextRelay Contributors");
        if let Err(err) = res.compile() {
            panic!("Failed to compile Windows resources: {err}");
        }
    }
}

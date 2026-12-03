use std::io;

pub fn open_in_browser(url: &str) -> io::Result<()> {
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        // `url` may be a remote `authorization_endpoint`: never pass it to a shell; `cmd /C start` would re-parse `&`/`|`/`^`.
        Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", url])
            .spawn()?;
    }

    #[cfg(target_os = "macos")]
    {
        use std::process::Command;
        Command::new("open").arg(url).spawn()?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        use std::process::Command;
        Command::new("xdg-open").arg(url).spawn()?;
    }

    Ok(())
}

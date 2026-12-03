use std::io;
use std::path::Path;

pub fn reveal_in_file_manager(path: &Path) -> io::Result<()> {
    let containing = if path.is_dir() {
        path
    } else {
        path.parent().unwrap_or(path)
    };

    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        let mut command = Command::new("explorer.exe");
        if path.is_file() {
            command.arg(format!("/select,{}", path.display()));
        } else {
            command.arg(containing);
        }
        command.spawn()?;
    }

    #[cfg(target_os = "macos")]
    {
        use std::process::Command;
        Command::new("open").arg("-R").arg(path).spawn()?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        use std::process::Command;
        Command::new("xdg-open").arg(containing).spawn()?;
    }

    let _ = containing;
    Ok(())
}

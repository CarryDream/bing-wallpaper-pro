use std::path::Path;

use crate::error::{AppError, AppResult};

/// Returns (virtual screen width, height). Falls back on failure.
pub fn virtual_screen_size() -> (u32, u32) {
    #[cfg(windows)]
    {
        use windows::Win32::UI::WindowsAndMessaging::{
            GetSystemMetrics, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN,
        };
        unsafe {
            let w = GetSystemMetrics(SM_CXVIRTUALSCREEN);
            let h = GetSystemMetrics(SM_CYVIRTUALSCREEN);
            let width = if w < 3000 { 5120 } else { w as u32 };
            let height = if h < 1000 { 1440 } else { h as u32 };
            return (width, height);
        }
    }
    #[cfg(not(windows))]
    {
        (3840, 1080)
    }
}

/// WallpaperStyle: "10" fill, "22" span (across monitors)
pub fn set_registry_style(style: &str) -> AppResult<()> {
    #[cfg(windows)]
    {
        use windows::core::PCWSTR;
        use windows::Win32::System::Registry::{
            RegCloseKey, RegOpenKeyExW, RegSetValueExW, HKEY_CURRENT_USER, KEY_SET_VALUE, REG_SZ,
        };

        unsafe {
            let mut hkey = Default::default();
            let subkey: Vec<u16> = "Control Panel\\Desktop\0".encode_utf16().collect();
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey.as_ptr()),
                0,
                KEY_SET_VALUE,
                &mut hkey,
            )
            .ok()
            .map_err(|e| AppError::msg(format!("打开注册表失败: {e}")))?;

            let set_sz = |name: &str, value: &str| -> AppResult<()> {
                let name_w: Vec<u16> = name.encode_utf16().chain(std::iter::once(0)).collect();
                let val_w: Vec<u16> = value.encode_utf16().chain(std::iter::once(0)).collect();
                let bytes =
                    std::slice::from_raw_parts(val_w.as_ptr() as *const u8, val_w.len() * 2);
                RegSetValueExW(hkey, PCWSTR(name_w.as_ptr()), 0, REG_SZ, Some(bytes))
                    .ok()
                    .map_err(|e| AppError::msg(format!("写注册表 {name} 失败: {e}")))
            };

            let result = set_sz("WallpaperStyle", style).and_then(|_| set_sz("TileWallpaper", "0"));
            let _ = RegCloseKey(hkey);
            result?;
        }
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = style;
        Err(AppError::msg("当前平台不支持设置壁纸样式"))
    }
}

pub fn apply_wallpaper(path: &Path) -> AppResult<()> {
    #[cfg(windows)]
    {
        use windows::Win32::UI::WindowsAndMessaging::{
            SystemParametersInfoW, SPIF_SENDCHANGE, SPIF_UPDATEINIFILE, SPI_SETDESKWALLPAPER,
        };

        let path_str = path
            .canonicalize()
            .unwrap_or_else(|_| path.to_path_buf())
            .to_string_lossy()
            .to_string();
        let cleaned = path_str
            .strip_prefix(r"\\?\")
            .unwrap_or(&path_str)
            .to_string();
        let wide: Vec<u16> = cleaned.encode_utf16().chain(std::iter::once(0)).collect();

        unsafe {
            SystemParametersInfoW(
                SPI_SETDESKWALLPAPER,
                0,
                Some(wide.as_ptr() as *mut _),
                SPIF_UPDATEINIFILE | SPIF_SENDCHANGE,
            )
            .map_err(|e| AppError::msg(format!("设置壁纸失败: {e}")))?;
        }
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = path;
        Err(AppError::msg("当前平台不支持设置壁纸"))
    }
}

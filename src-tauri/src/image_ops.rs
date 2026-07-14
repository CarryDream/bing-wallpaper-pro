use std::path::{Path, PathBuf};

use image::imageops::{self, FilterType};
use image::{DynamicImage, RgbImage};

use crate::error::AppResult;

/// Cover-crop: scale then center-crop to fill target size.
fn resize_cover(img: &DynamicImage, target_w: u32, target_h: u32) -> DynamicImage {
    let src_w = img.width() as f64;
    let src_h = img.height() as f64;
    let target_ratio = target_w as f64 / target_h as f64;
    let src_ratio = src_w / src_h;

    if target_ratio > src_ratio {
        let new_h = ((target_w as f64) / src_ratio).round() as u32;
        let resized = img.resize_exact(target_w, new_h.max(1), FilterType::Lanczos3);
        let top = new_h.saturating_sub(target_h) / 2;
        resized.crop_imm(0, top, target_w, target_h)
    } else {
        let new_w = ((target_h as f64) * src_ratio).round() as u32;
        let resized = img.resize_exact(new_w.max(1), target_h, FilterType::Lanczos3);
        let left = new_w.saturating_sub(target_w) / 2;
        resized.crop_imm(left, 0, target_w, target_h)
    }
}

pub fn stitch_dual(
    left_path: &Path,
    right_path: &Path,
    total_width: u32,
    total_height: u32,
    save_dir: &Path,
) -> AppResult<PathBuf> {
    let width = total_width.max(100);
    let height = total_height.max(100);
    let half = width / 2;
    let right_w = width - half;

    let left = image::open(left_path)?;
    let right = image::open(right_path)?;
    let left_fin = resize_cover(&left, half, height).to_rgb8();
    let right_fin = resize_cover(&right, right_w, height).to_rgb8();

    let mut canvas = RgbImage::from_pixel(width, height, image::Rgb([0, 0, 0]));
    imageops::replace(&mut canvas, &left_fin, 0, 0);
    imageops::replace(&mut canvas, &right_fin, half as i64, 0);

    std::fs::create_dir_all(save_dir)?;
    let out = save_dir.join("Bing_Dual_Stitched_Service.jpg");
    DynamicImage::ImageRgb8(canvas).save(&out)?;
    Ok(out)
}

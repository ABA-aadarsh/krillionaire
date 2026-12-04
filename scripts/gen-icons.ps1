# Regenerates extension icon sizes and coin variants from the master art.
# Usage (from repo root or anywhere):
#   powershell -ExecutionPolicy Bypass -File scripts\gen-icons.ps1
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot      # repo root (one level above scripts/)
$assets = Join-Path $root "assets"
$outDir = Join-Path $assets "icons"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

# Fit the source image into a (w x h) transparent canvas, preserving aspect
# ratio and centering. Returns nothing; writes PNG to $outPath.
function Resize-Fit([string]$src, [int]$w, [int]$h, [string]$outPath) {
    $srcImg = [System.Drawing.Image]::FromFile($src)
    $scale = [Math]::Min($w / $srcImg.Width, $h / $srcImg.Height)
    $nw = [int][Math]::Round($srcImg.Width * $scale)
    $nh = [int][Math]::Round($srcImg.Height * $scale)
    $ox = [int](($w - $nw) / 2)
    $oy = [int](($h - $nh) / 2)

    $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.DrawImage($srcImg, $ox, $oy, $nw, $nh)
    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose(); $srcImg.Dispose()
}

$logo = Join-Path $assets "logo.png"
$coin = Join-Path $assets "coin.png"

# Extension icons (logo is square; direct sizes).
foreach ($size in @(16, 32, 48, 96, 128, 256, 512)) {
    $out = Join-Path $outDir "icon$size.png"
    Resize-Fit $logo $size $size $out
    Write-Output "logo -> icon$size.png ($size x $size)"
}

# Coin variants for UI (badge + options page).
Resize-Fit $coin 32 32 (Join-Path $outDir "coin32.png")
Write-Output "coin -> coin32.png (32x32)"
Resize-Fit $coin 96 96 (Join-Path $outDir "coin96.png")
Write-Output "coin -> coin96.png (96x96)"

Write-Output "DONE -> $outDir"

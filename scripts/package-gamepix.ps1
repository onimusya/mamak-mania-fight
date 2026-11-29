Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$ErrorActionPreference = "Stop"

$root = (Get-Location).Path
$distDir = Join-Path $root "dist"
$publishDir = Join-Path $root "publish"
New-Item -ItemType Directory -Force -Path $publishDir | Out-Null

if (-not (Test-Path (Join-Path $distDir "index.html"))) {
    throw "dist/index.html not found! Run 'npm run build' first."
}

# 1. Create forward-slash ZIP with index.html at the root (NOT Compress-Archive!)
$zipPath = Join-Path $publishDir "mamak-mania.zip"
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

$zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    $files = Get-ChildItem -Path $distDir -Recurse -File
    foreach ($file in $files) {
        $rel = $file.FullName.Substring($distDir.Length).TrimStart('\', '/')
        # Enforce forward slashes inside ZIP per GamePix/Windows requirement
        $entryName = $rel -replace '\\', '/'
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip,
            $file.FullName,
            $entryName,
            [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
    }
} finally {
    $zip.Dispose()
}

# Verify ZIP structure & forward slashes
$verifyZip = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
try {
    $entries = $verifyZip.Entries | Select-Object -ExpandProperty FullName
    $hasRootIndex = $entries -contains "index.html"
    $hasBackslash = ($entries | Where-Object { $_ -like "*\*" }).Count -gt 0
    if (-not $hasRootIndex) { throw "ZIP verification failed: index.html not at root!" }
    if ($hasBackslash) { throw "ZIP verification failed: backslash found in entry path!" }
    Write-Host "ZIP verified: $($entries.Count) entries, index.html at root, forward slashes only."
} finally {
    $verifyZip.Dispose()
}

# 2. Generate square 512x512 Icon PNG (under 1 MB) and 1360x850 (16:10) Cover PNG/JPG (under 1.5 MB)
function Save-CenterCropped {
    param(
        [string]$SrcPath,
        [int]$TargetW,
        [int]$TargetH,
        [string]$OutPath,
        [string]$Format = "png",
        [long]$JpegQuality = 90
    )
    $src = [System.Drawing.Bitmap]::new($SrcPath)
    try {
        $targetRatio = [double]$TargetW / [double]$TargetH
        $srcRatio = [double]$src.Width / [double]$src.Height

        if ($srcRatio -gt $targetRatio) {
            # Source is wider -> crop width
            $cropH = $src.Height
            $cropW = [int][Math]::Round($src.Height * $targetRatio)
            $cropX = [int][Math]::Floor(($src.Width - $cropW) / 2.0)
            $cropY = 0
        } else {
            # Source is taller -> crop height
            $cropW = $src.Width
            $cropH = [int][Math]::Round($src.Width / $targetRatio)
            $cropX = 0
            $cropY = [int][Math]::Floor(($src.Height - $cropH) / 2.0)
        }

        $dst = [System.Drawing.Bitmap]::new($TargetW, $TargetH, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
        try {
            $g = [System.Drawing.Graphics]::FromImage($dst)
            try {
                $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                $g.DrawImage(
                    $src,
                    [System.Drawing.Rectangle]::new(0, 0, $TargetW, $TargetH),
                    [System.Drawing.Rectangle]::new($cropX, $cropY, $cropW, $cropH),
                    [System.Drawing.GraphicsUnit]::Pixel
                )
            } finally {
                $g.Dispose()
            }

            if ($Format -eq "jpg") {
                $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" } | Select-Object -First 1
                $ep = [System.Drawing.Imaging.EncoderParameters]::new(1)
                $ep.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new([System.Drawing.Imaging.Encoder]::Quality, $JpegQuality)
                $dst.Save($OutPath, $codec, $ep)
            } else {
                $dst.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
            }
        } finally {
            $dst.Dispose()
        }
    } finally {
        $src.Dispose()
    }
}

$coverSrc = Join-Path $root "assets\cover.jpg"
$iconPng = Join-Path $publishDir "icon.png"
$coverPng = Join-Path $publishDir "cover.png"
$coverJpg = Join-Path $publishDir "cover.jpg"

Save-CenterCropped -SrcPath $coverSrc -TargetW 512 -TargetH 512 -OutPath $iconPng -Format "png"
Save-CenterCropped -SrcPath $coverSrc -TargetW 1360 -TargetH 850 -OutPath $coverPng -Format "png"
Save-CenterCropped -SrcPath $coverSrc -TargetW 1360 -TargetH 850 -OutPath $coverJpg -Format "jpg" -JpegQuality 92

Get-Item $zipPath, $iconPng, $coverPng, $coverJpg | ForEach-Object {
    Write-Host ("  {0}: {1:N1} KB" -f $_.Name, ($_.Length / 1KB))
}

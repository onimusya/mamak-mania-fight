Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = "Stop"

New-Item -ItemType Directory -Force -Path "public/assets/backgrounds", "public/assets/sprites", "assets/backgrounds", "assets/sprites" | Out-Null

# Compile fast C# helper for LockBits BFS magenta chroma-key & cropping
$csharp = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class SpriteProcessor {
    private static bool IsMagenta(byte r, byte g, byte b) {
        return (r > 155 && b > 135 && g < 125 && (r - g) > 55 && (b - g) > 45);
    }

    private static bool IsMagentaFringe(byte r, byte g, byte b) {
        return (r > 120 && b > 110 && g < 115 && (r - g) > 25 && (b - g) > 20);
    }

    public static Bitmap RemoveBackgroundAndCrop(Bitmap src, Rectangle cell) {
        int w = cell.Width;
        int h = cell.Height;
        Bitmap bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(bmp)) {
            g.DrawImage(src, new Rectangle(0, 0, w, h), cell, GraphicsUnit.Pixel);
        }

        BitmapData data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int bytes = Math.Abs(data.Stride) * h;
        byte[] px = new byte[bytes];
        Marshal.Copy(data.Scan0, px, 0, bytes);
        int stride = data.Stride;

        bool[] visited = new bool[w * h];
        bool[] transparent = new bool[w * h];
        Queue<int> q = new Queue<int>();

        Action<int, int> enqueueIfMagenta = (x, y) => {
            int idx = y * w + x;
            if (visited[idx]) return;
            int off = y * stride + x * 4;
            byte b = px[off], g = px[off + 1], r = px[off + 2];
            if (IsMagenta(r, g, b)) {
                visited[idx] = true;
                transparent[idx] = true;
                q.Enqueue(idx);
            }
        };

        for (int x = 0; x < w; x++) {
            enqueueIfMagenta(x, 0);
            enqueueIfMagenta(x, h - 1);
        }
        for (int y = 0; y < h; y++) {
            enqueueIfMagenta(0, y);
            enqueueIfMagenta(w - 1, y);
        }

        int[] dx = { 1, -1, 0, 0 };
        int[] dy = { 0, 0, 1, -1 };

        while (q.Count > 0) {
            int cur = q.Dequeue();
            int cx = cur % w;
            int cy = cur / w;
            for (int d = 0; d < 4; d++) {
                int nx = cx + dx[d];
                int ny = cy + dy[d];
                if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                    enqueueIfMagenta(nx, ny);
                }
            }
        }

        // Second pass: remove 2px magenta JPEG anti-alias halo adjacent to transparent pixels
        for (int pass = 0; pass < 2; pass++) {
            List<int> toClear = new List<int>();
            for (int y = 1; y < h - 1; y++) {
                for (int x = 1; x < w - 1; x++) {
                    int idx = y * w + x;
                    if (transparent[idx]) continue;
                    bool touchesTrans = transparent[idx - 1] || transparent[idx + 1] || transparent[idx - w] || transparent[idx + w];
                    if (!touchesTrans) continue;
                    int off = y * stride + x * 4;
                    byte b = px[off], g = px[off + 1], r = px[off + 2];
                    if (IsMagentaFringe(r, g, b)) {
                        toClear.Add(idx);
                    }
                }
            }
            foreach (int idx in toClear) transparent[idx] = true;
        }

        // Apply transparency and find tight bounding box
        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int idx = y * w + x;
                int off = y * stride + x * 4;
                if (transparent[idx]) {
                    px[off + 3] = 0;
                    px[off] = 0; px[off + 1] = 0; px[off + 2] = 0;
                } else {
                    if (x < minX) minX = x;
                    if (y < minY) minY = y;
                    if (x > maxX) maxX = x;
                    if (y > maxY) maxY = y;
                }
            }
        }

        Marshal.Copy(px, 0, data.Scan0, bytes);
        bmp.UnlockBits(data);

        if (maxX < minX || maxY < minY) {
            return bmp;
        }

        int cw = maxX - minX + 1;
        int ch = maxY - minY + 1;
        Bitmap cropped = new Bitmap(cw, ch, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(cropped)) {
            g.DrawImage(bmp, new Rectangle(0, 0, cw, ch), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);
        }
        bmp.Dispose();
        return cropped;
    }

    public static Bitmap FitIntoFrame(Bitmap sprite, int frameW, int frameH, bool bottomAlign, int pad) {
        Bitmap frame = new Bitmap(frameW, frameH, PixelFormat.Format32bppArgb);
        int availW = frameW - pad * 2;
        int availH = frameH - pad * 2;
        double scale = Math.Min((double)availW / sprite.Width, (double)availH / sprite.Height);
        int nw = Math.Max(1, (int)Math.Round(sprite.Width * scale));
        int nh = Math.Max(1, (int)Math.Round(sprite.Height * scale));
        int ox = (frameW - nw) / 2;
        int oy = bottomAlign ? (frameH - pad - nh) : (frameH - nh) / 2;

        using (Graphics g = Graphics.FromImage(frame)) {
            g.Clear(Color.Transparent);
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.DrawImage(sprite, new Rectangle(ox, oy, nw, nh));
        }
        return frame;
    }

    public static void ProcessHorizontalSheetSmart(string inputPath, int cols, int frameW, int frameH, bool bottomAlign, string outSheetPath) {
        using (Bitmap src = new Bitmap(inputPath)) {
            int w = src.Width;
            int h = src.Height;
            // Remove all pure magenta globally (safe for characters with no magenta clothing)
            Bitmap clean = new Bitmap(w, h, PixelFormat.Format32bppArgb);
            using (Graphics g = Graphics.FromImage(clean)) {
                g.DrawImage(src, new Rectangle(0, 0, w, h));
            }
            BitmapData data = clean.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            int bytes = Math.Abs(data.Stride) * h;
            byte[] px = new byte[bytes];
            Marshal.Copy(data.Scan0, px, 0, bytes);
            int stride = data.Stride;
            int[] colCounts = new int[w];

            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    int off = y * stride + x * 4;
                    byte b = px[off], g = px[off + 1], r = px[off + 2];
                    if (IsMagenta(r, g, b)) {
                        px[off] = 0; px[off + 1] = 0; px[off + 2] = 0; px[off + 3] = 0;
                    } else {
                        colCounts[x]++;
                    }
                }
            }

            // Second pass: clear 1px magenta fringe adjacent to transparent
            for (int y = 1; y < h - 1; y++) {
                for (int x = 1; x < w - 1; x++) {
                    int off = y * stride + x * 4;
                    if (px[off + 3] == 0) continue;
                    bool adjTrans = px[off - 1] == 0 || px[off + 7] == 0 || px[off - stride + 3] == 0 || px[off + stride + 3] == 0;
                    if (!adjTrans) continue;
                    byte b = px[off], g = px[off + 1], r = px[off + 2];
                    if (IsMagentaFringe(r, g, b)) {
                        px[off] = 0; px[off + 1] = 0; px[off + 2] = 0; px[off + 3] = 0;
                    }
                }
            }

            Marshal.Copy(px, 0, data.Scan0, bytes);
            clean.UnlockBits(data);

            // Find the (cols - 1) lowest-density vertical split valleys near expected boundaries
            int[] splits = new int[cols + 1];
            splits[0] = 0;
            splits[cols] = w;
            for (int i = 1; i < cols; i++) {
                int expected = (w * i) / cols;
                int searchRadius = w / (cols * 4);
                int bestX = expected;
                int bestCount = int.MaxValue;
                for (int x = Math.Max(1, expected - searchRadius); x <= Math.Min(w - 2, expected + searchRadius); x++) {
                    if (colCounts[x] < bestCount) {
                        bestCount = colCounts[x];
                        bestX = x;
                    }
                }
                splits[i] = bestX;
            }

            using (Bitmap outSheet = new Bitmap(frameW * cols, frameH, PixelFormat.Format32bppArgb)) {
                using (Graphics g = Graphics.FromImage(outSheet)) {
                    g.Clear(Color.Transparent);
                    for (int c = 0; c < cols; c++) {
                        int sx = splits[c];
                        int sw = Math.Max(1, splits[c + 1] - sx);
                        // Find tight opaque bounding box inside [sx, sx+sw)
                        int minX = sx + sw, minY = h, maxX = -1, maxY = -1;
                        for (int y = 0; y < h; y++) {
                            for (int x = sx; x < sx + sw; x++) {
                                if (px[y * stride + x * 4 + 3] > 0) {
                                    if (x < minX) minX = x;
                                    if (y < minY) minY = y;
                                    if (x > maxX) maxX = x;
                                    if (y > maxY) maxY = y;
                                }
                            }
                        }
                        if (maxX < minX || maxY < minY) continue;
                        int cw = maxX - minX + 1;
                        int ch = maxY - minY + 1;
                        using (Bitmap cropped = new Bitmap(cw, ch, PixelFormat.Format32bppArgb)) {
                            using (Graphics cg = Graphics.FromImage(cropped)) {
                                cg.DrawImage(clean, new Rectangle(0, 0, cw, ch), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);
                            }
                            using (Bitmap fitted = FitIntoFrame(cropped, frameW, frameH, bottomAlign, 2)) {
                                g.DrawImage(fitted, new Rectangle(c * frameW, 0, frameW, frameH));
                            }
                        }
                    }
                }
                outSheet.Save(outSheetPath, ImageFormat.Png);
            }
            clean.Dispose();
        }
    }

    public static void ProcessHorizontalSheet(string inputPath, int cols, int frameW, int frameH, bool bottomAlign, string outSheetPath) {
        using (Bitmap src = new Bitmap(inputPath)) {
            int cellW = src.Width / cols;
            int cellH = src.Height;
            using (Bitmap outSheet = new Bitmap(frameW * cols, frameH, PixelFormat.Format32bppArgb)) {
                using (Graphics g = Graphics.FromImage(outSheet)) {
                    g.Clear(Color.Transparent);
                    for (int c = 0; c < cols; c++) {
                        Rectangle cell = new Rectangle(c * cellW, 0, cellW, cellH);
                        using (Bitmap cropped = RemoveBackgroundAndCrop(src, cell))
                        using (Bitmap fitted = FitIntoFrame(cropped, frameW, frameH, bottomAlign, 2)) {
                            g.DrawImage(fitted, new Rectangle(c * frameW, 0, frameW, frameH));
                        }
                    }
                }
                outSheet.Save(outSheetPath, ImageFormat.Png);
            }
        }
    }

    public static void ProcessItemsGrid(string inputPath, int cols, int rows, int frameW, int frameH, string[] names, string outDir, string outSheetPath) {
        using (Bitmap src = new Bitmap(inputPath)) {
            int cellW = src.Width / cols;
            int cellH = src.Height / rows;
            using (Bitmap outSheet = new Bitmap(frameW * cols, frameH * rows, PixelFormat.Format32bppArgb)) {
                using (Graphics g = Graphics.FromImage(outSheet)) {
                    g.Clear(Color.Transparent);
                    int idx = 0;
                    for (int r = 0; r < rows; r++) {
                        for (int c = 0; c < cols; c++) {
                            Rectangle cell = new Rectangle(c * cellW, r * cellH, cellW, cellH);
                            using (Bitmap cropped = RemoveBackgroundAndCrop(src, cell))
                            using (Bitmap fitted = FitIntoFrame(cropped, frameW, frameH, false, 2)) {
                                g.DrawImage(fitted, new Rectangle(c * frameW, r * frameH, frameW, frameH));
                                if (idx < names.Length) {
                                    fitted.Save(System.IO.Path.Combine(outDir, names[idx] + ".png"), ImageFormat.Png);
                                }
                            }
                            idx++;
                        }
                    }
                }
                outSheet.Save(outSheetPath, ImageFormat.Png);
            }
        }
    }

    public static void ResizeBackground(string inputPath, int w, int h, string outPath) {
        using (Bitmap src = new Bitmap(inputPath))
        using (Bitmap dst = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
            using (Graphics g = Graphics.FromImage(dst)) {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.DrawImage(src, new Rectangle(0, 0, w, h));
            }
            dst.Save(outPath, ImageFormat.Png);
        }
    }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

$root = (Get-Location).Path

Write-Host "Resizing backgrounds to 480x270..."
[SpriteProcessor]::ResizeBackground("$root\assets\backgrounds\bg-mamak-day.jpg", 480, 270, "$root\public\assets\backgrounds\bg-mamak-day.png")
[SpriteProcessor]::ResizeBackground("$root\assets\backgrounds\bg-pasar-malam.jpg", 480, 270, "$root\public\assets\backgrounds\bg-pasar-malam.png")
Copy-Item "$root\public\assets\backgrounds\bg-mamak-day.png" "$root\assets\backgrounds\bg-mamak-day.png" -Force
Copy-Item "$root\public\assets\backgrounds\bg-pasar-malam.png" "$root\assets\backgrounds\bg-pasar-malam.png" -Force

Write-Host "Processing chef-sheet (4 frames @ 48x64)..."
[SpriteProcessor]::ProcessHorizontalSheet("$root\assets\sprites\chef-sheet-raw.jpg", 4, 48, 64, $true, "$root\public\assets\sprites\chef-sheet.png")
Copy-Item "$root\public\assets\sprites\chef-sheet.png" "$root\assets\sprites\chef-sheet.png" -Force

Write-Host "Processing customer-sheet (4 frames @ 48x56)..."
[SpriteProcessor]::ProcessHorizontalSheet("$root\assets\sprites\customer-sheet-raw.jpg", 4, 48, 56, $true, "$root\public\assets\sprites\customer-sheet.png")
Copy-Item "$root\public\assets\sprites\customer-sheet.png" "$root\assets\sprites\customer-sheet.png" -Force

Write-Host "Processing items-sheet (4x3 grid @ 28x28)..."
$itemNames = @(
    "roti-canai", "nasi-lemak", "satay", "karipap",
    "teh-tarik", "bomb", "ramly-burger", "apam-balik",
    "cendol", "keropok-lekor", "mercun", "heart"
)
[SpriteProcessor]::ProcessItemsGrid("$root\assets\sprites\items-sheet-raw.jpg", 4, 3, 28, 28, $itemNames, "$root\public\assets\sprites", "$root\public\assets\sprites\items-sheet.png")
Copy-Item "$root\public\assets\sprites\items-sheet.png" "$root\assets\sprites\items-sheet.png" -Force

if (Test-Path "$root\assets\sprites\powerups-sheet-raw.jpg") {
    Write-Host "Processing powerups-sheet (2x1 grid @ 28x28)..."
    $powerupNames = @("milo-dino", "kopi-o")
    [SpriteProcessor]::ProcessItemsGrid("$root\assets\sprites\powerups-sheet-raw.jpg", 2, 1, 28, 28, $powerupNames, "$root\public\assets\sprites", "$root\public\assets\sprites\powerups-sheet.png")
    Copy-Item "$root\public\assets\sprites\powerups-sheet.png" "$root\assets\sprites\powerups-sheet.png" -Force
}

if (Test-Path "$root\assets\sprites\anep-sheet-raw.jpg") {
    Write-Host "Processing anep-sheet (4 frames @ 48x56, smart valley split)..."
    [SpriteProcessor]::ProcessHorizontalSheetSmart("$root\assets\sprites\anep-sheet-raw.jpg", 4, 48, 56, $true, "$root\public\assets\sprites\anep-sheet.png")
    Copy-Item "$root\public\assets\sprites\anep-sheet.png" "$root\assets\sprites\anep-sheet.png" -Force
}

if (Test-Path "$root\assets\sprites\uncle-sheet-raw.jpg") {
    Write-Host "Processing uncle-sheet (4 frames @ 48x56, smart valley split)..."
    [SpriteProcessor]::ProcessHorizontalSheetSmart("$root\assets\sprites\uncle-sheet-raw.jpg", 4, 48, 56, $true, "$root\public\assets\sprites\uncle-sheet.png")
    Copy-Item "$root\public\assets\sprites\uncle-sheet.png" "$root\assets\sprites\uncle-sheet.png" -Force
}

if (Test-Path "$root\assets\sprites\durian-raw.jpg") {
    Write-Host "Processing durian (1x1 @ 30x30)..."
    $durianNames = @("durian")
    [SpriteProcessor]::ProcessItemsGrid("$root\assets\sprites\durian-raw.jpg", 1, 1, 30, 30, $durianNames, "$root\public\assets\sprites", "$root\public\assets\sprites\durian.png")
    Copy-Item "$root\public\assets\sprites\durian.png" "$root\assets\sprites\durian.png" -Force
}

if (Test-Path "$root\assets\sprites\oyen-sheet-raw.jpg") {
    Write-Host "Processing oyen-sheet (2 frames @ 36x28, smart valley split)..."
    [SpriteProcessor]::ProcessHorizontalSheetSmart("$root\assets\sprites\oyen-sheet-raw.jpg", 2, 36, 28, $true, "$root\public\assets\sprites\oyen-sheet.png")
    Copy-Item "$root\public\assets\sprites\oyen-sheet.png" "$root\assets\sprites\oyen-sheet.png" -Force
}

if (Test-Path "$root\assets\sprites\chef-leha-sheet-raw.jpg") {
    Write-Host "Processing chef-leha-sheet (4 frames @ 48x64, smart valley split)..."
    [SpriteProcessor]::ProcessHorizontalSheetSmart("$root\assets\sprites\chef-leha-sheet-raw.jpg", 4, 48, 64, $true, "$root\public\assets\sprites\chef-leha-sheet.png")
    Copy-Item "$root\public\assets\sprites\chef-leha-sheet.png" "$root\assets\sprites\chef-leha-sheet.png" -Force
}

if (Test-Path "$root\assets\sprites\chef-raju-sheet-raw.jpg") {
    Write-Host "Processing chef-raju-sheet (4 frames @ 48x64, smart valley split)..."
    [SpriteProcessor]::ProcessHorizontalSheetSmart("$root\assets\sprites\chef-raju-sheet-raw.jpg", 4, 48, 64, $true, "$root\public\assets\sprites\chef-raju-sheet.png")
    Copy-Item "$root\public\assets\sprites\chef-raju-sheet.png" "$root\assets\sprites\chef-raju-sheet.png" -Force
}

if (Test-Path "$root\assets\sprites\chef-sifu-sheet-raw.jpg") {
    Write-Host "Processing chef-sifu-sheet (4 frames @ 48x64, smart valley split)..."
    [SpriteProcessor]::ProcessHorizontalSheetSmart("$root\assets\sprites\chef-sifu-sheet-raw.jpg", 4, 48, 64, $true, "$root\public\assets\sprites\chef-sifu-sheet.png")
    Copy-Item "$root\public\assets\sprites\chef-sifu-sheet.png" "$root\assets\sprites\chef-sifu-sheet.png" -Force
}

if (Test-Path "$root\assets\sprites\new-dishes-sheet-raw.jpg") {
    Write-Host "Processing new-dishes-sheet (3x1 grid @ 28x28, border flood-fill)..."
    $newDishNames = @("kuih-lapis", "roti-tissue", "char-kway-teow")
    [SpriteProcessor]::ProcessItemsGrid("$root\assets\sprites\new-dishes-sheet-raw.jpg", 3, 1, 28, 28, $newDishNames, "$root\public\assets\sprites", "$root\public\assets\sprites\new-dishes-sheet.png")
    Copy-Item "$root\public\assets\sprites\new-dishes-sheet.png" "$root\assets\sprites\new-dishes-sheet.png" -Force
}

foreach ($bgName in @("bg-kopitiam-lv2", "bg-hawker-lv3", "bg-wokhei-lv4")) {
    $srcBg = "$root\assets\backgrounds\$bgName.png"
    if (Test-Path $srcBg) {
        Write-Host "Resizing $bgName to 480x270..."
        [SpriteProcessor]::ResizeBackground($srcBg, 480, 270, "$root\public\assets\backgrounds\$bgName.png")
    }
}

if (Test-Path "$root\assets\sprites\new-hazards-sheet-raw.png") {
    Write-Host "Processing new-hazards-sheet (3x1 grid @ 28x28, border flood-fill)..."
    $newHazardNames = @("grenade", "rocket", "flaming-wok")
    [SpriteProcessor]::ProcessItemsGrid("$root\assets\sprites\new-hazards-sheet-raw.png", 3, 1, 28, 28, $newHazardNames, "$root\public\assets\sprites", "$root\public\assets\sprites\new-hazards-sheet.png")
    Copy-Item "$root\public\assets\sprites\new-hazards-sheet.png" "$root\assets\sprites\new-hazards-sheet.png" -Force
}

if (Test-Path "$root\assets\sprites\new-boosters-sheet-raw.png") {
    Write-Host "Processing new-boosters-sheet (2x1 grid @ 28x28, border flood-fill)..."
    $newBoosterNames = @("slow-time", "big-plate")
    [SpriteProcessor]::ProcessItemsGrid("$root\assets\sprites\new-boosters-sheet-raw.png", 2, 1, 28, 28, $newBoosterNames, "$root\public\assets\sprites", "$root\public\assets\sprites\new-boosters-sheet.png")
    Copy-Item "$root\public\assets\sprites\new-boosters-sheet.png" "$root\assets\sprites\new-boosters-sheet.png" -Force
}

if (Test-Path "$root\assets\sprites\cleaning-items-sheet-raw.png") {
    Write-Host "Processing cleaning-items-sheet (2x2 grid @ 28x28, top row broom & mop-bucket)..."
    $cleaningNames = @("broom", "mop-bucket")
    [SpriteProcessor]::ProcessItemsGrid("$root\assets\sprites\cleaning-items-sheet-raw.png", 2, 2, 28, 28, $cleaningNames, "$root\public\assets\sprites", "$root\public\assets\sprites\cleaning-items-sheet.png")
    Copy-Item "$root\public\assets\sprites\cleaning-items-sheet.png" "$root\assets\sprites\cleaning-items-sheet.png" -Force
}

Write-Host "All assets processed successfully!"

Add-Type -AssemblyName System.Drawing

$out = Join-Path $PSScriptRoot '..\public\assets\brand'
$tmp = Join-Path $env:TEMP 'opencode\brand'
New-Item -ItemType Directory -Force $out | Out-Null
New-Item -ItemType Directory -Force $tmp | Out-Null

function New-RoundedPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function Draw-Icon([int]$size, [bool]$full, [string]$file) {
  $s = $size / 512.0
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)

  $rect = New-Object System.Drawing.RectangleF(0, 0, $size, $size)
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $rect,
    [System.Drawing.Color]::FromArgb(255, 32, 37, 46),
    [System.Drawing.Color]::FromArgb(255, 7, 9, 12),
    [float]90)

  $bgPath = $null
  if ($full) {
    $g.FillRectangle($bg, $rect)
  } else {
    $bgPath = New-RoundedPath 0 0 $size $size ([float](118 * $s))
    $g.FillPath($bg, $bgPath)
    $g.SetClip($bgPath)
  }

  # halo derrière la platine
  $haloPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $haloPath.AddEllipse([float](20 * $s), [float](70 * $s), [float](432 * $s), [float](400 * $s))
  $halo = New-Object System.Drawing.Drawing2D.PathGradientBrush($haloPath)
  $halo.CenterColor = [System.Drawing.Color]::FromArgb(40, 255, 138, 30)
  $halo.SurroundColors = [System.Drawing.Color[]]@([System.Drawing.Color]::FromArgb(0, 255, 138, 30))
  $g.FillPath($halo, $haloPath)

  # disque vinyle
  $discPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $discPath.AddEllipse([float](82 * $s), [float](118 * $s), [float](308 * $s), [float](308 * $s))
  $disc = New-Object System.Drawing.Drawing2D.PathGradientBrush($discPath)
  $disc.CenterPoint = New-Object System.Drawing.PointF([float](180 * $s), [float](215 * $s))
  $disc.CenterColor = [System.Drawing.Color]::FromArgb(255, 43, 48, 57)
  $disc.SurroundColors = [System.Drawing.Color[]]@([System.Drawing.Color]::FromArgb(255, 5, 7, 10))
  $g.FillPath($disc, $discPath)

  $rimPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(32, 255, 255, 255), [float](3 * $s))
  $g.DrawEllipse($rimPen, [float](82 * $s), [float](118 * $s), [float](308 * $s), [float](308 * $s))

  $groovePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(15, 255, 255, 255), [float](2.4 * $s))
  foreach ($r in 136, 118, 100, 82, 66) {
    $g.DrawEllipse($groovePen, [float]((236 - $r) * $s), [float]((272 - $r) * $s), [float](2 * $r * $s), [float](2 * $r * $s))
  }

  # reflet
  $shinePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(56, 255, 179, 92), [float](3 * $s))
  $shinePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $shinePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawArc($shinePen, [float](106 * $s), [float](142 * $s), [float](260 * $s), [float](260 * $s), 200, 60)

  # label
  $labelGlow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(45, 255, 138, 30))
  $g.FillEllipse($labelGlow, [float]((236 - 60) * $s), [float]((272 - 60) * $s), [float](120 * $s), [float](120 * $s))
  $labelRect = New-Object System.Drawing.RectangleF([float](182 * $s), [float](218 * $s), [float](108 * $s), [float](108 * $s))
  $labelBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $labelRect,
    [System.Drawing.Color]::FromArgb(255, 255, 215, 155),
    [System.Drawing.Color]::FromArgb(255, 255, 106, 0),
    [float]90)
  $g.FillEllipse($labelBrush, $labelRect)
  $labelRing = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(115, 255, 215, 155), [float](2 * $s))
  $g.DrawEllipse($labelRing, [float]((236 - 49) * $s), [float]((272 - 49) * $s), [float](98 * $s), [float](98 * $s))
  $hole = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 8, 9, 12))
  $g.FillEllipse($hole, [float]((236 - 8) * $s), [float]((272 - 8) * $s), [float](16 * $s), [float](16 * $s))

  # bras
  $baseRect = New-Object System.Drawing.RectangleF([float](392 * $s), [float](86 * $s), [float](64 * $s), [float](64 * $s))
  $baseBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $baseRect,
    [System.Drawing.Color]::FromArgb(255, 60, 67, 77),
    [System.Drawing.Color]::FromArgb(255, 20, 23, 27),
    [float]90)
  $basePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 5, 7, 10), [float](3 * $s))
  $g.FillEllipse($baseBrush, [float]((424 - 32) * $s), [float]((118 - 32) * $s), [float](64 * $s), [float](64 * $s))
  $g.DrawEllipse($basePen, [float]((424 - 32) * $s), [float]((118 - 32) * $s), [float](64 * $s), [float](64 * $s))
  $pivot = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(165, 139, 147, 161))
  $g.FillEllipse($pivot, [float]((424 - 11) * $s), [float]((118 - 11) * $s), [float](22 * $s), [float](22 * $s))

  $armRect = New-Object System.Drawing.RectangleF([float](320 * $s), [float](130 * $s), [float](100 * $s), [float](110 * $s))
  $armBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $armRect,
    [System.Drawing.Color]::FromArgb(255, 223, 228, 234),
    [System.Drawing.Color]::FromArgb(255, 114, 124, 137),
    [float]90)
  $armPen = New-Object System.Drawing.Pen($armBrush, [float](16 * $s))
  $armPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $armPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawLine($armPen, [float](410 * $s), [float](140 * $s), [float](326 * $s), [float](234 * $s))

  # tête de lecture
  $state = $g.Save()
  $g.TranslateTransform([float](318 * $s), [float](246 * $s))
  $g.RotateTransform([float]128)
  $shellPath = New-RoundedPath ([float](-21 * $s)) ([float](-11 * $s)) ([float](42 * $s)) ([float](22 * $s)) ([float](7 * $s))
  $shellBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 24, 28, 34))
  $shellPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 58, 65, 75), [float](2 * $s))
  $g.FillPath($shellBrush, $shellPath)
  $g.DrawPath($shellPen, $shellPath)
  $cart = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 138, 30))
  $g.FillRectangle($cart, [float](9 * $s), [float](-6 * $s), [float](11 * $s), [float](12 * $s))
  $g.Restore($state)

  # pitch
  $slotPath = New-RoundedPath ([float](450 * $s)) ([float](252 * $s)) ([float](12 * $s)) ([float](152 * $s)) ([float](6 * $s))
  $slotBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 4, 6, 10))
  $slotPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 0, 0, 0), [float](2 * $s))
  $g.FillPath($slotBrush, $slotPath)
  $g.DrawPath($slotPen, $slotPath)

  $capPath = New-RoundedPath ([float](441 * $s)) ([float](300 * $s)) ([float](30 * $s)) ([float](26 * $s)) ([float](5 * $s))
  $g.FillPath($baseBrush, $capPath)
  $g.DrawPath($slotPen, $capPath)
  $cyanPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 63, 228, 255), [float](2.5 * $s))
  $cyanPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $cyanPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawLine($cyanPen, [float](447 * $s), [float](313 * $s), [float](465 * $s), [float](313 * $s))

  $g.ResetClip()

  # cadre intérieur
  $borderPath = New-RoundedPath ([float](5 * $s)) ([float](5 * $s)) ([float]($size - 10 * $s)) ([float]($size - 10 * $s)) ([float](113 * $s))
  $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(18, 255, 255, 255), [float](2 * $s))
  $g.DrawPath($borderPen, $borderPath)

  $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)

  foreach ($o in @($g, $bmp, $bg, $halo, $disc, $rimPen, $groovePen, $shinePen, $labelGlow, $labelBrush,
                   $labelRing, $hole, $baseBrush, $basePen, $pivot, $armBrush, $armPen, $shellBrush, $shellPen,
                   $cart, $slotBrush, $slotPen, $cyanPen, $borderPen)) {
    if ($o) { $o.Dispose() }
  }
  foreach ($p in @($haloPath, $discPath, $shellPath, $slotPath, $capPath, $borderPath)) {
    if ($p) { $p.Dispose() }
  }
  if ($bgPath) { $bgPath.Dispose() }
}

function Resize-Png([string]$srcPath, [int]$size, [string]$dstPath) {
  $src = [System.Drawing.Image]::FromFile($srcPath)
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.DrawImage($src, 0, 0, $size, $size)
  $bmp.Save($dstPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $src.Dispose()
}

$masterRound = Join-Path $tmp 'master-round.png'
$masterFull = Join-Path $tmp 'master-full.png'
Draw-Icon 1024 $false $masterRound
Draw-Icon 1024 $true $masterFull

foreach ($sz in 16, 32, 48, 64, 128, 256) {
  Resize-Png $masterRound $sz (Join-Path $out "favicon-$sz.png")
}
foreach ($sz in 192, 512) {
  Resize-Png $masterFull $sz (Join-Path $out "icon-$sz.png")
}
Resize-Png $masterFull 180 (Join-Path $out 'apple-touch-icon.png')
Resize-Png $masterFull 512 (Join-Path $tmp 'icon-512.png')

Write-Output 'brand icons generated'

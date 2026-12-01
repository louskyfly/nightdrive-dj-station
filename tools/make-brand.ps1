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

  if ($full) {
    $g.FillRectangle($bg, $rect)
  } else {
    $bgPath = New-RoundedPath 0 0 $size $size ([float](118 * $s))
    $g.FillPath($bg, $bgPath)
  }

  # halo
  $haloPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $haloPath.AddEllipse([float](30 * $s), [float](-40 * $s), [float](452 * $s), [float](452 * $s))
  $halo = New-Object System.Drawing.Drawing2D.PathGradientBrush($haloPath)
  $halo.CenterColor = [System.Drawing.Color]::FromArgb(48, 255, 138, 30)
  $halo.SurroundColors = [System.Drawing.Color[]]@([System.Drawing.Color]::FromArgb(0, 255, 138, 30))
  $g.FillPath($halo, $haloPath)

  # cadre intérieur
  $borderPath = New-RoundedPath ([float](5 * $s)) ([float](5 * $s)) ([float]($size - 10 * $s)) ([float]($size - 10 * $s)) ([float](113 * $s))
  $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(18, 255, 255, 255), [float](2 * $s))
  $g.DrawPath($borderPen, $borderPath)

  # sillons
  $ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(15, 255, 255, 255), [float](2 * $s))
  foreach ($r in 182, 148, 114) {
    $g.DrawEllipse($ringPen, [float]((256 - $r) * $s), [float]((248 - $r) * $s), [float](2 * $r * $s), [float](2 * $r * $s))
  }

  $pts = [System.Drawing.PointF[]]@(
    (New-Object System.Drawing.PointF([float](152 * $s), [float](368 * $s))),
    (New-Object System.Drawing.PointF([float](152 * $s), [float](148 * $s))),
    (New-Object System.Drawing.PointF([float](360 * $s), [float](368 * $s))),
    (New-Object System.Drawing.PointF([float](360 * $s), [float](148 * $s)))
  )

  # halo du N
  $glow1 = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(26, 255, 138, 30), [float](96 * $s))
  $glow2 = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(55, 255, 138, 30), [float](72 * $s))
  foreach ($pen in @($glow1, $glow2)) {
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $g.DrawLines($pen, $pts)
  }

  # N dégradé
  $gradRect = New-Object System.Drawing.RectangleF([float](100 * $s), [float](100 * $s), [float](312 * $s), [float](310 * $s))
  $amber = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $gradRect,
    [System.Drawing.Color]::FromArgb(255, 255, 215, 155),
    [System.Drawing.Color]::FromArgb(255, 255, 106, 0),
    [float]90)
  $penN = New-Object System.Drawing.Pen($amber, [float](58 * $s))
  $penN.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $penN.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $penN.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $g.DrawLines($penN, $pts)

  # crossfader
  $cyan = [System.Drawing.Color]::FromArgb(150, 63, 228, 255)
  $penF = New-Object System.Drawing.Pen($cyan, [float](9 * $s))
  $penF.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $penF.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawLine($penF, [float](152 * $s), [float](426 * $s), [float](360 * $s), [float](426 * $s))

  $dark = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 11, 13, 17))
  $g.FillEllipse($dark, [float]((256 - 16) * $s), [float]((426 - 16) * $s), [float](32 * $s), [float](32 * $s))
  $penDot = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(230, 63, 228, 255), [float](7 * $s))
  $g.DrawEllipse($penDot, [float]((256 - 16) * $s), [float]((426 - 16) * $s), [float](32 * $s), [float](32 * $s))

  $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)

  $g.Dispose(); $bmp.Dispose(); $bg.Dispose(); $amber.Dispose(); $penN.Dispose()
  $penF.Dispose(); $penDot.Dispose(); $dark.Dispose(); $halo.Dispose(); $ringPen.Dispose(); $borderPen.Dispose()
  $haloPath.Dispose(); $borderPath.Dispose()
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

# Genera los íconos PNG de la app (recibo blanco con "S/" sobre fondo verde).
# Uso (desde la carpeta del proyecto):
#   powershell -ExecutionPolicy Bypass -File icons\generar-iconos.ps1
# Solo hace falta volver a ejecutarlo si se cambia el diseño del ícono.

Add-Type -AssemblyName System.Drawing

$carpeta = $PSScriptRoot
$verde = [System.Drawing.ColorTranslator]::FromHtml('#0a7a57')
$verdeClaro = [System.Drawing.ColorTranslator]::FromHtml('#bfe6d5')
$blanco = [System.Drawing.Color]::White

# Todo se dibuja en un espacio de 512 x 512 y luego se escala.
function New-RutaRedondeada([float]$x, [float]$y, [float]$ancho, [float]$alto, [float]$radio) {
    $ruta = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $radio * 2
    $ruta.AddArc($x, $y, $d, $d, 180, 90)
    $ruta.AddArc($x + $ancho - $d, $y, $d, $d, 270, 90)
    $ruta.AddArc($x + $ancho - $d, $y + $alto - $d, $d, $d, 0, 90)
    $ruta.AddArc($x, $y + $alto - $d, $d, $d, 90, 90)
    $ruta.CloseFigure()
    return $ruta
}

function New-RutaRecibo {
    # Recibo: esquinas de arriba redondeadas y borde de abajo en zigzag.
    $izq = 136; $der = 376; $arriba = 100; $abajo = 412; $radio = 24
    $dientes = 6; $profundidad = 22
    $ruta = New-Object System.Drawing.Drawing2D.GraphicsPath
    $ruta.AddArc($izq, $arriba, $radio * 2, $radio * 2, 180, 90)
    $ruta.AddArc($der - $radio * 2, $arriba, $radio * 2, $radio * 2, 270, 90)
    $ruta.AddLine($der, $arriba + $radio, $der, $abajo)
    $anchoDiente = ($der - $izq) / $dientes
    $puntos = @()
    for ($i = 0; $i -lt $dientes; $i++) {
        $x = $der - $i * $anchoDiente
        $puntos += New-Object System.Drawing.PointF(($x - $anchoDiente / 2), ($abajo - $profundidad))
        $puntos += New-Object System.Drawing.PointF(($x - $anchoDiente), $abajo)
    }
    $ruta.AddLines([System.Drawing.PointF[]]$puntos)
    $ruta.AddLine($izq, $abajo, $izq, $arriba + $radio)
    $ruta.CloseFigure()
    return $ruta
}

function Save-Icono([int]$tamano, [string]$nombre, [bool]$fondoCompleto) {
    $imagen = New-Object System.Drawing.Bitmap($tamano, $tamano, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($imagen)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.ScaleTransform($tamano / 512, $tamano / 512)

    # Fondo: cuadrado completo (Android/iPhone lo recortan) o redondeado.
    $pincelVerde = New-Object System.Drawing.SolidBrush($verde)
    if ($fondoCompleto) {
        $g.FillRectangle($pincelVerde, 0, 0, 512, 512)
    } else {
        $g.FillPath($pincelVerde, (New-RutaRedondeada 0 0 512 512 112))
    }

    # Recibo blanco (dentro de la "zona segura" de los íconos adaptables).
    $g.FillPath((New-Object System.Drawing.SolidBrush($blanco)), (New-RutaRecibo))

    # "S/" en verde.
    $fuente = New-Object System.Drawing.Font('Segoe UI', 118, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $formato = New-Object System.Drawing.StringFormat
    $formato.Alignment = [System.Drawing.StringAlignment]::Center
    $formato.LineAlignment = [System.Drawing.StringAlignment]::Center
    $g.DrawString('S/', $fuente, $pincelVerde, (New-Object System.Drawing.RectangleF(136, 128, 240, 160)), $formato)

    # Dos líneas como renglones del recibo.
    $pincelClaro = New-Object System.Drawing.SolidBrush($verdeClaro)
    $g.FillPath($pincelClaro, (New-RutaRedondeada 181 300 150 16 8))
    $g.FillPath($pincelClaro, (New-RutaRedondeada 206 334 100 16 8))

    $g.Dispose()
    $imagen.Save((Join-Path $carpeta $nombre), [System.Drawing.Imaging.ImageFormat]::Png)
    $imagen.Dispose()
    Write-Output "Creado: $nombre ($tamano x $tamano)"
}

Save-Icono 192 'icono-192.png' $false
Save-Icono 512 'icono-512.png' $false
Save-Icono 512 'icono-maskable-512.png' $true
Save-Icono 180 'apple-touch-icon.png' $true
Save-Icono 32 'favicon-32.png' $false

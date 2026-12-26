import AppKit

let outputDir = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "AppIcon.iconset"
try? FileManager.default.createDirectory(atPath: outputDir, withIntermediateDirectories: true)

func drawIcon(pixelSize: Int, path: String) {
    let size = CGFloat(pixelSize)
    let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: pixelSize,
        pixelsHigh: pixelSize,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    )!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)

    // Teal rounded background
    let rect = NSRect(x: size * 0.06, y: size * 0.06, width: size * 0.88, height: size * 0.88)
    let bg = NSBezierPath(roundedRect: rect, xRadius: size * 0.22, yRadius: size * 0.22)
    NSColor(calibratedRed: 0.051, green: 0.580, blue: 0.533, alpha: 1.0).setFill()
    bg.fill()

    // White medical heart badge
    let cx = size * 0.5
    let cy = size * 0.5
    let r = size * 0.25
    let heart = NSBezierPath()
    heart.move(to: NSPoint(x: cx, y: cy - r * 1.05))
    heart.curve(
        to: NSPoint(x: cx - r * 1.15, y: cy + r * 0.35),
        controlPoint1: NSPoint(x: cx - r * 0.7, y: cy - r * 0.55),
        controlPoint2: NSPoint(x: cx - r * 1.25, y: cy - r * 0.05)
    )
    heart.curve(
        to: NSPoint(x: cx, y: cy + r * 0.65),
        controlPoint1: NSPoint(x: cx - r * 1.05, y: cy + r * 1.05),
        controlPoint2: NSPoint(x: cx - r * 0.25, y: cy + r * 1.1)
    )
    heart.curve(
        to: NSPoint(x: cx + r * 1.15, y: cy + r * 0.35),
        controlPoint1: NSPoint(x: cx + r * 0.25, y: cy + r * 1.1),
        controlPoint2: NSPoint(x: cx + r * 1.05, y: cy + r * 1.05)
    )
    heart.curve(
        to: NSPoint(x: cx, y: cy - r * 1.05),
        controlPoint1: NSPoint(x: cx + r * 1.25, y: cy - r * 0.05),
        controlPoint2: NSPoint(x: cx + r * 0.7, y: cy - r * 0.55)
    )
    heart.close()
    NSColor.white.setFill()
    heart.fill()

    // Teal cross centered in heart
    NSColor(calibratedRed: 0.051, green: 0.580, blue: 0.533, alpha: 1.0).setFill()
    let armW = size * 0.08
    let armL = size * 0.24
    NSBezierPath(rect: NSRect(x: cx - armW / 2, y: cy - armL / 2 + size * 0.02, width: armW, height: armL)).fill()
    NSBezierPath(rect: NSRect(x: cx - armL / 2, y: cy - armW / 2 + size * 0.02, width: armL, height: armW)).fill()

    NSGraphicsContext.restoreGraphicsState()
    if let png = rep.representation(using: .png, properties: [:]) {
        try? png.write(to: URL(fileURLWithPath: path))
    }
}

let specs: [(Int, String)] = [
    (16, "icon_16x16.png"),
    (32, "icon_16x16@2x.png"),
    (32, "icon_32x32.png"),
    (64, "icon_32x32@2x.png"),
    (128, "icon_128x128.png"),
    (256, "icon_128x128@2x.png"),
    (256, "icon_256x256.png"),
    (512, "icon_256x256@2x.png"),
    (512, "icon_512x512.png"),
    (1024, "icon_512x512@2x.png"),
]

for (px, name) in specs {
    drawIcon(pixelSize: px, path: "\(outputDir)/\(name)")
}

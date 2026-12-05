// Renders img/og-image.png (1200x630), the preview shown when winkleqr.com is shared.
// macOS only: `swift scripts/render-og-image.swift img/og-image.png`. Brand mark geometry matches the app icon.
import AppKit

let size = CGSize(width: 1200, height: 630)
let image = NSImage(size: size, flipped: true) { _ in
  let context = NSGraphicsContext.current!.cgContext
  let colour = { (hex: UInt32) in
    NSColor(srgbRed: CGFloat(hex >> 16 & 0xFF) / 255, green: CGFloat(hex >> 8 & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
  }

  let gradient = NSGradient(starting: colour(0x0B5F58), ending: colour(0x00433E))!
  gradient.draw(in: CGRect(origin: .zero, size: size), angle: 90)

  // Brand mark: three finder eyes and the closed amber eye, on a 48-unit grid scaled to 300 px.
  context.saveGState()
  context.translateBy(x: 800, y: 165)
  context.scaleBy(x: 300 / 48, y: 300 / 48)
  let finders = CGMutablePath()
  for (x, y) in [(0.0, 0.0), (27.0, 0.0), (0.0, 27.0)] {
    finders.addRoundedRect(in: CGRect(x: x, y: y, width: 21, height: 21), cornerWidth: 5, cornerHeight: 5)
    finders.addRoundedRect(in: CGRect(x: x + 3, y: y + 3, width: 15, height: 15), cornerWidth: 2, cornerHeight: 2)
    finders.addRoundedRect(in: CGRect(x: x + 6, y: y + 6, width: 9, height: 9), cornerWidth: 2, cornerHeight: 2)
  }
  context.addPath(finders)
  context.setFillColor(colour(0xE4FFFA).cgColor)
  context.fillPath(using: .evenOdd)
  let eye = CGMutablePath()
  eye.move(to: CGPoint(x: 29, y: 33))
  eye.addQuadCurve(to: CGPoint(x: 46, y: 33), control: CGPoint(x: 37.5, y: 43))
  for (from, to) in [((32.4, 36.2), (29.98, 39.63)), ((37.5, 38.0), (37.5, 42.2)), ((42.6, 36.2), (45.02, 39.63))] {
    eye.move(to: CGPoint(x: from.0, y: from.1))
    eye.addLine(to: CGPoint(x: to.0, y: to.1))
  }
  context.addPath(eye)
  context.setStrokeColor(colour(0xFFB875).cgColor)
  context.setLineWidth(3)
  context.setLineCap(.round)
  context.strokePath()
  context.restoreGState()

  func draw(_ text: String, at point: CGPoint, size: CGFloat, weight: NSFont.Weight, hex: UInt32, width: CGFloat = 660) {
    let style = NSMutableParagraphStyle()
    style.lineHeightMultiple = 0.95
    NSAttributedString(string: text, attributes: [
      .font: NSFont.systemFont(ofSize: size, weight: weight), .foregroundColor: colour(hex), .paragraphStyle: style,
      .kern: -size * 0.02,
    ]).draw(with: CGRect(x: point.x, y: point.y, width: width, height: 400), options: [.usesLineFragmentOrigin])
  }
  draw("Winkle QR", at: CGPoint(x: 80, y: 86), size: 34, weight: .semibold, hex: 0xFFB875)
  draw("Free QR code generator that can't spy on you", at: CGPoint(x: 80, y: 146), size: 66, weight: .heavy, hex: 0xFFFFFF)
  draw("No sign-up · No watermark · Never expires\nNothing you type leaves your device", at: CGPoint(x: 80, y: 420), size: 30, weight: .medium, hex: 0xB7EDE5)
  draw("winkleqr.com", at: CGPoint(x: 80, y: 540), size: 28, weight: .bold, hex: 0xFFFFFF)
  return true
}

let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 1200, pixelsHigh: 630, bitsPerSample: 8, samplesPerPixel: 4,
  hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
image.draw(in: CGRect(origin: .zero, size: size))
NSGraphicsContext.restoreGraphicsState()
try bitmap.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))

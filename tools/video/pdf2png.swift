// swift pdf2png.swift in.pdf out  ->  out-1.png, out-2.png ... at 200 dots an inch
import PDFKit
let d = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1]))!
for i in 0..<min(d.pageCount, 40) {
  let page = d.page(at: i)!, box = page.bounds(for: .mediaBox), s = 200.0 / 72.0
  let r = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(box.width * s), pixelsHigh: Int(box.height * s), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  let c = NSGraphicsContext(bitmapImageRep: r)!.cgContext
  c.setFillColor(.white); c.fill(CGRect(x: 0, y: 0, width: r.pixelsWide, height: r.pixelsHigh)); c.scaleBy(x: s, y: s); page.draw(with: .mediaBox, to: c)
  try! r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(CommandLine.arguments[2])-\(i + 1).png"))
}

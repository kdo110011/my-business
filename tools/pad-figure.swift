// Usage: swift pad-figure.swift <in.png> <out.png> <size>  — вписывает картинку в прозрачный квадрат с полями 6%.
import AppKit
let a = CommandLine.arguments
let S = Int(a[3])!
let img = NSBitmapImageRep(data: try! Data(contentsOf: URL(fileURLWithPath: a[1])))!
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: S, pixelsHigh: S, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
NSGraphicsContext.current!.imageInterpolation = .high
let box = CGFloat(S) * 0.88
let w = CGFloat(img.pixelsWide), h = CGFloat(img.pixelsHigh)
let k = min(box / w, box / h)
let r = NSRect(x: (CGFloat(S) - w*k)/2, y: (CGFloat(S) - h*k)/2, width: w*k, height: h*k)
img.draw(in: r)
NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[2]))

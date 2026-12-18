// Usage: swift convert-video.swift <in.mp4> <out.mp4> <width> <height> <speed> <cover.jpg>
// Центр-кроп до нужной пропорции, без звука, ускорение speed, обложка с кадра ~85%.
import AVFoundation
import AppKit

let a = CommandLine.arguments
let inURL = URL(fileURLWithPath: a[1]), outURL = URL(fileURLWithPath: a[2])
let W = CGFloat(Double(a[3])!), H = CGFloat(Double(a[4])!)
let speed = Double(a[5])!
let coverURL = URL(fileURLWithPath: a[6])
try? FileManager.default.removeItem(at: outURL)

let asset = AVURLAsset(url: inURL)
let sem = DispatchSemaphore(value: 0)
Task {
  let vt = try await asset.loadTracks(withMediaType: .video)[0]
  let dur = try await asset.load(.duration)
  let size = try await vt.load(.naturalSize)
  let comp = AVMutableComposition()
  let ct = comp.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid)!
  try ct.insertTimeRange(CMTimeRange(start: .zero, duration: dur), of: vt, at: .zero)
  let newDur = CMTimeMultiplyByFloat64(dur, multiplier: 1.0 / speed)
  ct.scaleTimeRange(CMTimeRange(start: .zero, duration: dur), toDuration: newDur)
  let s = max(W / size.width, H / size.height)
  let tx = (W - size.width * s) / 2, ty = (H - size.height * s) / 2
  let inst = AVMutableVideoCompositionInstruction()
  inst.timeRange = CMTimeRange(start: .zero, duration: newDur)
  let li = AVMutableVideoCompositionLayerInstruction(assetTrack: ct)
  li.setTransform(CGAffineTransform(scaleX: s, y: s).concatenating(CGAffineTransform(translationX: tx, y: ty)), at: .zero)
  inst.layerInstructions = [li]
  let vc = AVMutableVideoComposition()
  vc.instructions = [inst]; vc.renderSize = CGSize(width: W, height: H); vc.frameDuration = CMTime(value: 1, timescale: 30)
  let ex = AVAssetExportSession(asset: comp, presetName: AVAssetExportPresetMediumQuality)!
  ex.videoComposition = vc; ex.outputURL = outURL; ex.outputFileType = .mp4; ex.shouldOptimizeForNetworkUse = true
  await ex.export()
  print("status", ex.status.rawValue, ex.error?.localizedDescription ?? "")
  // cover
  let g = AVAssetImageGenerator(asset: AVURLAsset(url: outURL)); g.appliesPreferredTrackTransform = true
  let od = try await AVURLAsset(url: outURL).load(.duration)
  let img = try await g.image(at: CMTimeMultiplyByFloat64(od, multiplier: 0.85)).image
  let rep = NSBitmapImageRep(cgImage: img)
  try rep.representation(using: .jpeg, properties: [.compressionFactor: 0.82])!.write(to: coverURL)
  print("done", CMTimeGetSeconds(od))
  sem.signal()
}
sem.wait()

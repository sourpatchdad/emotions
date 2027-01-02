// Reads the words in pictures of the screen, on a Mac. A picture that is named "hides" may not show a word of the made-up note, and one
// that is named "shows" has to, or a picture of nothing would pass.
//
//   swift scripts/native/read.swift FOLDER WORD
import AppKit
import Vision

let folder = URL(fileURLWithPath: CommandLine.arguments[1])
let word = CommandLine.arguments[2].lowercased()
let pictures = try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil).filter { $0.pathExtension == "png" }.sorted { $0.path < $1.path }
var wrong = 0, looked = 0
for picture in pictures {
  let name = picture.lastPathComponent
  guard let image = NSImage(contentsOf: picture)?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { continue }
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  try VNImageRequestHandler(cgImage: image).perform([request])
  let text = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " | ")
  let there = text.lowercased().contains(word)
  let bad = (name.hasPrefix("hides") && there) || (name.hasPrefix("shows") && !there)
  if name.hasPrefix("hides") || name.hasPrefix("shows") { looked += 1 }
  if bad { wrong += 1 }
  print("\(bad ? "WRONG" : "ok   ") \(name): \(text.prefix(300))")
}
print("\(looked) pictures looked at, \(wrong) wrong")
exit(wrong > 0 || looked == 0 ? 1 : 0)

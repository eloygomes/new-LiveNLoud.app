import AppKit
import Foundation
import Vision

guard CommandLine.arguments.count > 1 else {
  fputs("Usage: swift extract_drum_pattern_text.swift image.png [...]\n", stderr)
  exit(2)
}

for path in CommandLine.arguments.dropFirst() {
  guard
    let image = NSImage(contentsOfFile: path),
    let data = image.tiffRepresentation,
    let bitmap = NSBitmapImageRep(data: data),
    let cgImage = bitmap.cgImage
  else { continue }

  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  request.usesLanguageCorrection = false
  request.recognitionLanguages = ["en-US"]
  try VNImageRequestHandler(cgImage: cgImage).perform([request])

  print("PAGE\t\(URL(fileURLWithPath: path).lastPathComponent)")
  let observations = (request.results ?? []).sorted {
    if abs($0.boundingBox.midY - $1.boundingBox.midY) > 0.01 {
      return $0.boundingBox.midY > $1.boundingBox.midY
    }
    return $0.boundingBox.minX < $1.boundingBox.minX
  }
  for observation in observations {
    guard let candidate = observation.topCandidates(1).first else { continue }
    let box = observation.boundingBox
    print(String(format: "%.5f\t%.5f\t%.5f\t%.5f\t%@", box.minX, box.minY, box.width, box.height, candidate.string))
  }
}

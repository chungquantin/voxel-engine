import { spawn, spawnSync } from 'node:child_process';
import { rmSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Picture } from '../draw/render.ts';

// macOS can write H.264 by itself. Raw RGBA frames come in on standard input.
const SWIFT = `import AVFoundation
import Accelerate
let a = CommandLine.arguments, w = Int(a[2])!, h = Int(a[3])!, fps = Double(a[4])!, W = w & ~1, H = h & ~1
let out = try AVAssetWriter(outputURL: URL(fileURLWithPath: a[1]), fileType: .mp4)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H,
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: max(2_000_000, Int(Double(W * H) * fps * 0.35)), AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel]])
input.expectsMediaDataInRealTime = false
let feed = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H])
out.add(input); guard out.startWriting() else { fatalError(String(describing: out.error)) }; out.startSession(atSourceTime: .zero)
var n = 0; let size = w * h * 4
while true {
  var d = Data(); while d.count < size { let c = FileHandle.standardInput.readData(ofLength: size - d.count); if c.isEmpty { break }; d.append(c) }
  if d.count < size { break }
  while !input.isReadyForMoreMediaData { usleep(1000) }
  var b: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, feed.pixelBufferPool!, &b); let p = b!; CVPixelBufferLockBaseAddress(p, [])
  let t = CVPixelBufferGetBaseAddress(p)!.assumingMemoryBound(to: UInt8.self), row = CVPixelBufferGetBytesPerRow(p)
  d.withUnsafeMutableBytes { (s: UnsafeMutableRawBufferPointer) in
    var from = vImage_Buffer(data: s.baseAddress!, height: vImagePixelCount(H), width: vImagePixelCount(W), rowBytes: w * 4), to = vImage_Buffer(data: t, height: vImagePixelCount(H), width: vImagePixelCount(W), rowBytes: row); let order: [UInt8] = [2, 1, 0, 3]
    vImagePermuteChannels_ARGB8888(&from, &to, order, vImage_Flags(kvImageNoFlags)) }
  CVPixelBufferUnlockBaseAddress(p, []); feed.append(p, withPresentationTime: CMTime(value: Int64(n) * 1000, timescale: Int32(fps * 1000))); n += 1
}
input.markAsFinished(); let done = DispatchSemaphore(value: 0); out.finishWriting { done.signal() }; done.wait()
if out.status != .completed { fatalError(String(describing: out.error)) }
`;
const has = (c: string, a: string[]) => spawnSync(c, a, { stdio: 'ignore' }).status === 0;
/** Writes H.264 with ffmpeg when it is installed, or with the Mac's own encoder. */
export async function mp4(frames: Picture[] | AsyncIterable<Picture>, fps: number, path: string, size?: [number, number]): Promise<string> {
  const [w, h] = size ?? [(frames as Picture[])[0].width, (frames as Picture[])[0].height], dir = mkdtempSync(join(tmpdir(), 'voxel-')); rmSync(path, { force: true });
  try {
    let cmd: [string, string[]];
    if (has('ffmpeg', ['-version'])) cmd = ['ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', `${fps}`, '-i', '-', '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path]];
    else if (process.platform === 'darwin' && has('xcrun', ['--find', 'swift'])) { const f = join(dir, 'encode.swift'); writeFileSync(f, SWIFT); cmd = ['xcrun', ['swift', '-O', f, path, `${w}`, `${h}`, `${fps}`]]; }
    else throw new Error('Writing .mp4 needs ffmpeg. Install it, or write .gif or .apng, which need nothing.');
    await new Promise<void>((yes, no) => {
      const p = spawn(cmd[0], cmd[1], { stdio: ['pipe', 'ignore', 'pipe'] }); let err = ''; p.stderr.on('data', (d) => (err += d)); p.stdin.on('error', () => {}); p.on('error', no); p.on('close', (c) => (c === 0 ? yes() : no(new Error(`The video encoder stopped: ${err.slice(-600)}`))));
      let go = () => {}, gone = false; p.stdin.on('drain', () => go()); p.on('close', () => { gone = true; go(); });
      void (async () => { for await (const f of frames) { if (gone) return; if (!p.stdin.write(f.data)) await new Promise<void>((r) => (go = r)); } p.stdin.end(); })().catch((e) => { p.kill(); no(e); });
    });
    return cmd[0] === 'ffmpeg' ? 'ffmpeg' : 'macOS';
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

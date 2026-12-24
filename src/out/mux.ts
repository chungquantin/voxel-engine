import { spawnSync } from 'node:child_process';
import { mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SWIFT = `import AVFoundation
let a = CommandLine.arguments, v = AVURLAsset(url: URL(fileURLWithPath: a[1])), s = AVURLAsset(url: URL(fileURLWithPath: a[2])), mix = AVMutableComposition()
let vt = v.tracks(withMediaType: .video)[0], st = s.tracks(withMediaType: .audio)[0], long = vt.timeRange.duration
try mix.addMutableTrack(withMediaType: .video, preferredTrackID: 1)!.insertTimeRange(CMTimeRange(start: .zero, duration: long), of: vt, at: .zero)
try mix.addMutableTrack(withMediaType: .audio, preferredTrackID: 2)!.insertTimeRange(CMTimeRange(start: .zero, duration: CMTimeMinimum(long, st.timeRange.duration)), of: st, at: .zero)
let e = AVAssetExportSession(asset: mix, presetName: AVAssetExportPresetPassthrough)!; e.outputURL = URL(fileURLWithPath: a[3]); e.outputFileType = .mp4; e.shouldOptimizeForNetworkUse = true
let done = DispatchSemaphore(value: 0); e.exportAsynchronously { done.signal() }; done.wait(); if e.status != .completed { fatalError(String(describing: e.error)) }
`;
/** Puts sound on a finished .mp4. The pictures are copied as they are, so this takes seconds. Any sound already there is replaced. */
export function mux(video: string, sound: Uint8Array, out: string) {
  const dir = mkdtempSync(join(tmpdir(), 'voxel-')), run = (c: string, a: string[]) => { const r = spawnSync(c, a, { encoding: 'utf8' }); if (r.status) throw new Error(`Putting sound on the film failed: ${(r.stderr || String(r.error)).slice(-500)}`); }, w = join(dir, 'a.wav'), to = `${out}.part.mp4`; try {
    writeFileSync(w, sound); rmSync(to, { force: true });
    if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0) run('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-i', w, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', to]);
    else if (process.platform === 'darwin') { const m = join(dir, 'a.m4a'), f = join(dir, 'mux.swift'); run('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '192000', w, m]); writeFileSync(f, SWIFT); run('xcrun', ['swift', f, video, m, to]); }
    else throw new Error('Putting sound on an .mp4 needs ffmpeg.'); renameSync(to, out);
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(to, { force: true }); }
}

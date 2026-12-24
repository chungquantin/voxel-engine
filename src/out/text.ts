import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Caption } from '../film.ts';

/** A drawn caption: straight-alpha RGBA and where it sits in the picture. */
export interface Lettering { x: number; y: number; width: number; height: number; data: Uint8Array }
// The Mac sets type with its own fonts, so every Vietnamese mark is right.
const SWIFT = `import AppKit
let a = CommandLine.arguments, W = CGFloat(Double(a[2])!), H = CGFloat(Double(a[3])!), dir = a[4]
let list = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: a[1]))) as! [[String: String]]; var info: [[Int]] = []
for (i, c) in list.enumerated() {
  let kind = c["style"]!, bubble = kind == "left" || kind == "right", u = W / 1080, size = (kind == "title" ? 74 : kind == "told" ? 72 : kind == "note" ? 32 : bubble ? 52 : 56) * u
  let base = NSFont.systemFont(ofSize: size, weight: kind == "title" || kind == "told" ? .heavy : kind == "note" ? .semibold : .bold), font = NSFont(descriptor: base.fontDescriptor.withDesign(.rounded) ?? base.fontDescriptor, size: size) ?? base
  var lit = NSRange(location: 0, length: 0); let para = NSMutableParagraphStyle(); para.alignment = bubble ? .left : .center; para.lineSpacing = 6 * u
  let ink: NSColor = kind == "left" ? NSColor(white: 0.12, alpha: 1) : .white, t = NSMutableAttributedString(string: c["text"]!, attributes: [.font: font, .paragraphStyle: para, .foregroundColor: ink])
  if let k = Int(c["mark"] ?? "") { let s = c["text"]! as NSString; var at = 0, n = 0; while at < s.length { let r = s.rangeOfCharacter(from: .whitespacesAndNewlines, options: [], range: NSRange(location: at, length: s.length - at)), end = r.location == NSNotFound ? s.length : r.location; if n == k { lit = NSRange(location: at, length: end - at) }; n += 1; at = end + 1 } }
  if lit.length > 0 { t.addAttribute(.foregroundColor, value: NSColor(red: 1, green: 0.8, blue: 0.24, alpha: 1), range: lit) }
  let r = t.boundingRect(with: NSSize(width: (bubble ? 700 : 900) * u, height: 2000), options: [.usesLineFragmentOrigin]), padX = (bubble ? 40 : 30) * u, padY = (bubble ? 26 : 30) * u, w = Int(ceil(r.width + padX * 2)), h = Int(ceil(r.height + padY * 2))
  let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  NSGraphicsContext.current = NSGraphicsContext(cgContext: ctx, flipped: false); let box = NSRect(x: padX, y: padY, width: ceil(r.width) + 4, height: ceil(r.height) + 4)
  if bubble { (kind == "left" ? NSColor(white: 0.97, alpha: 0.97) : NSColor(red: 0.16, green: 0.49, blue: 0.96, alpha: 0.97)).setFill(); NSBezierPath(roundedRect: NSRect(x: 0, y: 0, width: w, height: h), xRadius: 38 * u, yRadius: 38 * u).fill() }
  else { let s = NSShadow(); s.shadowColor = NSColor(white: 0, alpha: 0.95); s.shadowBlurRadius = 12 * u; s.shadowOffset = NSSize(width: 0, height: -2 * u); let m = NSMutableAttributedString(attributedString: t); m.addAttribute(.shadow, value: s, range: NSRange(location: 0, length: m.length)); m.draw(with: box, options: [.usesLineFragmentOrigin]); m.draw(with: box, options: [.usesLineFragmentOrigin]) }
  t.draw(with: box, options: [.usesLineFragmentOrigin]); NSGraphicsContext.current?.flushGraphics()
  try Data(bytes: ctx.data!, count: w * h * 4).write(to: URL(fileURLWithPath: dir + "/\\(i).rgba")); info.append([w, h])
}
print(String(data: try JSONSerialization.data(withJSONObject: info), encoding: .utf8)!)
`;
/** Draws every caption once. Lines sit above the buttons and the description that phone apps lay over a tall video. */
export function letter(list: Caption[], width: number, height: number): Lettering[] {
  if (!list.length) return []; if (process.platform !== 'darwin' || spawnSync('xcrun', ['--find', 'swift'], { stdio: 'ignore' }).status) throw new Error('Drawing captions needs a Mac with Xcode\'s command line tools. Film without them with --wordless.');
  const dir = mkdtempSync(join(tmpdir(), 'voxel-')); try {
    writeFileSync(join(dir, 'a.swift'), SWIFT); writeFileSync(join(dir, 'a.json'), JSON.stringify(list.map((c) => ({ text: c.text, style: c.style ?? 'line', ...(c.mark === undefined ? {} : { mark: `${c.mark}` }) })))); const r = spawnSync('xcrun', ['swift', join(dir, 'a.swift'), join(dir, 'a.json'), `${width}`, `${height}`, dir], { encoding: 'utf8' }); if (r.status) throw new Error(`Captions could not be drawn: ${r.stderr.slice(-500)}`);
    return (JSON.parse(r.stdout.trim().split('\n').at(-1)!) as [number, number][]).map(([w, h], i) => { const data = new Uint8Array(readFileSync(join(dir, `${i}.rgba`))), c = list[i], s = c.style ?? 'line'; for (let k = 0; k < data.length; k += 4) { const a = data[k + 3]; if (a && a < 255) for (let j = 0; j < 3; j++) data[k + j] = Math.min(255, Math.round((data[k + j] * 255) / a)); } const at = c.at ?? (s === 'line' ? 0.7 : s === 'title' ? 0.4 : 0.2); return { width: w, height: h, data, x: Math.round(s === 'left' ? width * 0.07 : s === 'right' ? width * 0.93 - w : (width - w) / 2), y: Math.round(at * height - h / 2) }; });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

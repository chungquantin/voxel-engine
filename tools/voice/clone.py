"""Your own voice, read by VieNeu-TTS (Apache 2.0, runs on this computer). Only clone a voice you have the right to use.

  python tools/voice/clone.py learn voices/me.npz TAKES_DIR     timbre from every take, way of speaking from the long ones
  node stories/starship/lines.ts | python tools/voice/clone.py read voices/me.npz OUT_DIR [NAME ...]     lines as JSON [{name, text}] on stdin
"""
import json, os, sys
from pathlib import Path
root = Path(__file__).resolve().parents[2]; os.environ.setdefault("HF_HOME", str(root / "out/voice-clone/hf")); os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
import numpy as np, soundfile as sf
from vieneu import Vieneu

unit = lambda v: np.asarray(v, np.float32).ravel() / (np.linalg.norm(v) + 1e-9)
def learn(tts, file, takes):
    clips = [(p, sf.info(str(p)).duration) for p in sorted(Path(takes).glob("*.wav"))]; clips = [c for c in clips if c[1] < 15]
    got = [(tts.encode_reference(p, denoise=False), d) for p, d in clips]; size = np.linalg.norm(got[0][0][0]); mean = unit(sum(unit(e) * d for (e, _), d in got)) * size
    # The model hears at most 8 seconds of speaking style, so it gets a few to choose from.
    long = sorted(((c, d) for (_, c), d in got if 5 < d < 8), key=lambda x: -x[1])[:3]; assert long, "record at least one line of 5 to 8 seconds"
    Path(file).parent.mkdir(parents=True, exist_ok=True); np.savez(file, emb=mean.reshape(np.shape(got[0][0][0])), **{f"codes{i}": c for i, (c, _) in enumerate(long)}); print(f"learned from {len(clips)} takes, {sum(d for _, d in clips):.0f} s")
def read(tts, file, out, lines, tries=6):
    me = np.load(file); emb = me["emb"].astype(np.float32); styles = [me[k] for k in me.files if k.startswith("codes")]; out = Path(out); out.mkdir(parents=True, exist_ok=True); tmp = out / ".try.wav"
    for l in lines:
        got = []
        for s in range(tries * len(styles)):
            np.random.seed(s); a = np.asarray(tts.infer(l["text"], voice={"speaker_emb": emb, "codes": styles[s % len(styles)]})).ravel(); sf.write(str(tmp), a, 48000); e, _ = tts.encode_reference(tmp, denoise=False); got.append((float(unit(e) @ unit(emb)), len(a) / 48000, a))
        # A reading that is much longer or shorter than the rest has dropped or added words.
        mid = float(np.median([g[1] for g in got])); like, sec, a = max((g for g in got if abs(g[1] / mid - 1) < 0.12), key=lambda g: g[0])
        a = np.clip(a * min(0.9 / (np.abs(a).max() + 1e-9), 0.1 / (np.sqrt((a ** 2).mean()) + 1e-9)), -1, 1); sf.write(str(out / f"{l['name']}.wav"), np.stack([a, a], 1), 48000, subtype="PCM_16"); print(f"{l['name']:12s} like {like:.2f}  {sec:.1f}s  tries {min(g[1] for g in got):.1f}-{max(g[1] for g in got):.1f}s", flush=True)
    tmp.unlink(missing_ok=True)
if __name__ == "__main__":
    what, file, folder = sys.argv[1:4]; tts = Vieneu(mode="v3turbo", backend="onnx"); learn(tts, file, folder) if what == "learn" else read(tts, file, folder, [l for l in json.load(sys.stdin) if not sys.argv[4:] or l['name'] in sys.argv[4:]])

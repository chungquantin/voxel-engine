# Reading in your own voice

`clone.py` reads any lines in a voice learned from about a minute of clean recordings, with [VieNeu-TTS v3 Turbo](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo) (Apache 2.0, Vietnamese and English, no internet needed once downloaded). Clone only your own voice, or one you have permission to use.

```bash
uv venv --python 3.12 out/voice-clone/.venv && uv pip install --python out/voice-clone/.venv/bin/python vieneu==3.9.1
out/voice-clone/.venv/bin/python tools/voice/clone.py learn voices/me.npz stories/starship/voice
node stories/starship/lines.ts | out/voice-clone/.venv/bin/python tools/voice/clone.py read voices/me.npz stories/starship/voice/clone
```

Each line is read many times and the reading closest to the voice is kept, leaving out any that are oddly long or short. Add line names at the end to read only those again. That does not check the words: listen before publishing. `voices/` and every `voice/` folder stay out of the repository.

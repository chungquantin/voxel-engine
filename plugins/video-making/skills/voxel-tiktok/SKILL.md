---
name: voxel-tiktok
description: Make a vertical voxel short (TikTok, Reels, YouTube Shorts) about a real event, a piece of technology, an economic question or a story, end to end with voxel-engine - research with sources, Vietnamese script, the user's learned voice, shots, captions, music, 1080x1920 MP4 and post text. Use it whenever the user wants a new episode, "làm video", "làm clip tiktok", "viết tập mới", "làm tập 2", gives a news link to turn into a video, or wants to change the script, voice, shots, pace or music of an episode already made, even if they do not say voxel or name this skill.
argument-hint: "[topic, link, or episode to change]"
---

# Voxel TikTok

Turn a real event into a 60 to 110 second film that someone with no background enjoys and trusts. Reply in the user's language; the film is in Vietnamese unless they say otherwise.

Work in the voxel-engine repository (`package.json` name `voxel-engine`, usually `~/Developer/voxel-engine`). If it is not on this computer, offer to clone `https://github.com/chungquantin/voxel-engine`. Every step is one command, and `node tools/story.ts` lists them:

| Step | Command | Gives |
|---|---|---|
| Start | `node tools/story.ts new NAME` | `stories/NAME/`: script, shots, sound, sources |
| Rough timing | `... draft NAME` | the Mac's voice, for timing only |
| Real voice | `... clone NAME [LINE ...]` | the user's learned voice, all lines or just those named |
| Check | `... check NAME` | unread lines, numbers without a source, mistakes in the film |
| Look | `... build NAME`, then `sheet NAME`, `strip NAME [SHOT ...]` | pictures in `out/` |
| Finish | `... render NAME` | `out/NAME.mp4`, checked by reading it back |
| New sound only | `... sound NAME` | the same pictures, in seconds |

To change an episode that exists, go straight to the step that owns the change: words → `script.ts`, then `clone` those lines; pictures → `shots.ts`; music → `sound.ts`, then `sound`. Everything after the voice is timed from the voice, so it recuts itself.

## 1. Topic and research

With no topic given, offer three with one recommendation, mixing economy and technology. Good ones touch daily life or have one astonishing picture in them.

Read the actual pages, not only search results. Find what happened, how it works, who decided what and why, and what it cost or what went wrong: the reverse side is what makes the film believable. Give each important number two sources, or one primary one (a filing, an official page). Write every fact in `SOURCES.md` as you go, with today's date, and note where sources disagree. If two disagree, say something both support. News goes stale, so check again if the film is finished on a later day.

## 2. Script, then stop

Read `references/script.md`, then write `script.ts`: one line per shot. **Show the user the script as plain text with what each shot shows and the main sources, and wait for their yes** — words are cheap to change now, and everything after costs time. Skip the wait only when they have asked for the finished video without stopping.

## 3. Voice

Run `draft` first so shots can be built, and `clone` once the words are agreed. Cloning takes about 15 seconds a line, so run it in the background while you build shots.

You cannot hear. The likeness score judges tone, not words, so never say a reading is right: name the lines most at risk (names, numbers, lines under two seconds) and ask the user to listen. To fix a word it gets wrong, give a second spelling after a bar, `SpaceX{xờ pây ích|spây ích}`, and `clone` that line again.

If the learned voice is missing (`voices/me.npz`), run `record NAME`, let the user read the lines at the page it opens, then follow `tools/voice/README.md`. Installing the voice model is a download: ask first. If the user wants their raw recording instead, set `reader` to `'takes'`. Ask which they mean when it is unclear; the two have been confused before.

## 4. Shots and sound

Read `references/shots.md` before writing `shots.ts` and `sound.ts`. Build the hardest or strangest shot first. After each few shots run `build` and `strip` and **look at the picture yourself**; a still from the middle hides bad movement, things sinking into the floor and faces behind captions.

## 5. Finish

1. `check` must pass. Then `render`, in the background: a minute or so for a short piece, several for a full film. It refuses the draft voice, because Apple allows that voice for personal use only.
2. Open `out/NAME-frames.png`, made from the finished file.
3. Run `npm test` if you changed the engine or a library. Commit the story locally and say so.
4. Send the user the MP4 with a short list of what to listen for, and the post text: two or three sentences that open on the hook and end on the question, a source line, "Giọng đọc và hình ảnh được tạo bằng máy tính", and four or five hashtags. Remind them to turn on the platform's AI-generated label, since the voice is synthetic.

## Limits that hold every time

- **Private:** the recordings, `voices/` and every `voice/` folder can make anyone sound like the user. They stay on this computer: never commit, upload or send them to a service. Clone only the user's own voice.
- **Ask first:** pushing to GitHub (the repository is public, so the script and models go public too), posting anywhere, downloads, and paid services such as ElevenLabs.
- **Original:** no company marks, no copied characters, no footage from the news, and no format lifted from another channel. The user turned that down.
- **Honest:** opinion sounds like opinion, "may" stays "may", invented pictures carry "Hình minh họa", and nothing tells people what to buy or sell. Real people are named for what they did, not given invented words.
- **Say what you did not check**, above all anything only ears can judge.

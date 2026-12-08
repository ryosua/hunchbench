# Demo video

Scripts that produce the roughly two-minute Hunchbench demo video and its YouTube thumbnail. They start the app against a throwaway database, fill it with a made-up idea (Crewshift), record a scripted walkthrough in dark mode in a headless browser, finish on the download page at hunchbench.com, add an ElevenLabs voiceover, and render an MP4.

Outputs land in `scripts/demo-video/out/` (git-ignored):

- `hunchbench-demo.mp4`: 1920×1080, about 2:00, H.264 and AAC
- `hunchbench-thumbnail.jpg`: 1280×720 YouTube thumbnail

## Requirements

- Node and Yarn, with `yarn` already run in the repo root and in `server/`
- Ports 4100 (API) and 5287 (web app) free. Override them with `API_PORT` and `WEB_PORT`.
- Internet access, to screenshot the landing page at https://hunchbench.com/.

The app runs against a fresh SQLite file in `out/data/`, deleted at the start of each run. Your own database is not touched.

- An ElevenLabs API key with text-to-speech permission, in `ELEVENLABS_API_KEY` or saved to `~/.elevenlabs_key`. It is only needed when the narration is generated.

Playwright's Chromium and a static ffmpeg build are installed into this folder by the script.

## Make the video

```bash
cd scripts/demo-video
./demo.sh
```

The first run generates the narration and caches it in `out/voice/`. Later runs reuse it, so re-recording costs no ElevenLabs credits. Pass `--new-voice` after changing `narration.txt` or the voice:

```bash
./demo.sh --new-voice
```

A full run takes about four minutes.

## How it works

| Step           | File                              | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Narration      | `narration.txt`, `voice.mjs`      | One line per scene (`key\|text`). Each line becomes a clip via ElevenLabs. The clip is then cleaned: the breath and click at the end are trimmed with a short fade, and breaths in pauses between sentences are turned down by 25 dB. Writes `out/voice/<key>.wav` and `durations.json`.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Environment    | `demo.sh`                         | Starts the API with `HUNCHBENCH_DB` pointing at a new file in `out/data/`, which applies the migrations and adds the default idea on startup, then starts the Vite app proxying to it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Analytics data | `fake-sender.mjs`                 | Loaded into the API process with `node --import`. It answers Sender.net subscriber requests with about 90 days of generated sign-ups, so the dashboard, evidence and key metric show numbers without a real account. Other requests pass through.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Demo idea      | `seed-demo.mjs`                   | Through the GraphQL API, creates Crewshift and two other ideas, 5 PM answers, canvas assumptions with facts and notes, test cards in every column, a Sender.net data source, evidence, a key metric and dashboard widgets. Deletes any other ideas first.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Thumbnail      | `thumbnail.html`, `thumbnail.mjs` | Screenshots the canvas and dashboard, places them in `thumbnail.html` and renders a 1280×720 JPG.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Recording      | `record.mjs`                      | Screenshots the hunchbench.com landing page, then drives the app with Playwright at 1600×900 in dark mode and records a WebM. It injects a title card, a visible cursor, chapter captions, the credit popups and a stand-in for the desktop app's bridge, so the Use with Claude drawer shows Connect to Claude Desktop as it does in the app. The download scene shows the landing page screenshot and highlights its Download button. While taking it, YouTube thumbnail requests are answered with the freshly rendered thumbnail, so the embedded demo video never shows a stale copy from YouTube's cache. Each scene lasts at least as long as its narration clip. Scene start times go to `out/recording.json`. |
| Render         | `render.mjs`                      | Starts the video on the title card, places each narration clip at its scene's start time, scales to 1080p, fades in and out, and encodes the MP4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

Steps can be rerun on their own while the app is running, with `yarn voice`, `yarn thumbnail`, `yarn record` and `yarn render`. `node voice.mjs --reprocess` reruns the audio cleanup on the cached MP3s without calling ElevenLabs.

## Changing things

- **Script or timing:** edit `narration.txt`, then the matching `scene(...)` block in `record.mjs`. The number after the scene key is the padding in seconds added after the narration.
- **Voice:** set `ELEVENLABS_VOICE_ID` (default `EXAVITQu4vr4xnSDxMaL`, "Sarah") or `ELEVENLABS_MODEL_ID` (default `eleven_multilingual_v2`), then run with `--new-voice`.
- **Demo data:** edit `seed-demo.mjs`. The recording types the last 5 PM answer (Pain to Validate) and clicks Add to Canvas, so leave that question unanswered in the seed.
- **Credits:** the corner popups are the `credit(...)` calls in `record.mjs`. They credit Rob Walling (_Idea to Traction_) for the 2-Hour Validation and 5 PM framework, Ash Maurya for the Lean Canvas, and Eric Ries (_The Lean Startup_) for validated learning.
- **Thumbnail:** edit `thumbnail.html`. It is plain HTML at 1280×720.

## Troubleshooting

- Logs for the API and the web app are in `out/server.log` and `out/web.log`.
- If a step fails because the app changed (a renamed button or tab, say), update the Playwright locator in `record.mjs`. Locators use accessible names such as `getByRole('tab', { name: 'Canvas' })`.
- If the landing page changes, the download scene highlights the largest visible link whose name contains "download". Update `captureLanding` in `record.mjs` if that stops fitting.

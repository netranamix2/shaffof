# Video source

- `shots.mjs` drives the real web app (production build, mock mode, demo mask on) in headless Firefox. It swaps Russian UI text for Uzbek (`uz.json` plus `uz_rules.json`) and saves 2x screenshots to `work/shots/`.
- `timeline.py` holds the storyboard (cameras, captions, highlights, clicks, voice lines) and writes `timeline.json`.
- `long.html` is the frame-pure composition (`window.render(t)`). `render.mjs` captures it frame by frame through puppeteer-core and Firefox.
- `music2.py` synthesises the 120 BPM score and SFX, then mixes the espeak-ng Uzbek voice (numpy, scipy).
- `short-20s.html` and `music-20s.py` are the first 20-second cut.

Intermediate files (frames, shots, fonts) live in `brag-output/work/`, which is gitignored.

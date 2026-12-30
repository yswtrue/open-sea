# Open Sea

An open sea behind your Pi Roam: a living WebGL2 ocean with sunrise and sunset light, bloom glow, and a translucent glass interface. Waves, daylight and glass are yours to tune.

## Features

- **Real-time WebGL2 ocean** (pure GLSL 300 es, no WebGPU, Three.js or external CDN dependencies; CSS gradient fallback if WebGL2 is unavailable).
- **Five-wave Gerstner swell** with FBM capillary chop, crest whitecap foam, noise-modulated sun sparkle, backlit crest subsurface glow, analytic sky dome with drifting clouds, and smooth horizon blending.
- **HDR Bloom post-processing**: prefers `RGBA16F` half-float framebuffers (with Reinhard-packed `RGBA8` fallback), separable Gaussian blur, ACES filmic tone mapping, and subtle IGN dithering to avoid sky banding.
- **Daylight cycle & quick controls**: 12-minute automatic day/night cycle, plus a floating bottom-left wave button popover to adjust **Waves**, **Daylight**, **Glass transparency**, **Auto cycle**, and **Wave motion** in real time (synced with Preferences).
- **Translucent glass UI**: respects `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast: more`, and `forced-colors: active`. Cleanly restores Pi Roam's default look when disabled or removed.
- **Bilingual UI**: English and Simplified Chinese (`zh-Hans`).

## Installation

Install directly from GitHub in Pi Roam:

1. Open **Settings → Plugins** (or use the plugin install command/tool).
2. Add the repository:
   ```
   github:yswtrue/open-sea
   ```
   or clone locally and install from the directory:
   ```sh
   git clone https://github.com/yswtrue/open-sea.git
   cd open-sea
   npm install --ignore-scripts
   ```
   Then install the local folder path in Pi Roam's **Plugins** settings (or apply changes via `pi-roam`).

> **Note:** On Pi Roam, dragging the **Daylight** slider automatically pauses the 12-minute auto cycle so you can scrub time-of-day immediately. Toggle **Auto cycle** back on whenever you want it to resume.

## Credits & References

This plugin is a native Pi Roam reimplementation inspired by **[Open Sea · DeepSeek Harness 海洋皮肤](https://github.com/d-dev0101/open-sea-skin)** by [`d-dev0101`](https://github.com/d-dev0101).

Specifically adapted/inspired by [`shared/ocean.js`](https://github.com/d-dev0101/open-sea-skin/blob/main/shared/ocean.js) (MIT License):
- Five-wave Gerstner swell wavelengths, steepness ratios, and analytic normal derivation
- Gradient-noise FBM capillary chop, sparkle modulation, crest foam, and backlit crest glow
- Linear RGB day/dusk colour palettes and 12-minute daylight cycle
- Camera framing (`FOV 55`, slow ambient drift) and bottom-left quick skin controls concept

Instead of the original's WebGPU + Three.js TSL pipeline, this plugin implements everything directly in self-contained **WebGL2 (GLSL 300 es)** with Pi Roam's native Preferences, Chrome, and accessibility extension points.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page
```

`npm run test:page` runs the view in a page of a real browser: it needs Chrome or Chromium (`CHROMIUM_BIN` names one it doesn't find by itself).

## License

MIT

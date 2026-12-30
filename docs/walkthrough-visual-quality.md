# Commercial walkthrough visual-quality list

## Implemented in the current media revision

- [x] Keep the approved frame route and responsive crop points unchanged.
- [x] Raise desktop segment encoding from the previous 1.3 Mbps target to a moderate 2.0 Mbps target, keeping short keyframe intervals for frame seeking.
- [x] Keep the existing mobile rendition unchanged so this quality pass does not add mobile download weight or invent detail by upscaling.
- [x] Retain bounded segment buffering and the existing scroll/reverse playback behavior.
- [x] Remove obsolete generated bitrate experiments from the published static asset folder; retain only the nine active desktop and nine active mobile segments.
- [x] Verify the built and deployed route in desktop and mobile browser emulation.

## Verification record — 2026-12-18

- Local Pages preview at 1366×844 and 390×844: both completed frame 836, passed all reverse checkpoints, held the current frame, and did not fall back to the poster. Measured longest pause: 33 ms; largest frame jump: 3 desktop / 2 mobile.
- Final stable Cloudflare Pages domain at the same emulated sizes: both completed frame 836, passed all reverse checkpoints, held the current frame, and did not fall back to the poster. Measured longest pause: 231 ms desktop / 99 ms mobile; largest frame jump: 15 desktop / 6 mobile during the accelerated browser scroll run.
- These are automated browser-emulation measurements, not physical-device or human visual-quality certification. Desktop still had an occasional catch-up jump, so review on real devices remains important.
- Final deployment: `https://6388a376.lakshmi-durga-infra.pages.dev` (stable domain: `https://lakshmi-durga-infra.pages.dev`).
- No image/video generation credits were used.
- 45 unused encoded variants (~31.9 MB) were removed from the project’s published media folder; source walkthrough footage and frame fallbacks were preserved.

## Remaining improvements, in priority order

1. **Generate higher-resolution approved motion sources.** Several interior sources are 480p. The current 1280×720 desktop and 864×486 mobile outputs cannot recover fine wood, stone, glazing and furnishing texture absent from those originals. A real improvement requires higher-resolution motion generation or approved high-resolution source renders. Obtain a per-segment cost and approval before spending generation credits; protect the 30-credit reserve.
2. **Review each room at native display size.** Compare the eight approved rooms at 100% scale on a laptop and a physical phone. Record which scenes need source replacement instead of applying sharpening globally.
3. **Retain responsive media budgets.** Keep mobile files separate from desktop, and only raise mobile resolution after a higher-detail source exists and real-device download/decode tests pass.
4. **Verify physical-device decoding and touch.** Test a mid-range Android phone and an iPhone, including rotation, slow network, reduced motion, a product panel open, and reverse scrolling. Browser emulation is not a substitute for these checks.
5. **Improve scene joins only from approved matching frames.** Review the corridor morph and lounge doorway transition; correct them only with approved continuity frames so the camera path and architecture remain client-approved.

## Current limitation

Higher encode bitrate can reduce compression softness but cannot reconstruct detail missing from low-resolution generated footage. No source architecture, camera route, product catalogue, or Higgsfield generation credit is changed by the encode-only revision.

---
trigger: model_decision
description: iOS Safari PWA audio playback, microphone recording, and touch-button guardrails
---

# iOS Safari PWA Audio & Touch Guardrails

1. **Dedicated iOS Mic Capture (`wavRecorder.js`):**
   - On iPhone/iPad (`isIosSafariDevice()`), use native `MediaRecorder` (`audio/mp4`) **alone** with **no** competing `ScriptProcessorNode` or `AudioContext`.
   - Use `{ audio: true }` on iOS Safari so Apple's built-in microphone preamp stays active (never `autoGainControl: false` or `echoCancellation: false` on iOS, which drops mic gain to `~0.008`).
   - Explicitly call `track.stop()` on every `stream.getTracks()` track on Stop/Abort so iOS releases the microphone session and restores loudspeaker playback.
   - **Never** alter Desktop/Android uncompressed PCM `.wav` recording or the 11 Golden Tests.

2. **Inline `<audio playsInline>` & `Blob` Playback (`AudioPlayer.jsx`, `Recorder.jsx`, `LearningView.jsx`):**
   - Always render `<audio playsInline preload="auto" />` in the DOM (never detached `new Audio(...)` on iOS) and fetch custom `.wav` clips into local `Blob` URLs (`URL.createObjectURL`, revoking old URLs on unmount/switch) to avoid iOS Safari HTTP `206` byte-range stalls.
   - Guard playback completion with a per-play ref (`hasCompletedPlayRef`), a `150ms` end-of-track watchdog (`currentTime >= duration - 0.15`), and explicit `audio.pause(); audio.currentTime = 0;` on completion so `Listen (0/3 → 3/3)` never stalls or double-counts and progress bars always reset to `0%`.

3. **Touch-Safe Hover States (`AudioPlayer.css`):**
   - Wrap `:hover` styles on tap buttons (e.g., `.play-btn:hover`) inside `@media (hover: hover) and (pointer: fine)` so iOS Safari never leaves buttons stuck in a lighter hover hue after tapping.

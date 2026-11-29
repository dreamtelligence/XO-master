# Color / Space — design and functional QA

Date: 2026-11-18. Scope: standalone reference-inspired effect rack, including the user's later request for real-time operation and filters/dynamics. This is an independent combination of two references, not a recreation of their branding, synthesizer functionality or proprietary DSP.

## Source visual truth

- `/Users/ozi/Desktop/Bildschirmfoto 2026-11-18 um 15.30.33.png` (1920 × 1080): Bassmaker hardware knobs and layered dark panel surfaces.
- `/Users/ozi/Desktop/Apple-Logic-Pro-ChromaGlow-240507_big.jpg.large.jpg` (980 × 700): ChromaGlow purple effect panel, visualizer above a focused control area.
- Cropped source evidence: `evidence/reference-panel.png`, `evidence/reference-controls.png`. Originals unchanged.

## Implementation evidence and normalization

- URL: http://localhost:8780 — dedicated local prototype, not the studio at 8767.
- `evidence/filters-desktop.png`: browser viewport 1440 × 1100 CSS px, deviceScaleFactor 1; captured document content 1425 × 1101 pixels, excluding the vertical scrollbar.
- `evidence/filters-mobile.png`: browser viewport 390 × 844 CSS px, deviceScaleFactor 1; full document capture 375 × 1573 pixels, excluding the vertical scrollbar. Vertical page scrolling is intentional.
- State: imported generated stereo test signal, Telephone preset, both cuts enabled, Filter panel open, stopped transport, rendered native result available. No user music used in the recorded validation.
- Earlier evidence: `desktop-initial.png`, `desktop-revised.png`, `desktop-final.png`, `mobile-final.png`, `prototype-controls.png`.
- Full comparison: reference screenshots and desktop/mobile implementation captures were opened together in the same comparison input. Browser chrome and iPad bezel are excluded from app comparisons. Compare the source panel and hardware control rows by their proportions and material language, not by stretching the complete iPad layout into a web page.
- Focused comparison: `reference-panel.png`, `reference-controls.png` and `prototype-controls.png` were opened together. This shows the panel hierarchy and knob surface/readout details separately from surrounding browser/device chrome.
- In-app browser host unavailable; Google Chrome unavailable. Verification used installed Brave with separate local profiles and CDP, without changing the user's saved browser settings. Final automated checks used a dedicated headless Brave profile; foreground Brave was also used for live audition checks.

## Required fidelity surfaces

- **Typography:** system sans for the interface, monospace values and scale labels. Control values and panel names dominate the smaller engine/detail labels. Branding and German task copy intentionally differ from the references. Minor metadata is compact, comparable to the reference plugin density; increasing it is a possible P3 accessibility polish.
- **Spacing/layout:** visualizer precedes controls, state and presets remain in the panel header, signal chain is separate from transport. Seven sections remain visible at desktop width and wrap into two tab rows on mobile. Filter controls stay paired; compressor controls use a 2 × 2 mobile grid. Main actions are reachable without horizontal scrolling.
- **Color/tokens:** dark neutral shell, purple panel, pink plate / violet echo / orange tape / blue filter / mint dynamics accents. Flat, restrained surfaces keep real waveform and FFT data readable. The original manufacturers' logos were not copied.
- **Image quality/assets:** generated metal knob texture used as a raster asset, rendered crisply at 78–112 CSS px. Pointer and sweep are functional data indicators. Lucide icons reuse the studio's installed icon language. Scope is measured PCM/FFT data, not decorative asset replacement.
- **Content:** module names correspond to the actual native DSP. The frequency axis is shown only for live FFT; stopped waveforms use seconds with a common source/result timeline. High/low pass describe the correct frequency removal. EQ Q is not presented as a resonant low-pass. Output text explicitly calls the limiter sample-peak rather than true-peak. Monitor volume is separate from exported gain.

## Comparison history and fixes

1. **P2, initial scope:** waveform bins were drawn under frequency labels. Replaced with time labels at rest and actual frequency-domain data during playback. Source/result waveforms now share the same duration; the selected source window is extracted correctly.
2. **P2, initial vertical density:** the first desktop rack used too much height. Reduced shell/header, visualizer and control spacing. Revised screenshots show a coherent plugin-style panel with a separate audition area. The later filter panel adds intentional grouped controls; the page scrolls normally.
3. **P2, percentage control keyboard mapping:** the display conversion initially affected the native range input. Numeric percentage conversion is now separate; browser keyboard test confirms Drive 0.62 → 0.63.
4. **P1, live transport:** reading AudioBuffer channel data for every sample caused renderer stalls. Cached channel arrays once per stream; packet delivery is also driven by receive/onended events. Final browser evidence shows wall/audio clocks advancing together and a bounded output queue.
5. **P2, integration style boundary:** scoped rack selectors under `.fx-shell`; standalone global styles stay in `styles.css`. Added explicit controlled state, source buffer, renderer, apply and stream factory integration props.
6. **P2, new frequency controls:** linear frequency dragging was unsuitable for bass cuts. Hz dials now use logarithmic positions, numeric editing and meaningful keyboard increments. HP and LP have independent bypass controls.

No remaining actionable P0/P1/P2 findings in the tested prototype scope.

## Interactions and audio evidence

- `evidence/browser-realtime.json`: 2.21 s wall time / 2.206 s audio time, 47 processed blocks, about 106 ms queued output; A/B to dry and stop clean up all scheduled nodes. No captured window errors or unhandled rejections.
- `evidence/browser-filters.json`: independent HP/LP enable, logarithmic dial 4000 Hz, live update to HP 80 Hz / LP 2000 Hz, four compressor controls and live output −3 dB.
- `evidence/filter-check.json`: actual 1 kHz measurements — low-pass at 100 Hz attenuates 20.06 dB, high-pass at 5 kHz attenuates 14.44 dB; Gain −6 dB and EQ +6 dB measured; compressor RMS reduced; limiter peak below 0.9. Eight presets validate against the studio's actual parameter validator.
- `evidence/realtime-check.json`: real native plugin signal differences, a running Plate Mix=0 update returns the dry input in the isolated plugin test, three-plugin throughput exceeds real time, foreign WebSocket origin rejected.
- `evidence/browser-export.json` and `download-keyboard.json`: file selection, preset changes, native WAV production, actual WAV and nine-stage studio JSON downloads, keyboard dial use. Downloaded WAV inspected as stereo 32-bit float, 44.1 kHz, 8 seconds from a 3-second input plus 5-second tail.
- `evidence/cancel-check.json`: cancel during startup leaves a closed session and no scheduled audio nodes.
- Build passed; four starter packaging tests passed. The packaging tests are not audio tests.

## Remaining limits / P3 follow-up

- Musical listening acceptance, long sessions, backgrounding and multiple audio devices are not fully tested. Browser/hardware output latency is additional to the queued-buffer figure.
- This is a maximum-12-second loop audition with a separate WAV render, not a microphone monitor or sample-accurate DAW automation system.
- Effect tails are limited to five seconds for offline export. No automatic full-tail detection or loudness-matched live A/B.
- The views and adapters are ready for integration; the studio UI has not been changed to mount them. Future integration must preserve unrelated existing effects and extend the explicit stream origin/host allowlist.
- Larger small-text/touch targets and full keyboard/200%-zoom review remain P3 polish rather than a claim of complete accessibility certification.

## Implementation checklist

- [x] Match the selected dark panel / hardware control direction with an independent product identity.
- [x] Live native audio, parameter changes, bypass, presets, A/B, loop and stop.
- [x] High/low pass, EQ, compressor, output gain and limiter with actual DSP measurements.
- [x] Desktop/mobile rendered evidence and focused source comparison.
- [x] Audio import, WAV download and studio-compatible parameter handoff.
- [x] Keep the prototype isolated and local; no studio data or Modal changes.



## Live response editor — 18 November follow-up

New source: user screenshot `/var/folders/nl/yt89_03x19g0m4w80p4k3hxm0000gn/T/TemporaryItems/NSIRD_screencaptureui_hEoRnn/Bildschirmfoto 2026-11-18 um 16.31.56.png`, showing Ableton EQ-style point editing. The requested interaction was adapted to the existing dark rack, not the light Ableton skin or its eight-band feature set.

Implementation: `evidence/response-desktop.png` (stopped response), `evidence/response-live-desktop.png` (live spectrum and edited cuts/EQ), `evidence/response-mobile.png` (bypassed EQ ghost curve). Desktop viewport 1440×1000/1100, mobile 390×844, device density 1, full-document captures excluding the scrollbar. Reference and new desktop/mobile captures were opened in the same comparison input. Graph labels, handles and legends were readable in focused inspection.

Fidelity surfaces: existing font/material/color system retained; gain and frequency grid always available; three color-coded native button handles align with actual cutoff/peak parameters; total response orange, individual/disabled responses subtle; real FFT gray with a separate right scale. No decorative spectrum or invented response for nonlinear engines. Mobile moves band readout/help into additional rows and keeps graph controls reachable. Native point controls have keyboard equivalents and accessible frequency/value labels. No actionable P0/P1/P2 findings remain in this added scope.

Checks: `evidence/response-check.json` records 32 actual native comparisons across 44.1/48 kHz, maximum response difference 0.000031 dB. `evidence/response-browser.json` proves XY drag to 2500 Hz/+6 dB, Shift-drag Q 1.2→2.4, HP drag to 200 Hz, keyboard gain to 6.5 dB and double-click bypass, all reaching the running native chain. The stream retained a bounded buffer (118 ms in this check) and emitted no captured browser errors. Build and starter packaging checks passed. The DSP itself was not changed.

The same musical/long-session/device acceptance limits above remain. This is three interactive bands, not a complete eight-band EQ implementation.

final result: passed

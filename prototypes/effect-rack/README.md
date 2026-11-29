# Color / Space — isolated effect rack

Local reference prototype in the style of the supplied Bassmaker and ChromaGlow screenshots. Nine DSP stages in seven panels: high/low cut, parametric EQ, compressor, tape, echo, plate, output gain and limiter. Three real native plugin engines: CHOW Tape, CHOW Matrix, Dragonfly Plate. No studio UI/catalog changes, no Modal connection and no cloud audio transfer.

## Run

From this folder, using the studio's existing `.venv` and hash-verified plugins:

```sh
npm ci
uv pip install --python ../../.venv/bin/python --target .runtime -r requirements-prototype.txt
python3 run.py
```

Open **http://localhost:8780**. Ports 8781 (temporary WAV renders) and 8782 (live DSP) bind to loopback only. The demo signal is generated locally. Import WAV, AIFF, FLAC, MP3 or another format supported by the browser. Files are limited to 80 MB and decoded clips to 15 minutes / stereo. The selected window is up to 12 seconds; move the window control for a longer file.

Press **Play** and turn the controls: plugin state persists between 2048-sample audio blocks. A/B selects dry or processed audio with the same block stream. Input is resampled to the browser AudioContext rate when necessary. The bounded browser queue targets roughly 100–160 ms; this is interactive auditioning, not zero-latency live recording. The browser's physical audio-device latency is additional. Loop, pause, stop, bypass, presets, numeric values and keyboard-operated dial inputs are functional.

**WAV erzeugen** is a separate immutable offline render of the selected window plus five seconds of effect tail. Output is stereo 32-bit float WAV, so out-of-range peaks are retained rather than clipped to PCM. The audition volume does not change the file. Original audio stays in browser memory; temporary render files are removed after the response. The persistent live server is isolated from the studio process, but not a production sandbox for arbitrary plugins; only six whitelisted built-in DSP classes and the three pinned studio bundles are allowed.

## Studio integration

`src/EffectRack.jsx` is the reusable view. Importing it loads only `rack.css`, whose selectors are scoped to `.fx-shell`. `styles.css` belongs to the standalone demo shell.

```jsx
<EffectRack
  value={rackChain}
  onChange={setRackChain}
  sourceBuffer={selectedAudioBuffer}
  sourceName={selectedAsset.name}
  onApply={params => run('effects', [selectedAsset.id], params)}
  renderAudio={renderStudioPreview}
  createStream={createStudioStream}
/>
```

- `rackChain` can start from the exported `initialChain`. Keep this local edit state until `onApply` to preserve any other studio effects.

- `value`: the complete nine-stage chain in Filter → EQ → Dynamics → Tape → Matrix → Plate → Output order; defaults in `src/model.js`. The existing studio uses these exact effect IDs and parameter names.
- `onApply(params)`: `{chain, tail: 5}`, directly compatible with the studio `effects` job. Standalone **Studio-Preset** downloads `{version:1, tool:'effects', params}` as JSON. The studio UI does not currently import that JSON automatically.
- `renderAudio(AudioBuffer, chain, startSeconds, AbortSignal) -> Promise<Blob>`: the offline preview/export adapter. The default is the isolated HTTP endpoint. A studio adapter can instead enqueue its existing asset-based job and return its WAV.
- `createStream(AudioContext, destinationNode, {onEnd, onError})`: returns an object implementing `start(buffer,{start,offset,loop,chain,side})`, `update(chain)`, `stop()`, and properties `side`, `loop`, `position`. The default is `NativeStream` in `src/live.js`; integrate/proxy `/api/live` in the studio and update its explicit host/origin allowlist before hosting the view there. No parent-window message bridge or wildcard CORS.

Live uses persistent VST instances; only parameter values and bypass membership change. The block server reuses the studio's discovery, validation and construction helpers. The small parameter-update mapping mirrors `audio_core.engines.make_effect`; keep these mappings together when integrating. This prototype does not provide sample-accurate automation, full-tail detection beyond five seconds, calibrated loudness matching or microphone monitoring. Native controls may inherently produce pitch changes/clicks when aggressively automated; musical listening acceptance is still required.

## Verification

- `npm run build`, `npm run test:sites` (starter packaging only).
- `../../.venv/bin/python tests/realtime.py`: actual stereo VST processing, live Mix=0 transition, realtime throughput and foreign-origin rejection; evidence in `evidence/realtime-check.json`.
- Browser: generated signal and file import, live parameter changes, A/B, stop, presets, native render and desktop/mobile layout. See `design-qa.md` for evidence and remaining limits.

The knob texture was generated for this prototype; the scope displays measured PCM waveforms on a common time axis and an actual FFT spectrum during playback. It is not a copy of the original plugins' DSP or branding.

## Filter / dynamics extension

HighpassFilter and LowpassFilter have independent bypass switches and logarithmic frequency knobs (20 Hz–18 kHz). PeakFilter adds frequency, gain and Q. Compressor exposes threshold, ratio, attack and release. Output Gain precedes the sample-peak Limiter; monitor volume remains separate. No variable filter slope or resonant low-pass is claimed. Q belongs to the parametric EQ.

`../../.venv/bin/python tests/filters.py` measures actual attenuation, EQ gain, compression and limiting, and validates every preset against the existing studio parameter validator. All nine IDs are already supported by the studio renderer; the main studio source remains untouched by this prototype.

## Interactive filter / EQ response

The Filter and EQ panels show three draggable bands (Low Cut, peaking EQ, High Cut), their individual responses and the combined frequency response. The left axis is filter gain in dB. During playback, the gray monitor spectrum uses its own right-hand dBFS scale. The curve remains available while stopped. It describes only the linear Filter + EQ section, not tape saturation, delay, reverb or compression.

- Drag left/right: frequency; EQ up/down: gain.
- Shift + vertical EQ drag: Q / bandwidth.
- Double-click a point or use the band buttons: bypass.
- Keyboard on a point: left/right frequency, up/down EQ gain, +/- Q, Enter/Space bypass; Shift makes frequency steps finer.
- Knobs, graph and studio-compatible parameter state share the same chain. A graph edit reaches the existing live renderer.

The magnitude response follows the first-order cuts and peaking EQ used by [Pedalboard](https://github.com/spotify/pedalboard/tree/master/pedalboard/plugins), using standard digital transfer-function evaluation and the [RBJ EQ cookbook](https://webaudio.github.io/Audio-EQ-Cookbook/audio-eq-cookbook.html). `tests/response.py` compares the JavaScript display with actual native audio processing at 44.1/48 kHz: 32 points, maximum error below 0.00004 dB in the checked cases. This is a numerical response check, not a musical listening test.

Run `../../.venv/bin/python tests/response.py`. Browser pointer/keyboard/live-state evidence is in `evidence/response-browser.json`; `tests/response-browser.mjs` uses a dedicated local Brave CDP instance on 9339 with a page at `http://localhost:8780/?qa=proof`.

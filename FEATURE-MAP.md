# FEATURE-MAP — Acro DJ Mixer

Measured from `origin/main` on 2026-12-14. The application is a single-page Web Audio app in `index.html`; the Electron shell in `desktop/main.js` loads that file unchanged. Identifiers below were checked against the current source. Values that could not be verified in this Linux/headless environment are marked **unverified** rather than guessed.

## 1. Feature inventory

| Feature | How to reach it | Identifiers | Notes / limits |
|---|---|---|---|
| Browser app | Serve the repository and open `index.html`; opening it as `file://` also plays, but key lock is unavailable there | `index.html`, `audio()` | No build step and no runtime dependency. The full feature set needs a secure/http(s)-like origin because the key-lock engine uses `AudioWorklet`. |
| Desktop shell | `cd desktop && npm ci && npm start`; package with `npm run dist` | `desktop/main.js`, `SCHEME`, `ENTRY`, `BrowserWindow` | Electron loads `acro://app/index.html`; navigation away and new windows are denied. Default window: 1440×900. |
| First-run gesture legend | Shown automatically on first visit; later press `?` or `/`; click or `Esc` closes | `help`, `toggleHelp`, `acro-seen-help` | The first-run overlay blocks pointer access until dismissed. |
| First-run quickstart | First-run bar under the header; `Load the demo tracks` or `Got it` | `quickstart`, `qs-demo`, `qs-done`, `acro-quickstart-done` | Retires itself once both decks hold a track. |
| Built-in demo tracks | Quickstart button, or each deck's `♪ No file handy?` button | `.demo-btn`, `DemoTracks` | Two synthesized 32-bar tracks: `First Light` 124 BPM and `Second Wind` 128 BPM. No audio asset ships. |
| Deck audio loading | Drop a file on a deck, click the deck dropzone and pick a file, drag a library row onto it, or use deck `‹`/`›` steppers | `.dropzone`, `input[type=file]`, `load()`, `[data-act=prev]`, `[data-act=next]` | Two decks. File input uses `accept="audio/*"`; library drop filtering also names `.mp3`, `.wav`, `.ogg`, `.ogm`, `.flac`, `.m4a`, `.aac`, `.aif/.aiff`, `.webm`. Actual decode support is browser-dependent. |
| Load/delete guards | Click an armed control again within its confirmation window | `armConfirm`, `armStates` | Playing-deck load, row delete and other destructive mid-set actions use a two-click `sure?` guard with a 2,000 ms window. |
| Eject, reset and eject undo | Deck `⏏`; `Alt+⏏` for full channel reset; right-click an empty dropzone to undo the last eject | `[data-act=eject]`, `eject()`, `resetChannel()` | Ejecting while playing is guarded. Full reset zeroes deck controls as well as unloading. |
| Transport | Deck `Play` and `Cue`; keyboard `Q`/`P`; MIDI notes 44/45 | `[data-act=play]`, `[data-act=cue]`, `toggle()`, `play()`, `pause()`, `cue()` | `Shift+Play` starts on the next bar downbeat. Holding Cue while stopped auditions from the cue point; `Shift+Cue` writes the cue point. |
| Waveform seek, scrub, zoom and overview | Click/drag the main waveform; scroll it to zoom; use the mini strip for whole-track navigation | `.wave`, `.wave-mini`, `seekTo()`, `drawWave()`, `_viewSpan()` | Main-wave zoom multiplies/divide by 1.5 per wheel notch, clamped at ×1–×32. `Shift`-drag while playing pitch-jogs. |
| Auto-cue and effective end | Automatic on track load | `soundBounds`, `load()`, `cueIn`, `_endAt` | First/last audible sample threshold is `0.003` (about −50 dBFS). Start scan covers only the first 30 s; end scan covers the whole buffer. |
| Elapsed/remaining time and end warning | Click the time readout to toggle elapsed/remaining | `.time`, `remain` | Readout flashes in the final 30 s before the effective end. |
| Bar/beat position and beat lamp | Readout and dot beside BPM | `.barcount`, `.beatlamp` | Beat lamp is lit for the first 35% of each beat and accents every fourth beat. |
| Tempo control | Deck Tempo slider, tempo-range select, scroll trim, double-click reset | `[data-act=tempo]`, `[data-act=range]`, `setRate()` | Range choices ±8%, ±16% (default), ±50%. Slider step is 0.001; input within about ±0.3% of unity is center-detented; wheel trim is ±0.1% per notch. |
| Pitch bend and vinyl brake | Hold `−`/`+` beside tempo; toggle `Brake` | `[data-act=benddn]`, `[data-act=bendup]`, `[data-act=brake]`, `_setBendMul()` | Held bend is ±5%. Brake makes pause spin down and play spin up. |
| Key lock, transpose and key sync | `Key Lock`, transpose `−`/`+`/`±N`, `Key` | `[data-act=keylock]`, `[data-act=pitchdn]`, `[data-act=pitchup]`, `[data-act=keysync]`, `toggleKeylock()`, `transpose()`, `keySync()` | Transpose is clamped to ±6 semitones and needs the worklet engine; double-clicking `±N` resets. Key lock is disabled on origins where the worklet cannot load. |
| Automatic BPM and beat grid | Computed after decode/analysis; shown beside `BPM` | `estimateBpm`, `analyzeTrack`, `monoResample`, `ANALYSIS_SR`, `ANALYSIS_URL`, `_effBpm` | Energy-flux autocorrelation over 60–180 BPM at analysis rate 11,025 Hz. Fractional detected BPM is displayed to one decimal; effective BPM appears when rate differs from unity by more than 0.5%. Analysis normally runs in a Web Worker with an inline fallback. |
| Key detection and harmonic fit | Camelot readout beside BPM; library rows also use fit highlighting | `estimateKey`, `KS_MAJOR`, `KS_MINOR`, `NOTE_NAMES`, `refreshKey()` | Chromagram plus Krumhansl–Schmuckler profiles. Displayed/effective key includes transpose. |
| Manual BPM/grid correction | `Tap`, grid `‹`/`›`, click BPM readout and type; right-click tempo controls to undo the last grid write | `[data-act=tap]`, `[data-act=nudgeback]`, `[data-act=nudgefwd]`, `tapTempo()`, `nudgeGrid()` | Plain nudge is ±10 ms; `Shift` nudges one beat. Typed BPM commits only when `30 < bpm < 400`. Tap-derived BPM outside 40–400 is rejected; a tap pause over 2 s restarts the tap series. |
| Sync | `Sync`; `Shift+Sync` phase-only; right-click tempo-only; `Alt+Sync` leader; click phase readout | `[data-act=sync]`, `syncTo()`, `phase` | Sync is limited by the destination deck's tempo range. The phase readout shows wrapped beat-phase error and uses green/amber/red thresholds at 5%/15%. |
| Quantize | Mixer `Qtz` toggle | `qtz`, `quantizeOn` | Default on. Applies to hot cues, cue point writes and quantized loop bounds; off leaves freehand placement. |
| Instant doubles and deck swap | `×2` clones a deck into the other; `Shift+×2` swaps decks | `[data-act=dbl]`, `instantDouble()`, `swapWith()` | Clone/swap carries playback state and stored preparation metadata. |
| Beat jump and bar jump | `−1b`, `+1b`, `▸bar`; `Shift` changes step size/direction | `[data-act=jumpback]`, `[data-act=jumpfwd]`, `[data-act=nextbar]`, `beatJump()`, `jumpBar()` | `−1b/+1b` jump one beat (or one bar with Shift); fallback is 1 s without a grid. `▸bar` jumps to next bar, or previous with Shift. |
| Loop capture | `Loop` plus length select; `Alt+Loop` loop-back; `Shift+Loop` free-size IN/OUT | `[data-act=loop]`, `[data-act=loopbeats]`, `toggleLoop()` | Length choices 2/4/8/16 beats, default 4. Free-size loops reject regions shorter than 0.05 s. Gridded playing tracks auto-arm a 4-beat emergency tail loop at the effective end. |
| Loop edit, move and memory | `½`, `2×`, `◂`, `▸`, `↺`; drag loop edges on the waveform | `[data-act=loopdiv]`, `[data-act=loopmul]`, `[data-act=loopback]`, `[data-act=loopfwd]`, `[data-act=reloop]`, `setLoopLen()`, `moveLoop()`, `reloop()` | Halving is limited to a minimum of half a beat. `Shift+↺`/`Alt+↺` use the two memory slots; loops and memories persist per track. |
| Loop roll and slip | Hold `Roll`; toggle or hold `Slip` | `[data-act=roll]`, `[data-act=slip]`, `startRoll()`, `stopRoll()`, `slipCueStart()`, `slipCueEnd()` | Roll lengths: 1 beat, `Shift` ½ beat, `Alt` ¼ beat. Slip release returns to dead-reckoned track position. |
| Hot cues | Eight numbered pads per deck; click set/jump, right-click preview/undo, `Shift` clear, `Alt` hold slice-audition, drag colored waveform ticks | `.pad`, `data-pad`, `padCue()`, `clearPad()` | Eight per deck, persisted per track. Each pad has a distinct color mirrored on its waveform tick. Keyboard covers all eight; MIDI notes cover all eight. |
| Manual cue point | `Shift+Cue`, drag cyan tick, or right-click waveform | `cue()`, `cueIn` | Cue point is persisted per track and snaps to grid when Quantize is on. |
| One-level undo affordances | Right-click the control or surface named in the help overlay | `undoLoopEdit`, `_prevLoopEdit`, `_prevGrid`, `_ejected`, `_lastClear`, `_movedCue` | Separate one-level restores cover cleared/moved hot cues, cue-point writes, grid writes, loop-memory overwrite, loop-bounds edits, sampler overwrite/clear, and eject. There is no multi-level undo ring. |
| Channel gain, mute and fader | Gain slider, `Mut`, channel Fader | `[data-act=gain]`, `[data-act=mute]`, `[data-act=fader]`, `setGain()`, `setFader()` | Gain/fader default to unity. `Mut` is momentary. Pulling the upfader off zero starts a stopped deck. |
| Automatic gain | Computed on load; deck gain is set attenuation-only | `gatedGain`, `kWeight` | K-weighted EBU R128-style gated measurement: 400 ms blocks, 75% overlap, −70 LUFS absolute gate and mean−10 LU relative gate. Target is RMS `0.18` (about −15 dBFS), clamped to gain 0.25–1.0. |
| 3-band EQ and kills | H/M/L sliders and letter buttons | `[data-eq=high]`, `[data-eq=mid]`, `[data-eq=low]`, `data-kill`, `setBand()`, `setKill()` | High shelf 4 kHz, mid peak 1 kHz, low shelf 250 Hz; travel ±26 dB. Kill pins a band at −26 dB; hold at least 250 ms for momentary. |
| Color filter | Deck Filter slider | `[data-act=filter]`, `setFilter()` | Bipolar −1…+1: left low-pass down toward about 200 Hz, right high-pass up toward about 8 kHz, center open. |
| Mid/side stem split | Deck Stem select `Full/Vocal/Inst` | `[data-act=stem]`, `setStem()` | `Vocal` keeps center; `Inst` keeps sides. Selection persists per track. This is not model-based stem separation. |
| Channel assign and crossfader | Deck `A/Thru/B` select; central crossfader, curve and `Rev` | `[data-act=assign]`, `xfader`, `xfcurve`, `xfrev`, `xfGains`, `applyCrossfade` | Smooth is equal-power; Cut reaches full in the first/last 10% of travel. Pushing fully into a stopped deck starts it. `Rev` is hamster reverse. |
| Master, mono and cut | Master slider, `Mono`, `Cut` | `master`, `mono`, `cut` | Master default 0.90. Mono folds master to one channel; Cut is a momentary master mute. |
| Master limiter and meters | Always in master chain; readouts in mixer column | `limiter`, `meter-fill`, `meter-peak`, `gr`, `lu` | Limiter: threshold −3 dB, ratio 20:1, attack 1 ms, release 100 ms. LU view is about 400 ms momentary by default; click toggles integrated, double-click resets. Green target band is −14±1 LU. |
| Channel and cue meters | Thin strips under waveforms and cue bus meter | `.chm`, `cuemeter-fill`, `cuemeter-peak`, `meterScan` | Meters use a 256-sample analyser window; peak-hold ticks decay by 0.012 per animation frame. |
| Headphone cue/PFL | Deck `Phones`, output select, cue mix, phones volume, `Split` | `[data-act=cueout]`, `cueout`, `cuemix`, `cuevol`, `splitcue`, `cueBus`, `setCueDevice`, `refreshCueDevices`, `toggleCue()` | `Shift+Phones` solo-cues. Split puts PFL left and PGM right. Device selection uses `setSinkId` where available and persists per origin. |
| Beat FX | Per-deck FX select, division select, send slider, FX button, pre/post select | `[data-act=fx]`, `[data-act=fxbeat]`, `[data-act=echo]`, `[data-act=fxon]`, `[data-act=fxtap]`, `setEcho()`, `setFxOn()` | Algorithms: Echo, Flng, Trans, Noise, Crush, Verb, Ping. Divisions ¼/½/¾/1 beat, default ¾. `Shift+FX` stores the strip and `Alt+FX` recalls it; holding FX while off gives a momentary punch. |
| Auto-mix | `Auto`; `Shift+Auto` long fade; `Alt+Auto` fire now; click during fade cancels | `automix`, `autoMix`, `autoMixTick`, `fireCandidate`, `fireFade`, `autoNext`, `autoMixPick` | Default: fire point is 16 beats before effective end, fade is 8 beats. Shift makes a 32-beat fade whose raw fire point is 64 beats before the end; gridded fire points snap to bars. Fade includes filter-out, bass swap and final-2-beat echo-out. Continuous mode reloads the vacated deck. |
| Transition gate | Internal pre-check during continuous auto-mix library loading | `TRANSITION_GATE_MAX_OFFSET`, `transitionGatePlan`, `renderTransitionForGate`, `measureTransitionRender`, `gateLibraryTransition` | Offline-rendered beat alignment check rejects measured offsets over 2 ms and re-plans. Silence/unmeasurable candidates pass as unmeasured rather than being rejected. |
| Set recording | `Rec`; `Shift+Rec` pause/resume; `Alt+Rec` lossless WAV | `recbtn`, `recTapStart`, `recTapStop`, `finishTake`, `bufToWav` | Encoded takes use browser `MediaRecorder` default MIME; extension is `.webm` or `.m4a` according to the actual MIME. WAV takes tap post-limiter PCM and write 16-bit WAV. Takes download and are also added to the library. Button shows elapsed `M:SS`; `beforeunload` blocks accidental navigation while a take exists. |
| Microphone | `Mic`; level, LOW and HIGH sliders | `mic`, `mic-gain`, `mic-low`, `mic-high`, `micOpen`, `micClose` | Click latches, hold is press-to-talk. Chain: input gain, fixed 120 Hz HPF, 200 Hz low shelf and 4 kHz high shelf (±12 dB), downward gate, master. Mic opening ducks music to gain 0.25 (about −12 dB); the button brightness acts as input-level indication. |
| Sampler | `Smpl` row; click empty pad to load, click loaded pad to fire, drop audio onto a pad, keyboard `1`–`4` | `smp-pads`, `smp-gain`, `smp-loop`, `smp-pitch`, `smp-file`, `smpSlots`, `fireSmpPad`, `smpAutoGain` | Four single-voice pads. Pitch 0.5–2×, shared level default 0.8, per-pad wheel trim 0.1–1.5. Pads 1+2 and 3+4 are choke groups. `Shift` click clears or resamples an armed loop into an empty pad; right-click previews or restores a cleared sample. Pad wheel trims per-pad level; `Shift`+wheel trims start offset. Loaded samples are auto-gained and pads persist. |
| Library storage and identity | Tracks loaded or dropped into library persist locally | `Library`, `addFromFile()`, `loadInto()`, `gc()`, `trackHash` | IndexedDB stores audio plus preparation metadata. Identity prefers SHA-256 of size + first/last 65,536 bytes and falls back to name+size for old/unhashed records. Soft-deleted audio blobs are garbage-collected. |
| Library list and preparation badges | Lower library panel | `lib-rows`, `renderLibrary`, `bgScan` | Rows support load buttons, double-click load, drag-to-deck, normalized cue-bus preview, delete, harmonic-fit highlight, play counts, dimming, on-deck A/B letters, up-next highlight, saved-cue and saved-loop badges. Background BPM/key analysis runs one track at a time only while both decks are stopped. |
| Library search | Filter box; `↑`/`↓` choose, `Enter` loads | `lib-search` | Enter loads the selected/top match into the free deck, preferring the stopped deck or A when both are free. |
| Library export/import | `⤓ Export`, `⤒ Import` | `lib-exp`, `lib-imp`, `lib-impfile`, `LIB_META_KEYS` | Exports metadata JSON and imports onto records matched by hash or name+size. Import rejects files with more than 2,000 records and writes nothing in that case. |
| Setlist | `Setlist` downloads the local play log | `lib-set`, `setLog`, `setLogPush`, `acro-setlog` | Every actually played track is appended in order; the log is capped at 2,000 entries and persisted in `localStorage`. |
| Session persistence and local counters | Automatic across reloads; hover footer for counters | `sessSave`, `acro-session`, `stat`, `statPaint`, `acro-stats` | Mixer controls, deck surface settings, sampler settings and cue output are restored through the real event handlers; pending writes flush on pagehide/hidden. Counters are local-only: loads, plays, loops, auto transitions, recordings. |
| Status line | Per-deck transient status text | `.status`, `status()` | Messages clear after 5 s so stale state is not mistaken for live state. |
| Wake lock and tab title | Automatic while a deck plays | `wakeSync`, `navigator.wakeLock`, `document.title` | Screen wake lock is held while either deck plays. Title becomes `▶ A: name — Acro DJ Mixer` or the B equivalent. |
| Wheel nudge and double-click reset | Scroll a continuous control for one input step; double-click the control/readout to reset | `wheel`, `dblclick` | Applies across EQ, filter, FX, gain, master, crossfader, sampler and mic trims; tempo keeps its finer ±0.1% wheel trim. |
| Keyboard control | Use keys listed in header/help | global `keydown` map, `help` | Main mappings: `Q/P` play A/B, `W/O` phones, `G/'` slip, `E/I` sync, `T/Y` key sync, `R/U` loop, `Z X C V` and `A S D F` deck-A cues, `B N M ,` and `H J K L` deck-B cues, `1–4` sampler, `.` auto-mix, arrows/0 mixer. Focused sliders keep arrow keys. |
| Web MIDI | Connect a MIDI controller and permit access | `navigator.requestMIDIAccess`, `midiMsg`, `midiNoteT`, `stopSmpPad` | Notes: 60–67 A pads, 68–75 B pads, 36–39 sampler, 44/45 play, 40/41 doubles, 46/47 sync, 48/49 loop, 50/51 cue, 52–57 EQ kills, 58/59 FX, 76/77 phones, 78/79 reloop, 80/81 roll. CCs: 1 crossfader, 7 master, 20/21 gains, 22/23 faders, 14/15 tempo, 16/17 filters. Pitch bend channels 1/2 bend ±5%. Sampler note velocity scales the shot; held sampler notes of at least 250 ms gate on note-off. |
| Gesture legend and accessibility | `?` overlay; keyboard-focusable native controls | `help`, `aria-label`, `aria-live` | Static titles are mirrored to `aria-label`; live status regions use `aria-live="polite"`. Dynamic-title controls are deliberately excluded from boot-time ARIA snapshots. |
| Local-only security posture | Automatic | `index.html`, `desktop/main.js` | Audio remains local. The desktop renderer has no Node access: `contextIsolation` and `sandbox` on, `nodeIntegration` off, no preload. |

## 2. Core flow: first successful blend

The product's own quickstart defines first success as: load both decks, play both, then blend with the crossfader. I measured that flow on a fresh browser profile served over `http://localhost:8931/` in headless Chromium 153.

| Step | User operation | Identifier | Measured result |
|---:|---|---|---|
| 1 | Dismiss the automatically shown first-run help with `Esc` | `help` | `document.getElementById('help').hidden === true`; quickstart remained visible. |
| 2 | Click `Load the demo tracks` | `qs-demo` | Both `deckA.buffer` and `deckB.buffer` became non-null; loaded names were `DEMO - First Light (124 BPM).wav` and `DEMO - Second Wind (128 BPM).wav`; quickstart retired itself. |
| 3 | Press deck A `Play` | `deck-a`, `[data-act=play]` | `deckA.playing === true`. |
| 4 | Press deck B `Play` | `deck-b`, `[data-act=play]` | `deckB.playing === true`; `ctx.state === "running"`. |
| 5 | Drag the crossfader away from center | `xfader` | Observed value `0.84`; both decks still playing. |

**Measured count:** 5 interaction units on a truly fresh profile, including the one-time help dismissal. If the help overlay has already been seen, the same path is 4 interaction units: one demo-load click, two Play clicks, one continuous fader drag.

**Design count:** the quickstart presents **3 numbered stages**. That is a stage count, not a raw operation count: stage 2 contains two Play presses.

**Unverified:** actual audible output from the headless browser. The measurement verified object state and a running `AudioContext`, not sound reaching a physical output device.

## 3. Limits and constants

| Area | Value in current code | Notes |
|---|---:|---|
| Decks | 2 | Deck B is cloned from the single deck markup and receives `deck-b`. |
| Hot cues | 8 per deck | `.pad` indexes `data-pad="0"` through `data-pad="7"`. |
| Sampler pads | 4 | `smpSlots = [null, null, null, null]`; choke groups 1+2 and 3+4. |
| Tempo ranges | ±8%, ±16%, ±50% | Default ±16%; slider step 0.001; center detent about ±0.3%. |
| Pitch bend | ±5% while held | Same limit for MIDI pitch-bend wheel. |
| Transpose | −6…+6 semitones | Requires worklet/key-lock path. |
| Automatic BPM range | 60–180 BPM | Manual BPM entry accepts only `30 < bpm < 400`; tap tempo accepts 40–400 BPM. |
| Analysis sample rate | 11,025 Hz | `ANALYSIS_SR`. |
| Waveform zoom | ×1–×32 | ×1.5 or ÷1.5 per wheel notch. |
| Loop lengths | 2/4/8/16 beats for new loops | Default 4 beats; free-size minimum 0.05 s; halving bottoms at half a beat. |
| Loop roll | 1, ½ or ¼ beat | Plain / Shift / Alt. |
| Emergency loop | Last 4 beats | Requires playing, unlooped, gridded track approaching effective end. |
| Auto-mix default | Fire point 16 beats before end; fade 8 beats | Because the raw point is `end − 2×len`; gridded point snaps to nearest 4-beat bar. |
| Auto-mix long fade | Fade 32 beats; raw fire point 64 beats before end | `Shift+Auto`. |
| Auto-mix echo-out | Final 2 beats of fade | Lifts outgoing delay wet send toward 0.5. |
| Transition gate tolerance | 2 ms | `TRANSITION_GATE_MAX_OFFSET = 0.002` seconds. |
| EQ | 250 Hz low shelf / 1 kHz mid peak / 4 kHz high shelf | ±26 dB; kills pin at −26 dB. |
| Master limiter | −3 dB threshold, 20:1 ratio, 1 ms attack, 100 ms release | `DynamicsCompressor`. |
| Master default | 0.90 | Displayed as 90%. |
| Auto-gain target | RMS 0.18, about −15 dBFS | Gain result clamped to 0.25–1.0. |
| Loudness meter | About 400 ms momentary | Click toggles integrated; target indication −14±1 LU. |
| Mic gain | 0–1.5, default 0.9 | Fixed 120 Hz HPF. |
| Mic EQ | 200 Hz low shelf / 4 kHz high shelf | ±12 dB each. |
| Mic duck | Music gain 0.25 while open | About −12 dB. |
| Mic gate | Opens above level 0.04; falls to 0.08 after about 300 ms quiet | 0.08 is about −22 dB amplitude gain. |
| Sampler pitch | 0.5–2×, default 1 | Shared sample level default 0.8. |
| Sampler pad label | 6 UTF-16 units | Split surrogate-pair fragments are dropped from labels. |
| Auto-cue silence floor | 0.003 amplitude, about −50 dBFS | Start scan only first 30 s; effective-end scan whole file. |
| Track-end warning | Final 30 s before effective end | `.time.urgent`. |
| Confirmation guard | 2,000 ms | Shared `armConfirm` window. |
| Status expiry | 5,000 ms | `status()`. |
| Session debounce | 400 ms | `sessSoon`; flushed on pagehide/hidden. |
| Library import cap | 2,000 records | Exactly 2,000 accepted; 2,001 rejected before writes. |
| Setlist cap | 2,000 entries | Oldest entries are dropped. |
| Desktop window | 1440×900 | Initial `BrowserWindow` size. |
| Local file-hash chunks | First and last 65,536 bytes + file size | SHA-256 identity; not whole-file hashing. |

Unconfirmed / environment-dependent values: supported audio codecs (browser `decodeAudioData` dependent), actual recording MIME/codec (browser `MediaRecorder` default), cue-device behavior outside Chromium-family browsers, MIDI behavior with physical hardware, microphone behavior with real hardware, and packaged-app behavior on Windows/macOS.

## 4. How to re-verify this map

1. **Static identifier check:** from the repository root, search `index.html` and `desktop/main.js` for each identifier above, for example:
   ```sh
   rg -n "qs-demo|data-act=|xfader|automix|smpSlots|estimateBpm|TRANSITION_GATE_MAX_OFFSET" index.html desktop/main.js
   ```
2. **First-success measurement:** serve the repository (`python3 -m http.server 8931`) and open a fresh browser profile. Count the operations in section 2. The measurement must account for the one-time `help` overlay.
3. **Smoke contract:** run the repository's full smoke gate as documented in `tests/README.md`: serve the repo on port 8931, start Chrome with remote debugging on port 9222, install dev-only Playwright outside the shipped application, then run `node tests/smoke.mjs`. The gate prints one JSON object of boolean checks and ends with `smoke OK` when all pass.
4. **Constants:** inspect the implementation points named in section 3 rather than copying values from this document. In particular check `soundBounds`, `estimateBpm`, `gatedGain`, `autoMix`, `TRANSITION_GATE_MAX_OFFSET`, the sampler block, the library import handler, and the DOM markup for control ranges.
5. **UI behavior not covered by smoke:** use a real browser and hardware for microphone, cue-output selection, MIDI, audible output and platform packaging. Those items are marked environment-dependent above.

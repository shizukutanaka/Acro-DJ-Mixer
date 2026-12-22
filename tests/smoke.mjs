// Smoke gate for Acro DJ Mixer — the app ships zero-dependency, so the
// test lives outside the page: launch Chrome with
//   --remote-debugging-port=9222
// serve the repo (e.g. `python3 -m http.server 8931`), then:
//   npm i playwright   (dev-time only — nothing ships)
//   node tests/smoke.mjs
//
// It loads the app, synthesises a WAV, loads it into both decks, and
// asserts the core contract: decode, nodes, play/pause, crossfader
// gains, hot cue set/jump/clear, tempo sync, page-error-free run.

import { chromium } from 'playwright';

const CDP = process.env.CDP_URL || 'http://localhost:9222';
const URL_ = process.env.APP_URL || 'http://localhost:8931/index.html';

const browser = await chromium.connectOverCDP(CDP);
const page = await browser.contexts()[0].newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message));

// The app persists mixer state to localStorage — a prior run's
// leftovers (channel assign, xf curve, fader position) would seed
// this run's assertions. Reset before the app's own scripts read it.
await page.addInitScript(() => {
  localStorage.clear();
  localStorage.setItem('acro-stats', '{"loads":"7","plays":-2,"loops":2.5,"autos":3}');
  localStorage.setItem('acro-setlog', JSON.stringify([
    { name: 'seed-valid-a.wav', deck: 'a', at: '2024-01-02T03:04:05.000Z' },
    null,
    'wrong-shape',
    { name: 123, deck: 'a', at: '2024-01-02T03:34:05.000Z' },
    { name: 'seed-wrong-deck.wav', deck: 'zzz', at: '2024-01-02T03:44:05.000Z' },
    { name: 'seed-valid-b.wav', deck: 'b', at: '2024-01-02T04:05:06.000Z' },
  ]));
  localStorage.setItem('acro-session', JSON.stringify({
    v: {
      xfcurve: 'bogus-curve',
      master: 'bogus', cuemix: '999', cuevol: '1.',
      'smp-gain': '1e999', 'smp-pitch': '-999', 'mic-gain': [1],
      'mic-low': 0.25,
    },
    t: { splitcue: true },
    decks: {
      a: {
        gain: '0.73',
        assign: 'bogus-assign', range: 'bogus-range', fx: 'bogus-fx',
        fxbeat: 'bogus-fxbeat', fxtap: 'bogus-fxtap', stem: 'bogus-stem',
        loopbeats: 'bogus-loopbeats',
      },
      b: {
        gain: 'bogus', fader: '0.62', tempo: '1.09',
        assign: 'thru', range: '0.08', fx: 'flange', fxbeat: '0.5',
        fxtap: 'post', stem: 'voc', loopbeats: '8',
      },
    },
  }));
});
await page.goto(URL_ + '?v=' + Date.now());
await page.waitForTimeout(800);

const r = await page.evaluate(async () => {
  const out = {};
  out.statsShapeGuard = stats.loads === 7 && stats.plays === 0 &&
    stats.loops === 2 && stats.autos === 3 && stats.recs === 0;
  out.setLogDropsWrongShapes = setLog.length === 2 &&
    setLog[0].name === 'seed-valid-a.wav' && setLog[0].deck === 'a' &&
    setLog[0].at instanceof Date && setLog[0].at.toISOString() === '2024-01-02T03:04:05.000Z' &&
    setLog[1].name === 'seed-valid-b.wav' && setLog[1].deck === 'b' &&
    setLog[1].at instanceof Date && setLog[1].at.toISOString() === '2024-01-02T04:05:06.000Z';
  out.sessionSectionGuard = document.getElementById('splitcue').classList.contains('on') &&
    deckA.gainEl.value === '0.73' && deckB.faderEl.value === '0.62';
  out.sessionRangeDropsBad = document.getElementById('master').value === '0.9' &&
    document.getElementById('cuemix').value === '0' &&
    document.getElementById('cuevol').value === '1' &&
    document.getElementById('smp-gain').value === '0.8' &&
    document.getElementById('smp-pitch').value === '1' &&
    document.getElementById('mic-gain').value === '0.9' &&
    deckB.gainEl.value === '1' && deckB.tempoEl.value === '1';
  out.sessionRangeKeepsGood = document.getElementById('mic-low').value === '0.25';
  const sessSel = (d, sel) => d.el.querySelector(sel);
  const sessSelOk = (d, sel, value) => {
    const el = sessSel(d, sel);
    return el.value === value && el.selectedIndex >= 0;
  };
  out.sessionSelectDropsBad = xfcurve.value === 'smooth' && xfcurve.selectedIndex >= 0 &&
    sessSelOk(deckA, '[data-act=assign]', 'a') &&
    sessSelOk(deckA, '[data-act=range]', '0.16') &&
    sessSelOk(deckA, '[data-act=fx]', 'echo') &&
    sessSelOk(deckA, '[data-act=fxbeat]', '0.75') &&
    sessSelOk(deckA, '[data-act=fxtap]', 'pre') &&
    sessSelOk(deckA, '[data-act=stem]', 'off') &&
    sessSelOk(deckA, '[data-act=loopbeats]', '4') &&
    Number.isFinite(deckA.tempoRange) &&
    deckA.tempoEl.min !== 'NaN' && deckA.tempoEl.max !== 'NaN';
  out.sessionSelectKeepsGood = sessSelOk(deckB, '[data-act=assign]', 'thru') &&
    sessSelOk(deckB, '[data-act=range]', '0.08') &&
    sessSelOk(deckB, '[data-act=fx]', 'flange') &&
    sessSelOk(deckB, '[data-act=fxbeat]', '0.5') &&
    sessSelOk(deckB, '[data-act=fxtap]', 'post') &&
    sessSelOk(deckB, '[data-act=stem]', 'voc') &&
    sessSelOk(deckB, '[data-act=loopbeats]', '8') &&
    deckB.tempoRange === 0.08;
  const sessReset = (el, value) => {
    el.value = value;
    el.dispatchEvent(new Event('change'));
  };
  sessReset(xfcurve, 'smooth');
  for (const [sel, value] of [
    ['[data-act=assign]', 'a'], ['[data-act=range]', '0.16'],
    ['[data-act=fx]', 'echo'], ['[data-act=fxbeat]', '0.75'],
    ['[data-act=fxtap]', 'pre'], ['[data-act=stem]', 'off'],
    ['[data-act=loopbeats]', '4'],
  ]) sessReset(sessSel(deckA, sel), value);
  for (const [sel, value] of [
    ['[data-act=assign]', 'b'], ['[data-act=range]', '0.16'],
    ['[data-act=fx]', 'echo'], ['[data-act=fxbeat]', '0.75'],
    ['[data-act=fxtap]', 'pre'], ['[data-act=stem]', 'off'],
    ['[data-act=loopbeats]', '4'],
  ]) {
    sessReset(sessSel(deckB, sel), value);
  }
  // First-run quickstart bar (ADR-0425): fresh profile (localStorage
  // cleared above) must show it; the Got-it button retires it.
  out.qsShown = !document.getElementById('quickstart').hidden;
  document.getElementById('qs-done').click();
  out.qsDismiss = document.getElementById('quickstart').hidden;

  // Built-in demo tracks (ADR-0426): a first-timer with no files can
  // load both decks from the page itself. Deck B goes through its
  // real demo button; deck A through DemoTracks.loadInto. The render
  // is synthesized in-page and rides the ordinary load path, with
  // grid/key arriving exact because the track was built from them.
  document.querySelector('#deck-b .demo-btn').click();
  for (let i = 0; i < 50 && !deckB.buffer; i++) await new Promise(r => setTimeout(r, 100));
  out.demoButton = !!deckB.buffer;
  await DemoTracks.loadInto(deckA, 0);
  out.demoLoads = !!(deckA.buffer && deckB.buffer && deckA.buffer.duration > 55 && deckB.buffer.duration > 55);
  out.demoGrid = !!deckA.grid && deckA.grid.bpm === DemoTracks.DEFS[0].bpm
    && !!deckB.grid && deckB.grid.bpm === DemoTracks.DEFS[1].bpm
    && DemoTracks.DEFS[0].bpm !== DemoTracks.DEFS[1].bpm;
  out.demoKey = !!deckA.key && deckA.key.name === 'Am' && !!deckB.key && deckB.key.name === 'C';
  out.demoNamed = deckA.fileName.indexOf('DEMO') === 0 && deckB.fileName.indexOf('DEMO') === 0
    && deckA.el.querySelector('.dropzone').textContent.indexOf('DEMO') === 0;
  out.demoWave = deckA.peaks.some(p => p > 0.2) && deckB.peaks.some(p => p > 0.2);
  out.demoCached = (await DemoTracks.fileFor(0)) === (await DemoTracks.fileFor(0));
  // The waveform canvas actually painted (not just peaks computed).
  const wpx = deckA.wctx.getImageData(0, 0, deckA.wave.width, deckA.wave.height).data;
  let painted = 0;
  for (let i = 3; i < wpx.length; i += 4) if (wpx[i] > 0) painted++;
  out.demoPainted = painted > 500;
  deckA.play();
  await new Promise(r => setTimeout(r, 350));
  out.demoPlays = deckA.playing === true && deckA.pos() > 0.05;
  deckA.pause();
  // Hand the decks back empty: sections below assign buffers
  // directly and read fileName / the earned-entry flags as if
  // nothing had ever loaded — a lingering demo name would earn
  // setlist entries under the wrong track in the key-dispatch
  // checks, and latch the flag before the title/setlog section.
  deckA.eject(); deckB.eject();
  deckA._setLogged = deckB._setLogged = false;      // eject keeps
  deckA._playCounted = deckB._playCounted = false;  // the flags

  audio();                                   // creates/resumes ctx
  const mk = secs => {                        // 16-bit stereo WAV
    const sr = 44100, n = sr * secs;
    const buf = new ArrayBuffer(44 + n * 4), dv = new DataView(buf);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); ws(8, 'WAVEfmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true);
    dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
    ws(36, 'data'); dv.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) {
      const v = Math.sin(i * 0.05) * 0.3 * 32767 | 0;
      dv.setInt16(44 + i * 4, v, true); dv.setInt16(46 + i * 4, v, true);
    }
    return buf;
  };

  deckA.buffer = await ctx.decodeAudioData(mk(20));
  deckB.buffer = await ctx.decodeAudioData(mk(20));
  await deckA.ensureNodes(); await deckB.ensureNodes();
  out.nodes = !!(deckA.engine && deckA.deckGain && deckA.xfGain);

  await latencyReady();
  const pdcRep = latencyReport();
  const pdcCrusher = pdcRep.measurement.crusherSamples;
  const pdcLimiter = pdcRep.measurement.limiterSamples;
  const pdcApplied = Object.fromEntries(pdcRep.appliedCompensation.map(c => [c.label, c.delaySamples]));
  const pdcRoute = id => pdcRep.routes.find(r => r.id === id);
  const pdcPair = pair => pdcRep.alignment.find(r => r.pair === pair);
  out.pdcMeasured = pdcRep.measurement.state === 'measured' &&
    Number.isFinite(pdcCrusher) && pdcCrusher >= 0 &&
    Number.isFinite(pdcLimiter) && pdcLimiter > 0 && !pdcRep.measurement.error;
  out.pdcCompNodes = ['a-beatfx-pre', 'a-cue-pfl', 'b-beatfx-pre', 'b-cue-pfl']
    .every(k => Math.abs((pdcApplied[k] ?? -1) - pdcCrusher) < 0.75);
  out.pdcRouteTotals = pdcRoute('deck-program-master').totalSamples === pdcCrusher + pdcLimiter &&
    pdcRoute('deck-pfl-phones').totalSamples === pdcCrusher &&
    pdcRoute('deck-pgm-phones').totalSamples === pdcCrusher &&
    pdcRoute('sampler-program-master').totalSamples === pdcCrusher + pdcLimiter &&
    pdcRoute('mic-program-master').totalSamples === pdcLimiter;
  out.pdcAlignmentVisible = ['deck PFL vs deck PGM in phones', 'pre-tap beat FX input vs dry deck at the return sum', 'sampler vs deck program at master']
    .every(pair => pdcPair(pair).compensatedOffsetSamples === 0) &&
    pdcPair('mic vs deck program at master').excluded === true &&
    pdcRep.exclusions.some(r => r.id === 'beat-fx-musical-time') &&
    pdcRep.exclusions.some(r => r.id === 'mic-program-master');
  const pdcNullRun = async compSamples => {
    const sr = ctx.sampleRate, len = 8192;
    const oc = new OfflineAudioContext(2, len, sr);
    const src = oc.createBufferSource();
    const buf = oc.createBuffer(2, len, sr);
    for (const ch of [0, 1]) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = Math.sin(2 * Math.PI * 1000 * i / sr) * 0.5;
    }
    src.buffer = buf;
    const shaped = oc.createWaveShaper();
    shaped.curve = Deck.linCurve();
    shaped.oversample = '2x';
    src.connect(shaped);
    const inv = oc.createGain();
    inv.gain.value = -1;
    src.connect(inv);
    let reference = inv;
    if (compSamples) {
      const d = oc.createDelay(0.02);
      d.delayTime.value = compSamples / sr;
      inv.connect(d);
      reference = d;
    }
    const sum = oc.createGain();
    shaped.connect(sum);
    reference.connect(sum);
    sum.connect(oc.destination);
    src.start();
    const rb = await oc.startRendering();
    const x = rb.getChannelData(0);
    let power = 0, max = 0;
    for (let i = 1024; i < 4096; i++) {
      power += x[i] * x[i];
      max = Math.max(max, Math.abs(x[i]));
    }
    return { max, rmsRatio: Math.sqrt(power / 3072) / 0.5 };
  };
  const pdcNullOpen = await pdcNullRun(0);
  const pdcNullClosed = await pdcNullRun(pdcCrusher);
  out.pdcNullCompensated = pdcNullClosed.rmsRatio < 0.001 && pdcNullClosed.max < 0.005 &&
    (pdcCrusher === 0 || pdcNullOpen.rmsRatio > 0.05);

  const pdcProbeSrc = `class PdcProbe extends AudioWorkletProcessor{
    constructor(){super();this.pos=0;this.done=false;this.stats=[]}
    process(inputs,outputs){
      const n=(inputs[0]&&inputs[0][0]&&inputs[0][0].length)||128;
      for(let i=0;i<inputs.length;i++){
        const ch=inputs[i]&&inputs[i][0];
        if(!ch)continue;
        if(!this.stats[i])this.stats[i]={peak:-1,peakAbs:0};
        const st=this.stats[i];
        for(let k=0;k<n;k++){
          const a=Math.abs(ch[k]);
          if(a>st.peakAbs){st.peakAbs=a;st.peak=this.pos+k}
        }
      }
      this.pos+=n;
      if(!this.done&&this.pos>4096){this.done=true;this.port.postMessage({stats:this.stats})}
      if(outputs[0])for(const ch of outputs[0])ch.fill(0);
      return true;
    }
  }
  registerProcessor('pdcprobe',PdcProbe);`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([pdcProbeSrc], { type: 'text/javascript' })));
  const pdcProbe = new AudioWorkletNode(ctx, 'pdcprobe', { numberOfInputs: 4, numberOfOutputs: 1, outputChannelCount: [1] });
  const pdcSink = ctx.createGain();
  pdcSink.gain.value = 0;
  pdcProbe.connect(pdcSink);
  pdcSink.connect(ctx.destination);
  const pdcImpulse = ctx.createBuffer(2, 1024, ctx.sampleRate);
  pdcImpulse.getChannelData(0)[0] = 0.5;
  pdcImpulse.getChannelData(1)[0] = 0.5;
  const pdcSrc = ctx.createBufferSource();
  pdcSrc.buffer = pdcImpulse;
  pdcSrc.connect(pdcProbe, 0, 0);
  pdcSrc.connect(deckA.deckGain);
  pdcSrc.connect(deckA.cueComp);
  deckA.fxComp.connect(pdcProbe, 0, 1);
  deckA.crusher.connect(pdcProbe, 0, 2);
  deckA.cueComp.connect(pdcProbe, 0, 3);
  const pdcProbeDone = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('pdc probe timeout')), 3000);
    pdcProbe.port.onmessage = e => { clearTimeout(timer); resolve(e.data); };
  });
  pdcSrc.start(ctx.currentTime + 0.05);
  const pdcLive = await pdcProbeDone;
  pdcSrc.disconnect();
  for (const n of [deckA.fxComp, deckA.crusher, deckA.cueComp]) {
    try { n.disconnect(pdcProbe); } catch (_) {}
  }
  pdcProbe.disconnect();
  pdcSink.disconnect();
  const pdcPeak = i => pdcLive.stats[i] && pdcLive.stats[i].peak;
  out.pdcLiveAligned = pdcPeak(1) === pdcPeak(2) && pdcPeak(3) === pdcPeak(2) &&
    pdcPeak(2) - pdcPeak(0) === pdcCrusher;

  deckA.play();
  out.plays = deckA.playing === true;
  deckA.pause();
  out.pauses = deckA.playing === false;

  // Crossfader ends: full left = A only, full right = B only.
  xfader.value = 0; applyCrossfade();
  await new Promise(r => setTimeout(r, 300));
  out.xfLeft = deckA.xfGain.gain.value > 0.9 && deckB.xfGain.gain.value < 0.1;
  xfader.value = 1; applyCrossfade();
  await new Promise(r => setTimeout(r, 300));
  out.xfRight = deckB.xfGain.gain.value > 0.9 && deckA.xfGain.gain.value < 0.1;
  xfader.value = 0.5; applyCrossfade();

  // Hot cue set/jump/clear round-trip.
  deckA.seekTo(5);
  deckA.padCue(0);
  out.cueSet = typeof deckA.cues[0] === 'number';
  deckA.seekTo(0); deckA.padCue(0);
  out.cueJump = Math.abs(deckA.pos() - deckA.cues[0]) < 0.05;
  deckA.clearPad(0);
  out.cueClear = deckA.cues[0] == null;

  // Sync: B's rate tracks A's effective tempo (grids stubbed — the
  // synthetic WAV has no analysed BPM).
  deckA.grid = { bpm: 120, beatOff: 0 };
  deckB.grid = { bpm: 118, beatOff: 0 };
  deckA.rate = 1.1; deckB.rate = 0.9;
  deckA.play(); deckB.play();
  deckB.syncTo(deckA);
  out.syncs = Math.abs(deckB.rate - (120 * 1.1 / 118)) < 0.01;
  deckA.pause(); deckB.pause();

  // Bookkeeping doctrines the audit rounds rely on — all merged on
  // main, asserted here so CI pins them against regression.

  // Loop arms stamp slip bookkeeping (ADR-0398): anchor + effective
  // rate + a clock that only runs while playing.
  deckA.loopBeats.value = '4';
  deckA.play();
  deckA.toggleLoop();
  out.armBookkeeping = deckA.loopOn && deckA._loopEnterRate > 0 && deckA._loopT != null;
  deckA.pause();

  // Seeking outside an armed loop exits it — the deck-standard escape.
  // Land past loopEnd (start-side seeks can land inside when the
  // armed region starts at 0).
  deckA.seekTo(Math.min(deckA.loopEnd + 1, deckA.buffer.duration - 0.01));
  out.loopEscape = deckA.loopOn === false;

  // Reloop re-enters the last exited region (ADR-0059/_prevLoop).
  deckA.reloop();
  out.reloops = deckA.loopOn === true;
  deckA.loopOn = false;

  // A latched pitch bend is transient finger state — stopping clears it.
  deckA.play();
  deckA._setBendMul(1.1);
  deckA.pause();
  out.bendReleased = deckA.bendMul === 1;

  // Fader start: sweeping into a stopped deck's side starts it, and
  // the edge bookkeeping re-arms after a double-click reset
  // (ADR-0358/0391 — a parked xfPrev must not ghost-fire or swallow).
  deckA.pause(); deckB.pause();
  xfader.value = 0.5; applyCrossfade(); xfEdgeCheck();
  xfader.value = 0.97; xfEdgeCheck();
  out.faderStart = deckB.playing === true;
  deckB.pause();
  xfader.dispatchEvent(new Event('dblclick'));   // reset parks centre
  xfader.value = 0.97; xfEdgeCheck();
  out.faderStartRearm = deckB.playing === true;
  deckB.pause();
  xfader.value = 0.5; applyCrossfade(); xfEdgeCheck();

  // Sync clamps to the follower's own tempo range (ADR-0357):
  // A at 120×1.15 asks B (range ±8) for 1.169 — beyond its ±8%,
  // it must land on the clamp, not the raw rate.
  deckB.tempoRange = 0.08;
  deckA.rate = 1.15;
  deckB.syncTo(deckA);
  out.syncClamps = deckB.rate <= 1.081 && deckB.rate > 1.0;
  deckB.tempoRange = 0.16; deckB.rate = 1;

  // Grid undo: a nudge stashes _prevGrid, right-click on the tempo
  // controls restores it (ADR-0292's right-click-restores grammar).
  const off0 = deckA.grid.beatOff;
  deckA.nudgeGrid(0.01);
  out.undoStashed = deckA._prevGrid !== undefined;
  deckA.el.querySelector('.bpmctl').dispatchEvent(new Event('contextmenu'));
  out.undoRestored = Math.abs(deckA.grid.beatOff - off0) < 1e-9 && deckA._prevGrid === undefined;

  // Channel assign: deck B routed to side A follows the A-side law —
  // audible at xfader 0, silent at xfader 1 (ADR-0377).
  deckB.assignSel.value = 'a';
  xfader.value = 0; applyCrossfade();
  await new Promise(r => setTimeout(r, 300));   // setXf smooths with setTargetAtTime
  const assignA = deckB.xfGain.gain.value > 0.9;
  xfader.value = 1; applyCrossfade();
  await new Promise(r => setTimeout(r, 300));
  out.assignLaw = assignA && deckB.xfGain.gain.value < 0.1;
  deckB.assignSel.value = 'b';
  xfader.value = 0.5; applyCrossfade();

  // Hamster reverse: Rev swaps the sides the fader feeds — fader at
  // 0 then feeds deck B instead of A (ADR-0049/0382).
  document.getElementById('xfrev').click();   // toggles xfRev + rebases xfPrev
  xfader.value = 0; applyCrossfade();
  await new Promise(r => setTimeout(r, 300));
  out.hamsterLaw = deckB.xfGain.gain.value > 0.9 && deckA.xfGain.gain.value < 0.1;
  document.getElementById('xfrev').click();
  xfader.value = 0.5; applyCrossfade(); xfEdgeCheck();

  // Mono fold: the Mono button flips the master chain to one channel
  // (ADR-0054), and back.
  document.getElementById('mono').click();
  out.monoFold = monoNode.channelCount === 1;
  document.getElementById('mono').click();
  out.monoFold = out.monoFold && monoNode.channelCount === 2;

  // Quantize contract: Qtz on snaps a hot-cue write to the grid,
  // Qtz off places it freehand (ADR-0021/0055).
  deckA.seekTo(5.3);
  deckA.padCue(1);
  const snapped = deckA.cues[1];
  deckA.clearPad(1);
  document.getElementById('qtz').click();   // quantizeOn off
  deckA.padCue(1);
  const freehand = deckA.cues[1];
  deckA.clearPad(1);
  document.getElementById('qtz').click();   // restore
  out.qtzSnap = Math.abs(snapped - 5.5) < 1e-9 && Math.abs(freehand - 5.3) < 1e-9;

  // Beat jump rides the detected grid (0.5 s/beat at 120 BPM), ±1.
  deckA.seekTo(5.3);
  deckA.beatJump(1);
  const jumped = deckA.pos();
  deckA.beatJump(-1);
  out.beatJump = Math.abs(jumped - 5.8) < 0.01 && Math.abs(deckA.pos() - 5.3) < 0.01;

  // Loop scaling: halve/double an armed loop in place, clamped at
  // half a beat (ADR-0009).
  deckA.toggleLoop();               // loopbeats=4 → 2 s at 120 BPM
  deckA.setLoopLen(0.5);
  const halved = deckA.loopEnd - deckA.loopStart;
  deckA.setLoopLen(2);
  out.loopScale = Math.abs(halved - 1) < 1e-9 && Math.abs(deckA.loopEnd - deckA.loopStart - 2) < 1e-9;
  deckA.toggleLoop();

  // Bar jump lands on the next downbeat — floor+1 even mid-bar,
  // shift jumps back one bar (ADR-0061/0201).
  deckA.seekTo(1.2);
  deckA.jumpBar(1);
  const toBar = deckA.pos();
  deckA.jumpBar(-1);
  out.barJump = Math.abs(toBar - 2) < 0.01 && Math.abs(deckA.pos()) < 0.01;

  // EQ kill pins the band at −26 dB and restores the knob's value on
  // release (ADR-0015).
  deckA.eqEls.high.value = 0.5;
  deckA.setBand('high', 0.5);
  deckA.setKill('high', true);
  await new Promise(r => setTimeout(r, 300));
  const killed = deckA.eq.high.gain.value;
  deckA.setKill('high', false);
  await new Promise(r => setTimeout(r, 300));
  out.killRestores = killed < -20 && Math.abs(deckA.eq.high.gain.value - 13) < 2;

  // Loop move + in/out adjust: the armed loop slides by its own
  // length, or trims a bound by one beat (ADR-0050/0096/0098).
  deckA.toggleLoop();
  const ls0 = deckA.loopStart, llen = deckA.loopEnd - deckA.loopStart;
  deckA.moveLoop(1);
  const moved = Math.abs(deckA.loopStart - ls0 - llen) < 1e-9;
  deckA.adjustLoopIn(1);
  const inAdj = Math.abs(deckA.loopStart - (ls0 + llen) - 0.5) < 1e-9;
  deckA.adjustLoopOut(-1);
  out.loopMove = moved && inAdj && Math.abs(deckA.loopEnd - (ls0 + 2 * llen) + 0.5) < 1e-9;
  deckA.toggleLoop();

  // Free-size loop: shift+Loop marks IN, a second press marks OUT —
  // bounds still snap under Qtz (ADR-0058/0176).
  deckA.seekTo(5.3);
  deckA.toggleLoop(true);              // marks _loopIn
  deckA.seekTo(6.3);
  deckA.toggleLoop(true);              // commits [5.5, 6.5]
  out.freeLoop = deckA.loopOn && Math.abs(deckA.loopStart - 5.5) < 1e-9 && Math.abs(deckA.loopEnd - 6.5) < 1e-9;
  deckA.toggleLoop();

  // Transpose is engine-gated: on the fallback engine it refuses (a
  // lying ±N readout is worse than no readout, ADR-0311); on the
  // worklet it applies and resets.
  if (deckA.engine === 'worklet') {
    deckA.transpose(1);
    const up = deckA.st === 1;
    deckA.transpose(-1);
    out.transposeGate = up && deckA.st === 0;
  } else {
    deckA.transpose(1);
    out.transposeGate = deckA.st === 0;
  }

  // Headphone cue: toggleCue opens the deck's PFL send; shift = solo
  // drops the partner's cue (ADR-0007/0113).
  deckA.toggleCue();
  const cueOpened = deckA.cueOn === true;
  deckB.toggleCue(true);               // solo — partner's cue drops
  out.soloCue = cueOpened && deckB.cueOn === true && deckA.cueOn === false;
  deckB.toggleCue();

  // Sync leader is exclusive: only one deck leads (ADR-0130).
  deckA.toggleLead();
  const aLeads = deckA.leading === true;
  deckB.toggleLead();
  out.leaderExclusive = aLeads && deckB.leading === true && deckA.leading === false;
  deckB.toggleLead();

  // Mid/side stem split: 'voc' keeps mid only — all four matrix taps
  // move to 0.5; 'off' restores pass-through (ADR-0026).
  if (deckA.mg) {
    deckA.setStem('voc');
    await new Promise(r => setTimeout(r, 300));
    const vocMix = deckA.mg.every(g => Math.abs(g.gain.value - 0.5) < 0.05);
    deckA.setStem('off');
    await new Promise(r => setTimeout(r, 300));
    out.stemMix = vocMix && Math.abs(deckA.mg[0].gain.value - 1) < 0.05 && Math.abs(deckA.mg[1].gain.value) < 0.05;
  } else out.stemMix = true;   // stereo path — no mid/side matrix on this engine

  // Help overlay is modal: while it's open, keys belong to it and
  // must not drive the mixer (ADR-0308) — then, once closed, a real
  // keydown rides the handler end-to-end ('q' plays/pauses, ADR-0031).
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));
  const gated = deckA.playing === false && !helpEl.hidden;
  helpEl.hidden = true;
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));
  const qPlays = deckA.playing === true;
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));
  out.keyDispatch = gated && qPlays && deckA.playing === false;

  // Slip: a held pad snaps the playhead back to where the timeline
  // would be on release (ADR-0060/0143/0390).
  deckA.slip = true;
  deckA.cues[0] = 5.0;
  deckA.seekTo(2);
  deckA.play();
  await new Promise(r => setTimeout(r, 300));
  deckA.slipCueStart(0);
  const atCue = Math.abs(deckA.pos() - 5.0) < 0.05;
  await new Promise(r => setTimeout(r, 300));
  deckA.slipCueEnd();
  const back = deckA.pos();
  deckA.pause();
  deckA.slip = false; deckA.cues[0] = null;
  out.slipSnapBack = atCue && back > 2.1 && back < 2.9;

  // Sampler choke groups: firing pad 2 chokes pad 1's voice but a
  // shot in the other group keeps ringing (ADR-0239).
  const sbuf = ctx.createBuffer(1, 1000, 44100);
  smpSlots[0] = smpSlots[1] = smpSlots[3] = { buf: sbuf };
  fireSmpPad(0);
  const p0Lit = smpPadsEl.children[0].classList.contains('on');
  fireSmpPad(1);
  const choked = !smpPadsEl.children[0].classList.contains('on') && smpPadsEl.children[1].classList.contains('on');
  fireSmpPad(3);
  out.chokeGroup = p0Lit && choked && smpPadsEl.children[1].classList.contains('on');
  smpSlots[0] = smpSlots[1] = smpSlots[3] = null;

  // Pad labels cap at 6 UTF-16 units but must never split a surrogate
  // pair: a lone trailing high surrogate is dropped, an exactly-6-unit
  // pair survives intact (C-001).
  const label = typeof smpPadLabel === 'function' ? smpPadLabel('12345\u{1F3A7}x') : '';
  const label6 = typeof smpPadLabel === 'function' ? smpPadLabel('1234\u{1F3A7}') : '';
  out.padLabelSurrogate = label === '12345' &&
    label.charCodeAt(label.length - 1) < 0xD800 &&
    label6 === '1234\u{1F3A7}' && label6.length === 6 &&
    smpPadLabel('1234567') === '123456' &&
    smpPadLabel('kick') === 'kick';

  for (const row of await Library.all())
    if (row.pad != null && !row.deleted_at) await Library.remove(row.id);
  const padPcm = (ch, n, fill) => {
    const pcm = new Float32Array(ch * n);
    for (let c = 0; c < ch; c++)
      for (let i = 0; i < n; i++) pcm[c * n + i] = fill ? fill(c, i) : 0.1;
    return new Blob([pcm]);
  };
  const padNow = Date.now();
  const putPad = patch => Library.put({
    created_at: padNow, updated_at: padNow, deleted_at: null, version: 1,
    gain: 1, start: 0, ...patch,
  });
  const padBadSrId = await putPad({ pad: 0, name: 'bad-sr', padCh: 1, padSr: 1, blob: padPcm(1, 16) });
  const padNormId = await putPad({ pad: 1, name: 'norm', padCh: 1, padSr: 44100, blob: padPcm(1, 16), gain: NaN, start: -5 });
  const padBadChId = await putPad({ pad: 2, name: 'bad-ch', padCh: 1.5, padSr: 44100, blob: padPcm(1, 16) });
  const padGoodId = await putPad({
    pad: 3, name: 'good', padCh: 2, padSr: 44100,
    blob: padPcm(2, 32, c => c === 0 ? 0.5 : -0.5), gain: 0.7, start: 0.2,
  });
  const resetPadSurface = () => {
    for (let i = 0; i < 4; i++) {
      smpSlots[i] = null;
      const b = smpPadsEl.children[i];
      b.textContent = '+';
      b.classList.remove('set', 'on');
      b.title = SMP_EMPTY_TITLE;
    }
  };
  resetPadSurface();
  await padsRestore();
  const padGood = smpSlots[3];
  out.padsRestoreIsolatesBad = !smpSlots[0] && !smpSlots[2] && !!(smpSlots[1] && padGood);
  out.padsRestoreGoodIntact = !!(padGood && padGood.buf &&
    padGood.buf.numberOfChannels === 2 && padGood.buf.length === 32 &&
    padGood.buf.sampleRate === 44100 &&
    padGood.buf.getChannelData(0)[0] === 0.5 &&
    padGood.buf.getChannelData(1)[0] === -0.5 &&
    padGood.name === 'good' && padGood.gain === 0.7 && padGood.start === 0.2 &&
    padGood.padRecId === padGoodId &&
    smpPadsEl.children[3].textContent === 'good' &&
    smpPadsEl.children[3].classList.contains('set') &&
    smpPadsEl.children[3].title === smpPadTitle('good'));
  out.padsRestoreNormalizesTrim = !!(smpSlots[1] &&
    smpSlots[1].gain === 1 && smpSlots[1].start === 0);
  for (const id of [padBadSrId, padNormId, padBadChId]) await Library.remove(id);
  resetPadSurface();
  const padHighId = await putPad({ pad: 0, name: 'gain-high', padCh: 1, padSr: 44100, blob: padPcm(1, 16), gain: 1000 });
  const padLowId = await putPad({ pad: 1, name: 'gain-low', padCh: 1, padSr: 44100, blob: padPcm(1, 16), gain: -5 });
  await padsRestore();
  out.padsRestoreClampsGain = !!(smpSlots[0] && smpSlots[0].gain === 1.5 &&
    smpSlots[1] && smpSlots[1].gain === 0.1 &&
    !smpSlots[2] && smpSlots[3] && smpSlots[3].gain === 0.7);
  for (const id of [padHighId, padLowId, padGoodId]) await Library.remove(id);
  resetPadSurface();

  // Session persistence: sessSave() serializes the mixer surface into
  // acro-session — a reload restores every control (ADR-0158/0290).
  sessSave();
  const sess = JSON.parse(localStorage.getItem('acro-session') || 'null');
  out.sessPersist = !!(sess && sess.v && sess.v.xfader != null &&
    sess.decks && sess.decks.a && sess.decks.a.tempo != null && sess.decks.a.assign != null);

  // The Cue button's title names the landing point (ADR-0253/0388).
  deckA.cueIn = 5.0; deckA._cueTitle();
  out.cueTitle = deckA._cueBtnEl.title.includes('0:05');
  deckA.cueIn = 0; deckA._cueTitle();

  // An armed loop lights the Loop button and shows the loop toolbar
  // (ADR-0399); exiting restores both.
  deckA.toggleLoop();
  const lit = deckA.loopBtn.classList.contains('on') && !deckA.loopLenEl.hidden;
  deckA.toggleLoop();
  out.loopLit = lit && !deckA.loopBtn.classList.contains('on') && deckA.loopLenEl.hidden;

  // The tab title shows the playing deck's track (ADR-0114).
  deckA.fileName = 'a.wav';
  deckA.play();
  await new Promise(r => setTimeout(r, 400));
  const tPlaying = document.title.includes('a.wav');
  deckA.pause();
  await new Promise(r => setTimeout(r, 400));
  out.titleNow = tPlaying && !document.title.includes('a.wav');

  // Playing a named track earns a setlist entry (ADR-0093).
  const log = JSON.parse(localStorage.getItem('acro-setlog') || '[]');
  out.setLogEntry = log.some(e => e.name === 'a.wav' && e.deck === 'a');

  // The effective-BPM hint follows the shared refresh path — shows the
  // post-rate tempo while rate≠1, clears when the fader centres
  // (ADR-0219/0387). 120 BPM grid * 1.10 = 132.0.
  deckA.setRate(1.10);
  const effOn = deckA.effEl.textContent.includes('132');
  deckA.setRate(1.0);
  out.effBpm = effOn && deckA.effEl.textContent === '';

  // CUT crossfade curve: both sides are at full level in the middle —
  // chops hit instantly, the equal-power law never applies (ADR-0036).
  const prevCurve = xfcurve.value;
  xfcurve.value = 'cut';
  xfader.value = 0.05; applyCrossfade();
  const cutLeft = xfGainFor('a') > 0.95 && xfGainFor('b') < 0.6;
  xfader.value = 0.5; applyCrossfade();
  const cutMid = xfGainFor('a') > 0.95 && xfGainFor('b') > 0.95;
  xfcurve.value = prevCurve; xfader.value = 0.5; applyCrossfade();
  out.cutCurve = cutLeft && cutMid;

  // deckSnap is the one snapshot every "clone this deck" verb (swap,
  // doubles, eject-undo, export) forwards into load() — it must name
  // every field load() restores (ADR-0298/0343/0352/0409).
  deckA.cues[2] = 3.5;
  deckA.cueIn = 1.0;
  deckA.st = 2;
  deckA.toggleLoop();
  const snap = deckSnap(deckA);
  out.snapCovers = snap.meta.cues[2] === 3.5 && snap.meta.cues !== deckA.cues &&
    snap.meta.loop && Math.abs(snap.meta.loop[0] - deckA.loopStart) < 0.01 &&
    snap.meta.cueIn === 1.0 && snap.meta.bpm === 120 &&
    snap.st === 2 && snap.rate === deckA.rate && snap.file === deckA._fileObj;

  // The armed loop's length is readable on the button — beats on a
  // grid (ADR-0110). 4 beats at 120 BPM = 'Loop 4.0b'.
  out.armedLoopText = deckA.loopBtn.textContent.includes('4.0b');
  deckA.toggleLoop();
  deckA.cues[2] = null; deckA.cueIn = 0; deckA.st = 0;

  // Bar.beat counter reads the playhead's grid position while playing
  // (ADR-0052); the phase meter reports the live delta between decks
  // (ADR-0023). Same grid + same position ⇒ Δ ≈ 0.
  deckB.buffer = deckA.buffer; deckB.grid = deckA.grid; deckB.offset = deckA.offset;
  deckA.play(); deckB.play();
  await new Promise(r => setTimeout(r, 400));
  out.barCounter = /^\d+\.\d$/.test(deckA.barEl.textContent);
  out.phaseMeter = phaseEl.textContent.includes('Δ') && phaseEl.className.includes('ok');
  deckA.pause(); deckB.pause();
  deckB.buffer = null; deckB.grid = null;

  // A set hot cue lights its pad and names its time (ADR-0070/0254).
  deckA.seekTo(5.0);
  deckA.padCue(0);
  out.padMarked = deckA.pads[0].classList.contains('set') && deckA.pads[0].title.includes('0:0');
  deckA.clearPad(0);

  // Readouts: honest one-decimal BPM (ADR-0056) and the detected key.
  out.bpmReadout = deckA.bpmEl.textContent === '120.0';
  deckA.key = { num: 8, letter: 'A', name: 'Am' }; deckA.refreshKey();
  out.keyReadout = deckA.keyEl.textContent.includes('8A');

  // Key sync finds the smallest ±st landing harmonic with the partner
  // (ADR-0046): B at 5A targeting A at 8A transposes +2 (5A+2st → 7A,
  // which is adjacent to 8A on the wheel — the nearest harmonic match).
  deckB.key = { num: 5, letter: 'A', name: 'Cm' };
  if (deckB.engine === 'worklet') {
    deckB.keySync();
    out.keySync = deckB.st === 2 && deckB.stEl.textContent === '+2st' && deckB.effKey().num === 7;
    deckB.transpose(-deckB.st);
  } else out.keySync = true;
  deckA.key = null; deckB.key = null;
  deckA.refreshKey(); deckB.refreshKey();

  // Free-size loop bounds stay freehand with Qtz off (ADR-0176).
  quantizeOn = false;
  deckA.seekTo(5.3); deckA.toggleLoop(true);
  deckA.seekTo(6.3); deckA.toggleLoop(true);
  out.freeLoopFreehand = deckA.loopOn && Math.abs(deckA.loopStart - 5.3) < 0.01 && Math.abs(deckA.loopEnd - 6.3) < 0.01;
  deckA.toggleLoop();
  quantizeOn = true;

  // alt+Eject (full channel reset) still rides eject() — the undo
  // stash must survive so right-click can restore the track.
  // (The smoke buffer is injected directly, so fake the file-loaded
  // fields eject() reads to build the stash.)
  deckA._fileObj = new File([new ArrayBuffer(8)], 'a.wav');
  deckA.fileName = 'a.wav';
  // Held/latched gestures must die with the track — the same
  // abandonment block load() and eject() now share (ADR-0418).
  deckA._cuePreview = true; deckA._bpmEdit = true; deckA._emLoop = true;
  deckA.slipBtn._mom = true; deckA._loopIn = 1;
  deckA.resetChannel();
  out.resetUndoStash = deckA._ejected != null && deckA.st === 0 && deckA.slip === false;
  out.ejectDropsGestures = deckA._cuePreview === false && deckA._bpmEdit === false
    && deckA._emLoop === false && deckA.slipBtn._mom === false && deckA._loopIn === null;

  // Empty-deck control surfaces don't throw (ADR-0355/0356).
  deckA.eject();
  try { deckA.cue(); deckA.seekTo(1); deckA.play(); out.emptyDeckSafe = true; }
  catch (_) { out.emptyDeckSafe = false; }
  // soundBounds: first/last sample above −50 dBFS on any channel —
  // start scans only the first 30 s, end the whole buffer (ADR-0418).
  const sb1 = new AudioBuffer({ numberOfChannels: 2, length: 3 * 8000, sampleRate: 8000 });
  sb1.getChannelData(0)[4000] = 0.5; sb1.getChannelData(1)[20000] = 0.5;
  const sb0 = new AudioBuffer({ numberOfChannels: 1, length: 3 * 8000, sampleRate: 8000 });
  const sb2 = new AudioBuffer({ numberOfChannels: 1, length: 40 * 8000, sampleRate: 8000 });
  sb2.getChannelData(0)[35 * 8000] = 0.5;
  const b1 = soundBounds(sb1), b0 = soundBounds(sb0), b2 = soundBounds(sb2);
  out.soundBounds = b1.start === 0.5 && b1.end === 2.5
    && b0.start === 0 && b0.end === 3
    && b2.start === 0 && b2.end === 35;

  const renderTag = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const renderGoodName = 'render-good-' + renderTag + '.wav';
  const renderBadName = 'render-bad-cues-' + renderTag + '.wav';
  const renderGoodId = await Library.put({
    created_at: 1, updated_at: 1, deleted_at: null, version: 1,
    name: renderGoodName, size: 1,
  });
  const renderBadFile = new File([mk(1)], renderBadName, { type: 'audio/wav' });
  const renderBadId = await Library.put({
    created_at: 1, updated_at: 2, deleted_at: null, version: 1,
    name: renderBadName, size: renderBadFile.size, type: renderBadFile.type,
    blob: renderBadFile, duration: 1, bpm: 120, beatOff: 0, gain: 0.5,
    cues: 'not-an-array', key: { num: 'bad', letter: 'Z', name: {} },
  });
  let renderBadError = null;
  try { await renderLibrary(); } catch (e) { renderBadError = e && e.message; }
  const renderText = document.getElementById('lib-rows').textContent;
  out.libraryRenderIsolatesBadCues = !renderBadError &&
    renderText.includes(renderGoodName) && renderText.includes(renderBadName);
  const renderBadNameId = await Library.put({
    created_at: 1, updated_at: 3, deleted_at: null, version: 1,
    name: 12345, size: 1,
  });
  libQuery = 'render-good';
  let renderFilterError = null;
  try { await renderLibrary(); } catch (e) { renderFilterError = e && e.message; }
  const renderFilterText = document.getElementById('lib-rows').textContent;
  out.libraryRenderFilterIsolatesBadName = !renderFilterError &&
    renderFilterText.includes(renderGoodName) && !renderFilterText.includes('12345');
  libQuery = '';
  await renderLibrary();
  await Library.remove(renderBadNameId);
  await Library.loadInto(deckA, renderBadId);
  out.libraryLoadIgnoresBadCues = deckA.libId === renderBadId && !!deckA.buffer &&
    Array.isArray(deckA.cues) && deckA.cues.length === 8 && deckA.cues.every(c => c === null);
  out.libraryLoadIgnoresBadKey = deckA.key === null;
  await Library.tag(renderBadId, { key: { num: 8, letter: 'A', name: 'Cm' } });
  deckA.eject();
  await Library.loadInto(deckA, renderBadId);
  out.libraryLoadDropsInconsistentKey = deckA.key === null;
  deckA.eject();
  await Library.remove(renderBadId); await Library.remove(renderGoodId);

  const dropTag = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const dropBytes = seed => {
    const b = new Uint8Array(64);
    for (let i = 0; i < b.length; i++) b[i] = (i * 31 + seed) % 251;
    return b;
  };
  const oldLibraryPut = Library.put;
  Library.put = async function(rec) {
    if ((rec.name || '').includes('drop-bad')) throw new Error('injected store failure');
    return oldLibraryPut.call(this, rec);
  };
  const dropDt = new DataTransfer();
  dropDt.items.add(new File([dropBytes(11)], 'drop-good-a-' + dropTag + '.wav', { type: 'audio/wav' }));
  dropDt.items.add(new File([dropBytes(23)], 'drop-bad-' + dropTag + '.wav', { type: 'audio/wav' }));
  dropDt.items.add(new File([dropBytes(37)], 'drop-good-b-' + dropTag + '.wav', { type: 'audio/wav' }));
  const dropEv = new Event('drop', { bubbles: true, cancelable: true });
  Object.defineProperty(dropEv, 'dataTransfer', { value: dropDt });
  try {
    document.querySelector('.library').dispatchEvent(dropEv);
    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 100));
      if (deckA.statusEl.textContent.includes('failed')) break;
    }
  } finally {
    Library.put = oldLibraryPut;
  }
  const dropRowsNow = (await Library.all()).filter(t => !t.deleted_at && (t.name || '').includes(dropTag));
  out.libraryDropReportsPartialFailure =
    deckA.statusEl.textContent === 'added 2 of 3 tracks to library · 1 failed' &&
    dropRowsNow.length === 2 &&
    dropRowsNow.every(t => t.name.includes('drop-good'));
  for (const t of dropRowsNow) await Library.remove(t.id);

  // Library import keeps the Camelot key object export writes —
  // a string-typed check dropped every exported key (ADR-0416).
  const impA = await Library.addFromFile(new File([new Uint8Array(16)], 'impA.wav'), 1);
  const impB = await Library.addFromFile(new File([new Uint8Array(24)], 'impB.wav'), 1);
  const impC = await Library.addFromFile(new File([new Uint8Array(32)], 'impC.wav'), 1);
  const impJson = JSON.stringify([
    { name: 'impA.wav', size: 16, key: { num: 8, letter: 'A', name: 'Am' }, bpm: 124 },
    { name: 'impB.wav', size: 24, key: '8A', bpm: 126 },
    { name: 'impC.wav', size: 32, key: { num: 9, letter: 'A', name: 'X' } },
  ]);
  const impDt = new DataTransfer();
  impDt.items.add(new File([impJson], 'lib.json', { type: 'application/json' }));
  libImpFile.files = impDt.files;
  libImpFile.dispatchEvent(new Event('change'));
  let recA, recB, recC;
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 100));
    const rows = await Library.all();
    recA = rows.find(t => t.id === impA);
    recB = rows.find(t => t.id === impB);
    recC = rows.find(t => t.id === impC);
    if (recA && recA.key && recB && recB.bpm === 126 && recC && recC.key) break;
  }
  const kA = recA && recA.key, kC = recC && recC.key;
  out.importKeyRoundTrip = !!(kA && kA.num === 8 && kA.letter === 'A' && kA.name === 'Am'
    && recB && recB.key !== '8A' && recB.bpm === 126
    && kC && kC.num === 9 && kC.letter === 'A' && kC.name === 'Em');   // 'X' ignored, name derived (ADR-0417)

  const domainTag = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const domainBytes = seed => {
    const b = new Uint8Array(64);
    for (let i = 0; i < b.length; i++) b[i] = (i * 37 + seed) % 251;
    return b;
  };
  const badDomainName = 'imp-domain-bad-' + domainTag + '.wav';
  const goodDomainName = 'imp-domain-good-' + domainTag + '.wav';
  const impBadDomain = await Library.addFromFile(new File([domainBytes(3)], badDomainName));
  const impGoodDomain = await Library.addFromFile(new File([domainBytes(7)], goodDomainName));
  const hugeCues = Array.from({ length: 100004 }, (_, i) => {
    if (i < 8) return ['x', { bad: 1 }, -2, 1.5, null, 0.1, { bad: 2 }, 'z'][i];
    return i;
  });
  const domainRows = [
    {
      name: badDomainName, size: 64,
      bpm: -50, gain: 99, duration: -3, beatOff: -2, cueIn: -7,
      stem: 'bogus-mode', cues: hugeCues,
      loop: ['a', 'b'], mem1: [9, 1], mem2: [1, 2, 3, 4, 5],
    },
    { name: goodDomainName, size: 64, bpm: 124, gain: 0.5, cues: [1.5, null], loop: [1, 2], stem: 'voc' },
  ];
  const domainDt = new DataTransfer();
  domainDt.items.add(new File([JSON.stringify(domainRows)], 'lib-domain.json', { type: 'application/json' }));
  libImpFile.files = domainDt.files;
  libImpFile.dispatchEvent(new Event('change'));
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 100));
    if (deckA.statusEl.textContent === 'imported 2 records') break;
  }
  const domainRowsNow = await Library.all();
  const recBadDomain = domainRowsNow.find(t => t.id === impBadDomain);
  const recGoodDomain = domainRowsNow.find(t => t.id === impGoodDomain);
  const badCuesOk = !!(recBadDomain && Array.isArray(recBadDomain.cues) && recBadDomain.cues.length === 8 &&
    recBadDomain.cues.every(c => c === null || (typeof c === 'number' && Number.isFinite(c))) &&
    recBadDomain.cues[0] === null && recBadDomain.cues[1] === null && recBadDomain.cues[2] === -2 &&
    recBadDomain.cues[3] === 1.5 && recBadDomain.cues[4] === null && recBadDomain.cues[5] === 0.1 &&
    recBadDomain.cues[6] === null && recBadDomain.cues[7] === null);
  out.importDomainDropsBad = !!(recBadDomain && badCuesOk &&
    recBadDomain.bpm === undefined && recBadDomain.gain === undefined &&
    recBadDomain.duration === undefined && recBadDomain.beatOff === undefined &&
    recBadDomain.cueIn === undefined && recBadDomain.stem === undefined &&
    recBadDomain.loop === undefined && recBadDomain.mem1 === undefined && recBadDomain.mem2 === undefined);
  out.importDomainKeepsGood = !!(recGoodDomain && recGoodDomain.bpm === 124 && recGoodDomain.gain === 0.5 &&
    Array.isArray(recGoodDomain.cues) && recGoodDomain.cues.length === 2 &&
    recGoodDomain.cues[0] === 1.5 && recGoodDomain.cues[1] === null &&
    Array.isArray(recGoodDomain.loop) && recGoodDomain.loop.length === 2 &&
    recGoodDomain.loop[0] === 1 && recGoodDomain.loop[1] === 2 && recGoodDomain.stem === 'voc');
  await Library.remove(impBadDomain); await Library.remove(impGoodDomain);

  const bpmDomainTag = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const bpmRowsSeed = [
    ['high', 1e9], ['low', 30], ['manual-edge', 30.5], ['tap-edge', 400],
  ];
  const bpmIds = {};
  for (const [label] of bpmRowsSeed) {
    const name = 'imp-bpm-' + label + '-' + bpmDomainTag + '.wav';
    const wav = mk(1);
    new Uint8Array(wav)[100] = label.length * 37 % 251;
    bpmIds[label] = await Library.addFromFile(new File([wav], name, { type: 'audio/wav' }), 1);
  }
  const bpmSize = (await Library.all()).find(t => t.id === bpmIds.high).size;
  const bpmImportRows = bpmRowsSeed.map(([label, bpm]) => ({
    name: 'imp-bpm-' + label + '-' + bpmDomainTag + '.wav', size: bpmSize, bpm,
  }));
  const bpmDt = new DataTransfer();
  bpmDt.items.add(new File([JSON.stringify(bpmImportRows)], 'lib-bpm-domain.json', { type: 'application/json' }));
  libImpFile.files = bpmDt.files;
  libImpFile.dispatchEvent(new Event('change'));
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 100));
    if (deckA.statusEl.textContent === 'imported 2 records · skipped 2 invalid records') break;
  }
  const bpmRowsNow = await Library.all();
  const bpmRec = label => bpmRowsNow.find(t => t.id === bpmIds[label]);
  out.importBpmWriterDomain = !!(bpmRec('high') && bpmRec('high').bpm === undefined &&
    bpmRec('low') && bpmRec('low').bpm === undefined &&
    bpmRec('manual-edge') && bpmRec('manual-edge').bpm === 30.5 &&
    bpmRec('tap-edge') && bpmRec('tap-edge').bpm === 400 &&
    deckA.statusEl.textContent === 'imported 2 records · skipped 2 invalid records');

  await Library.tag(bpmIds.high, { bpm: 1e9, gain: 1 });
  await Library.loadInto(deckA, bpmIds.high);
  out.libraryLoadDropsOutOfRangeBpm = deckA.grid === null;
  deckA.eject();
  await Library.tag(bpmIds['tap-edge'], { bpm: 400, gain: 1 });
  await Library.loadInto(deckA, bpmIds['tap-edge']);
  out.libraryLoadKeepsWriterBpmEdge = !!(deckA.grid && deckA.grid.bpm === 400);
  deckA.eject();

  const loopMemImportDt = new DataTransfer();
  loopMemImportDt.items.add(new File([JSON.stringify([
    { name: 'imp-bpm-low-' + bpmDomainTag + '.wav', size: bpmSize, mem1: [-0.5, 0.5], mem2: [0, 0.5] },
  ])], 'lib-loopmem-domain.json', { type: 'application/json' }));
  libImpFile.files = loopMemImportDt.files;
  libImpFile.dispatchEvent(new Event('change'));
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 100));
    if (deckA.statusEl.textContent === 'imported 1 record') break;
  }
  const loopMemImpRec = (await Library.all()).find(t => t.id === bpmIds.low);
  out.importLoopMemoryDropsNegativeStart = !!(loopMemImpRec && loopMemImpRec.mem1 === undefined &&
    Array.isArray(loopMemImpRec.mem2) && loopMemImpRec.mem2[0] === 0 && loopMemImpRec.mem2[1] === 0.5);

  await Library.tag(bpmIds.high, { mem1: [-0.5, 0.5], mem2: null, bpm: 120, beatOff: 0, gain: 1 });
  await Library.loadInto(deckA, bpmIds.high);
  out.libraryLoadDropsNegativeLoopMemory = deckA._loopMem === null;
  deckA.reloop();
  out.negativeLoopMemoryDoesNotArm = !deckA.loopOn;
  deckA.reloop([-0.5, 0.5]);
  out.reloopRejectsNegativeStart = !deckA.loopOn;
  deckA.eject();
  await Library.tag(bpmIds['manual-edge'], { mem1: [0, 0.5], mem2: [0, 1], bpm: 120, beatOff: 0, gain: 1 });
  await Library.loadInto(deckA, bpmIds['manual-edge']);
  out.libraryLoadKeepsInTrackLoopMemory = !!(deckA._loopMem && deckA._loopMem[0] === 0 && deckA._loopMem[1] === 0.5 &&
    deckA._loopMem2 && deckA._loopMem2[0] === 0 && deckA._loopMem2[1] === 1);
  deckA.eject();

  await Library.tag(bpmIds.high, { cueIn: -0.1 });
  let previewCueError = null;
  try { await previewTrack(bpmIds.high); } catch (err) { previewCueError = err; }
  out.libraryPreviewSanitizesForeignCueIn = !previewCueError && previewId === bpmIds.high && !!previewSrc;
  killAllPreviews();
  await Library.tag(bpmIds.high, { cueIn: 0.2 });
  previewCueError = null;
  try { await previewTrack(bpmIds.high); } catch (err) { previewCueError = err; }
  out.libraryPreviewKeepsValidCueIn = !previewCueError && previewId === bpmIds.high && !!previewSrc;
  killAllPreviews();

  await Library.tag(bpmIds.high, { stem: 'bogus-mode', bpm: 124, beatOff: 0, gain: 1 });
  await Library.loadInto(deckA, bpmIds.high);
  out.libraryLoadDropsOutOfRangeStem = deckA.stemSel.value === 'off' &&
    deckA.stemSel.selectedIndex >= 0 && deckSnap(deckA).meta.stem === 'off';
  deckA.eject();
  await Library.tag(bpmIds['manual-edge'], { stem: 'voc', bpm: 124, beatOff: 0, gain: 1 });
  await Library.loadInto(deckA, bpmIds['manual-edge']);
  out.libraryLoadKeepsWriterStem = deckA.stemSel.value === 'voc';
  deckA.eject();
  for (const [, id] of Object.entries(bpmIds)) await Library.remove(id);

  // Library import is capped like the setlog (2,000 records): exactly
  // 2,000 still imports, 2,001 is rejected with an explicit status and
  // writes nothing.
  const atCapRows = Array.from({ length: 2000 }, (_, i) => ({ name: 'missing-' + i + '.wav', size: i + 1000 }));
  atCapRows[0] = { name: 'impA.wav', size: 16, bpm: 125 };
  const atCapDt = new DataTransfer();
  atCapDt.items.add(new File([JSON.stringify(atCapRows)], 'lib-at-cap.json', { type: 'application/json' }));
  libImpFile.files = atCapDt.files;
  libImpFile.dispatchEvent(new Event('change'));
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 100));
    recA = (await Library.all()).find(t => t.id === impA);
    if (recA && recA.bpm === 125) break;
  }
  out.importAtCap = !!(recA && recA.bpm === 125);

  const overCapRows = Array.from({ length: 2001 }, (_, i) => ({ name: 'missing-over-' + i + '.wav', size: i + 1000 }));
  overCapRows[0] = { name: 'impA.wav', size: 16, bpm: 130 };
  const overCapDt = new DataTransfer();
  overCapDt.items.add(new File([JSON.stringify(overCapRows)], 'lib-over-cap.json', { type: 'application/json' }));
  libImpFile.files = overCapDt.files;
  libImpFile.dispatchEvent(new Event('change'));
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 100));
    recA = (await Library.all()).find(t => t.id === impA);
    if ((recA && recA.bpm === 130) || deckA.statusEl.textContent.includes('too many')) break;
  }
  out.importOverCapRejected = !!(recA && recA.bpm === 125 &&
    deckA.statusEl.textContent.includes('too many') && deckA.statusEl.textContent.includes('2000'));

  const partialImportRows = [
    { name: 'impA.wav', size: 16, bpm: 126 },
    { name: 'impB.wav', size: 24, bpm: 127 },
    null,
    'wrong-shape',
    { size: 44 },
    { name: 'impA.wav', size: 16, bpm: -1, cues: 'wrong-shape' },
    { name: 'imp-absent.wav', size: 99, bpm: 122 },
  ];
  const partialImportDt = new DataTransfer();
  partialImportDt.items.add(new File([JSON.stringify(partialImportRows)], 'lib-partial.json', { type: 'application/json' }));
  libImpFile.files = partialImportDt.files;
  const oldImportPut = Library.put;
  Library.put = async function(rec) {
    if (rec.id === impA) throw new Error('injected import write failure');
    return oldImportPut.call(this, rec);
  };
  try {
    libImpFile.dispatchEvent(new Event('change'));
    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 100));
      if (deckA.statusEl.textContent.includes('1 record write failed')) break;
    }
  } finally {
    Library.put = oldImportPut;
  }
  const partialRowsNow = await Library.all();
  recA = partialRowsNow.find(t => t.id === impA);
  recB = partialRowsNow.find(t => t.id === impB);
  out.importReportsPartialFailure = !!(recA && recA.bpm === 125 && recB && recB.bpm === 127 &&
    deckA.statusEl.textContent === 'imported 1 record · skipped 4 invalid records · 1 without matching audio · 1 record write failed');
  await Library.remove(impA); await Library.remove(impB); await Library.remove(impC);

  const clickTrack = (shift, scale = 1) => {
    const sr = 44100, len = sr * 9;
    const b = ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    for (let n = 0; n < 17; n++) {
      const start = Math.round((n * 0.5 + shift) * sr);
      for (let i = 0; i < 900 && start + i < len; i++) {
        const t = i / sr;
        d[start + i] += Math.cos(2 * Math.PI * 100 * t) * Math.exp(-t * 130) * 0.8 * scale;
      }
    }
    return b;
  };
  const clickAligned = clickTrack(0);
  const clickLate = clickTrack(0.005);
  const mkGatePlan = toBuf => ({
    duration: 4, curve: 'smooth',
    from: { buffer: clickAligned, grid: { bpm: 120, beatOff: 0 }, start: 4, rate: 1 },
    to: { buffer: toBuf, grid: { bpm: 120, beatOff: 0 }, start: 0, rate: 1 },
  });
  const alignedPlan = mkGatePlan(clickAligned);
  const alignedVerdict = measureTransitionRender(await renderTransitionForGate(alignedPlan), alignedPlan);
  const latePlan = mkGatePlan(clickLate);
  const lateVerdict = measureTransitionRender(await renderTransitionForGate(latePlan), latePlan);
  out.transitionGateMeasures = alignedVerdict.measured && alignedVerdict.pass &&
    alignedVerdict.offsetMs != null && Math.abs(alignedVerdict.offsetMs) <= 2;
  out.transitionGateRejects = lateVerdict.measured && !lateVerdict.pass &&
    lateVerdict.offsetMs != null && lateVerdict.offsetMs > 2;
  const silentClick = ctx.createBuffer(1, 44100 * 9, 44100);
  const silentPlan = mkGatePlan(silentClick);
  const silentVerdict = measureTransitionRender(await renderTransitionForGate(silentPlan), silentPlan);
  out.transitionGateNoGuess = !silentVerdict.measured && silentVerdict.pass &&
    silentVerdict.offsetMs === null && silentVerdict.confidence === 0;

  const gateKey = { num: 8, letter: 'A', name: 'Am' };
  const gateRows = [
    { id: 9101, bpm: 120, key: gateKey },
    { id: 9102, bpm: 120, key: gateKey },
    { id: 9103, bpm: 120, key: gateKey },
  ];
  const gatePlaying = { libId: 9101, key: gateKey, grid: { bpm: 120 }, tempoRange: 0.16, st: 0 };
  const replanned = autoMixPick(gateRows, gatePlaying, 9999, new Set([9102]));
  out.transitionReplanSkips = !!(replanned.pick && replanned.pick.id === 9103);

  // Fixed auto-DJ tempo trajectory (2026-12-14 patrol): tempo moves in
  // <=1 BPM steps spaced by 8 bars, small differences hand over at the
  // outgoing tempo, large differences meet at the midpoint first, and
  // the incoming track completes the migration after the fade.
  const trajSmall = autoTempoTrajectory(120, 124, 8);
  const trajLarge = autoTempoTrajectory(120, 140, 8);
  const trajectoryCapOk = tr => tr.events.every((e, i) => {
    const prev = i ? tr.events[i - 1] : null;
    const stepOk = Math.abs(e.bpm - (prev ? prev.bpm : tr.fromBpm)) <= AUTO_TEMPO_STEP_BPM + 1e-9;
    const spacingOk = !prev || e.bar - prev.bar >= AUTO_TEMPO_STEP_BARS - 1e-9;
    return stepOk && spacingOk;
  });
  out.tempoTrajectoryStepCap = trajectoryCapOk(trajSmall) && trajectoryCapOk(trajLarge);
  out.tempoTrajectorySmallDirect = trajSmall.useMidpoint === false && trajSmall.handoffBpm === 120 &&
    trajSmall.handoffBar === 2 && trajSmall.events.length === 4 &&
    trajSmall.events.every(e => e.phase === 'completion') &&
    Math.abs(trajSmall.events[trajSmall.events.length - 1].bpm - 124) < 1e-9;
  out.tempoTrajectoryLargeMidpoint = trajLarge.useMidpoint === true && trajLarge.handoffBpm === 130 &&
    trajLarge.approach.length === 10 && trajLarge.completion.length === 10 &&
    trajLarge.handoffBar === 82 && trajLarge.events.filter(e => e.phase === 'completion')[0].bar === 82 &&
    Math.abs(trajLarge.events[trajLarge.events.length - 1].bpm - 140) < 1e-9;
  const trajFrac = autoTempoTrajectory(120, 120.5, 8);
  out.tempoTrajectoryFractionalStep = trajFrac.events.length === 1 &&
    Math.abs(trajFrac.events[0].bpm - 120.5) < 1e-9;
  const trajJustLarge = autoTempoTrajectory(120, 124.5, 8);
  out.tempoTrajectoryMidpointBoundary = trajJustLarge.useMidpoint === true &&
    Math.abs(trajJustLarge.handoffBpm - 122.25) < 1e-9;
  const timingFake = autoTempoTiming(
    { buffer: { duration: 400 }, _endAt: 400, grid: { bpm: 120, beatOff: 0 }, rate: 1 },
    { grid: { bpm: 140 } }, 8);
  const timingBar = 4 * 60 / 120;
  const onBar = t => Math.abs(t / timingBar - Math.round(t / timingBar)) < 1e-9;
  out.tempoTimingPhrase = !!(timingFake && onBar(timingFake.prepAt) && onBar(timingFake.fadeAt));
  out.tempoTimingApproach = !!(timingFake && timingFake.trajectory.approach.length === 10 &&
    Math.abs(timingFake.fadeAt - timingFake.prepAt - 10 * AUTO_TEMPO_STEP_BEATS * 60 / 120) < 1e-9);

  // The runtime state machine walks the same trajectory after handoff:
  // 120 -> 124 starts with +1 BPM at handoff, takes the next +1 only
  // after 8 bars on the incoming grid, never catches up skipped steps
  // in one tick, preserves pitch with keylock while moving, and finishes
  // exactly at rate 1.
  const fakeDeck = bpm => ({
    grid: { bpm, beatOff: 0 }, rate: 1, tempoRange: 0.16,
    buffer: {}, engine: 'worklet', keylock: false,
    tempoEl: { value: 1 }, _pos: 0, playing: false,
    pos() { return this._pos; },
    setRate(r) { this.rate = r; },
    toggleKeylock() { this.keylock = !this.keylock; },
    seekTo(p) { this._pos = p; },
    syncTo(other) {
      const rate = (other.grid.bpm * other.rate) / this.grid.bpm;
      this.tempoEl.value = rate;
      this.setRate(rate);
    },
    play() { this.playing = true; },
    pause() { this.playing = false; },
  });
  const fakeFrom = fakeDeck(120), fakeTo = fakeDeck(124);
  const runtimeTraj = autoTempoTrajectory(120, 124, 8, false);
  autoMix.tempo = {
    phase: 'complete', from: fakeFrom, to: fakeTo, trajectory: runtimeTraj,
    prepAt: 0, fadeAt: 0, fromBuffer: fakeFrom.buffer, toBuffer: fakeTo.buffer,
    fromRate0: 1, toRate0: 1,
    approachApplied: -1, completeApplied: -1,
    lockedFrom: false, lockedTo: false,
  };
  applyAutoTempoStep(autoMix.tempo, 'completion', 0);
  const runtimeFirst = fakeTo.rate * 124;
  const runtimeLocked = fakeTo.keylock;
  const tempoStepLen = AUTO_TEMPO_STEP_BEATS * 60 / 124;
  fakeTo._pos = tempoStepLen * 0.999;
  updateAutoTempo();
  const runtimeEarly = fakeTo.rate * 124;
  fakeTo._pos = tempoStepLen;
  updateAutoTempo();
  const runtimeSecond = fakeTo.rate * 124;
  fakeTo._pos = 3 * tempoStepLen;
  updateAutoTempo();
  const runtimeNoCatchup = fakeTo.rate * 124;
  fakeTo._pos += tempoStepLen;
  updateAutoTempo();
  out.tempoRuntimeTrajectory = Math.abs(runtimeFirst - 121) < 1e-6 &&
    Math.abs(runtimeEarly - 121) < 1e-6 && Math.abs(runtimeSecond - 122) < 1e-6 &&
    Math.abs(runtimeNoCatchup - 123) < 1e-6 && runtimeLocked === true &&
    autoMix.tempo === null && Math.abs(fakeTo.rate - 1) < 1e-9 && fakeTo.keylock === false;
  autoMix.tempo = null;

  // A large difference performs the approach on the outgoing deck, holds
  // each 1 BPM step for 8 bars, and hands over with both decks effectively
  // at the midpoint (120/140 -> 130) rather than jumping the difference.
  const midFrom = fakeDeck(120), midTo = fakeDeck(140);
  midFrom.buffer = { duration: 400 };
  midFrom._endAt = 400;
  const midTiming = autoTempoTiming(midFrom, midTo, 8);
  autoMix.tempo = {
    phase: 'wait', from: midFrom, to: midTo, trajectory: midTiming.trajectory,
    prepAt: midTiming.prepAt, fadeAt: midTiming.fadeAt,
    fromBuffer: midFrom.buffer, toBuffer: midTo.buffer,
    fromRate0: 1, toRate0: 1,
    approachApplied: -1, completeApplied: -1,
    lockedFrom: false, lockedTo: false,
  };
  const midEff = d => d.grid.bpm * d.rate;
  const midStepLen = AUTO_TEMPO_STEP_BEATS * 60 / 120;
  midFrom._pos = midTiming.prepAt - 0.001;
  updateAutoTempo();
  const midBefore = midEff(midFrom);
  midFrom._pos = midTiming.prepAt;
  updateAutoTempo();
  const midSteps = [midEff(midFrom)];
  for (let i = 1; i < 10; i++) {
    midFrom._pos += midStepLen;
    updateAutoTempo();
    midSteps.push(midEff(midFrom));
  }
  midFrom._pos = midTiming.fadeAt;
  fireFade(midFrom, midTo, 0.5);
  const midHandoff = [midEff(midFrom), midEff(midTo)];
  const midLocks = [midFrom.keylock, midTo.keylock];
  const midPhase = autoMix.tempo && autoMix.tempo.phase;
  out.tempoRuntimeMidpointHandoff = midBefore === 120 &&
    midSteps.every((bpm, i) => Math.abs(bpm - (121 + i)) < 1e-6) &&
    Math.abs(midHandoff[0] - 130) < 1e-6 && Math.abs(midHandoff[1] - 130) < 1e-6 &&
    midPhase === 'fade' && midLocks[0] === true && midLocks[1] === true;
  autoMix.fade = null;
  autoMix.tempo = null;

  // The transition gate plans the NEXT fade against where the fixed
  // migration will be then, not against an intermediate completion rate.
  // Here 124 is still walking upward from 121 after the previous fade;
  // the next 124 -> 134 transition is therefore planned through 129.
  const gateFrom = {
    buffer: { duration: 400 }, _endAt: 400,
    grid: { bpm: 124, beatOff: 0 }, rate: 121 / 124, tempoRange: 0.16,
    pos() { return 0; },
  };
  autoMix.tempo = {
    phase: 'complete', to: gateFrom,
    trajectory: { toBpm: 124 },
  };
  const projectedGate = transitionGatePlan(gateFrom, { duration: 400 }, { bpm: 134, beatOff: 0 }, 0.16, 8, 'smooth');
  out.tempoGateProjectsHandoff = !!(projectedGate &&
    Math.abs(projectedGate.from.rate * 124 - 129) < 1e-6 &&
    Math.abs(projectedGate.to.rate * 134 - 129) < 1e-6);
  autoMix.tempo = null;

  for (const row of await Library.all())
    if (!row.deleted_at && row.pad == null) await Library.remove(row.id);
  const clickCurrent = clickTrack(0, 0.9);
  const gateFile = (buf, name) => new File([bufToWav(buf)], name, { type: 'audio/wav' });

  const autoSkipGoodId = await Library.addFromFile(gateFile(clickAligned, 'auto-skip-good.wav'), 9);
  const autoSkipBadId = await Library.put({
    created_at: 1, updated_at: 9000, deleted_at: null, version: 1,
    name: 'auto-skip-bad.wav', size: 8, type: 'audio/wav', duration: 1,
    blob: new Blob([new Uint8Array(8)], { type: 'audio/wav' }),
  });
  await Library._mutate(async () => {
    const rec = await Library.get(autoSkipGoodId);
    rec.bpm = 120; rec.beatOff = 0; rec.gain = 0.5; rec.key = gateKey; rec.updated_at = 8000;
    await Library.put(rec);
  });
  deckA.eject();
  deckA.status('');
  const autoSkipRet = await autoNext(deckA, { libId: -999, buffer: null, grid: null, key: null, tempoRange: 0.16, st: 0 });
  const autoSkipStatus = deckA.statusEl.textContent;
  out.autoNextSkipsUnloadable = autoSkipRet === true && deckA.libId === autoSkipGoodId &&
    !!deckA.buffer && autoSkipStatus.includes('Auto-load: auto-skip-good.wav') &&
    autoSkipStatus.includes('skipped 1 unloadable');
  deckA.eject();
  await Library.remove(autoSkipBadId); await Library.remove(autoSkipGoodId);

  const autoOnlyBadId = await Library.put({
    created_at: 1, updated_at: 9000, deleted_at: null, version: 1,
    name: 'auto-only-bad.wav', size: 8, type: 'audio/wav', duration: 1,
    blob: new Blob([new Uint8Array(8)], { type: 'audio/wav' }),
  });
  deckA.status('');
  const autoOnlyBadRet = await autoNext(deckA, { libId: -999, buffer: null, grid: null, key: null, tempoRange: 0.16, st: 0 });
  out.autoNextReportsAllUnloadable = autoOnlyBadRet === false &&
    deckA.statusEl.textContent === 'No next track available — 1 failed to load.';
  await Library.remove(autoOnlyBadId);

  const gateGoodId = await Library.addFromFile(gateFile(clickAligned, 'gate-good.wav'), 9);
  const gateBadId = await Library.addFromFile(gateFile(clickLate, 'gate-bad.wav'), 9);
  const gateCurrentId = await Library.addFromFile(gateFile(clickCurrent, 'gate-current.wav'), 9);
  await Library._mutate(async () => {
    for (const [id, stamp] of [[gateGoodId, 1000], [gateBadId, 2000], [gateCurrentId, 3000]]) {
      const rec = await Library.get(id);
      rec.bpm = 120;
      rec.beatOff = 0;
      rec.key = gateKey;
      rec.plays = 0;
      rec.updated_at = stamp;
      await Library.put(rec);
    }
  });
  const gateOrder = (await Library.all()).filter(t => !t.deleted_at && t.pad == null)
    .sort((a, b) => b.updated_at - a.updated_at).map(t => t.id);
  autoMix.len = 8;
  xfcurve.value = 'smooth';
  deckA.eject();
  deckA.tempoRange = 0.16;
  const gatePlayingLive = {
    libId: gateCurrentId,
    buffer: clickCurrent,
    grid: { bpm: 120, beatOff: 0 },
    rate: 1,
    tempoRange: 0.16,
    key: gateKey,
    st: 0,
    _endAt: 9,
  };
  const gateLoaded = gateOrder.length === 3 && gateOrder[0] === gateCurrentId &&
    gateOrder[1] === gateBadId && gateOrder[2] === gateGoodId
    ? await autoNext(deckA, gatePlayingLive) : false;
  const gateStatus = deckA.statusEl.textContent;
  out.transitionClosedLoop = gateLoaded === true && deckA.libId === gateGoodId &&
    !!deckA.buffer && gateStatus.includes('Auto-load: gate-good.wav') && gateStatus.includes('gate');
  deckA.eject();
  await Library.remove(gateGoodId); await Library.remove(gateBadId); await Library.remove(gateCurrentId);

  return out;
});

const failed = Object.entries(r).filter(([, v]) => v !== true);
console.log(JSON.stringify({ ...r, pageErrors: errs }, null, 1));
if (failed.length || errs.length) {
  console.error('FAIL:', failed.map(([k]) => k).join(',') || 'pageErrors');
  process.exit(1);
}
console.log('smoke OK');
await browser.close();

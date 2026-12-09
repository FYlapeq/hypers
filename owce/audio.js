// Woolly: muzyka i efekty dźwiękowe syntezowane na żywo (Web Audio API).
// Żadnych plików audio ani cudzych utworów: każdy dźwięk powstaje w tym pliku.
// Działa w aplikacji (iOS/Android) i w przeglądarce.
//
// API: WoollyAudio.setMusic(bool), .setSfx(bool), .play('fence'|'remove'|'undo'|'hint'|'win'|'lose'|'bee'),
//      .pause(powód), .resume(powód)  (np. 'background', 'ad'; muzyka gra, gdy nie ma żadnego powodu pauzy)
window.WoollyAudio = (function () {
  'use strict';

  // =====================================================================
  //  STROJENIE: tu zmieniasz głośność i brzmienie (opis w README.md)
  // =====================================================================
  var TUNE = {
    musicVolume: 0.08,     // głośność muzyki, 0–1 (0.08 = cicho, w tle)
    sfxVolume: 0.30,       // głośność efektów, 0–1
    bpm: 64,               // tempo muzyki (60–70 = spokojnie)
    barsPerChord: 2,       // ile taktów trwa jeden akord
    padBrightness: 650,    // Hz, filtr dolnoprzepustowy plamy akordów (mniej = cieplej, ciemniej)
    padWobble: 6,          // centy, „taśmowe” falowanie stroju (lo-fi); 0 = wyłączone
    melodyDensity: 0.24,   // szansa na nutę melodii na ósemkę (0–1)
    melodyBrightness: 1100,// Hz, filtr melodii (mniej = łagodniej, bez pisku)
    reverb: 0.40,          // ilość pogłosu muzyki (0–1)
    delay: 0.20,           // ilość echa melodii (0–1)
    fadeIn: 2.5,           // s, płynne wejście muzyki
    fadeOut: 1.2,          // s, płynne wyciszenie (tło, reklama)
    keys: [53, 48]         // tonacje (MIDI): 53 = F-dur, 48 = C-dur; muzyka co jakiś czas spokojnie zmienia tonację
  };

  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master, musicBus, sfxBus, verb, padFilter, padLfo, delayIn;
  var musicOn = true, sfxOn = true, unlocked = false, playing = false;
  var pauses = {}, timer = null, suspendTimer = null;

  // ---------- pomocnicze ----------
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function wpick(obj) { var s = 0, k; for (k in obj) s += obj[k]; var r = Math.random() * s; for (k in obj) { r -= obj[k]; if (r < 0) return k; } return k; }
  function paused() { for (var k in pauses) if (pauses[k]) return true; return false; }

  // ---------- graf audio ----------
  function impulse(sec, decay) {
    var len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), lp = 0;
      for (var i = 0; i < len; i++) { var n = Math.random() * 2 - 1; lp += (n - lp) * 0.35; d[i] = lp * Math.pow(1 - i / len, decay); } }
    return b;
  }
  function build() {
    if (ctx) return true;
    if (!AC) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {} // iOS: nie przerywaj muzyki z innych aplikacji, szanuj przełącznik wyciszenia
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return false; } }

    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    master = ctx.createGain(); master.gain.value = 1;
    master.connect(comp); comp.connect(ctx.destination);

    // pogłos wspólny dla muzyki i efektów
    verb = ctx.createConvolver(); verb.buffer = impulse(3.2, 2.6);
    var verbTone = ctx.createBiquadFilter(); verbTone.type = 'lowpass'; verbTone.frequency.value = 2000;
    verb.connect(verbTone); verbTone.connect(master);

    musicBus = ctx.createGain(); musicBus.gain.value = 0;
    musicBus.connect(master);
    var mSend = ctx.createGain(); mSend.gain.value = TUNE.reverb; musicBus.connect(mSend); mSend.connect(verb);

    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? TUNE.sfxVolume : 0;
    sfxBus.connect(master);
    var sSend = ctx.createGain(); sSend.gain.value = 0.22; sfxBus.connect(sSend); sSend.connect(verb);

    // plama akordów: wspólny filtr, który bardzo powoli „oddycha”
    padFilter = ctx.createBiquadFilter(); padFilter.type = 'lowpass'; padFilter.frequency.value = TUNE.padBrightness; padFilter.Q.value = 0.4;
    padFilter.connect(musicBus);
    var fl = ctx.createOscillator(), flg = ctx.createGain(); fl.frequency.value = 0.045; flg.gain.value = TUNE.padBrightness * 0.28;
    fl.connect(flg); flg.connect(padFilter.frequency); fl.start();
    // falowanie stroju (lo-fi „wow”)
    padLfo = ctx.createGain(); padLfo.gain.value = TUNE.padWobble;
    var wl = ctx.createOscillator(); wl.frequency.value = 0.21; wl.connect(padLfo); wl.start();

    // echo melodii z ciemniejącymi powtórzeniami
    delayIn = ctx.createGain(); delayIn.gain.value = TUNE.delay;
    var dl = ctx.createDelay(2), fb = ctx.createGain(), dtone = ctx.createBiquadFilter();
    dl.delayTime.value = 60 / TUNE.bpm * 0.75; fb.gain.value = 0.38; dtone.type = 'lowpass'; dtone.frequency.value = 1000;
    delayIn.connect(dl); dl.connect(dtone); dtone.connect(fb); fb.connect(dl); dtone.connect(musicBus);
    return true;
  }

  // =====================================================================
  //  MUZYKA: generatywny ambient (akordy + bas + rzadka melodia pentatoniczna)
  // =====================================================================
  var CH = { I: [0, 4, 7, 11], ii: [2, 5, 9, 12], iii: [4, 7, 11, 14], IV: [5, 9, 12, 16], V: [7, 12, 14, 17], vi: [9, 12, 16, 19] };
  var NEXT = {
    I: { IV: 4, vi: 3, ii: 2, iii: 1 }, ii: { V: 3, IV: 2, I: 1 }, iii: { vi: 3, IV: 2 },
    IV: { I: 3, V: 2, ii: 2, vi: 2 }, V: { I: 3, vi: 2, IV: 2 }, vi: { IV: 4, ii: 2, V: 1 }
  };
  var PENTA = [0, 2, 4, 7, 9];
  var chord = 'I', key = TUNE.keys[0], chordCount = 0, nextChordT = 0, nextStepT = 0, step = 0;
  var phrase = 0, melIdx = 5, density = TUNE.melodyDensity;

  function padVoice(m, t, dur, vol) {
    var g = ctx.createGain(), o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), att = 2.6, rel = 3.2;
    o1.type = 'triangle'; o2.type = 'sine';
    o1.frequency.value = hz(m); o2.frequency.value = hz(m); o1.detune.value = -4; o2.detune.value = 5;
    padLfo.connect(o1.detune); padLfo.connect(o2.detune);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + att);
    g.gain.setValueAtTime(vol, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + rel);
    o1.connect(g); o2.connect(g); g.connect(padFilter);
    o1.start(t); o2.start(t); o1.stop(t + dur + rel + 0.1); o2.stop(t + dur + rel + 0.1);
    o2.onended = function () { try { padLfo.disconnect(o1.detune); padLfo.disconnect(o2.detune); } catch (e) {} };
  }
  function bass(m, t, dur) {
    var g = ctx.createGain(), o = ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 1.2);
    g.gain.setValueAtTime(0.16, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur + 1.5);
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + 1.6);
  }
  // miękki „klawisz”: sinus + delikatna druga harmoniczna, długie wybrzmienie
  function keyNote(m, t, vol, len, out, toDelay) {
    var g = ctx.createGain(), f = ctx.createBiquadFilter(), o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = TUNE.melodyBrightness;
    o1.type = 'sine'; o2.type = 'sine'; o1.frequency.value = hz(m); o2.frequency.value = hz(m) * 2; g2.gain.value = 0.04;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(f); f.connect(out);
    if (toDelay) f.connect(delayIn);
    o1.start(t); o2.start(t); o1.stop(t + len + 0.05); o2.stop(t + len + 0.05);
  }

  function voicing(c) {
    return CH[c].map(function (o) { var m = key + 12 + o; while (m >= 67) m -= 12; while (m < 53) m += 12; return m; })
      .sort(function (a, b) { return a - b; });
  }
  function scheduleChord(t) {
    var barLen = 4 * 60 / TUNE.bpm, dur = barLen * TUNE.barsPerChord;
    // co ~16 akordów spokojna zmiana tonacji, czasem dłuższe oddechy bez melodii
    if (chordCount > 0 && chordCount % 16 === 0 && TUNE.keys.length > 1) { key = pick(TUNE.keys.filter(function (k) { return k !== key; })); chord = 'I'; }
    else if (chordCount > 0) chord = wpick(NEXT[chord]);
    chordCount++;
    var v = voicing(chord);
    v.forEach(function (m, i) { padVoice(m, t + i * 0.06, dur, i === 0 ? 0.05 : 0.04); });
    bass(key - 12 + (CH[chord][0] % 12), t, dur);
    // nowa fraza melodii: czasem gęściej, czasem prawie cisza
    if (--phrase <= 0) { phrase = 1 + ((Math.random() * 3) | 0); density = Math.random() < 0.25 ? 0.04 : TUNE.melodyDensity * rnd(0.6, 1.25); }
    nextChordT = t + dur;
  }
  function scheduleStep(t) {
    var eighth = 60 / TUNE.bpm / 2, onBeat = step % 2 === 0, downbeat = step % 8 === 0, p = density * (onBeat ? 1 : 0.45);
    if (Math.random() < p) {
      // spacer po pentatonice, raczej małymi krokami
      melIdx = Math.max(0, Math.min(9, melIdx + pick([-2, -1, -1, 0, 1, 1, 2])));
      var oct = Math.floor(melIdx / 5), m = key + 12 + 12 * oct + PENTA[melIdx % 5]; // od F4/C4 w górę: ciepło, bez pisku
      if (downbeat) { var ct = voicing(chord).map(function (x) { return x + 12; }).concat(voicing(chord)); m = ct.reduce(function (a, b) { return Math.abs(b - m) < Math.abs(a - m) ? b : a; }); }
      var sw = onBeat ? 0 : eighth * 0.12; // lekki „swing”, jak w lo-fi
      keyNote(m, t + sw + rnd(0, 0.015), rnd(0.06, 0.09), rnd(2.2, 3.4), musicBus, true);
    }
    // bardzo rzadkie, ciche arpeggio jak pozytywka
    if (downbeat && Math.random() < 0.08) voicing(chord).forEach(function (m, i) { keyNote(m + 12, t + i * eighth, 0.03, 2.5, musicBus, true); });
    step++;
    nextStepT = t + eighth;
  }
  function tick() {
    if (!ctx || !playing) return;
    var ahead = ctx.currentTime + 1.2;
    while (nextChordT < ahead) scheduleChord(nextChordT);
    while (nextStepT < ahead) scheduleStep(nextStepT);
  }
  function startMusic() {
    if (!ctx || playing) return;
    playing = true;
    var t = ctx.currentTime + 0.1;
    chordCount = 0; chord = 'I'; step = 0; phrase = 0; nextChordT = t; nextStepT = t + 2; // melodia wchodzi po chwili
    tick(); timer = setInterval(tick, 250);
  }
  function stopMusic() { playing = false; clearInterval(timer); timer = null; }

  function fadeMusic(to, sec) {
    if (!ctx) return;
    var g = musicBus.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(to, now + sec);
  }
  // stan docelowy: czy muzyka ma grać i czy kontekst ma działać
  function apply() {
    if (!ctx || !unlocked) return;
    clearTimeout(suspendTimer);
    if (paused()) {
      fadeMusic(0, TUNE.fadeOut);
      sfxBus.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      suspendTimer = setTimeout(function () { if (paused() && ctx.state === 'running') ctx.suspend(); }, TUNE.fadeOut * 1000 + 150);
      return;
    }
    var go = function () {
      sfxBus.gain.setTargetAtTime(sfxOn ? TUNE.sfxVolume : 0, ctx.currentTime, 0.05);
      if (musicOn) { startMusic(); fadeMusic(TUNE.musicVolume, TUNE.fadeIn); }
      else { fadeMusic(0, TUNE.fadeOut); suspendTimer = setTimeout(function () { if (!musicOn) stopMusic(); }, TUNE.fadeOut * 1000 + 100); }
    };
    if (ctx.state !== 'running') ctx.resume().then(go, go); else go();
  }

  // ---------- odblokowanie przy pierwszym dotknięciu (wymóg iOS/Android) ----------
  function unlock() {
    if (!build()) return;
    if (!unlocked) {
      // krótki cichy bufor: stary, pewny sposób na odblokowanie dźwięku w WebView na iOS
      try { var b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start(0); } catch (e) {}
    }
    var done = function () {
      if (ctx.state !== 'running') return;
      if (!unlocked) { unlocked = true; ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (e) { removeEventListener(e, unlock, true); }); apply(); }
    };
    ctx.resume().then(done, function () {});
    done();
  }
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (e) { addEventListener(e, unlock, true); });

  // =====================================================================
  //  EFEKTY: krótkie, ciche, miękkie
  // =====================================================================
  var noiseBuf = null;
  function noise() {
    if (noiseBuf) return noiseBuf;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }
  function env(g, t, peak, att, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + dec); }
  function osc(type, f, t, end, dest) { var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(end); return o; }

  // drewniany „tok”: krótki sinus z opadającą wysokością + ślad szumu (słoje drewna)
  function tok(f, vol) {
    var t = ctx.currentTime + 0.003, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(sfxBus);
    var g = ctx.createGain(); g.connect(lp); env(g, t, vol, 0.002, 0.09);
    var o = osc('sine', f * 1.45, t, t + 0.15, g); o.frequency.exponentialRampToValueAtTime(f, t + 0.014);
    var g2 = ctx.createGain(); g2.connect(lp); env(g2, t, vol * 0.22, 0.002, 0.035); osc('triangle', f * 2.71, t, t + 0.08, g2);
    var n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), gn = ctx.createGain();
    n.buffer = noise(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 1.2;
    n.connect(bp); bp.connect(gn); gn.connect(lp); env(gn, t, vol * 0.18, 0.001, 0.018); n.start(t); n.stop(t + 0.05);
  }
  function glide(f1, f2, dur, vol, type) {
    var t = ctx.currentTime + 0.003, lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 1300; g.connect(lp); lp.connect(sfxBus);
    env(g, t, vol, 0.015, dur);
    var o = osc(type || 'triangle', f1, t, t + dur + 0.1, g); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  }
  // dzwoneczek: kilka nieharmonicznych sinusów o różnym czasie wybrzmiewania
  function bell(f, vol, t) {
    t = t || ctx.currentTime + 0.003;
    [[1, 1, 1.6], [2.0, 0.28, 0.9], [2.76, 0.16, 0.6], [5.4, 0.05, 0.3]].forEach(function (p) {
      var g = ctx.createGain(); g.connect(sfxBus); env(g, t, vol * p[1], 0.004, p[2]); osc('sine', f * p[0], t, t + p[2] + 0.1, g);
    });
  }
  function soft(m, t, vol, len) { keyNote(m, t, vol, len, sfxBus, false); }

  // ciche, syntezowane „bee”: piła przez filtry formantowe (samogłoska „e”) i drżenie ok. 20 Hz
  function bee() {
    var t = ctx.currentTime + 0.01, f0 = rnd(300, 360), len = rnd(0.5, 0.7);
    var src = ctx.createOscillator(); src.type = 'sawtooth';
    src.frequency.setValueAtTime(f0, t); src.frequency.linearRampToValueAtTime(f0 * 1.06, t + 0.12); src.frequency.exponentialRampToValueAtTime(f0 * 0.86, t + len);
    var trem = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    trem.gain.value = 0.6; lfo.frequency.value = rnd(18, 23); depth.gain.value = 0.4; lfo.connect(depth); depth.connect(trem.gain);
    var out = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    src.connect(trem);
    [[620, 5, 1], [1150, 7, 0.55], [2500, 9, 0.12]].forEach(function (fm) {
      var bp = ctx.createBiquadFilter(), g = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = fm[0]; bp.Q.value = fm[1]; g.gain.value = fm[2];
      trem.connect(bp); bp.connect(g); g.connect(lp);
    });
    lp.connect(out); out.connect(sfxBus);
    out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(0.11, t + 0.07);
    out.gain.setValueAtTime(0.11, t + len * 0.6); out.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.start(t); lfo.start(t); src.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
  }

  var SFX = {
    fence: function () { tok(rnd(470, 520), 0.5); },
    remove: function () { tok(rnd(360, 390), 0.3); },
    undo: function () { glide(520, 340, 0.2, 0.22); },
    hint: function () { bell(523.25, 0.2); },                        // C5 (oktawę niżej, bez pisku)
    win: function () { var t = ctx.currentTime + 0.02;                // A4, C5, F5: ciepło i krótko
      soft(69, t, 0.22, 1.6); soft(72, t + 0.22, 0.22, 1.6); soft(77, t + 0.44, 0.24, 2.4); },
    lose: function () { glide(196, 165, 0.7, 0.26); glide(98, 82.5, 0.7, 0.14, 'sine'); }, // niskie, łagodne „hmm”
    bee: bee
  };

  return {
    TUNE: TUNE,
    play: function (name) {
      if (!sfxOn || paused() || !SFX[name]) return;
      if (!build()) return;
      if (ctx.state !== 'running') { if (!unlocked) return; ctx.resume(); }
      try { SFX[name](); } catch (e) {}
    },
    setMusic: function (on) { musicOn = !!on; apply(); },
    setSfx: function (on) { sfxOn = !!on; if (ctx) sfxBus.gain.setTargetAtTime(sfxOn && !paused() ? TUNE.sfxVolume : 0, ctx.currentTime, 0.05); },
    pause: function (why) { pauses[why || 'x'] = true; apply(); },
    resume: function (why) { pauses[why || 'x'] = false; apply(); },
    isUnlocked: function () { return unlocked; },
    unlock: unlock
  };
})();

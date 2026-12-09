// Woolly: łączy grę z dźwiękiem, haptyką, ustawieniami i funkcjami aplikacji (Capacitor).
// W przeglądarce działa sam dźwięk i ustawienia; wszystkie wywołania natywne są opakowane,
// więc ich brak niczego nie psuje.
window.Woolly = (function () {
  'use strict';
  var C = window.Capacitor;
  var native = !!(C && C.isNativePlatform && C.isNativePlatform());
  var P = (native && C.Plugins) || {};
  var S = window.WoollyStore || localStorage;
  var A = window.WoollyAudio;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(id) { return document.getElementById(id); }
  function get(k, d) { try { var v = JSON.parse(S.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }
  function set(k, v) { try { S.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function safe(fn) { try { var r = fn(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }

  var opt = { music: true, sfx: true, haptic: true };

  // ---------- haptyka: bardzo krótko i delikatnie ----------
  function impact(style) { if (P.Haptics) safe(function () { return P.Haptics.impact({ style: style || 'LIGHT' }); }); }
  function tick() { if (P.Haptics) safe(function () { return P.Haptics.selectionStart().then(function () { return P.Haptics.selectionChanged(); }).then(function () { return P.Haptics.selectionEnd(); }); }); }
  function pattern(ms) { ms.forEach(function (t) { setTimeout(function () { impact('LIGHT'); }, t); }); }
  var HAPTIC = {
    fence: function () { impact('LIGHT'); },          // lekki „tick” przy płotku
    remove: tick,                                     // jeszcze lżej przy zdjęciu
    hint: tick,
    lose: function () { pattern([0, 220]); },         // dwa miękkie stuknięcia
    win: function () { pattern([0, 160, 380]); }      // spokojny, zwalniający wzór
  };

  function fx(name) {
    if (A) A.play(name);
    if (native && opt.haptic && HAPTIC[name]) HAPTIC[name]();
  }

  // ---------- okienka (te same animacje co okno zasad) ----------
  var openModals = [];
  function open(id) { var m = $(id); m.hidden = false; m.classList.remove('closing'); openModals.push(id); var b = m.querySelector('button:not([hidden])'); if (b) b.focus(); }
  function close(id) {
    var m = $(id); openModals = openModals.filter(function (x) { return x !== id; });
    if (reduce) { m.hidden = true; return; }
    m.classList.add('closing'); setTimeout(function () { m.hidden = true; m.classList.remove('closing'); }, 160);
  }
  // pytanie tak/nie w okienku (używane przed reklamą z nagrodą)
  function ask(id, yesId) {
    return new Promise(function (resolve) {
      var m = $(id), done = function (v) { m.removeEventListener('click', onClick); close(id); resolve(v); };
      function onClick(e) { if (e.target.id === yesId) done(true); else if (e.target === m || e.target.tagName === 'BUTTON') done(false); }
      m.addEventListener('click', onClick); open(id);
    });
  }
  function topModal() {
    if (openModals.length) return openModals[openModals.length - 1];
    var r = $('rules'); return r && !r.hidden ? 'rules' : null;
  }

  // ---------- ustawienia ----------
  function paint() {
    $('sMusic').setAttribute('aria-checked', opt.music);
    $('sSfx').setAttribute('aria-checked', opt.sfx);
    $('sHaptic').setAttribute('aria-checked', opt.haptic);
  }
  function setupSettings() {
    opt.music = get('woolly-music', true); opt.sfx = get('woolly-sfx', true); opt.haptic = get('woolly-haptic', true);
    if (A) { A.setMusic(opt.music); A.setSfx(opt.sfx); }
    $('sHaptic').hidden = !native;
    paint();
    $('opts').onclick = function () {
      var ads = window.WoollyAds; $('sPrivacy').hidden = !(ads && ads.privacyRequired());
      open('settings');
    };
    $('sClose').onclick = function () { close('settings'); };
    $('settings').addEventListener('click', function (e) { if (e.target === e.currentTarget) close('settings'); });
    $('sMusic').onclick = function () { opt.music = !opt.music; set('woolly-music', opt.music); if (A) A.setMusic(opt.music); paint(); };
    $('sSfx').onclick = function () { opt.sfx = !opt.sfx; set('woolly-sfx', opt.sfx); if (A) A.setSfx(opt.sfx); paint(); if (opt.sfx) fx('remove'); };
    $('sHaptic').onclick = function () { opt.haptic = !opt.haptic; set('woolly-haptic', opt.haptic); paint(); if (opt.haptic) impact('LIGHT'); };
    $('sPrivacy').onclick = function () { if (window.WoollyAds) window.WoollyAds.showPrivacy(); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openModals.length) { var id = topModal(); if (id !== 'adAsk') close(id); else $('adNo').click(); } });
  }

  // ---------- pasek statusu w kolorze tła gry ----------
  function statusBar() {
    if (!P.StatusBar) return;
    var dark = matchMedia('(prefers-color-scheme: dark)').matches;
    safe(function () { return P.StatusBar.setStyle({ style: dark ? 'DARK' : 'LIGHT' }); }); // DARK = jasny tekst
    if (C.getPlatform() === 'android') safe(function () { return P.StatusBar.setBackgroundColor({ color: dark ? '#131a11' : '#e6eed3' }); });
  }

  // ---------- cykl życia aplikacji ----------
  function lifecycle() {
    // w tle: muzyka płynnie cichnie; po powrocie płynnie wraca
    document.addEventListener('visibilitychange', function () { if (!A) return; document.hidden ? A.pause('background') : A.resume('background'); });
    if (P.App) {
      safe(function () { return P.App.addListener('appStateChange', function (s) { if (!A) return; s.isActive ? A.resume('background') : A.pause('background'); }); });
      // Android: przycisk Wstecz zamyka okienko, a na planszy chowa aplikację (postęp jest zapisany)
      safe(function () { return P.App.addListener('backButton', function () {
        var id = topModal();
        if (id === 'rules') $('go').click(); else if (id === 'adAsk') $('adNo').click(); else if (id) close(id);
        else safe(function () { return P.App.minimizeApp(); });
      }); });
    }
  }

  // ---------- od czasu do czasu ciche „bee” ----------
  function bees() {
    var next = function () { setTimeout(function () {
      if (!document.hidden && !topModal() && opt.sfx && A && A.isUnlocked() && Math.random() < 0.7) A.play('bee');
      next();
    }, (70 + Math.random() * 90) * 1000); };
    next();
  }

  window.addEventListener('woolly:ready', function () {
    setupSettings();
    statusBar();
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', statusBar);
    lifecycle();
    bees();
    if (P.SplashScreen) setTimeout(function () { safe(function () { return P.SplashScreen.hide({ fadeOutDuration: 400 }); }); }, 150);
  });

  return { fx: fx, ask: ask, native: native, open: open, close: close };
})();

// Woolly: reklamy (@capacitor-community/admob). Ustawienia i ID są w ads-config.js.
// Działają tylko w aplikacji. W przeglądarce WoollyAds.active() zwraca false i nic się nie ładuje.
//
// Kolejność przy starcie aplikacji: formularz zgody UMP (RODO/EOG) -> prośba ATT (iOS) -> start SDK -> wczytanie reklam.
// Podpowiedź: reklama z nagrodą; podpowiedź dostajesz dopiero po zdarzeniu nagrody.
// Reklama pełnoekranowa: najwyżej co N ukończonych poziomów, tylko po kliknięciu „Następny poziom”.
window.WoollyAds = (function () {
  'use strict';
  var C = window.Capacitor;
  var native = !!(C && C.isNativePlatform && C.isNativePlatform());
  var A = native && C.Plugins ? C.Plugins.AdMob : null;
  var cfg = window.WOOLLY_ADS || {};
  var platform = native ? C.getPlatform() : 'web';
  var units = (cfg.units || {})[platform] || {};
  var S = window.WoollyStore;

  var started = false, ready = false, npa = false, privacyRequired = false;
  var rewardedLoaded = false, rewardedLoading = null, interLoaded = false;
  var earned = false, onRewardClosed = null, onInterClosed = null, busy = false;
  var doneCount = parseInt((S && S.getItem('woolly-ads-levels')) || '0', 10) || 0;

  function on() { return !!(A && cfg.enabled !== false); }
  function audio(pause) { try { var a = window.WoollyAudio; if (a) pause ? a.pause('ad') : a.resume('ad'); } catch (e) {} }
  function adOpts(id) { return { adId: id, isTesting: !!cfg.testing, npa: npa }; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function loadRewarded() {
    if (!ready || !units.rewarded) return Promise.resolve(false);
    if (rewardedLoaded) return Promise.resolve(true);
    if (!rewardedLoading) rewardedLoading = A.prepareRewardVideoAd(adOpts(units.rewarded))
      .then(function () { rewardedLoaded = true; return true; }, function () { rewardedLoaded = false; return false; })
      .then(function (ok) { rewardedLoading = null; return ok; });
    return rewardedLoading;
  }
  function loadInterstitial() {
    if (!ready || !units.interstitial || !cfg.interstitialEvery || interLoaded) return;
    A.prepareInterstitial(adOpts(units.interstitial)).then(function () { interLoaded = true; }, function () { interLoaded = false; });
  }

  function listen() {
    A.addListener('onRewardedVideoAdReward', function () { earned = true; });
    A.addListener('onRewardedVideoAdDismissed', function () { if (onRewardClosed) onRewardClosed(); });
    A.addListener('onRewardedVideoAdFailedToShow', function () { if (onRewardClosed) onRewardClosed(); });
    A.addListener('interstitialAdDismissed', function () { if (onInterClosed) onInterClosed(); });
    A.addListener('interstitialAdFailedToShow', function () { if (onInterClosed) onInterClosed(); });
  }

  // ---- start: zgoda RODO, potem ATT, potem SDK ----
  function start() {
    if (started || !on()) return; started = true;
    listen();
    var req = {};
    if (cfg.testing) {
      if (cfg.consentDebugEEA) req.debugGeography = 1; // EEA
      if (cfg.testDeviceIds && cfg.testDeviceIds.length) req.testDeviceIdentifiers = cfg.testDeviceIds;
    }
    A.requestConsentInfo(req)
      .then(function (info) {
        if (info.isConsentFormAvailable && info.status === 'REQUIRED') {
          audio(true);
          return A.showConsentForm().then(function (i2) { audio(false); return i2; }, function () { audio(false); return info; });
        }
        return info;
      })
      .then(function (info) {
        privacyRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
        return info.canRequestAds !== false;
      }, function () {
        npa = true; // bez informacji o zgodzie: tylko reklamy niespersonalizowane
        return true;
      })
      .then(function (can) {
        if (!can) return false;
        var att = platform === 'ios'
          ? A.trackingAuthorizationStatus().then(function (s) { if (s && s.status === 'notDetermined') return A.requestTrackingAuthorization(); }).catch(function () {})
          : Promise.resolve();
        return att.then(function () {
          return A.initialize({ initializeForTesting: !!cfg.testing, testingDevices: cfg.testDeviceIds || [] });
        }).then(function () { return true; });
      })
      .then(function (ok) {
        ready = !!ok;
        if (ready) { loadRewarded(); loadInterstitial(); }
      })
      .catch(function () { ready = false; });
  }

  // ---- reklama z nagrodą (przycisk Podpowiedź) ----
  // Zwraca Promise<{ok, msg}>; ok = true tylko po zdarzeniu nagrody.
  // opts (opcjonalnie): {title, text, lost} = treść okienka i komunikat po przerwanej reklamie; bez opts = podpowiedź
  function rewarded(opts) {
    if (busy) return Promise.resolve({ ok: false });
    busy = true; opts = opts || {};
    var t = document.getElementById('aat'), p = document.getElementById('aap');
    if (t) t.textContent = opts.title || 'Podpowiedź';
    if (p) p.textContent = opts.text || 'Po krótkiej reklamie postawię jeden płotek z najlepszego rozwiązania.';
    var W = window.Woolly;
    var ask = W && W.ask ? W.ask('adAsk', 'adYes') : Promise.resolve(true);
    return ask.then(function (yes) {
      if (!yes) return { ok: false };
      if (!ready) return { ok: false, msg: 'Reklamy jeszcze się wczytują. Spróbuj za chwilę, plansza poczeka.' };
      return Promise.race([loadRewarded(), wait(8000).then(function () { return false; })]).then(function (loaded) {
        if (!loaded) return { ok: false, msg: 'Reklama nie chce się teraz wczytać. Spróbuj trochę później, plansza poczeka.' };
        earned = false;
        audio(true);
        return new Promise(function (resolve) {
          onRewardClosed = resolve;
          A.showRewardVideoAd().then(function () { earned = true; }, function () { resolve(); });
        }).then(function () {
          onRewardClosed = null; rewardedLoaded = false;
          audio(false);
          setTimeout(loadRewarded, 1000); // następna reklama w zapasie
          return earned ? { ok: true } : { ok: false, msg: opts.lost || 'Reklama zamknięta przed końcem, więc tym razem bez podpowiedzi.' };
        });
      });
    }).then(function (r) { busy = false; return r; }, function () { busy = false; audio(false); return { ok: false, msg: 'Reklama nie zadziałała. Spróbuj później.' }; });
  }

  // ---- reklama pełnoekranowa: tylko między poziomami ----
  function between() {
    var every = cfg.interstitialEvery | 0;
    if (!on() || !ready || !every || doneCount < every || !interLoaded) return Promise.resolve();
    interLoaded = false;
    audio(true);
    return new Promise(function (resolve) {
      onInterClosed = resolve;
      A.showInterstitial().catch(function () { resolve(); });
      setTimeout(resolve, 120000); // bezpiecznik: gra nigdy nie utknie
    }).then(function () {
      onInterClosed = null;
      doneCount = 0; if (S) S.setItem('woolly-ads-levels', '0');
      audio(false);
      setTimeout(loadInterstitial, 1500);
    });
  }
  function levelDone() { if (!on()) return; doneCount++; if (S) S.setItem('woolly-ads-levels', String(doneCount)); }

  if (on()) window.addEventListener('woolly:ready', function () { setTimeout(start, 600); });

  return {
    active: function () { return on() && !!units.rewarded; },
    rewarded: rewarded,
    between: between,
    levelDone: levelDone,
    privacyRequired: function () { return privacyRequired; },
    showPrivacy: function () { if (A) { audio(true); return A.showPrivacyOptionsForm().catch(function () {}).then(function () { audio(false); }); } }
  };
})();

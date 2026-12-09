// Woolly: zapis postępu i ustawień.
// W aplikacji (Capacitor) dane trafiają do @capacitor/preferences, czyli natywnego magazynu
// (UserDefaults na iOS, SharedPreferences na Androidzie), którego system nie czyści jak localStorage.
// W przeglądarce (hypers.tech/owce) działa zwykły localStorage, tak jak wcześniej.
// API jest synchroniczne jak localStorage: getItem / setItem / removeItem. Przed startem gry
// trzeba poczekać na WoollyStore.ready (wczytanie Preferences do pamięci).
window.WoollyStore = (function () {
  var cache = {};
  var C = window.Capacitor;
  var P = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Preferences;
  var PREFIX = /^(owce-|woolly-)/; // tylko klucze tej gry

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function lsKeys() { var out = []; try { for (var i = 0; i < localStorage.length; i++) out.push(localStorage.key(i)); } catch (e) {} return out; }

  function loadNative() {
    return P.keys().then(function (r) {
      var keys = (r && r.keys) || [];
      return Promise.all(keys.filter(function (k) { return PREFIX.test(k); }).map(function (k) {
        return P.get({ key: k }).then(function (g) { if (g && g.value !== null && g.value !== undefined) cache[k] = g.value; });
      }));
    }).then(function () {
      // migracja: jeśli coś jest tylko w localStorage (np. starsza wersja aplikacji), przenieś to do Preferences
      lsKeys().forEach(function (k) {
        if (PREFIX.test(k) && !(k in cache)) { var v = lsGet(k); if (v !== null) { cache[k] = v; P.set({ key: k, value: v }); } }
      });
    });
  }

  var ready;
  if (P) {
    var timeout = new Promise(function (res) { setTimeout(res, 1500); }); // gra nie może czekać w nieskończoność
    ready = Promise.race([loadNative(), timeout]).catch(function () {}).then(function () {
      // gdyby Preferences zawiodły, użyj tego, co jest w localStorage
      lsKeys().forEach(function (k) { if (PREFIX.test(k) && !(k in cache)) { var v = lsGet(k); if (v !== null) cache[k] = v; } });
    });
  } else {
    ready = Promise.resolve();
  }

  return {
    ready: ready,
    native: !!P,
    getItem: function (k) {
      if (!P) return lsGet(k);
      return k in cache ? cache[k] : null;
    },
    setItem: function (k, v) {
      v = String(v);
      lsSet(k, v); // kopia zapasowa, a w przeglądarce jedyny zapis
      if (P) { cache[k] = v; P.set({ key: k, value: v }).catch(function () {}); }
    },
    removeItem: function (k) {
      lsDel(k);
      if (P) { delete cache[k]; P.remove({ key: k }).catch(function () {}); }
    }
  };
})();

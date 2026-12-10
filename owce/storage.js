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

  // ---------- przeglądarka: kopia zapasowa postępu w jednym małym cookie ----------
  // localStorage jest głównym zapisem. Cookie „woolly-save” trzyma skrót postępu (ok. 200 bajtów,
  // nie rośnie z liczbą poziomów): bieżący poziom i jego wynik, sumę pól z wcześniejszych poziomów,
  // monety oraz posiadane i założone skiny. Gdy localStorage zniknie, gra odtworzy z niego postęp.
  // Wcześniejsze poziomy i tak nie wracają (gra idzie tylko do przodu), więc ich płotki nie są potrzebne.
  // Ścieżka /owce/: cookie nie idzie do innych stron serwisu.
  var CK = 'woolly-save', CPATH = (location.pathname.replace(/[^/]*$/, '') || '/');
  function ckRead() {
    var v = null; document.cookie.split('; ').forEach(function (p) { if (p.indexOf(CK + '=') === 0) v = p.slice(CK.length + 1); });
    if (!v) return null; try { return JSON.parse(decodeURIComponent(v)); } catch (e) { return null; }
  }
  function ckWrite(obj) {
    var sec = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = CK + '=' + encodeURIComponent(JSON.stringify(obj)) + '; path=' + CPATH + '; max-age=34560000; SameSite=Lax' + sec; // 400 dni
  }
  function jget(k) { try { return JSON.parse(lsGet(k)); } catch (e) { return null; } }
  var backupTimer = null;
  function backup() { // zapis najwyżej raz na sekundę
    clearTimeout(backupTimer);
    backupTimer = setTimeout(function () {
      var st = jget('owce-v3'), w = jget('woolly-wallet'); if (!st && !w) return;
      var o = { v: 2 };
      if (st && st.level) {
        var l = st.level, cur = (st.res || {})[l], ts = 0, to = 0;
        for (var lv in st.res || {}) if (+lv !== l) { ts += st.res[lv].score | 0; to += st.res[lv].opt | 0; }
        o.l = l; if (cur) o.c = [cur.score | 0, cur.opt | 0];
        if (to) o.t = [ts, to];
        if (st.paid && st.paid[l]) o.p = st.paid[l] | 0;
        if (st.seen && st.seen[l]) o.s = 1;
      }
      if (w) { // posiadane skiny: maska bitowa na kategorię, założone: numer skina
        var m = {}, e = {};
        (w.owned || []).forEach(function (id) { var k = id.lastIndexOf('-'), c = id.slice(0, k), n = +id.slice(k + 1); if (n >= 0 && n < 31) m[c] = (m[c] || 0) | (1 << n); });
        for (var c in m) m[c] = m[c].toString(36);
        for (var c2 in w.eq || {}) { var id2 = w.eq[c2], n2 = +id2.slice(id2.lastIndexOf('-') + 1); if (n2 >= 0) e[c2] = n2; }
        o.w = { c: w.coins | 0, o: m, e: e };
      }
      try { ckWrite(o); } catch (e) {}
    }, 1000);
  }
  function restore() { // gdy localStorage nie ma postępu, a cookie go ma
    if (lsGet('owce-v3') || lsGet('woolly-wallet')) return;
    var o = ckRead(); if (!o || o.v !== 2) return;
    if (o.l) {
      var res = {}, paid = {}, seen = {};
      if (o.t) res[0] = { score: o.t[0], opt: o.t[1], hints: 0, f: [] }; // suma wcześniejszych poziomów (licznik „razem”)
      if (o.c) res[o.l] = { score: o.c[0], opt: o.c[1], hints: 0, f: [] };
      if (o.p) paid[o.l] = o.p; if (o.s) seen[o.l] = 1;
      lsSet('owce-v3', JSON.stringify({ level: o.l, res: res, cur: null, paid: paid, seen: seen })); lsSet('owce-zasady', '1');
    }
    if (o.w) {
      var owned = [], eq = {};
      for (var c in o.w.o || {}) { var m = parseInt(o.w.o[c], 36) || 0; for (var n = 1; n < 31; n++) if (m & (1 << n)) owned.push(c + '-' + n); }
      for (var c2 in o.w.e || {}) eq[c2] = c2 + '-' + o.w.e[c2];
      lsSet('woolly-wallet', JSON.stringify({ coins: o.w.c | 0, owned: owned, eq: eq, bonus: 1 }));
    }
  }
  function persist() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) {} }

  var ready;
  if (!P) { try { restore(); } catch (e) {} persist(); }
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
      lsSet(k, v); // kopia zapasowa, a w przeglądarce główny zapis
      if (!P && (k === 'owce-v3' || k === 'woolly-wallet')) backup();
      if (P) { cache[k] = v; P.set({ key: k, value: v }).catch(function () {}); }
    },
    removeItem: function (k) {
      lsDel(k);
      if (P) { delete cache[k]; P.remove({ key: k }).catch(function () {}); }
    }
  };
})();

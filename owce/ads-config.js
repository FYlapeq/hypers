// =====================================================================
//  Woolly: WSZYSTKIE USTAWIENIA REKLAM W JEDNYM MIEJSCU
// =====================================================================
//  Domyślnie są tu OFICJALNE TESTOWE ID Google. Pokazują reklamy z napisem „Test Ad”
//  i można w nie bezpiecznie klikać.
//
//  >>> PRZED PUBLIKACJĄ W SKLEPACH: <<<
//   1. Załóż aplikację w konsoli AdMob (osobno iOS i Android) i dwie jednostki: „Rewarded” i „Interstitial”.
//   2. Wpisz ich ID w `units` poniżej (format: ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN).
//   3. Ustaw `testing: false`.
//   4. ID APLIKACJI (z tyldą ~) nie są w tym pliku, bo muszą siedzieć w plikach natywnych:
//        iOS:     woolly/ios/App/App/Info.plist                       -> GADApplicationIdentifier
//        Android: woolly/android/app/src/main/res/values/strings.xml  -> admob_app_id
//   5. W AdMob -> Privacy & messaging utwórz komunikat RODO (GDPR); bez niego formularz zgody się nie pokaże.
//
//  W przeglądarce (hypers.tech/owce) reklamy nigdy się nie ładują, niezależnie od tych ustawień.
// =====================================================================
window.WOOLLY_ADS = {
  enabled: true,            // false = aplikacja bez reklam (podpowiedź za darmo, bez przerw)
  testing: true,            // true = testowe reklamy; przed publikacją: false

  units: {
    ios: {
      rewarded:     'ca-app-pub-3940256099942544/1712485313',  // TESTOWE: wstaw swoje ID „Rewarded” iOS
      interstitial: 'ca-app-pub-3940256099942544/4411468910'   // TESTOWE: wstaw swoje ID „Interstitial” iOS
    },
    android: {
      rewarded:     'ca-app-pub-3940256099942544/5224354917',  // TESTOWE: wstaw swoje ID „Rewarded” Android
      interstitial: 'ca-app-pub-3940256099942544/1033173712'   // TESTOWE: wstaw swoje ID „Interstitial” Android
    }
  },

  interstitialEvery: 4,     // reklama pełnoekranowa co N ukończonych poziomów (0 = nigdy); tylko między poziomami

  // Testy formularza zgody RODO: udawaj, że urządzenie jest w EOG (działa tylko gdy testing: true).
  // ID testowego urządzenia pojawi się w logach Xcode/Logcat po pierwszym uruchomieniu.
  consentDebugEEA: true,
  testDeviceIds: []
};

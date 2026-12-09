# Woolly: aplikacja na iOS i Androida

Woolly to gra z `hypers.tech/owce` opakowana w [Capacitor](https://capacitorjs.com) 9. Logika gry się nie zmieniła i nadal jest w HTML/CSS/JS.

## Jak to jest zbudowane

```
Hypers/
├── owce/                  ← GRA (jedno źródło: strona www i aplikacja)
│   ├── index.html         gra (logika bez zmian, drobne poprawki pod dotyk)
│   ├── storage.js         zapis: Preferences w aplikacji, localStorage w przeglądarce
│   ├── audio.js           muzyka i efekty syntezowane w kodzie (Web Audio API)
│   ├── woolly.js          haptyka, ustawienia, pasek statusu, splash, tło/powrót
│   ├── ads-config.js      ← WSZYSTKIE ID REKLAM
│   ├── ads.js             zgoda RODO, ATT, reklama z nagrodą, przerwa między poziomami
│   └── fonts/             fonty lokalnie (gra działa w 100% offline)
└── woolly/                ← PROJEKT APLIKACJI
    ├── capacitor.config.json
    ├── scripts/copy-web.mjs   kopiuje ../owce do www/
    ├── www/                   (generowane, nie edytuj)
    ├── assets/                ikona i splash (źródła)
    ├── ios/                   projekt Xcode
    └── android/               projekt Android Studio
```

**Zasada:** grę zmieniasz tylko w `owce/`. Potem `npm run sync` przenosi zmiany do aplikacji.

---

## 1. Instalacja narzędzi (MacBook Air, Apple Silicon)

1. **Node.js** w wersji LTS (22 lub nowszej): pobierz z [nodejs.org](https://nodejs.org) albo `brew install node`. Sprawdź: `node -v`.
2. **Xcode** z App Store, w najnowszej wersji (aplikacja wymaga iOS 16+). Po instalacji uruchom go raz i zaakceptuj licencję. Potem w Terminalu:
   ```bash
   xcode-select --install
   sudo xcodebuild -license accept
   ```
   W Xcode: **Xcode → Settings… → Components** pobierz platformę **iOS** (symulator).
3. **CocoaPods nie jest potrzebne.** Projekt iOS używa Swift Package Manager: Xcode sam pobiera zależności (Capacitor, Google Mobile Ads).
4. **Android Studio** z [developer.android.com/studio](https://developer.android.com/studio) (wersja dla Apple chip). Przy pierwszym uruchomieniu wybierz *Standard*. Ono samo zainstaluje Android SDK i JDK.
5. Pobierz repozytorium i zainstaluj zależności:
   ```bash
   git clone https://github.com/FYlapeq/hypers.git
   cd hypers/woolly
   npm install
   npm run sync
   ```
   Przy pierwszym `npm run sync` na Macu Capacitor dokończy konfigurację iOS (Swift Package Manager). Na Windowsie ten krok się nie udał, bo Windows nie tworzy potrzebnych dowiązań.

## 2. Uruchomienie na Twoim iPhonie (darmowe konto Apple)

1. `npm run ios` (kopiuje grę, synchronizuje i otwiera Xcode).
2. W Xcode: **Xcode → Settings… → Accounts → „+” → Apple ID**, zaloguj się. Powstanie **Personal Team**.
3. W lewym panelu kliknij projekt **App** → target **App** → zakładka **Signing & Capabilities**:
   - zaznacz **Automatically manage signing**,
   - **Team**: *Twoje imię (Personal Team)*,
   - **Bundle Identifier**: `tech.hypers.woolly`. Jeśli Xcode zgłosi, że jest zajęty, dopisz końcówkę, np. `tech.hypers.woolly.dev` (tylko do testów).
4. Podłącz iPhone'a kablem i odblokuj go. Na telefonie potwierdź **Zaufaj temu komputerowi**.
5. Włącz **Tryb dewelopera** na iPhonie: **Ustawienia → Prywatność i ochrona → Tryb dewelopera** (*Settings → Privacy & Security → Developer Mode*) → włącz → restart → potwierdź. Opcja pojawia się dopiero po podłączeniu telefonu do Xcode.
6. Na górnym pasku Xcode wybierz swojego iPhone'a jako urządzenie i kliknij **▶ (Product → Run)**.
7. Przy pierwszym uruchomieniu iPhone zablokuje aplikację od „niezaufanego dewelopera”. Wejdź w **Ustawienia → Ogólne → VPN i zarządzanie urządzeniem** (*Settings → General → VPN & Device Management*), wybierz swój Apple ID i kliknij **Zaufaj**.

Ograniczenia darmowego konta: aplikacja działa **7 dni**, potem uruchom ją ponownie z Xcode. Możesz mieć najwyżej 3 takie aplikacje naraz. Do App Store potrzebny jest płatny **Apple Developer Program** (99 USD/rok).

Przy starcie zobaczysz (testowo, jak w UE) formularz zgody RODO od Google, a potem systemową prośbę o zgodę na śledzenie (ATT). Reklamy są testowe i mają napis „Test Ad”.

## 3. Uruchomienie na emulatorze Androida

1. `npm run android` (otwiera Android Studio). Poczekaj, aż skończy się **Gradle Sync** (pasek na dole).
2. **Tools → Device Manager → „+” → Create Virtual Device** → np. *Pixel 8* → obraz systemu z **Google Play** (ikona sklepu; reklamy potrzebują Google Play Services), architektura **arm64** → Finish.
3. Wybierz emulator na górnym pasku i kliknij **▶ Run 'app'**.
4. Na prawdziwym telefonie z Androidem: **Ustawienia → Informacje o telefonie → 7× „Numer kompilacji”** włącza opcje programisty, potem **Debugowanie USB**. Telefon pojawi się na liście urządzeń.

## 4. Workflow po zmianie kodu gry

```bash
# 1. edytujesz pliki w Hypers/owce/
# 2. (opcjonalnie) sprawdzasz w przeglądarce: otwórz owce/index.html
# 3. przenosisz zmiany do aplikacji:
cd woolly
npm run sync
# 4. w Xcode / Android Studio klikasz ▶ Run
```

- `npm run sync`: kopiuje `owce/` do `www/`, potem `npx cap sync` (pliki + wtyczki natywne).
- `npm run copy-web && npx cap copy`: szybciej, gdy zmieniasz tylko HTML/JS/CSS.
- Po dodaniu nowej wtyczki Capacitor: `npm install @capacitor/xyz` i `npm run sync`.
- Strona www (`hypers.tech/owce`) korzysta z tych samych plików. Po pushu na `main` zmiany trafiają też na stronę.

### Ikona i ekran startowy

W `assets/` leżą **zastępcze** grafiki (pikselowa owca z gry). Podmień je na swoje, zachowując nazwy:

| plik | rozmiar | do czego |
|---|---|---|
| `icon-only.png` | 1024×1024, bez przezroczystości | ikona iOS i starszych Androidów |
| `icon-foreground.png` | 1024×1024, przezroczyste tło, motyw w środkowych ~66% | Android (adaptive icon), warstwa przednia |
| `icon-background.png` | 1024×1024 | Android (adaptive icon), tło |
| `splash.png` | 2732×2732, motyw w środku (~600 px) | ekran startowy, jasny |
| `splash-dark.png` | 2732×2732 | ekran startowy w trybie ciemnym |

Potem wygeneruj wszystkie rozmiary:
```bash
npm run assets
```
Ekran startowy jest statyczny (jednolite tło, bez animacji) i znika miękko (0,4 s), gdy gra jest gotowa. Zastępcze grafiki odtworzysz komendą `node scripts/make-placeholder-assets.mjs`.

## 5. Dostrajanie muzyki i dźwięków (`owce/audio.js`)

Na górze pliku jest obiekt `TUNE`. Zmieniasz liczby, potem `npm run sync` (albo odświeżasz stronę w przeglądarce):

| ustawienie | domyślnie | co robi |
|---|---|---|
| `musicVolume` | `0.08` | głośność muzyki (0–1). 0.05 = ledwo słychać, 0.2 = wyraźnie |
| `sfxVolume` | `0.30` | głośność efektów |
| `bpm` | `64` | tempo (60–70 = spokojnie) |
| `barsPerChord` | `2` | jak długo trwa akord (więcej = wolniejsze zmiany harmonii) |
| `padBrightness` | `650` | Hz, jasność plamy akordów (600 = ciepło i ciemno, 1500 = jaśniej) |
| `padWobble` | `6` | „taśmowe” falowanie stroju w stylu lo-fi (0 = czysto) |
| `melodyDensity` | `0.24` | ile nut melodii (0.1 = rzadkie dźwięki, 0.5 = dużo) |
| `melodyBrightness` | `1100` | Hz, filtr melodii |
| `reverb` / `delay` | `0.40` / `0.20` | ilość pogłosu i echa |
| `fadeIn` / `fadeOut` | `2.5` / `1.2` | s, płynne wejście i wyciszenie |
| `keys` | `[53, 48]` | tonacje (MIDI): 53 = F-dur, 48 = C-dur, 55 = G-dur, 50 = D-dur |

Inne miejsca w `audio.js`:
- **Akordy i ich następstwa**: obiekty `CH` i `NEXT`. Muzyka losuje kolejny akord z wagami, więc się nie zapętla.
- **Efekty**: obiekt `SFX` na dole pliku. Np. `fence: tok(rnd(470, 520), 0.5)`: pierwsza liczba to wysokość „toku” w Hz, druga to głośność.
- **„Bee”**: funkcja `bee()`. Częstotliwość odzywania się owcy ustawiasz w `owce/woolly.js` → `bees()` (teraz co 70–160 s, z szansą 70%).
- **Haptyka**: `owce/woolly.js` → obiekt `HAPTIC`.

Dźwięk na iOS działa w kategorii **ambient**: milknie przy przełączniku wyciszenia i nie przerywa muzyki ze Spotify/Apple Music. Ustawia to `ios/App/App/AppDelegate.swift`.

## 6. Monety, skiny i sklep (`owce/skins.js`)

- **Monety za poziom**: 10 za maksimum, 8 za co najmniej 95%, 5 za co najmniej 75%, mniej = 0. Powtórka poziomu płaci tylko różnicę do najlepszego wyniku (`st.paid` w zapisie gry). Po kliknięciu „Pokaż najlepsze” poziom nie daje już monet (`st.seen`).
- **Powtórka**: po wyniku poniżej maksimum pojawia się przycisk „Powtórz”. W aplikacji tylko po obejrzeniu reklamy z nagrodą, w przeglądarce (bez reklam) od razu.
- **Skiny**: 6 kategorii (owca, wilk, trawa, woda, płotek, las), w każdej domyślny + 15 skinów w 4 rzadkościach. Skin to paleta i ewentualna nakładka na sprite 16×16, definicje w obiekcie `SKINS`.
- **Sklep**: oferta dnia, po jednym nieposiadanym skinie z każdej kategorii (`PRICE` = 450), i skrzynka z losowym nieposiadanym skinem (`BOX` = 200). Szanse w skrzynce ustawiasz wagami `RAR[...].w` (waga jednego skina).
- Portfel (monety, posiadane i założone skiny) jest w kluczu `woolly-wallet`.

## 7. Reklamy

Wszystkie ID jednostek reklamowych są w **`owce/ads-config.js`**. Teraz to testowe ID Google. ID aplikacji AdMob muszą być w plikach natywnych:
- iOS: `woolly/ios/App/App/Info.plist` → `GADApplicationIdentifier`
- Android: `woolly/android/app/src/main/res/values/strings.xml` → `admob_app_id`

Jak to działa:
- Start: formularz zgody UMP (RODO), potem na iOS prośba ATT, potem start SDK.
- **Podpowiedź**: najpierw okienko „Obejrzyj reklamę / Nie teraz”. Podpowiedź pojawia się dopiero po zdarzeniu nagrody. Gdy reklama się nie wczyta, gra pokazuje spokojny komunikat i działa dalej.
- **Przerwa**: reklama pełnoekranowa najwyżej co 4 ukończone poziomy, tylko po kliknięciu „Następny poziom” (`interstitialEvery`).
- Bez banerów. Na czas reklamy muzyka cichnie, potem wraca.
- W przeglądarce reklamy się nie ładują, a podpowiedź działa jak wcześniej.
- Jeśli Google wymaga od użytkownika opcji prywatności, w Ustawieniach gry pojawia się przycisk **Prywatność reklam**.

---

## 8. Checklista przed wysłaniem do sklepów

**Wspólne**
- [ ] AdMob: utwórz aplikacje iOS i Android, jednostki *Rewarded* i *Interstitial*. Wpisz ID w `ads-config.js`, ustaw `testing: false`, `consentDebugEEA` nie ma wtedy znaczenia.
- [ ] Wpisz prawdziwe **ID aplikacji** w `Info.plist` i `strings.xml`.
- [ ] AdMob → **Privacy & messaging**: opublikuj komunikat **GDPR** (i ewentualnie **IDFA explainer** dla iOS).
- [ ] Dodaj plik `app-ads.txt` na swojej domenie (np. `hypers.tech/app-ads.txt`) z linijką z konsoli AdMob i podaj tę domenę jako stronę dewelopera w obu sklepach.
- [ ] **Polityka prywatności aplikacji** pod publicznym URL. Musi opisywać AdMob, identyfikator reklamowy, zgodę RODO i to, że postęp gry zostaje na urządzeniu. Obecna polityka hypers.tech dotyczy strony, nie aplikacji.
- [ ] Prawdziwa ikona i splash w `assets/` + `npm run assets`.
- [ ] Wersja: iOS **App → General → Identity → Version / Build**, Android `android/app/build.gradle` → `versionName` / `versionCode` (każdy upload = wyższy `versionCode`).
- [ ] Test na prawdziwym telefonie: dźwięk po pierwszym dotknięciu, wyciszanie w tle, przełącznik wyciszenia (iOS), przycisk Wstecz (Android), podpowiedź z reklamą, przerwa co 4 poziomy, zapis po zabiciu aplikacji.
- [ ] Zrzuty ekranu (iPhone 6,9" i 6,5", telefon Android), opis, słowa kluczowe, kategoria **Gry → Logiczne**.

**App Store (Xcode + App Store Connect)**
- [ ] Płatne konto Apple Developer Program, Bundle ID `tech.hypers.woolly` w **Certificates, Identifiers & Profiles**.
- [ ] W App Store Connect: nowa aplikacja, **App Privacy** (ankieta: dane do reklam, Device ID, śledzenie = tak, jeśli ATT), klasyfikacja wiekowa, link do polityki prywatności.
- [ ] Sprawdź, czy lista `SKAdNetworkItems` w `Info.plist` jest aktualna ([lista Google](https://developers.google.com/admob/ios/3p-skadnetworks)).
- [ ] Xcode: urządzenie **Any iOS Device (arm64)** → **Product → Archive** → **Distribute App → App Store Connect**. Najpierw TestFlight.

**Google Play (Android Studio + Play Console)**
- [ ] Konto Google Play Console (jednorazowo 25 USD). Nowe konta osobiste muszą przejść **test zamknięty** (min. 12 testerów przez 14 dni) przed produkcją.
- [ ] **Build → Generate Signed App Bundle / APK… → Android App Bundle**. Utwórz klucz (keystore) i **zrób jego kopię zapasową**, bez niego nie wydasz aktualizacji.
- [ ] Play Console: **Data safety** (AdMob zbiera identyfikator reklamowy), **Ads: contains ads = Yes**, klasyfikacja treści, grupa docelowa (nie kieruj do dzieci, chyba że zmienisz ustawienia reklam), polityka prywatności.
- [ ] Docelowe API zgodne z wymaganiem Google Play (projekt ma `targetSdkVersion = 37`).

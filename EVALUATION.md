# EVALUATION.md — Status funkcjonalności i raport z testów

**Data ostatniej aktualizacji:** 2026-12-31  
**Wersja / Commit:** `v0.5.0-week4-verified`

---

## Legenda statusów
* `działa` – przetestowane w przeglądarce, fizyka i UI zachowują się zgodnie z założeniami.
* `częściowo działa` – posiada znane ograniczenia, błędy numeryczne lub braki w UI (wymaga opisu w kolumnie uwag).
* `niezweryfikowane` – kod został napisany lub zmodyfikowany, ale nie przeszedł jeszcze weryfikacji w symulacji.

---

## Tabela statusów funkcjonalności

| Moduł / Funkcja | Plik docelowy | Status | Ostatni test | Uwagi / Znane błędy |
| :--- | :--- | :--- | :--- | :--- |
| Główna pętla symulacji i orchestracja pulpitu | `js/main.js` | `działa` | 2026-12-31 | Zmodyfikowano w Tygodniu 3: indywidualny wybór grup G1–G7 (`selectRodGroup`) i pomp MCP 1–8 (`selectPump`), klapka `AZ-5` (`setAz5Flap`, `triggerAz5`, priorytet AZ-5, synchronizacja `input-rods`/`lbl-rods` z faktycznym wysunięciem), przyciski pomp START/STOP i RESET, zawór WW, klik w Canvas, skróty `1`–`7`/`A`/`Spacja`/`M`, integracja `EmergencySystem` i `AudioEngine` (`processEmergencyEvents`, kolejność `updatePhysics`). Zweryfikowano w testach Node.js, headless Chrome E2E oraz potwierdzono działanie w przeglądarce przez użytkownika (2026-12-23). |
| Pulpit BŚU-4 (struktura) | `index.html` | `działa` | 2026-12-23 | Zmodyfikowano w Tygodniu 3: 9 kafelków telemetrii, 8 lamp alarmowych (`KRYTYCZNOŚĆ`, `WRZENIE`, `PRZEGRZANIE`, `AZ-5`, `KAWITACJA MCP`, `ROZERWANIE KAN.`, `EKSPLOZJA PAROWA`, `WODA ZASIL.`), interaktywne przyciski szyn G1–G7 i MCP 1–8, 5 suwaków (pręty zbiorczo, grupa, pompy zbiorczo, wybrana pompa, zawór WW), przyciski pomp, klapka zabezpieczająca i przycisk `AZ-5`, przycisk `DŹWIĘK`. Potwierdzone w przeglądarce przez użytkownika (2026-12-23). Baner `#scenario-banner` ma na razie statycznie wpisany „Tryb: Swobodny” (zmiana zaplanowana na Tydzień 4, nie jest błędem T3). |
| Style pulpitu i telemetrii | `css/main.css` | `działa` | 2026-12-23 | Zmodyfikowano w Tygodniu 3: układ rozbudowanej telemetrii (8 lamp), style lamp w stanie `warn`/`danger`, wyróżnienia szyn i nagłówków sekcji. Brak kolizji i przepełnienia poziomego w testach Chrome oraz potwierdzenie wyglądu przez użytkownika (2026-12-23). |
| Style sterowania i szyn sprzętowych | `css/controls.css` | `działa` | 2026-12-23 | Zmodyfikowano w Tygodniu 3: style przycisków szyn G1–G7 / MCP 1–8 (`is-selected`, `is-cavitating`, `is-tripped`), przycisków pomocniczych pomp oraz mechanicznej klapki `AZ-5` (`az5-guard`, `az5-flap-cover`, `is-open`). Klikalność (`elementFromPoint`), brak kolizji i potwierdzenie użytkownika w przeglądarce (2026-12-23). |
| Stałe fizyczne i konfiguracja | `js/config.js` | `działa` | 2026-12-23 | Stałe Tygodnia 3: indywidualne pompy MCP (rampa `25%/s`, utrata wydatku przy kawitacji `0,65`), zawór WW i poziom separatora (regulator ARP `150 m³/h` na `%`), zapas NPSH i kaskada kawitacji, degradacja i rozerwania kanałów, eksplozja parowa i zanik mocy zniszczonego rdzenia do ciepła rozpadu (~5 MW). Wszystkie `UPPER_SNAKE_CASE`; potwierdzone w testach fizyki i w przeglądarce przez użytkownika (2026-12-23). |
| Rdzeń reaktora i zatrucie Xe-135 | `js/physics/reactor_core.js` | `działa` | 2026-12-23 | `ReactorCore` (kinetyka punktowa, I-135/Xe-135, Doppler) – bez zmian w kodzie w Tygodniu 3; potwierdzony w przeglądarce przez użytkownika. |
| Obieg chłodzenia i współczynnik pary | `js/physics/cooling_loop.js` | `działa` | 2026-12-23 | Zmodyfikowano w Tygodniu 3: 8 niezależnych pomp (`powerPercent`, `targetPowerPercent`, `tripped`, `cavitation`), rampa mocy `25%/s`, `tripPump`/`resetPumpTrip` (reset tylko przy `cavitation < 0,2`, po resecie cel `0%`), zawór WW z ruchem `20%/s`, bilans poziomu separatora z korektorem ARP, zależność odbioru ciepła od poziomu `< 25%` i ułamka rozerwanych kanałów, wentylowanie ciśnienia po eksplozji oraz `addVoidFlash()`. Dodatni współczynnik pary i cyrkulacja naturalna zachowane; potwierdzone w przeglądarce przez użytkownika (2026-12-23). |
| Pręty sterujące i grafitowe końcówki | `js/physics/control_rods.js` | `działa` | 2026-12-23 | Zmodyfikowano w Tygodniu 3: `setGroupTargetWithdrawal()` i `getAverageTargetWithdrawalPercent()`, twarda blokada sterowania grupami po `AZ-5`, wsunięcie wszystkich grup do `0%` wysunięcia po `AZ-5` z prędkością `5%/s` i zachowaniem wypieraczy (`+0,6 β`) przed borem (`−3,5 β`). Potwierdzone w testach fizyki i w przeglądarce przez użytkownika (2026-12-23). |
| Logika stanów awaryjnych | `js/physics/emergency_system.js` | `działa` | 2026-12-23 | Zaimplementowano w Tygodniu 3: `EmergencySystem` – zapas NPSH i kawitacja pomp MCP (`NPSH < 4 °C`, moc ≥ 25%, aktywność od `0,2`, kaskada wyłączników po `14 s × stagger`), progresywne uszkodzenia i nieodwracalne rozerwania kanałów (`Tf > 1650 °C`, `p > 8,6 MPa`), narastanie (`0,3/s`) i zanikanie (`0,2/s`) zagrożenia eksplozją parową oraz nieodwracalna destrukcja rdzenia (`-15 β`, zanik do ~5 MW ciepła rozpadu, wentylacja do `0,1 MPa`). Czysta fizyka bez DOM; potwierdzone w przeglądarce przez użytkownika (2026-12-23). |
| Funkcje pomocnicze stabilności numerycznej | `js/physics/math_utils.js` | `działa` | 2026-12-23 | `clamp()` i `finiteOr()` zabezpieczające przed `NaN` i wartościami ujemnymi – bez zmian w Tygodniu 3, używane przez wszystkie moduły fizyki. |
| Renderowanie rdzenia i obiegu 2D | `js/ui/canvas_renderer.js` | `działa` | 2026-12-31 | Zmodyfikowano wykres historyczny na osobny, czytelny panel bezpośrednio pod schematem Canvas. Zweryfikowano zrzutem Chrome 1680×1000: wykres nie zachodzi na pompy MCP ani zawór, a legenda i seria są czytelne. |
| Telemetria i wskaźniki pulpitu | `js/ui/telemetry.js` | `działa` | 2026-12-23 | Zmodyfikowano w Tygodniu 3: 8 lamp alarmowych ze wspólnymi progami z `config.js`, priorytety lampy stanu reaktora, synchronizacja `input-rods` i `lbl-rods` po `AZ-5` z faktycznym wysunięciem, odczyty i suwaki wybranej grupy i pompy, zawór WW, stan klapki i `az5-hint`, przycisk `DŹWIĘK` oraz ochrona przeciąganych suwaków (`activeControlIds`). Potwierdzone w przeglądarce przez użytkownika (2026-12-23). |
| Synteza dźwięku i alarmy | `js/ui/audio_engine.js` | `działa` | 2026-12-23 | Zaimplementowano w Tygodniu 3 w Web Audio API: `unlock()` po geście użytkownika, kompresor i `masterGain`, szum i przydźwięk pomp zależne od ich mocy, modulowany szum kawitacji, syk pary z rozerwanych kanałów (zależny od ciśnienia), alarmy krytyczne (dwudźwięk) i ostrzegawcze, efekty (`playRelayClick`, `playFlap`, `playBreakerTrip`, `playRupture`, `playExplosion`), wyciszenie `enabled` (`btn-audio` / `M`). Potwierdzone odsłuchem i działaniem w przeglądarce przez użytkownika (2026-12-23). |
| Scenariusz "26 kwietnia 1986" | `js/scenarios/chernobyl_1986.js` | `działa` | 2026-12-31 | Zaimplementowano stan początkowy i komunikaty dyspozytora. Użytkownik potwierdził działanie całego projektu, łącznie z scenariuszem i przełączeniem trybów. |
| Dane autora i logotyp | `assets/branding/`, `index.html` | `działa` | 2026-12-31 | Dodano oznaczenie „Autor: Piotr Polak”, logo `pp_f_t_white.png` i odnośnik `https://piotrpolak85.github.io`. Weryfikacja ekranowa potwierdziła prawidłowe renderowanie i czytelne tło. |

---

## Szczegóły ostatnich testów

### [2026-12-31] Ewaluacja Tygodnia 4 i nowej warstwy wizualnej
* **Środowisko:** Lokalny serwer HTTP `npx http-server -p 8000`, Chrome headless 1680×1000, `node --check` dla wszystkich modułów ES.
* **Wynik UI:** Zrzut `test_screenshot/week4_evaluation.png` potwierdził renderowanie nagłówka, logo, przełącznika trybu, telemetrii, osobnego wykresu historycznego oraz układu pomp MCP. Wykres jest oddzielony od schematu i nie zasłania etykiet pomp ani zaworu.
* **Branding:** `pp_f_t_white.png` jest dostępne przez HTTP 200, odnośnik wskazuje `https://piotrpolak85.github.io`, a tło obrazu nie dodaje jasnej ramki.
* **Test przełączenia trybu:** Import Node potwierdził przejście do trybu Chernobyl i stan początkowy; wykryto brak resetu przy powrocie do trybu swobodnego i naprawiono metodą `applyFreeState()`.
* **Stabilność:** Długi przebieg 600 kroków po `0,1 s` z trybem Chernobyl zakończył się bez `NaN`/`Infinity`; moc, przepływ, poziom separatora i wysunięcie prętów pozostały w zakresach.

### [2026-12-23] Weryfikacja Tygodnia 3 w przeglądarce (potwierdzona przez użytkownika)
* **Zakres:** Użytkownik uruchomił symulator z lokalnego serwera HTTP i sprawdził w swojej przeglądarce funkcjonalności Tygodnia 3 (sterowanie indywidualne prętami G1–G7 i pompami MCP 1–8, zawór WW i poziom separatora, klapka `AZ-5` i synchronizacja suwaka prętów, logika stanów awaryjnych – kawitacja, rozerwania kanałów, eksplozja parowa – dźwięk proceduralny Web Audio API oraz wygląd pulpitu i schematu Canvas).
* **Wynik:** Potwierdzenie użytkownika: „wszystko działa”. Wszystkie 13 zaimplementowanych i niezmienionych modułów symulatora (`js/main.js`, `index.html`, `css/main.css`, `css/controls.css`, `js/config.js`, `js/physics/reactor_core.js`, `js/physics/cooling_loop.js`, `js/physics/control_rods.js`, `js/physics/emergency_system.js`, `js/physics/math_utils.js`, `js/ui/canvas_renderer.js`, `js/ui/telemetry.js`, `js/ui/audio_engine.js`) ma zgodnie z §5.3 `AGENTS.md` status `działa`. Jedyny moduł o statusie `niezweryfikowane` to `js/scenarios/chernobyl_1986.js`, który dopiero powstanie w Tygodniu 4.
* **Dokumentacja:** Zaktualizowano `README.md` (status etapu „Tydzień 3 zakończony i zweryfikowany w przeglądarce przez użytkownika” oraz rozbudowaną sekcję instrukcji obsługi: ściągawka skrótów klawiszowych, sterowanie myszą, instrukcja krok po kroku i typowe scenariusze manewrów), `TRACK.md` (nowy `## Aktualny stan` i wpis w `## Zadania zaimplementowane`, historia zachowana z tagiem `[HISTORYCZNE]`).
* **Wymagane akcje:** Rozpoczęcie Tygodnia 4 – moduł `Chernobyl1986` (`js/scenarios/chernobyl_1986.js`), wybór trybu gry (Tryb Swobodny / Scenariusz 26.04.1986) z dynamicznym banerem `#scenario-banner`, wykresy historyczne mocy i reaktywności na Canvasie oraz końcowe balansowanie stałych.

### [2026-12-23] Tydzień 3: audyt zgodności, testy fizyki i UI (Node.js + headless Chrome)
* **Zakres audytu i zgodności z `AGENTS.md`:**
  * Sprawdzono wszystkie pliki projektu i konwencje: `snake_case` plików, `PascalCase` klas, `camelCase` funkcji/zmiennych, `UPPER_SNAKE_CASE` stałych w `js/config.js`, polskie komentarze, JSDoc, UI i komunikaty, brak zewnętrznych zależności (Vanilla JS ES Modules, Canvas 2D, Web Audio API).
  * Separacja logiki od widoku (§4.1): w `js/physics/` brak odwołań do `document`, `window` i kontekstu Canvas (jedynie słowo `window` w komentarzu JSDoc). Wszystkie moduły fizyki ograniczają krok do `MAX_FRAME_DT_S = 0,1` i stosują `clamp()` / `finiteOr()`. Dodatni współczynnik przestrzeni parowej i grafitowe wypieracze zachowane; `reactor_core.js` i `math_utils.js` pozostawiono bez zmian.
  * **Naprawione w toku audytu / prac T3:**
    1. Rozjazd suwaka `input-rods` z odczytem `lbl-rods` po `AZ-5` – usunięty: po wyzwoleniu `AZ-5` suwak jest wyłączony i śledzi faktyczne wysunięcie prętów aż do `0%`, a `input-group-rods` również jest blokowany.
    2. Literówka `WSUSZANIE` na schemacie Canvas – poprawiona.
    3. Rozjazd progu lampy `WRZENIE` – ujednolicony do wspólnej stałej `ALARM_BOILING_VOID_FRACTION = 0.01` w `config.js`.
    4. Literówka `Grafaitowe` w `README.md` – poprawiona na `Grafitowe`;
    5. Wykryte w testach headless Chrome błędy wizualne Canvas i naprawione: etykiety skali temperatury (`2200°C`, `1200°C`, `300°C`) wychodziły poza lewą krawędź Canvas o ~7 px (przesunięto pasek skali na `x = 52`, wskaźnik na `x = 45–50`, podpisy na `x = 40`); zresetowano `ctx.textBaseline = 'alphabetic'` po nagłówku, stopce i banerach; poprawiono czytelność legendy próbek, ramkę baneru zagrożenia eksplozją (`(14, 478, 340, 24)`) oraz położenie komunikatów stopki (brak zachodzenia na siebie napisów).
  * **Świadomie pozostawione (poza zakresem T3, zgodne z backlogiem):** statyczny napis `Tryb: Swobodny` w `#scenario-banner`, brak wyboru trybu gry i `chernobyl_1986.js`, brak wykresów historycznych (Tydzień 4); brak klawiszowego skrótu wyboru pomp (pompy wybiera się myszą na szynie MCP lub na Canvasie, co jest opisane w `README.md`).

* **Testy fizyki w Node.js (`test_physics_week3.mjs` – 12 grup asercji, wszystkie zaliczone):**
  1. Równowaga długoterminowa (600 s): `P ≈ 1733,8 MW`, poziom separatora stabilny (ok. `39%`), bez dryfu masy dzięki regulatorowi ARP.
  2. Niezależność grup G1–G7 (zmiana celu jednej grupy nie zmienia celów pozostałych) i całkowita blokada sterowania grupami po `AZ-5`.
  3. Pompy MCP: niezależne cele, rampa `25%/s` (rozbieg/wybieg), `tripPump` ustawia cel `0%`, blokada startu przy `tripped` i przy aktywnej kawitacji, dwuetapowy powrót (`resetPumpTrip` → `targetPowerPercent = 0` → start do `100%`).
  4. Zawór WW: ruch zaworu ograniczony do `20%/s`, odczyt `lbl-feedwater` zgodny z faktycznym otwarciem, wpływ otwarcia na poziom i temperaturę chłodziwa.
  5. Kaskada awarii po zamknięciu WW do `0%`: lampa poziomu `25%` (~`10,5 s`) → aktywna kawitacja (~`12,1 s`) → 1. wyłącznik pompy (~`24,2 s`) → kolejne wyłączniki kaskadowo (wszystkie 8) i odbudowa obiegu po resecie + starcie (`przepływ > 44 000 m³/h`). Pełna kawitacja redukuje wydatki pomp zgodnie z `CAVITATION_FLOW_LOSS_FACTOR = 0,65`.
  6. Ratunek zaworem WW po zapaleniu lampy poziomu `25%`: otwarcie zaworu zapobiega kaskadzie wyłączników i przywraca bezpieczny zapas NPSH.
  7. Niesymetryczne wysunięcie (G1 = 80%, pozostałe 45%): moc stabilizuje się bez eksplozji przy sprawnych pompach.
  8. Grafitowe wypieracze przy `AZ-5` z `98%` wysunięcia: skok reaktywności do `+0,6 β` po ~2 s przy zerowym wkładzie boru, następnie wygaszenie przez bor.
  9. Pełna katastrofa przy 100% wysunięciu: `P > 3200 MW` po `4,5 s`, 1. rozerwanie kanału po `12,3 s`, eksplozja parowa po `26,7 s`; stan końcowy: `P ≈ 2,8–4,7 MW` (ciepło rozpadu), ciśnienie `~0,1 MPa`, `void = 0`, 8 rozerwanych kanałów, stan trwały i nieodwracalny.
  10. Zanikanie zagrożenia eksplozją (`0,2/s`) po skutecznym `AZ-5` oraz brak trwałej eksplozji przy `AZ-5` do ~`7 s` od pełnego wysuwania.
  11. Odporność numeryczna na skoki `dt` (`> 0,1 s` i `dt < 0`) oraz wstrzyknięcia `NaN`/`Infinity` – brak `NaN` w stanie, wszystkie wielkości w fizycznych zakresach.

* **Testy dymne warstwy UI w Node.js (`test_smoke_main.mjs`, `test_smoke_emergency_ui.mjs` – ze stubami DOM, Canvas 2D i AudioContext):**
  * Klawisze `1`–`7` (wybór G1–G7), `M` (wyciszenie/włączenie dźwięku), `A` (klapka), `Spacja` (tylko przy otwartej klapce wyzwala AZ-5); klik w klapkę i przycisk `AZ-5`.
  * Płynny spadek `input-rods.value` i `lbl-rods` identycznie (`50 → 0`), wyłączenie `input-rods` i `input-group-rods`, ignorowanie prób zmiany grup po `AZ-5`.
  * Obsługa START/STOP pomp, `RESET ZABEZPIECZENIA` (blokada `disabled` podczas kawitacji), suwaków pomp, zaworu WW i kliknięć w Canvas (wybór prętu i pompy); ochrona suwaków przeciąganych (`activeControlIds`).
  * 8 lamp alarmowych, komunikaty stanu reaktora, baner `KATASTROFA: EKSPLOZJA PAROWA`, brak `NaN` i literówki `WSUSZANIE` w wywołaniach Canvas, aktywność węzłów Web Audio API (oscylatory, bufory szumu, automaty `AudioParam`).

* **Test E2E w rzeczywistym silniku przeglądarki (headless Chrome, protokół CDP, `userGesture: true`, serwer HTTP lokalny – zaliczony w całości):**
  * **Konsola i wyjątki:** 0 `Runtime.exceptionThrown` i 0 `console.error` w całym przebiegu.
  * **Stan początkowy:** moc `1600,2 MW`, pręty `50 / 50`, pompy `100%`, `btn-az5` wyłączony przy zamkniętej klapce, 8 lamp w DOM, `STAN: NOMINALNY`, `DŹWIĘK: WŁ.`.
  * **Geometria i klikalność pulpitu:** 20 widocznych przycisków bez żadnego wzajemnego nachodzenia (`getBoundingClientRect`), brak zbyt małych przycisków, brak poziomego przepełnienia strony (`scrollWidth = 1665 ≤ innerWidth = 1680`). Przy otwartej klapce `document.elementFromPoint` w centrum `btn-az5` trafia w `btn-az5` (klikowalny), przy zamkniętej zasłania go pokrywa `az5-flap-cover`.
  * **Sterowanie i synchronizacja:** klawisz `3` wybiera `G3`; suwak grupy do `75%` zmienia tylko G3 (`[50,50,75,50,50,50,50]`), `lbl-group-actual = 75`, `lbl-rods` aktualizuje się do średniej (`54`); klik w Canvas `(287, 200)` wybiera `G6`; klik `mcp-btn-3` wybiera pompę `4` (`lbl-pump-id = '4'`), przyciski START/STOP, RESET wyłącznika i ponowny START działają zgodnie z logiką dwuetapową (po odczekaniu klatki odblokowania `disabled`), klik w MCP 7 na Canvasie wybiera pompę 7, zawór WW do `20%` przestawia zawór.
  * **Web Audio API:** po gestach użytkownika `AudioContext.state === 'running'` (potwierdzony realny kontekst dźwięku w Chrome).
  * **AZ-5 ze skrótu klawiszowego:** `A` otwiera klapkę, `Spacja` wyzwala `AZ-5` (`az5Triggered = true`, klapka automatycznie zamknięta, `btn-az5.disabled = true`, `input-rods.disabled = true`). Przebieg `input-rods == lbl-rods` w kolejnych klatkach potwierdza synchronizację co do jedności: `47 → 44 → 41 → 39 → 36 → 33 → 31 → 28 → 25 → 23 → 20 → 17 → 15 → 12 → 9 → 7 → 4 → 1 → 0 → 0...`.
  * **Pełny scenariusz katastrofy i typografia Canvas:** doprowadzono do kryzysu i eksplozji parowej (zrzuty przed i po); 20 s po eksplozji baner `KATASTROFA: EKSPLOZJA PAROWA` (`lamp-danger`), lampy `EKSPLOZJA PAROWA` i `ROZERWANIE KAN.` aktywne, moc spadła do `4,67 MW`, ciśnienie do `~0,22 MPa` (w dalszym czasie do `0,1 MPa`), brak `NaN` w DOM i na Canvasie. Pomiar `ctx.measureText` przechwyconych napisów `fillText` potwierdził: odstęp między lewym i prawym napisem nagłówka ~257 px, odstęp w stopce (komunikat katastrofy vs `PALIWO / PRZEPŁYW`) ~169 px, wszystkie napisy mieszczą się w poziomie w zakresie `0–800 px` (po przesunięciu skali temperatur), tekst baneru zagrożenia eksplozją (`bold 10px "Courier New", monospace`) mieści się w ramce `340 px`.
  * **Zrzuty ekranu:** zapisane poza katalogiem projektu w `%TEMP%\opencode\` (`week3_1_nominal.png`, `week3_2_after_az5.png`, `week3_3_crisis_before_explosion.png`, `week3_4_steam_explosion.png`) – użytkownik może je otworzyć i ocenić wizualnie (w trakcie testów weryfikowano geometrię i szerokości napisów programistycznie, bez oglądania plików PNG przez model).

* **Wymagane akcje (potwierdzenie przez użytkownika w przeglądarce):**
  1. Uruchom serwer (`npx http-server -p 8000`) i otwórz `http://localhost:8000` (twarde odświeżenie `Ctrl+F5`, aby załadować nowe moduły ES).
  2. Sprawdź po kolei:
     - **Grupy prętów:** klawisze `1`–`7`, klik na szynę G1–G7 i klik na pręt w Canvas; suwak grupy zmienia tylko wybraną grupę; suwak zbiorczy zmienia wszystkie; sprawdź różnicę między `wsunięciem` na szynie a `wysunięciem` na suwakach.
     - **Pompy MCP:** klik na przycisk `1`–`8` na szynie MCP lub na wirnik pompy w Canvas; suwak mocy wybranej pompy i przyciski `STOP POMPY MCP` / `START POMPY MCP` (obserwuj `ROZRUCH`/`WYBIEG` i wirniki na schemacie); suwak zbiorczy pomp.
     - **Zawór WW i kaskada poziom–kawitacja:** ustaw zawór WW na `0%` i obserwuj sekwencję: lampa `WODA ZASIL.` → spadek `Zapas przed kawitacją` poniżej `4 °C` i lampa `KAWITACJA MCP` → kaskada wyłączników (paski MCP gasną) i sygnały dźwiękowe wyłączników. Otwórz zawór WW z powrotem (np. `50–70%`), odczekaj na ustąpienie kawitacji (`Zapas > 4 °C`), dla wybranej wyłączonej pompy naciśnij `RESET ZABEZPIECZENIA` (wcześniej zablokowany) i `START POMPY MCP` – pompa powinna ruszyć z fazą rozbiegu.
     - **Klapka i `AZ-5`:** przy dużym wysunięciu prętów (np. wysuń do `95–100%` i odczekaj aż moc wzrośnie, lub wyłącz część pomp) naciśnij `A` → `Spacja` (lub kliknij klapkę, a potem czerwony przycisk `AZ-5`): na początku sprawdź skok reaktywności od wypieraczy, a potem wsuwanie do `0%` z płynną synchronizacją `input-rods == lbl-rods` i zablokowanymi suwakami prętów.
     - **Katastrofa:** wysuń pręty do `100%` (i/lub zatrzymaj pompy), nie używaj `AZ-5` – obserwuj lampy `PRZEGRZANIE`, `ROZERWANIE KAN.`, baner zagrożenia eksplozją, chmurę pary, syk pary, eksplozję parową, trwały baner `KATASTROFA: EKSPLOZJA PAROWA` i opadnięcie mocy do kilku MW. Przeładuj stronę (`F5`), aby zresetować symulację.
     - **Dźwięk:** po pierwszym kliknięciu/klawiszu oceń głośność i charakter szumu pomp, kawitacji, syku pary, klików przekaźników, klapki, wyłączników, rozerwań, eksplozji i alarmów; sprawdź przycisk `DŹWIĘK` i klawisz `M`.
     - **Wygląd:** oceń czytelność etykiet, lamp, skali temperatur po lewej stronie schematu, legendy, banerów i brak nachodzenia kontrolek przy rozmiarze swojego okna przeglądarki.
  3. ~~[HISTORYCZNE] Po potwierdzeniu przez użytkownika zmienić statusy zmodyfikowanych i nowych modułów w tabeli powyżej z `niezweryfikowane` na `działa` (zgodnie z §5.3 `AGENTS.md`).~~ *(zrealizowano 2026-12-23 – użytkownik potwierdził poprawne działanie w przeglądarce; powyższa lista kroków 1–2 pozostaje jako scenariusz testowy do odtworzenia)*

### [2026-12-14] Weryfikacja Tygodnia 2 w przeglądarce (potwierdzona przez użytkownika)
* **Zakres:** Użytkownik uruchomił symulator z lokalnego serwera HTTP i potwierdził poprawne działanie oraz wygląd pulpitu BŚU-4 z Tygodnia 2: układ konsoli i style (`index.html`, `css/main.css`, `css/controls.css`), pętlę symulacji (`js/main.js`), wizualizację rdzenia i obiegu chłodzenia (`js/ui/canvas_renderer.js`), telemetrię z alarmami i szynami (`js/ui/telemetry.js`) oraz konfigurację (`js/config.js`).
* **Wynik:** Wszystkie moduły zaimplementowane lub zmodyfikowane w Tygodniu 2 działają zgodnie z założeniami. Zgodnie z §5.3 `AGENTS.md` ich statusy w tabeli powyżej zmieniono z `niezweryfikowane` na `działa`. Moduły zaplanowane na Tygodnie 3–4 (`js/ui/audio_engine.js`, `js/scenarios/chernobyl_1986.js`) pozostają `niezweryfikowane`.
* **Wymagane akcje:** Rozpoczęcie Tygodnia 3 – indywidualne sterowanie grupami prętów i pompami MCP, zawory wody zasilającej, klapka AZ-5, logika awaryjna oraz `AudioEngine`.

### [2026-12-14] Audyt kodu Tygodnia 2 (zgodność repozytorium z dokumentacją)
* **Zakres:** Przegląd wszystkich 15 plików projektu (`index.html`, `css/main.css`, `css/controls.css`, `js/config.js`, `js/main.js`, `js/physics/*.js`, `js/ui/*.js`, pliki MD) oraz `node --check` dla 8 modułów JS. Sprawdzenie zgodności z `AGENTS.md` (§2 język polski, §3 konwencje nazewnictwa, §4 separacja logiki od widoku, stabilność numeryczna, mechaniki RBMK i brak zależności zewnętrznych, §5.3 zasada nadawania statusów).
* **Wynik:** Wszystkie pliki JS przeszły kontrolę składni. Inwentarz plików i opis funkcjonalności w `README.md`, `TRACK.md` oraz poniższej tabeli są zgodne z kodem; nie stwierdzono odwołań do DOM/Canvas w `js/physics/`, braków zabezpieczeń `NaN`/`clamp` ani nieudokumentowanych zmian stałych fizycznych. Zidentyfikowano wyłącznie ograniczenia wynikające z zakresu Tygodnia 2 (wspólny suwak dla grup prętów i pomp, brak klapki AZ-5 i dźwięku, statyczny baner trybu, rozjazd pozycji wyłączonego suwaka `input-rods` z odczytem `lbl-rods` po `AZ-5`) – zaplanowane do usunięcia w Tygodniu 3 i 4.
* **Wymagane akcje:** ~~Potwierdzenie działania i wyglądu pulpitu przez użytkownika w przeglądarce, aby zmienić statusy modułów Tygodnia 2 z `niezweryfikowane` na `działa` (zgodnie z §5.3 `AGENTS.md`), a następnie przejście do Tygodnia 3.~~ *(zrealizowano 2026-12-14 – patrz wpis powyżej)*

### [2026-12-14] Tydzień 2: weryfikacja automatyczna nowego UI (Node.js + headless Chrome)
* **Zakres:**
  * Test dymny w Node.js ze stubem DOM i kontekstu Canvas: 300 klatek, zmiana mocy pomp `100% → 40%`, wyzwolenie `AZ-5`, kontrola braku `NaN` i poprawności wywołań rysujących.
  * Test w rzeczywistym silniku przeglądarki (headless Chrome 159 przez CDP, serwer HTTP na porcie 8000): odczyt stanu początkowego (`1600 MW`, `+0.00 β`, `66.1 % Xe`, `45000 m³/h`, `6.95 MPa`, 7 grup prętów, 8 pomp MCP), zmiana pomp do `30%` (pojawienie się `10.9 %` przestrzeni parowej i aktywacja lampy `WRZENIE`), wciśnięcie `AZ-5` (blokada suwaków i aktywacja lampy `AZ-5`), zrzuty ekranu stanu nominalnego i po `AZ-5`.
* **Wynik:** Wszystkie asercje przeszły, brak błędów w konsoli przeglądarki i błędów ładowania zasobów.
* **Wymagane akcje:** ~~Potwierdzenie poprawnego działania i wyglądu pulpitu przez użytkownika w przeglądarce, aby zmienić statusy zmodyfikowanych i nowych modułów na `działa`, a następnie przejść do Tygodnia 3 (sterowanie grupami prętów, klapka AZ-5, dźwięk).~~ *(zrealizowano 2026-12-14 – patrz wpis powyżej)*

### [2026-12-07] Weryfikacja pulpitu w przeglądarce (potwierdzona przez użytkownika)
* **Zakres:** Uruchomienie serwera `npx http-server -p 8000`, obsługa pulpitu BŚU-4 w przeglądarce: pętla `requestAnimationFrame`, suwaki prętów i pomp, przycisk `AZ-5`, telemetria i podgląd `<canvas>`.
* **Wynik:** Wszystko działa zgodnie z założeniami – fizyka i UI zachowują się poprawnie. Moduły zaimplementowane w Tygodniu 1 oznaczono jako `działa`.
* **Wymagane akcje:** ~~Rozpocząć Tydzień 2 – wydzielenie `js/ui/` (`CanvasRenderer`, `Telemetry`) i rozbudowa pulpitu sterowniczego.~~ *(zrealizowano 2026-12-14 – patrz wpis powyżej)*

### [2026-12-07] Weryfikacja silnika fizycznego (Node.js, bez przeglądarki)
* **Zakres:** Import modułów ES z `js/physics/`, 300 kroków przy sztucznym skoku `dt = 5 s` (oczekiwany clamp do `0,1 s`) z jednoczesnym `AZ-5` i odcięciem pomp, `AZ-5` z pozycji 100% wysunięcia prętów, zmiana mocy pomp `100% → 40%`, kontrola równowagi równań Xe-135/I-135 przy `p = 1`.
* **Wynik:** Brak wartości `NaN`/`Infinity` w żadnym kroku. `AZ-5` z pełnego wysunięcia daje po 3 s `+0,60 β` od wypieraczy grafitowych przy `0,00 β` od węgliku boru, a po pełnym wsunięciu `-2,90 β`. Spadek pomp do 40% podnosi udział pary do `0,269` (`+1,08 β`) i moc do górnego ograniczenia modelu, co potwierdza dodatni współczynnik przestrzeni parowej. Dla `p = 1, I = 1, Xe = 1` pochodne wynoszą `dI/dt = 0`, `dXe/dt = 0`. Stan początkowy: `1600 MW`, `ρ ≈ +0,004 β` (blisko krytyczności). Dodatkowy test `js/main.js` ze stubem DOM (100 klatek po 1 s, zmiana pomp i `AZ-5`) przeszedł bez błędów; ~~[HISTORYCZNE] renderowanie w rzeczywistej przeglądarce pozostaje niepotwierdzone~~ *(potwierdzone 2026-12-07, patrz wpis powyżej)*.
* **Wymagane akcje:** ~~[HISTORYCZNE] Potwierdzić działanie pętli `requestAnimationFrame` i pulpitu w przeglądarce, aby zmienić status zmodyfikowanych modułów na `działa`; następnie przejść do Tygodnia 2.~~ *(zrealizowano – patrz wpis powyżej)*

### [2026-12-07] Weryfikacja szkieletu aplikacji (Boilerplate)
* **Zakres:** Uruchomienie pętli `requestAnimationFrame`, obsługa suwaków prętów i pomp, podstawowy render na `<canvas>`.
* **Wynik:** Pętla działa płynnie. Uproszczony model w `main.js` reaguje na zmiany pozycji prętów oraz wciśnięcie przycisku `AZ-5`.
* **Wymagane akcje:** ~~Rozpocząć Tydzień 1 – przenieść stałe do `js/config.js` i zastąpić uproszczone wzory pełnym modelem fizycznym w `js/physics/`.~~ *(Zrealizowano 2026-12-07, patrz wpis powyżej.)*

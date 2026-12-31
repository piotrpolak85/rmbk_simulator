# README.md — Symulator Reaktora RBMK-1000 (Blok 4)

Interaktywny symulator reaktora RBMK-1000 (blok 4 elektrowni w Czarnobylu) w czystym HTML5, CSS3 i Vanilla JavaScript (ES6 Modules), bez zewnętrznych frameworków i bibliotek. Zrealizowany i zweryfikowany etap: **Tydzień 4 – scenariusz „26 kwietnia 1986”, wybór trybu i wykresy historyczne**. Użytkownik potwierdził działanie całego projektu, a ewaluacja Chrome potwierdziła układ, branding i osobny wykres historyczny.

**Autor projektu:** Piotr Polak ([piotrpolak85.github.io](https://piotrpolak85.github.io)). 

## Zrzut ekranu

![Pulpit symulatora RBMK-1000](test_screenshot/week4_evaluation.png)

Zrzut przedstawia zweryfikowany pulpit BŚU-4 z telemetrią, schematem rdzenia i obiegu, wykresem historycznym oraz brandingiem autora.

---

## Uruchomienie lokalne

Strona ładuje skrypty jako moduły ES (`<script type="module">`), dlatego **nie można otworzyć `index.html` przez `file://`** (przeglądarka zablokuje importy polityką CORS). Wymagany jest lokalny serwer HTTP:

```bash
npx http-server -p 8000
# lub
npx serve .
```

Następnie otwórz `http://localhost:8000` w przeglądarce (po aktualizacji plików zalecane jest twarde odświeżenie `Ctrl+F5`).

**Dźwięk (Web Audio API):** przeglądarki wymagają gestu użytkownika przed uruchomieniem `AudioContext`. Kontekst audio jest wznawiany (`unlock()`) przy pierwszym kliknięciu przycisku/suwaka, kliknięciu w Canvas lub naciśnięciu klawisza. Dźwięk można wyciszyć przyciskiem **DŹWIĘK** lub klawiszem `M`.

Pełna instrukcja obsługi pulpitu, klawisze sterowania i scenariusze prób: sekcja [Instrukcja obsługi i sterowanie](#instrukcja-obsługi-i-sterowanie) poniżej.

## Publikacja na GitHub Pages

Projekt nie wymaga procesu budowania ani zależności Node.js. Po przesłaniu plików do repozytorium GitHub:

1. Otwórz **Settings → Pages**.
2. W sekcji **Build and deployment** wybierz **Source: GitHub Actions**.
3. Uruchom workflow `Deploy to GitHub Pages` z zakładki **Actions**.
4. Strona zostanie opublikowana z głównego katalogu projektu.

Symulator działa jako statyczna aplikacja ES Modules i może być publikowany bez dodawania frameworków lub bundlera.

---

## Instrukcja obsługi i sterowanie

### Klawisze sterowania (ściągawka skrótów)

Skróty działają globalnie w oknie przeglądarki (`window.keydown`), niezależnie od tego, który element pulpitu ma aktualnie fokus. Litery nie rozróżniają wielkości (`a` = `A`, `m` = `M`). **Skróty nie działają z wciśniętymi klawiszami modyfikatorów `Ctrl`, `Alt` lub `Meta` (Cmd)** – dzięki temu nie kolidują ze skrótami przeglądarki (np. `Ctrl+R`).

| Klawisz | Funkcja | Warunki, fokus i uwagi |
| :--- | :--- | :--- |
| **`1` – `7`** | Wybór grupy prętów **G1–G7** do sterowania indywidualnego | `1` → G1, `2` → G2, …, `7` → G7. Zaznacza przycisk grupy na szynie G1–G7 i pręt na Canvasie oraz przestawia suwak grupy (`input-group-rods`) na aktualny cel wybranej grupy. Nie zmienia pozycji samych prętów – do tego służy suwak. |
| **`A`** (lub `a`) | Otwarcie / zamknięcie **klapki zabezpieczającej AZ-5** | Działa jak przełącznik (otwarta → zamknięta i odwrotnie). Przy otwieraniu klapki **fokus przechodzi na przycisk `AZ-5`**, dzięki czemu można od razu nacisnąć `Spacja` lub `Enter`. Po zadziałaniu `AZ-5` klapka zamyka się na stałe i `A` już jej nie otworzy. Naciskaj pojedynczo – przytrzymanie klawisza powtarza zdarzenie `keydown` i wielokrotnie przełącza klapkę. |
| **`Spacja`** | Wyzwolenie **`AZ-5`** (awaryjne wsunięcie wszystkich prętów) | Działa **wyłącznie przy otwartej klapce AZ-5** i tylko raz (gdy `AZ-5` jeszcze nie zadziałał). Handler wywołuje `preventDefault()`, więc nawet przy fokusie na przycisku `AZ-5` komenda wykona się jednokrotnie. Przy zamkniętej klapce `Spacja` jest ignorowana – chroni to przed przypadkowym wyzwoleniem. |
| **`M`** (lub `m`) | Włączenie / wyłączenie **dźwięku** (`AudioEngine`) | Przełącza `DŹWIĘK: WŁ.` / `DŹWIĘK: WYŁ.`. Przy `WŁ.` odtwarza też krótki klik przekaźnika. Naciskaj pojedynczo (przytrzymanie wielokrotnie przełącza wyciszenie). |
| **`Enter`** | Wyzwolenie `AZ-5`, gdy fokus jest na przycisku `btn-az5` | Standardowa obsługa przycisku HTML. Działa po otwarciu klapki (np. klawiszem `A`, który ustawia fokus na `btn-az5`) i tylko przy odblokowanym przycisku `AZ-5`. |
| **`←` `→` `↑` `↓`**, **`Home`**, **`End`** (na suwaku) | Precyzyjna zmiana wartości wybranego suwaka | Standardowe klawisze kontrolki `<input type="range">` w przeglądarce. Działają na suwaku, który ma fokus (np. po kliknięciu w niego), o ile nie jest zablokowany (`disabled`). `Home` ustawia `0%`, `End` – `100%`, strzałki zmieniają wartość krokowo. Symulator nie przechwytuje tych klawiszy. |
| **`F5`** / **`Ctrl+R`** | Pełny reset symulacji (przeładowanie strony) | Symulator nie ma osobnego przycisku „Restart” w pulpicie. Ponieważ `AZ-5` (blokada sterowania prętami), rozerwania kanałów i eksplozja parowa są **nieodwracalne w bieżącej sesji**, powrót do stanu początkowego następuje przez przeładowanie strony. |

**Ważne przy użyciu klawiatury:** przed naciśnięciem `Spacja` upewnij się, że nie masz fokusu na innym przycisku i że klapka jest **zamknięta** (wtedy `Spacja` nic nie zrobi). Gdy klapka jest **otwarta**, `Spacja` zawsze wyzwala `AZ-5` i nie da się tego cofnąć bez przeładowania strony.

### Sterowanie myszą – kontrolki pulpitu

| Element na pulpicie (ID w kodzie) | Obsługa | Działanie, zakres i blokady |
| :--- | :--- | :--- |
| **Schemat rdzenia i obiegu (Canvas)** | Kliknij pręt (słupek grupy G1–G7) lub wirnik pompy MCP (jedno z 8 kółek pomp) | Klik w pręt wybiera tę grupę do sterowania (`pickControlRod` → `selectRodGroup`); klik w wirnik wybiera tę pompę (`pickPump` → `selectPump`). Wybrany element jest wyróżniony na schemacie. Klik w Canvas odblokowuje też dźwięk. |
| **Szyna grup prętów G1–G7** (`rod-group-btn-0..6`) | Kliknij przycisk `G1`–`G7` | Wybiera grupę do sterowania indywidualnego (`is-selected`, `aria-pressed`). Pasek i liczba na każdym przycisku pokazują **wsunięcie** danej grupy w % (`insertionPercent`). |
| **Wysunięcie wszystkich grup prętów** (`input-rods`, odczyt `lbl-rods`) | Przeciągnij suwak `0–100%` | Ustawia wspólny cel wysunięcia dla wszystkich 7 grup (`0%` = wsunięte, `100%` = wyciągnięte). Pręty poruszają się z prędkością `5%/s`. Odczyt `lbl-rods` pokazuje **faktyczne** średnie wysunięcie. **Po `AZ-5`** suwak otrzymuje `disabled` i jego pozycja jest synchronizowana z faktycznym wysunięciem aż do `0%` (tak samo jak `lbl-rods`). |
| **Grupa Gx – zadane wysunięcie** (`input-group-rods`, odczyty `lbl-group-id`, `lbl-group-rods`, `lbl-group-actual`) | Najpierw wybierz grupę (klawisz `1`–`7`, szyna lub Canvas), potem przeciągnij suwak `0–100%` | Zmienia cel wysunięcia **tylko wybranej grupy** (pozostałe grupy zachowują swoje cele). `lbl-group-id` to np. `G3`, `lbl-group-rods` to zadany cel w %, `lbl-group-actual` to faktyczne wysunięcie grupy w %. Suwak jest synchronizowany z celem wybranej grupy przy jej zmianie. Zablokowany (`disabled`) po `AZ-5`. |
| **Szyna pomp MCP 1–8** (`mcp-btn-0..7`) | Kliknij przycisk `1`–`8` | Wybiera pompę do sterowania indywidualnego (`lbl-pump-id` = numer `1`–`8`). Pasek i liczba na przycisku pokazują **faktyczną moc** tej pompy (spada przy kawitacji i wybiegu po wyłączeniu). Klasy stanu: `is-selected` (wybrana), `is-cavitating` (kawitacja), `is-tripped` (wyłącznik zadziałał). |
| **Moc wszystkich pomp MCP (%)** (`input-pumps`, odczyt `lbl-pumps`) | Przeciągnij suwak `0–100%` | Zbiorczo ustawia `targetPowerPercent` wszystkim pompom MCP. Faktyczna moc narasta/opada z rampą `25%/s`; `lbl-pumps` pokazuje średnią faktyczną moc. **Nie kasuje wyłączników** (`tripped`) – pompa wyłączona zabezpieczeniem pozostaje zatrzymana. Suwak jest zawsze dostępny. |
| **Pompa MCP x – zadana moc** (`input-pump-selected`, `lbl-pump-power`) | Wybierz pompę, przeciągnij suwak `0–100%` | Ustawia zadaną moc (`targetPowerPercent`) tylko wybranej pompy; `lbl-pump-power` pokazuje zadaną moc. Suwak otrzymuje `disabled`, gdy na wybranej pompie zadziałał wyłącznik (`tripped`). |
| **STOP POMPY MCP / START POMPY MCP** (`btn-pump-toggle`) | Kliknij przycisk | Dla pompy pracującej (cel > 0%) ustawia cel `0%` i zmienia etykietę na `START POMPY MCP`; dla zatrzymanej (cel `0%`) ustawia cel `100%` i etykietę `STOP POMPY MCP`. Przycisk jest `disabled`, gdy pompa ma `tripped`. |
| **RESET ZABEZPIECZENIA** (`btn-pump-reset`) | Kliknij przycisk po ustąpieniu kawitacji | Kasuje flagę `tripped` wybranej pompy, **ale nie uruchamia jej** (cel mocy zostaje `0%`). Przycisk jest aktywny tylko dla pompy z `tripped` i `cavitation < 0,2`. Podczas trwającej kawitacji jest `disabled` (a próba wywołania resetu w trakcie kawitacji daje cichy sygnał dźwiękowy i nie powodzi się). |
| **Odczyty pompy i NPSH** (`lbl-pump-status`, `lbl-npsh`) | Tylko do odczytu | `lbl-pump-status` pokazuje pełny komunikat stanu wybranej pompy: `PRACA (faktyczna moc X%)`, `ROZRUCH (moc narasta: X%)`, `WYBIEG (moc maleje: X%)`, `POMPA ZATRZYMANA (0% mocy)`, `KAWITACJA! Gwałtowny spadek wydatku (moc X%)` lub `WYŁĄCZNIK ZADZIAŁAŁ — naciśnij RESET ZABEZPIECZENIA` / `— trwa kawitacja, odczekaj na jej ustąpienie`. `lbl-npsh` pokazuje zapas przed kawitacją w °C z dokładnością do 0,1 °C (próg kawitacji: `4,0 °C`). |
| **Zawór wody zasilającej** (`input-feedwater`, `lbl-feedwater`, `lbl-sep-level`) | Przeciągnij suwak `0–100%` | Zadaje otwarcie zaworu WW. Rzeczywisty zawór przestawia się z prędkością `20%/s` – jego aktualne położenie pokazuje `lbl-feedwater`. `lbl-sep-level` pokazuje poziom wody w separatorach (%). Zawór WW jest dostępny zawsze (także po `AZ-5` i po katastrofie). |
| **Klapka zabezpieczająca AZ-5** (`btn-az5-flap`, pokrywa `az5-flap-cover`, podpowiedź `az5-hint`) | Kliknij pasek przycisku klapki (przełącza) albo bezpośrednio w pokrywę (otwiera) lub naciśnij `A` | Otwarta klapka odkrywa przycisk `AZ-5` i ustawia `aria-expanded="true"`. Podpowiedź `az5-hint` informuje o aktualnym stanie zabezpieczenia. Po wyzwoleniu `AZ-5` klapka zamyka się i blokuje ponowne otwarcie. |
| **AZ-5 (AWARYJNE WYŁĄCZENIE)** (`btn-az5`) | Kliknij (wymaga otwartej klapki) lub naciśnij `Spacja` przy otwartej klapce | Wyzwala wsuwanie wszystkich 7 grup do `0%` z priorytetem bezwzględnym, zamyka klapkę i blokuje sterowanie prętami. Przy zamkniętej klapce przycisk ma `disabled` i jest przykryty pokrywą. |
| **DŹWIĘK** (`btn-audio`) | Kliknij przycisk lub naciśnij `M` | Włącza/wycisza cały silnik dźwięku proceduralnego. Etykieta `DŹWIĘK: WŁ.` lub `DŹWIĘK: WYŁ.`. |

**Obsługa suwaków podczas przeciągania:** dla wszystkich 5 suwaków (`input-rods`, `input-group-rods`, `input-pumps`, `input-pump-selected`, `input-feedwater`) telemetria nie nadpisuje wartości suwaka między `pointerdown` a jego puszczeniem (`change` / `pointerup` / `pointercancel`), dzięki czemu ruch myszy jest płynny i nie jest „cofany” przez odświeżanie klatek. Zakończenie zmiany jest sygnalizowane kliknięciem przekaźnika.

### Instrukcja krok po kroku

#### 1. Pierwsze uruchomienie i dźwięk
1. W katalogu projektu uruchom `npx http-server -p 8000` i otwórz `http://localhost:8000` (ewentualnie `Ctrl+F5`).
2. Reaktor startuje blisko stanu ustalonego: moc `~1600 MW`, pręty `50%` wysunięcia (wsunięcie `50%` na szynie), wszystkie 8 pomp na `100%` mocy, zawór WW na `50%`, lampa główna `STAN: NOMINALNY`.
3. Kliknij dowolny przycisk (np. wybierz grupę `G3` klawiszem `3` lub myszą) – to gest użytkownika, który uruchomi `AudioContext`. Powinieneś usłyszeć cichy szum i przydźwięk pomp oraz klik przekaźnika. Jeśli chcesz pracować w ciszy, naciśnij `M` (na przycisku pojawi się `DŹWIĘK: WYŁ.`).

#### 2. Sterowanie prętami (zbiorczo i indywidualnie)
1. **Zrozum różnicę odczytów:**
   - **Wysunięcie (%)** – na suwakach (`input-rods`, `input-group-rods`), kafelku prętów i odczytach `lbl-rods`, `lbl-group-rods`, `lbl-group-actual`: `0%` = całkowicie wsunięte, `100%` = całkowicie wyciągnięte.
   - **Wsunięcie (%)** – na szynie `G1–G7` (pod nagłówkiem `POŁOŻENIE GRUP PRĘTÓW (WSUNIĘCIE %…)`): `0%` = wyciągnięte, `100%` = wsunięte. Obie wartości sumują się do `100%` (np. `50%` wysunięcia = `50%` wsunięcia).
2. **Wszystkie grupy naraz:** przeciągnij suwak `input-rods` (np. z `50%` na `40%`, czyli lekko wsuń). Pręty zaczną się wsuwać z prędkością `5%/s` (skok o 10% trwa ~2 s), a `lbl-rods` będzie pokazywał rzeczywistą pozycję pośrednią.
3. **Pojedyncza grupa:** naciśnij np. `3` (wybór G3 – przycisk G3 podświetli się, `lbl-group-id` pokaże `G3`), a następnie ustaw suwak **GRUPA G3** np. na `75%`. Przesunie się tylko grupa G3 (`lbl-group-actual` dąży do `75`), a `lbl-rods` zmieni się o ~1/7 skoku (średnia z 7 grup). Ustawienie zbiorczego suwaka prętów po tym manewrze nadpisze cel wszystkich grup na wspólną wartość.
4. **Prędkość i opóźnienia:** pręty poruszają się nie szybciej niż `5%/s`. Pamiętaj też o ksenonie – po głębokim wsunięciu prętów i wygaszeniu reaktora nagromadzony Xe-135 (wraz z rozpadającym się jodem I-135) przez długi czas hamuje ponowne uruchomienie, nawet jeśli wysuniesz pręty z powrotem.

#### 3. Sterowanie pompami MCP i zaworem wody zasilającej
1. **Pojedyncza pompa:** kliknij przycisk `4` na szynie MCP (albo wirnik pompy 4 na schemacie) – `lbl-pump-id` pokaże `4`.
   - Suwak **POMPA MCP 4** (np. na `60%`) ustawia zadaną moc z rampą `25%/s` (przejście 100% → 60% trwa ~1,6 s; status pokaże `WYBIEG`, a po osiągnięciu celu `PRACA`).
   - Przycisk **STOP POMPY MCP** zatrzymuje wybraną pompę (cel `0%`, faza `WYBIEG`, wirnik zwalnia na Canvasie) i zmienia napis na **START POMPY MCP** – kliknięcie go ponownie daje cel `100%` (faza `ROZRUCH`).
2. **Wszystkie pompy:** suwak `MOC WSZYSTKICH POMP OBIEGOWYCH (MCP)` ustawia cel wszystkim pompom jednocześnie. Nie włączy on jednak pomp, które mają zadziałany wyłącznik.
3. **Zawór WW:** suwak `ZAWÓR WODY ZASILAJĄCEJ` ustawia zadaną pozycję (`0–100%`), a `lbl-feedwater` pokazuje faktyczne otwarcie (ruch zaworu `20%/s`). Większe otwarcie zwiększa dopływ wody do separatorów, obniża temperaturę wlotu chłodziwa i podnosi poziom wody (`lbl-sep-level`); mniejsze otwarcie – odwrotnie.

#### 4. Awaria zasilania wodą, kawitacja i dwuetapowy powrót pompy
1. **Rozpoznanie sekwencji:** przy zbyt małym dopływie wody (np. zawór WW na `0%` lub długotrwałe zamknięcie przy wysokiej mocy) zachodzi łańcuch zdarzeń:
   - spadek poziomu w separatorach → zapalenie się czerwonej lampy **WODA ZASIL.** (poniżej `25%`) i spadek odbioru ciepła,
   - dalszy spadek poziomu i/lub ciśnienia → spadek zapasu przed kawitacją (`lbl-npsh`) poniżej `4,0 °C` → **kawitacja** pomp (szum tłuczenia, lampa **KAWITACJA MCP**, gwałtowny spadek wydatku na szynie MCP, komunikat `KAWITACJA! ...` przy `cavitation ≥ 0,2`),
   - po ok. **12,5–16,9 s** nieprzerwanej kawitacji na danej pompie → **zadziałanie wyłącznika** tej pompy (głośny dźwięk wyłącznika, pompa przechodzi w wybieg do `0%`). Przy długiej kawitacji wyłączniki zapadają **kaskadowo**, jeden po drugim, aż wszystkie 8 pomp zostaną wyłączone. Pozostaje wtedy tylko minimalna cyrkulacja naturalna (`1500 m³/h`).
2. **Jak przerwać lawinę przed wyłączeniem pomp:**
   - Otwórz zawór WW (`input-feedwater` na `70–100%`), aby uzupełnić poziom w separatorach.
   - Opcjonalnie przydław moc najbardziej kawitujących pomp poniżej `25%` (wybierz pompę i przeciągnij `input-pump-selected` na np. `20%`) – przy mocy poniżej `25%` model kawitacji nie narasta. Gdy podchłodzenie i poziom się poprawią (NPSH > `4 °C`), poziom kawitacji zacznie opadać. Nawet chwilowo przerwana kawitacja zwalnia licznik czasu do wyłącznika dwa razy wolniej, niż on narastał.
3. **Jak uruchomić pompę po zadziałaniu wyłącznika (kolejność obowiązkowa):**
   1. **Usuń przyczynę kawitacji:** otwórz zawór WW (np. na `70–100%`) i poczekaj, aż poziom separatora i ciśnienie wzrosną tak, że `lbl-npsh` przekroczy `4 °C`, a kawitacja na wybranej pompie spadnie poniżej `0,2`. Dopiero wtedy przycisk **RESET ZABEZPIECZENIA** przestanie być wyszarzony (`disabled`). (Komunikat pod suwakiem zmieni się z `...trwa kawitacja, odczekaj na jej ustąpienie` na `...naciśnij RESET ZABEZPIECZENIA`.)
   2. **Resetuj wyłącznik:** upewnij się, że masz wybraną wyłączoną pompę (`lbl-pump-id`), i kliknij **RESET ZABEZPIECZENIA**. Pompa jest odblokowana, ale **nadal stoi na `0%`** (komunikat `POMPA ZATRZYMANA (0% mocy)`). Odblokowują się: suwak `input-pump-selected` i przycisk `btn-pump-toggle` (odblokowanie widać od następnej klatki ekranu, czyli ułamka sekundy później).
   3. **Uruchom pompę:** naciśnij **START POMPY MCP** (cel `100%`) albo przestaw suwak `input-pump-selected` na żądaną wartość. Pompa zacznie nabierać mocy z rampą `25%/s` (`ROZRUCH`), a przepływ wody zacznie rosnąć. Powtórz kroki 1–3 dla każdej pozostałej wyłączonej pompy.

#### 5. Klapka i `AZ-5` – zasady bezpieczeństwa i fizyka
1. **Wyzwolenie:**
   - Myszą: kliknij pokrywę klapki (lub pasek klapki) → kliknij czerwony przycisk **AZ-5 (AWARYJNE WYŁĄCZENIE)**.
   - Klawiaturą: naciśnij **`A`** (otwiera klapkę i ustawia fokus na `AZ-5`) → naciśnij **`Spacja`** (lub `Enter`).
   - `AZ-5` wyzwoli się **tylko** wtedy, gdy klapka jest otwarta. Nie da się go uruchomić ani przez `Spacja`, ani kliknięciem „na ślepo” przy zamkniętej klapce.
2. **Skutki natychmiastowe i późniejsze:**
   - klapka zamyka się z blokadą, przycisk `AZ-5` gaśnie (`disabled`), zapala się lampa `AZ-5` i komunikat stanu `STAN: AZ-5 AKTYWNE`,
   - wszystkie 7 grup otrzymuje nadrzędny cel `0%` wysunięcia i wsuwa się z prędkością `5%/s` (zejście z `50%` do `0%` trwa ~10 s, ze `100%` ~20 s); suwaki prętów są zablokowane, a suwak `input-rods` i odczyt `lbl-rods` pokazują dokładnie to samo faktyczne wysunięcie aż do `0%`,
   - **uwaga na wypieracze grafitowe:** dla głębokości wsunięcia grupy `d` (w %) reaktywność grupy wynosi `min(d/12, 1) · 0,6 β + max(min((d−17)/83, 1), 0) · (−3,5 β)`. Gdy pręty są niemal całkowicie wyciągnięte (np. `95–100%` wysunięcia, `d ≈ 0–5%`), pierwsze sekundy `AZ-5` wsuwają grafitowe końcówki w aktywną strefę zanim do kanału wejdzie bor (`bor` zaczyna działać od `d = 17%`). W tym krótkim czasie wkład grafitu w reaktywność **rośnie** do `+0,6 β` na grupę: dla prętów startujących np. z `d ≈ 2%` (98% wysunięcia) szczyt osiąga się już po ~`2 s`, a następnie przez szczelinę wodną (`d = 12–17%`) wkład ten utrzymuje się na poziomie `+0,6 β`, dopóki po ~`3 s` od startu w kanał nie zacznie wchodzić węglik boru (`d ≥ 17%`). Pełne wsunięcie (`d = 100%`) daje łączny wkład zespołu prętów `+0,6 β − 3,5 β = −2,9 β`.

#### 6. Awaria ciężka, eksplozja parowa i ponowny start
1. Gdy temperatura paliwa przekracza `1200 °C`, zapala się lampa **PRZEGRZANIE**. Powyżej `1650 °C` (lub ciśnienia powyżej `8,6 MPa`) kanały zaczynają się degradować – zapala się lampa **ROZERWANIE KAN.** (najpierw żółta ostrzegawczo przy ≥ 50% uszkodzenia, potem czerwona po pęknięciu kanału).
2. Rozerwanie kanału sygnalizowane jest hukiem, sykiem uciekającej pary i oznaczeniem na schemacie; nie da się go „naprawić” suwakami. Każde kolejne rozerwanie obniża ciśnienie i zdolność odbioru ciepła, a jednocześnie daje wybłysk parowy.
3. Jednoczesne spełnienie warunków `T paliwa ≥ 1800 °C`, `P ≥ 3500 MW` oraz kontaktu z wodą (`≥ 1` rozerwany kanał lub `void ≥ 0,22`) uruchamia narastanie paska/baneru **zagrożenia eksplozją parową** (lampa **EKSPLOZJA PAROWA**). Dopóki pasek nie osiągnie 100%, rezygnacja z warunków kryzysu (np. udane `AZ-5` obniżające moc) powoduje zanikanie zagrożenia.
4. Po eksplozji parowej rdzeń jest trwale zniszczony: zapala się baner `KATASTROFA: EKSPLOZJA PAROWA`, moc opada w ciągu kilkunastu sekund do kilku MW (ciepło rozpadu), ciśnienie spada do atmosferycznego, dźwięk alarmu krytycznego i syku pary stopniowo milknie. **Jedynym wyjściem jest przeładowanie strony (`F5`).**

### Gotowe scenariusze do wypróbowania

| Scenariusz | Co zrobić | Co powinieneś zaobserwować |
| :--- | :--- | :--- |
| **A. Niesymetryczne pręty i praca grupami** | Naciśnij `1`, ustaw suwak grupy G1 na `80%` wysunięcia (pozostałe grupy zostaw na `45–50%`). | G1 wysuwa się z prędkością `5%/s`; pozostałe grupy nie zmieniają celu. Moc chwilowo wzrasta, po czym stabilizuje się dzięki efektowi Dopplera przy sprawnych pompach. |
| **B. Kawitacja i ratunek zaworem WW** | Ustaw zawór WW na `0%` i obserwuj odczyty oraz lampy. Gdy zapali się **WODA ZASIL.** (~10,5 s), otwórz zawór WW na `80%` (przed wyłącznikami). | Lampa poziomu zapala się przed kawitacją (~12,1 s przy dalszym zamknięciu). Szybkie otwarcie zaworu WW zapobiega kaskadzie wyłączników, która przytrzymaniu zaworu na `0%` rozpoczęłaby się ok. 24 s. |
| **C. Kaskada wyłączników i odbudowa obiegu** | Ustaw zawór WW na `0%` i nie interweniuj aż do wyłączenia wszystkich lub większości pomp. Potem otwórz zawór WW na `100%`, odczekaj na zanik kawitacji (NPSH > `4 °C`) i dla każdej wyłączonej pompy wykonaj **RESET ZABEZPIECZENIA** → **START POMPY MCP**. | Pompy wyłączają się kaskadowo (nie jednocześnie), przepływ spada do okolic cyrkulacji naturalnej. Próba kliknięcia RESET przed ustąpieniem kawitacji jest niemożliwa (przycisk `disabled`). Po poprawnym resecie i starcie każda pompa przechodzi przez `ROZRUCH` do `PRACA`, a przepływ wraca do ok. `45 000 m³/h`. |
| **D. Wypieracze grafitowe przy AZ-5** | Wysuń wszystkie pręty do ok. `98%` (uwaga: moc szybko rośnie – wykonaj próbę dynamicznie lub po wcześniejszym chwilowym obniżeniu mocy), otwórz klapkę klawiszem `A` i natychmiast naciśnij `Spacja`. | Pomimo wyzwolenia `AZ-5` wkład prętów na początku rośnie (grafit +0,6 β osiągany po ~2 s, wchodzenie boru dopiero od ~3 s), więc moc nadal chwilowo narasta przed zadziałaniem absorbera. Suwak `input-rods` i `lbl-rods` zsynchronizowane schodzą do `0%`. |
| **E. Wyścig z eksplozją parową** | Wysuń wszystkie pręty do `100%` i obserwuj moc i reaktywność. Spróbuj ratować reaktor przez `A` + `Spacja` za pierwszym razem ok. **3–4 s** po wysunięciu, a przy kolejnym uruchomieniu (`F5`) dopiero po ok. **10 s**. | Przy pełnym wysuwaniu od `50%` krytyczność natychmiastowa (`ρ > 1 β`) pojawia się ok. `4,5 s`, a moc przekracza `4800 MW` ok. `5 s`. Wczesne `AZ-5` (do ok. 7 s od startu manewru) potrafi zdusić wzrost i rozproszyć zagrożenie eksplozją. Późne `AZ-5` (przy wysokim postępie zagrożenia i licznych rozerwaniach) już nie zatrzyma eksplozji parowej. |
| **F. Pełna katastrofa** | Wysuń pręty na `100%` (ewentualnie dodatkowo przykręć zawór WW lub zatrzymaj część pomp) i **nie** używaj `AZ-5`. | Moc przekracza nominalną (`3200 MW`), temperatura paliwa szybko rośnie (skala na Canvasie i lampa `PRZEGRZANIE`), po ~12 s następują pierwsze rozerwania kanałów z hukiem i sykiem pary, a następnie (ok. 25–30 s) eksplozja parowa. Moc opada do kilku MW, ciśnienie do `0,1 MPa`, a baner katastrofy pozostaje do przeładowania strony. |

---

## Architektura

Separacja logiki od widoku (SoC): moduły w `js/physics/` wykonują wyłącznie czystą matematykę w kroku czasowym `dt` (w sekundach) i **nie odwołują się** do `document`, `window` ani kontekstu Canvas. Warstwa `js/ui/` odpowiada za wizualizację 2D, telemetrię i syntezę dźwięku, a `js/main.js` łączy te moduły i prowadzi pętlę symulacji (`requestAnimationFrame`).

Kolejność pojedynczego kroku fizyki (`updatePhysics(dt)` w `js/main.js`):
1. `ControlRods.update(step)` – ruch grup prętów (priorytet `AZ-5`),
2. `CoolingLoop.update(step, thermalPowerMW)` – zawór WW, poziom separatorów, moc i wyłączniki pomp, przepływ, wrzenie (`voidFraction`), temperatura i ciśnienie,
3. `EmergencySystem.update(step, reactorCore, coolingLoop)` – zapas NPSH i kawitacja pomp, uszkodzenia i rozerwania kanałów, zagrożenie i eksplozja parowa (oraz przekazanie ułamka rozerwań i flagi destrukcji do `CoolingLoop`),
4. `ReactorCore.update(step, externalReactivityBeta, maxHeatRemovalMW)` – kinetyka neutronowa, ksenon i bilans cieplny paliwa, gdzie `externalReactivityBeta` to suma reaktywności prętów, reaktywności parowej i modyfikatora zniszczenia rdzenia.

```text
rmbk_simulator/
├── index.html                  # Pulpit BŚU-4 i punkt wejścia (ES Module)
├── README.md                   # Opis projektu, uruchomienie, fizyka i sterowanie
├── AGENTS.md                   # Wytyczne dla asystentów AI
├── EVALUATION.md               # Status funkcjonalności i wyniki testów
├── TRACK.md                    # Historia i postęp prac
├── css/
│   ├── main.css                # Układ konsoli, telemetria i lampy alarmowe
│   └── controls.css            # Suwaki, szyny grup prętów / pomp MCP i klapka AZ-5
└── js/
    ├── config.js               # Stałe fizyczne i konfiguracyjne (UPPER_SNAKE_CASE)
    ├── main.js                 # Pętla symulacji, handlery pulpitu, klawiatura, klik w Canvas
    ├── physics/
    │   ├── math_utils.js       # clamp(), finiteOr() – zabezpieczenia numeryczne
    │   ├── reactor_core.js     # ReactorCore: kinetyka, Xe-135/I-135, Doppler
    │   ├── cooling_loop.js     # CoolingLoop: pompy MCP (indywidualnie), zawór WW, poziom, wrzenie
    │   ├── control_rods.js     # ControlRods: 7 grup prętów, grafitowe wypieracze, AZ-5
    │   └── emergency_system.js # EmergencySystem: kawitacja (NPSH), rozerwania kanałów, eksplozja parowa
    ├── scenarios/
    │   └── chernobyl_1986.js # Stan początkowy i komunikaty scenariusza 26.04.1986
    └── ui/
        ├── canvas_renderer.js  # CanvasRenderer: rdzeń 2D, obieg chłodzenia, chmura pary, wybór kliknięciem
        ├── telemetry.js        # Telemetry: wskaźniki, 8 lamp alarmowych, szyny i odczyty pulpitu
        └── audio_engine.js     # AudioEngine: proceduralny dźwięk w Web Audio API
```

---

## Założenia fizyczne modelu

1. **Dodatni współczynnik przestrzeni parowej** (`CoolingLoop`): stosunek mocy cieplnej do maksymalnego odbioru ciepła (`boilingRatio = P / Q_max`) powyżej progu `VOID_ONSET_RATIO = 0,85` powoduje wrzenie i narastanie udziału pary `voidFraction` (stała czasowa `4 s`, maksimum `0,3`). Udział pary wnosi dodatnią reaktywność `void * POSITIVE_VOID_COEFFICIENT_BETA` (`+4,0 β` na jednostkę void, tj. do `+1,2 β` przy pełnej przestrzeni parowej). Spadek przepływu pomp, niski poziom wody w separatorach lub rozerwanie kanałów zmniejszają odbiór ciepła `Q_max`, wzmacniając to sprzężenie zwrotne.
2. **Grafitowe końcówki (wypieracze)** (`ControlRods`): każda z 7 niezależnych grup prętów (G1–G7) ma na dolnym końcu wypieracz grafitowy oraz absorber z węgliku boru, rozdzielone szczeliną wodną. Wsuwanie z pozycji całkowicie wyciągniętej najpierw wypiera wodę z kanału (skok do **+0,6 β** w ciągu pierwszych 12% skoku), a dopiero po pokonaniu szczeliny wodnej (5%) do strefy aktywnej wchodzi węglik boru (**−3,5 β**). Reaktywność całego zespołu jest średnią z 7 grup. Pręty poruszają się z prędkością `5%/s` (`ROD_SPEED_PERCENT_PER_S`), także podczas `AZ-5` (pełny skok z 100% wysunięcia do 0% trwa ok. 20 s).
   * **Priorytet AZ-5:** po wyzwoleniu `AZ-5` (`az5Triggered = true`) wszystkie grupy mają cel `0%` wysunięcia, a metody `setTargetWithdrawal` i `setGroupTargetWithdrawal` są zablokowane. Suwak główny `input-rods` i suwak grupy `input-group-rods` zostają wyłączone, a `input-rods` oraz `lbl-rods` pokazują **faktyczne** średnie wysunięcie prętów aż do `0%`.
   * **Realne okno interwencji:** przy stanie początkowym `ρ₀ ≈ +0,004 β` (blisko krytyczności, zatrucie Xe-135 równe `0,661` równowagi mocy nominalnej) szybkie wysunięcie prętów do `100%` i/lub odcięcie pomp uruchamia lawinowe sprzężenie parowe. Przy pełnym wysunięciu od `50%` krytyczność natychmiastowa (`ρ > 1 β`) występuje po ok. `4,5 s`, a limit mocy `4800 MW` po ok. `5 s`. `AZ-5` wciśnięte do ok. **7 s** od startu manewru potrafi jeszcze zdusić wzrost mocy i zapobiec eksplozji parowej (przed pierwszymi rozerwaniami – do ok. 4 s; później, przy już narastającym zagrożeniu eksplozji i wielu rozerwanych kanałach, nawet `AZ-5` może nie zatrzymać eksplozji). Przy `AZ-5` z pozycji bliskiej 100% wysunięcia początkowy skok wypieraczy (+0,6 β po ~2 s) dodatkowo opóźnia wygaszenie przez bor. Wysokie, niesymetryczne wysunięcie grup (np. G1 = 80%, reszta 45%) przy sprawnych pompach pozostaje stabilne dzięki efektowi Dopplera.
3. **Zatrucie ksenonowe Xe-135 / I-135** (`ReactorCore`): równania różniczkowe z normalizacją stężeń do stanu równowagi przy mocy nominalnej (`I = 1`, `Xe = 1` dla `p = 1`):
   - `dI/dt = λ_I · p − λ_I · I`
   - `dXe/dt = γ_Xe · p + λ_I · I − (λ_Xe + σ_Xe · φ(p)) · Xe`

   Stałe: `T½(I-135) ≈ 6,57 h`, `T½(Xe-135) ≈ 9,14 h`, wypalanie neutronowe `σ_Xe·φ` zależy od mocy. Pełne zatrucie wnosi `−2,8 β`. Z powodu długich stałych czasowych ksenonu moc po manewrze prętami wraca do równowagi z wyraźnym opóźnieniem (np. po głębokim wsunięciu i ponownym wysunięciu do 50% moc po 60 s może nadal wynosić ok. 1870 MW zamiast 3200 MW).
4. **Kinetyka neutronowa i efekt Dopplera** (`ReactorCore`): uproszczona kinetyka punktowa z jedną grupą neutronów opóźnionych, `dP/dt = P · λ · ρ_β / (1 − ρ_β)` dla `ρ_β < 1` (`λ = 0,08 1/s`), z ograniczeniem tempa przy krytyczności natychmiastowej (`MAX_POWER_GROWTH_RATE_PER_S = 0,8 /s`) oraz tempa zaniku (`MAX_POWER_DECAY_RATE_PER_S = 0,5 /s`). Wzrost temperatury paliwa daje ujemny wkład reaktywności (`DOPPLER_COEFFICIENT_BETA_PER_C = -0,00015 β/°C` względem `700 °C`).
5. **Indywidualne pompy główne obiegowe MCP 1–8** (`CoolingLoop`):
   * Każda pompa ma własny cel mocy (`targetPowerPercent`, 0–100%), moc chwilową (`powerPercent`) i flagę wyłącznika (`tripped`). Moc chwilowa zmienia się z ograniczoną szybkością `25%/s` (`PUMP_POWER_RAMP_PERCENT_PER_S`) – widać fazę `ROZRUCH` i `WYBIEG`.
   * Przepływ wymuszony to suma wydatków sprawnych pomp (każda przy 100% daje `45000 / 8 = 5625 m³/h`), pomniejszony o utratę wydatku od kawitacji (do `65%` przy pełnej kawitacji, `CAVITATION_FLOW_LOSS_FACTOR`). Rzeczywisty przepływ w obiegu wynosi co najmniej `1500 m³/h` z cyrkulacji naturalnej (`MIN_NATURAL_CIRCULATION_FLOW_M3H`).
   * Zadziałanie wyłącznika (`tripPump`) ustawia `tripped = true` i cel mocy `0%` (pompa wybiega z rampą `25%/s`). Przycisk zbiorczy **MOC WSZYSTKICH POMP (MCP)** ustawia cel wszystkim pompom, ale nie kasuje stanu wyłącznika (`tripped`) i nie uruchamia pomp wyłączonych zabezpieczeniem.
6. **Zawór wody zasilającej i poziom w separatorach** (`CoolingLoop`):
   * Zawór WW ma zadaną i rzeczywistą pozycję (`0–100%`), przestawianą z szybkością `20%/s` (`FEEDWATER_VALVE_SPEED_PERCENT_PER_S`). Przy `100%` otwarcia przepływ wody zasilającej wynosi `40 000 m³/h` (`MAX_FEEDWATER_FLOW_M3H`). Odpływ pary z separatorów rośnie proporcjonalnie do mocy cieplnej (`P / 3200 MW * 40 000 m³/h`).
   * Poziom wody w separatorach wynika z bilansu masy z proporcjonalnym korektorem regulatora poziomu (ARP): `dodatkowy_przepływ = 150 m³/h · (50% − poziom)` (`FEEDWATER_LEVEL_REGAIN_M3H_PER_PERCENT`, `SEPARATOR_LEVEL_INITIAL_PERCENT = 50%`). Korektor eliminuje dryf integratora w równowadze i pozwala operatorowi świadomie zmieniać poziom zaworem WW. Maksymalna szybkość zmiany poziomu przy pełnym niedoborze wynosi `6%/s` (`SEPARATOR_LEVEL_RATE_PERCENT_PER_S`).
   * Poniżej `25%` poziomu (`FEEDWATER_NORMAL_LEVEL_PERCENT`) zdolność odbioru ciepła spada liniowo z `100%` do `30%` (`FEEDWATER_MIN_LEVEL_HEAT_FACTOR`) przy poziomie `0%`. Poziom poniżej `25%` zapala lampę **WODA ZASIL.**
   * Większe otwarcie zaworu WW zwiększa dopływ zimnej wody (`280 °C`) i obniża temperaturę chłodziwa na wlocie o `0,3 °C` na każdy 1% otwarcia powyżej `50%` (i odwrotnie przy zamykaniu).
7. **Kawitacja pomp MCP i zapas NPSH** (`EmergencySystem`):
   * Model liczy zapas przed kawitacją (`npshMarginC`, wyświetlany na pulpicie jako `Zapas przed kawitacją: ... °C`):
     `NPSH = podchłodzenie − kara_ciśnieniowa − kara_poziomu`, gdzie:
     - podchłodzenie bazowe wynosi `18 °C` (`CAVITATION_SUBCOOLING_BASE_C`) z ograniczonym wpływem chwilowego stosunku dopływu WW do odpływu pary (`(Q_WW/Q_pary − 1) * 3 °C`, wynik ograniczony do `0–35 °C`), ponieważ zapas wody w bębnach separatorów buforuje krótkotrwałe zmiany,
     - spadek ciśnienia pary poniżej `6,8 MPa` odbiera `5 °C` zapasu na każdy `1 MPa` (`CAVITATION_PRESSURE_PENALTY_C_PER_MPA`),
     - spadek poziomu wody poniżej `40%` odbiera `0,6 °C` zapasu na każdy `1%` (`CAVITATION_LEVEL_PENALTY_C_PER_PERCENT`, słup wody nad wlotem pomp).
   * Kawitacja rozwija się (stała czasowa `1,5 s`), gdy jednocześnie: `NPSH < 4 °C`, pompa nie jest wyłączona (`!tripped`) i jej chwilowa moc wynosi co najmniej `25%` (`CAVITATION_MIN_PUMP_POWER_PERCENT` – przy zatrzymanej pompie brak zjawiska tłuczenia wirnika). Poziom kawitacji `≥ 0,2` (`CAVITATION_ACTIVE_THRESHOLD`) uznajemy za aktywną: zapala się lampa **KAWITACJA MCP**, status pompy ostrzega o spadku wydatku, słychać charakterystyczny szum.
   * **Sygnalizacja wyprzedzająca i kaskada wyłączników:** lampa niskiego poziomu **WODA ZASIL.** (`< 25%`) zapala się przed kawitacją. Przykładowo po zamknięciu zaworu WW z `50%` na `0%` lampa poziomu zapala się po ok. **10,5 s**, aktywna kawitacja zaczyna się ok. **12,1 s**, a pierwszy wyłącznik pompy zadziała ok. **24,2 s**. Kolejne pompy wyłączają się kaskadowo, a nie jednocześnie: czas do wyłącznika wynosi `14 s * PUMP_CAVITATION_TRIP_STAGGER[i]` (współczynniki od `0,89` do `1,21`, czyli ok. `12,5–16,9 s` ciągłej kawitacji dla danej pompy; licznik przy ustąpieniu kawitacji zwalnia dwa razy wolniej, niż narastał).
   * **Dwuetapowy powrót pompy do pracy po wyłączniku** (celowo odtworzony schemat zabezpieczeń):
     1. Przywróć warunki pracy bez kawitacji (otwórz zawór WW, podnieś poziom separatora powyżej ~40%, zmniejsz moc pompy poniżej 25% lub poczekaj na wyrównanie warunków). Przycisk **RESET ZABEZPIECZENIA** jest zablokowany (`disabled`), dopóki kawitacja na tej pompie nie spadnie poniżej `0,2`. Próba resetu w trakcie kawitacji kończy się niepowodzeniem (cichy sygnał dźwiękowy).
     2. Po skutecznym **RESET ZABEZPIECZENIA** flaga `tripped` znika, ale pompa pozostaje zatrzymana z celem `0%` (stan `POMPA ZATRZYMANA`).
     3. Dopiero naciśnięcie **START POMPY MCP** (ustawia cel `100%`) lub podniesienie suwaka mocy wybranej pompy powoduje rozruch z rampą `25%/s`.
8. **Rozerwanie kanałów paliwowych** (`EmergencySystem`, 8 modelowanych kanałów):
   * Uszkodzenie rury ciśnieniowej kumuluje się proporcjonalnie do przekroczeń: temperatury paliwa powyżej `1650 °C` (`0,03 /s` na każde `100 °C` ponad próg) oraz ciśnienia pary powyżej `8,6 MPa` (`0,06 /s` na każdy `1 MPa` ponad próg). Składowe się sumują.
   * Kanały mają zróżnicowaną wytrzymałość (`CHANNEL_DAMAGE_STAGGER` od `0,9` do `1,32`), więc pękają progresywnie, a nie wszystkie naraz. Lamp **ROZERWANIE KAN.** zapala się na żółto przy uszkodzeniu ≥ 50% progu pierwszego kanału i na czerwono po pierwszym rozerwaniu.
   * Każde rozerwanie jest **nieodwracalne** do końca bieżącej sesji i powoduje: natychmiastowy wybłysk parowy (`+0,035` do udziału pary), stały upust ciśnienia (`−0,4 MPa` na rozerwany kanał), utratę odbioru ciepła (do `75%` przy wszystkich 8 kanałach), widoczną na schemacie chmurę pary oraz syk pary w dźwięku (słabnący wraz ze spadkiem ciśnienia).
9. **Eksplozja parowa i trwała destrukcja rdzenia** (`EmergencySystem`):
   * Zagrożenie eksplozją narasta (`0,3 /s`, czyli ok. `3,3 s` od zera do pełnego zagrożenia), gdy **jednocześnie** zachodzą trzy warunki:
     - temperatura paliwa `≥ 1800 °C`,
     - moc cieplna `≥ 3500 MW`,
     - kontakt paliwa z wodą: co najmniej `1` rozerwany kanał **lub** udział pary `void ≥ 0,22`.
   * Gdy którykolwiek warunek przestanie być spełniony (np. skuteczne `AZ-5`), zagrożenie zanika z szybkością `0,2 /s`. Pasek zagrożenia eksplozją i lampa **EKSPLOZJA PAROWA** (czerwona powyżej 5% zagrożenia) oraz baner na Canvasie pozwalają ocenić pozostały czas reakcji.
   * Osiągnięcie `100%` zagrożenia wywołuje **nieodwracalną eksplozję parową**: wszystkie 8 kanałów ulega rozerwaniu, geometria rdzenia zostaje zniszczona (`coreDestroyed = true`, wkład reaktywności `−15 β`), paliwo miesza się z wodą, a moc reakcji łańcuchowej gaśnie wykładniczo ze stałą czasową `1,4 s` (`REACTOR_DESTROYED_POWER_DECAY_TIME_S`) do poziomu ciepła rozpadu (`5 MW` początkowo, powoli zanikającego ze stałą `300 s`). Dodatkowo wygaszane jest dodatkowe ciepło przez ujemny wkład `-15 β` w kinetyce.
   * Po eksplozji `voidFraction` dąży do `0` (rozhermetyzowany rdzeń traci parę), ciśnienie wentyluje się do atmosferycznego `0,1 MPa` ze stałą czasową `5 s`, a paliwo stygnie w stronę `450 °C`. W ciągu ~20 s od eksplozji moc spada do kilku MW. Kawitacja pomp w zniszczonym obiegu ustaje. Baner `KATASTROFA: EKSPLOZJA PAROWA` pozostaje do końca sesji (powrót do stanu początkowego wymaga przeładowania strony).
10. **Stabilność numeryczna**: krok czasowy w pętli głównej i w każdym module fizycznym ograniczony do `Math.min(dt, 0.1)` (`MAX_FRAME_DT_S`), a wszystkie stany fizyczne przechodzą przez `clamp()` i `finiteOr()` zabezpieczające przed `NaN`, `Infinity` i wartościami ujemnymi (moc, stężenia, przepływ, udział pary, poziom, uszkodzenia).

Wszystkie stałe fizyczne znajdują się w `js/config.js` i używają konwencji `UPPER_SNAKE_CASE`. Wspólne progi alarmowe (`ALARM_FUEL_OVERHEAT_C = 1200 °C`, `ALARM_CRITICAL_REACTIVITY_BETA = 0,9 β`, `ALARM_BOILING_VOID_FRACTION = 0,01`, `ALARM_FEEDWATER_LEVEL_PERCENT = 25%`) są współdzielone przez fizykę, telemetrię i logikę alarmów dźwiękowych.

---

## Pulpit BŚU-4, telemetria i dźwięk

Opis wizualizacji, wskaźników, lamp alarmowych i dźwięku (obsługę kontrolek i klawiszy opisuje sekcja [Instrukcja obsługi i sterowanie](#instrukcja-obsługi-i-sterowanie)).

### Wizualizacja Canvas (`CanvasRenderer`)
* **Przekrój rdzenia:** blok grafitowy, 8 kanałów paliwowych barwionych wg temperatury paliwa (pionowa skala 300–2200 °C po lewej stronie ze wskaźnikiem aktualnej temperatury), kolektory parowo-wodny i wody zasilającej, bąbelki pary w kanałach przy wrzeniu. Rozerwane kanały są wyraźnie oznaczone na schemacie, a przy zniszczeniu rdzenia pojawia się rozbłysk i chmura pary.
* **Wykres historyczny:** osobny pasek Canvas bezpośrednio pod schematem rdzenia, z czytelnymi seriami mocy i reaktywności oraz osią czasu 120 s; nie zachodzi na pompy MCP ani etykiety zaworu.
* **Pręty sterujące:** 7 niezależnych grup (G1–G7) wsuwanych z góry z widocznymi warstwami: stal, węglik boru, szczelina wodna i grafitowy wypieracz na końcu. Wybrana grupa jest wyróżniona na schemacie.
* **Obieg chłodzenia:** rury z animacją przepływu zależną od wydatku chłodziwa, 8 wirników pomp MCP (obracają się z prędkością proporcjonalną do faktycznej mocy danej pompy; wybrana pompa ma wyróżnienie, wyłączona zabezpieczeniem lub kawitująca ma zmieniony stan wizualny), dwa separatory pary z poziomem wody i bąbelkami zależnymi od udziału pary, linia pary do turbogeneratora.
* **Klikanie w schemat:** kliknięcie na pręt (G1–G7) wybiera tę grupę prętów do sterowania indywidualnego; kliknięcie na pompę MCP 1–8 wybiera tę pompę (odpowiedniki `pickControlRod` i `pickPump`).
* **Pasek stanu, baner zagrożenia i stopka:** baner stanu zagrożenia eksplozją parową z procentem narastania (gdy zagrożenie aktywne), czytelne komunikaty w stopce (w tym stan katastrofy) oraz odczyt temperatury paliwa i przepływu.

### Telemetria, lampy i szyny (`Telemetry`)
* **9 kafelków wskaźników z paskami stanu:** moc cieplna (MW), reaktywność netto (β), zatrucie Xe-135 (% równowagi przy mocy nominalnej), przestrzeń parowa (%), temperatura paliwa (°C), temperatura chłodziwa (°C), przepływ wody (m³/h), ciśnienie pary (MPa), wysunięcie prętów (%).
* **8 lamp alarmowych** (aktywne świecą na czerwono `danger` lub żółto `warn`):
  1. `KRYTYCZNOŚĆ` – reaktywność netto `≥ +0,9 β`,
  2. `WRZENIE` – udział pary `> 1%` (`0,01`),
  3. `PRZEGRZANIE` – temperatura paliwa `> 1200 °C`,
  4. `AZ-5` – zadziałał przycisk `AZ-5`,
  5. `KAWITACJA MCP` – aktywna kawitacja co najmniej jednej pompy lub zadziałany wyłącznik (żółta; czerwona przy ≥ 3 wyłączonych pompach),
  6. `ROZERWANIE KAN.` – uszkodzenie kanału ≥ 50% lub rozerwany kanał (żółta / czerwona),
  7. `EKSPLOZJA PAROWA` – zagrożenie eksplozją `> 5%` lub eksplozja (czerwona),
  8. `WODA ZASIL.` – poziom wody w separatorach `< 25%` (czerwona).
* **Lampa głównego stanu reaktora** (priorytet od najcięższych zdarzeń): `KATASTROFA: EKSPLOZJA PAROWA` → `STAN: ZAGROŻENIE EKSPLOZJĄ PAROWĄ` → `STAN: ROZERWANIE KANAŁÓW` → `STAN: PRZEGRZANIE PALIWA` → `STAN: AZ-5 AKTYWNE` → alarmy pośrednie → `STAN: WZROST MOCY` / `STAN: NOMINALNY`.
* **Interaktywne szyny sprzętowe:**
  * **G1–G7** (`rod-group-btn-0..6`): pokazują faktyczne **wsunięcie** w % (pasek i liczba `0–100`), a kliknięcie wybiera grupę (`is-selected`, `aria-pressed`). Uwaga: szyna pokazuje wsunięcie (`insertionPercent`), natomiast suwaki i odczyty w sekcji STEROWANIE pokazują **wysunięcie** (`withdrawal = 100% − wsunięcie`) – tak jak opisano na etykietach pulpitu.
  * **MCP 1–8** (`mcp-btn-0..7`): pokazują faktyczną moc każdej pompy osobno (w tym spadek przy kawitacji i wybieg po wyłączeniu); kliknięcie wybiera pompę (`is-selected`, `is-cavitating`, `is-tripped`).

### Dźwięk proceduralny (`AudioEngine`, Web Audio API)

Cały dźwięk generowany jest proceduralnie bez plików zewnętrznych (oscylatory, filtry `BiquadFilterNode`, bufory szumu białego i brunatnego, kompresor na wyjściu):
* **Praca ciągła:** szum i przydźwięk silników pomp MCP skalowane średnią mocą pomp (`120–460 Hz` filtru szumu, przydźwięk sieciowy ~50–66 Hz); kawitacja – modulowany szum „tłuczenia kamieni” przy `cavitation ≥ 0,2`; syk pary uciekającej z rozerwanych kanałów proporcjonalny do liczby rozerwań i ciśnienia.
* **Zdarzenia jednorazowe:** klik przekaźnika przy zmianie suwaka lub wyborze grupy/pompy, dźwięk otwarcia/zamknięcia klapki AZ-5, głośne wyłączenie wyłącznika pompy (`playBreakerTrip`), szum i uderzenie rozerwania kanału (`playRupture`), wielki huk eksplozji parowej z pogłosem (`playExplosion`).
* **Alarmy dźwiękowe w tle:** szybki dwudźwięk alarmu krytycznego (`AZ-5`, krytyczność `≥ 0,9 β`, przegrzanie paliwa, rozerwanie kanału, zagrożenie lub wystąpienie eksplozji parowej) oraz wolniejsze pikanie ostrzegawcze (kawitacja, wyłączony wyłącznik pompy, wrzenie `void > 1%`, niski poziom wody `< 25%`, moc powyżej nominalnej).

---

## Dokumentacja projektu

* `TRACK.md` — aktualny etap, zadania zaimplementowane i planowane, archiwum decyzji.
* `EVALUATION.md` — tabela statusów (`działa` / `częściowo działa` / `niezweryfikowane`) i raport z testów.
* `assets/branding/` — lokalne materiały logotypowe autora projektu, Piotra Polaka.
* `AGENTS.md` — zasady pracy, polski język interfejsu i dokumentacji, konwencje nazewnictwa.

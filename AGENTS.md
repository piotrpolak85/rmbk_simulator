# AGENTS.md — Wytyczne dla asystentów AI

Ten plik definiuje zasady pracy, standardy kodu oraz architekturę dokumentacji w projekcie **Symulator Reaktora RBMK-1000 (Blok 4)**. Każda sesja AI musi rozpocząć się od zapoznania się z poniższymi regułami.

---

## 1. Źródło prawdy i zarządzanie dokumentacją

Stan projektu jest rozdzielony na trzy główne pliki. Zawsze weryfikuj je przed rozpoczęciem pracy i aktualizuj po wprowadzeniu zmian:

* **`README.md` (Opis projektu):** Zawiera architekturę symulacji, instrukcję uruchomienia lokalnego serwera (wymagane ze względu na ES Modules), założenia fizyczne modelu RBMK oraz sterowanie.
* **`EVALUATION.md` (Status i testy):** Zawiera wyniki testów balansu fizycznego, renderowania oraz precyzyjny status każdej funkcjonalności.
  * **Wymagane statusy:** Każda funkcja musi być oznaczona dokładnie jednym z poniższych tagów:
    * `działa` – przetestowane w przeglądarce, fizyka i UI zachowują się zgodnie z założeniami.
    * `częściowo działa` – posiada znane ograniczenia, błędy numeryczne lub braki w UI (wymaga krótkiego opisu problemu).
    * `niezweryfikowane` – kod został napisany lub zmodyfikowany, ale nie przeszedł jeszcze weryfikacji w symulacji.
* **`TRACK.md` (Historia i postęp prac):** Chronologiczny zapis podjętych kroków, decyzji projektowych oraz zmian w stałych fizycznych.
  * **Aktualny stan:** Na samej górze pliku musi znajdować się sekcja `## Aktualny stan` podsumowująca bieżący etap (np. Tydzień 1: Silnik fizyczny).
  * **Oznaczanie zmian:** Wyraźnie oddzielaj zadania **zaimplementowane** od **planowanych**.
  * **Zasada nieusuwania historii:** Starych lub zdezaktualizowanych stwierdzeń nie usuwaj – oznaczaj je wyraźnie jako `[HISTORYCZNE]` (np. przekreśleniem i odpowiednim tagiem), aby zachować kontekst podjętych wcześniej decyzji (np. zmiany wzorów na zatrucie ksenonowe).

---

## 2. Standardy językowe

* **Język polski (obowiązkowy):**
  * Cały interfejs użytkownika (komunikaty pulpitu BŚU-4, etykiety wskaźników, alarmy, komunikaty scenariusza z 26 kwietnia 1986).
  * Dokumentacja projektowa (`README.md`, `EVALUATION.md`, `TRACK.md`, JSDoc).
  * Komentarze w kodzie źródłowym (szczególnie wyjaśnienia wzorów fizycznych).
* **Język angielski (dopuszczalny):**
  * Wiadomości commitów (zgodne z *Conventional Commits*, np. `feat: add xenon-135 poisoning calculation`).
  * Nazwy techniczne w kodzie (klasy, funkcje, zmienne, pliki, stałe).

---

## 3. Konwencje nazewnictwa i architektura (Code Style)

Projekt wykorzystuje czysty HTML5, CSS3 oraz Vanilla JavaScript (ES6 Modules) bez zewnętrznych frameworków. Stosuj poniższe reguły we wszystkich tworzonych i edytowanych plikach:

* **Nazwy plików i katalogów:** `snake_case`
  * Przykład struktury:
    ```text
    rbmk_simulator/
    ├── index.html
    ├── css/
    │   ├── main.css
    │   └── controls.css
    └── js/
        ├── main.js
        ├── config.js
        ├── physics/
        │   ├── reactor_core.js
        │   ├── cooling_loop.js
        │   └── control_rods.js
        ├── ui/
        │   ├── canvas_renderer.js
        │   ├── telemetry.js
        │   └── audio_engine.js
        └── scenarios/
            └── chernobyl_1986.js
    ```
* **Klasy:** `PascalCase` (np. `ReactorCore`, `CoolingLoop`, `CanvasRenderer`).
* **Funkcje, metody oraz zmienne:** `camelCase` (np. `calculateReactivity()`, `updateXenonLevel()`, `voidCoefficient`, `rodInsertionDepth`).
* **Stałe fizyczne i konfiguracyjne (w `config.js`):** `UPPER_SNAKE_CASE` (np. `MAX_THERMAL_POWER_MW`, `AZ5_INSERTION_SPEED`, `GRAPHITE_TIP_LENGTH`).

---

## 4. Specyficzne wytyczne domenowe (Fizyka RBMK i Canvas)

Podczas generowania lub modyfikacji kodu asystent AI musi przestrzegać następujących zasad architektonicznych:

1. **Separacja logiki od widoku (SoC):** Pliki w katalogu `js/physics/` **nie mogą** odwoływać się do obiektów DOM (`document`, `window`) ani kontekstu Canvas (`ctx`). Obliczenia muszą być czysto matematyczne i oparte na kroku czasowym `dt` (w sekundach).
2. **Stabilność numeryczna:** Wszystkie równania różniczkowe (zmiany mocy, temperatury, stężenia \(^{135}\text{Xe}\) i \(^{135}\text{I}\)) muszą być odporne na skoki klatek (używaj `Math.min(dt, 0.1)` w głównej pętli) oraz zabezpieczone przed wartościami `NaN` lub ujemnymi tam, gdzie jest to fizycznie niemożliwe (np. moc cieplna, przepływ wody).
3. **Kluczowe mechaniki RBMK-1000:**
   * Model musi uwzględniać **dodatni współczynnik przestrzeni parowych** (*positive void coefficient*).
   * Model prętów sterujących (`control_rods.js`) musi odwzorowywać **grafitowe końcówki (wypieracze)** – wsuwanie w pełni wyciągniętych prętów (np. po wciśnięciu `AZ-5`) musi początkowo wypierać wodę z dolnej części kanału i lokalnie zwiększać reaktywność przed dotarciem węgliku boru.
4. **Brak zewnętrznych zależności bez zgody:** Dźwięk generujemy proceduralnie przez `Web Audio API` (`audio_engine.js`), a grafikę rysujemy na `<canvas>` (`canvas_renderer.js`).

---

## 5. Cykl pracy agenta AI (Workflow)

1. **Analiza przed kodowaniem:** Przeczytaj `TRACK.md` (sekcja `## Aktualny stan`) oraz `EVALUATION.md`, aby poznać bieżący tydzień prac i nie zepsuć modułów o statusie `działa`.
2. **Implementacja:** Pisz modularny kod zgodny z sekcją 2, 3 i 4. Jeśli dodajesz nową stałą fizyczną, umieść ją w `js/config.js`.
3. **Aktualizacja dokumentacji po zadaniu:**
   * Zmień status zmodyfikowanych modułów w `EVALUATION.md` na `niezweryfikowane` (lub `działa`, jeśli weryfikacja została potwierdzona przez użytkownika).
   * Dopisz wykonany krok do `TRACK.md` w sekcji `## Zadania zaimplementowane` i zaktualizuj `## Aktualny stan` na górze pliku.
   * Zaktualizuj `README.md`, jeśli dodano nowe skróty klawiszowe, elementy sterowania na pulpicie lub zmieniono strukturę plików.

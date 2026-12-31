// Stałe fizyczne i konfiguracyjne modelu RBMK-1000 (Blok 4)
// Wszystkie wartości w jednostkach: MW, °C, MPa, m³/h, s, β (dolarów reaktywności).

// === Parametry główne bloku i stabilność numeryczna ===
export const MAX_THERMAL_POWER_MW = 3200;          // Nominalna moc cieplna RBMK-1000
export const INITIAL_THERMAL_POWER_MW = 1600;      // Moc cieplna na starcie trybu swobodnego
export const OVERPOWER_FACTOR = 1.5;               // Górne ograniczenie mocy w modelu (przekroczenie nominalnej)
export const MAX_FRAME_DT_S = 0.1;                 // Maksymalny krok czasowy chroniący przed skokami klatek

// === Pręty sterujące i grafitowe wypieracze ===
export const ROD_GROUP_COUNT = 7;                          // Liczba modelowanych grup prętów
export const INITIAL_ROD_WITHDRAWAL_PERCENT = 50;          // Początkowe wysunięcie prętów (%)
export const ROD_SPEED_PERCENT_PER_S = 5;                  // Prędkość wsuwania: pełny skok w ok. 20 s
export const GRAPHITE_TIP_LENGTH_PERCENT = 12;             // Długość grafitowego wypieracza (% kanału)
export const WATER_GAP_LENGTH_PERCENT = 5;                 // Szczelina wodna między wypieraczem a węglikiem boru
export const GRAPHITE_DISPLACEMENT_REACTIVITY_BETA = 0.6;  // Maks. dodatni skok od wypierania wody przez grafit
export const BORON_REACTIVITY_WORTH_BETA = -3.5;           // Całkowita reaktywność węgliku boru (β)
export const CORE_EXCESS_REACTIVITY_BETA = 2.65;           // Nadmiar reaktywności rdzenia bez prętów i xenonu (β)

// === Kinetyka neutronowa (uproszczona, jedna grupa neutronów opóźnionych) ===
export const DELAYED_NEUTRON_DECAY_S = 0.08;        // Stała rozpadu prekursorów λ (1/s)
export const MAX_POWER_GROWTH_RATE_PER_S = 0.8;     // Ograniczenie tempa wzrostu mocy przy ρ → β (prompt critical)
export const MAX_POWER_DECAY_RATE_PER_S = 0.5;     // Ograniczenie tempa zaniku mocy (1/s)
export const REACTIVITY_SINGULARITY_EPSILON = 0.01; // Próg przejścia w stan szybkiej krytyczności

// === Zatrucie Xe-135 i jod I-135 ===
// Stężenia znormalizowane tak, aby przy mocy nominalnej (p = 1) stan równowagi wynosił I = 1, Xe = 1.
export const LAMBDA_IODINE_135_S = 2.9e-5;         // Stała rozpadu I-135 (T½ ≈ 6,57 h)
export const LAMBDA_XENON_135_S = 2.1e-5;          // Stała rozpadu Xe-135 (T½ ≈ 9,14 h)
export const XENON_DIRECT_YIELD = 1.2e-5;          // Bezpośrednia wydajność Xe-135 z rozszczepienia (po normalizacji)
export const XENON_BURNUP_RATE_S = 2.0e-5;         // Wypalanie Xe-135 przez strumień neutronów przy p = 1
export const INITIAL_IODINE_CONCENTRATION = 0.5;   // Równowaga I-135 przy połowie mocy nominalnej
export const INITIAL_XENON_CONCENTRATION = 0.661;  // Równowaga Xe-135 przy połowie mocy nominalnej
export const XENON_REACTIVITY_WORTH_BETA = -2.8;   // Ujemna reaktywność przy pełnym zatruciu Xe = 1 (β)
export const MAX_POISON_CONCENTRATION = 10;        // Bezpieczne górne ograniczenie stężeń izotopów

// === Sprzężenie temperaturowe (efekt Dopplera w paliwie) ===
export const REFERENCE_FUEL_TEMP_C = 700;                  // Temperatura odniesienia dla efektu Dopplera
export const BASE_FUEL_TEMP_C = 450;                       // Temperatura paliwa przy zerowej mocy
export const FUEL_HEATUP_AT_NOMINAL_POWER_C = 550;         // Wzrost temperatury przy mocy nominalnej
export const FUEL_OVERHEAT_C_PER_MW = 0.15;                // Dodatkowy wzrost przy niedoborze odbioru ciepła
export const FUEL_TIME_CONSTANT_S = 8;                     // Bezwładność cieplna paliwa (s)
export const MAX_FUEL_TEMP_C = 2800;                       // Górne ograniczenie temperatury paliwa
export const DOPPLER_COEFFICIENT_BETA_PER_C = -0.00015;    // Ujemny współczynnik temperaturowy (β/°C)

// === Obieg chłodzenia i dodatni współczynnik przestrzeni parowej ===
export const INITIAL_PUMP_POWER_PERCENT = 100;             // Moc głównych pomp obiegowych (MCP)
export const MCP_DISPLAY_COUNT = 8;                        // Liczba pomp MCP w bloku (wyświetlanych na pulpicie)
export const MAX_COOLANT_FLOW_M3H = 45000;                 // Przepływ chłodziwa przy 100% mocy pomp
export const MIN_NATURAL_CIRCULATION_FLOW_M3H = 1500;      // Minimalny przepływ z cyrkulacji naturalnej
export const MAX_HEAT_REMOVAL_MW = MAX_THERMAL_POWER_MW;   // Zdolność odbioru ciepła przy pełnym przepływie
export const VOID_ONSET_RATIO = 0.85;                      // Stosunek mocy do odbioru, od którego zaczyna się wrzenie
export const VOID_FEEDBACK_GAIN = 0.5;                     // Nachylenie przyrostu udziału pary
export const MAX_VOID_FRACTION = 0.3;                      // Maksymalny udział przestrzeni parowej (0–1)
export const VOID_TIME_CONSTANT_S = 4;                     // Bezwładność narastania pary (s)
export const POSITIVE_VOID_COEFFICIENT_BETA = 4.0;         // Dodatni współczynnik przestrzeni parowej (β na jednostkę void)
export const COOLANT_INLET_TEMP_C = 280;                   // Temperatura wody zasilającej
export const COOLANT_HEATUP_AT_NOMINAL_C = 280;            // Wzrost temperatury chłodziwa przy wrzeniu
export const MAX_COOLANT_TEMP_C = 900;                     // Górne ograniczenie temperatury chłodziwa
export const STEAM_PRESSURE_BASE_MPA = 6.8;                // Ciśnienie w separatorze przy zerowej mocy
export const STEAM_PRESSURE_POWER_GAIN_MPA = 0.3;          // Przyrost ciśnienia od mocy nominalnej
export const STEAM_PRESSURE_VOID_GAIN_MPA = 1.0;           // Przyrost ciśnienia od przestrzeni parowej
export const MIN_STEAM_PRESSURE_MPA = 0.1;                 // Minimalne ciśnienie po dekompresji do otoczenia (MPa)
export const MAX_STEAM_PRESSURE_MPA = 12.5;                // Bezpieczne górne ograniczenie modelowego ciśnienia pary (MPa)
export const STEAM_PRESSURE_OVERPOWER_GAIN_MPA_PER_MW = 0.002; // Przyrost ciśnienia od mocy ponad maksymalny odbiór (MPa/MW)
export const FUEL_CHANNEL_COUNT = 8;                       // Liczba modelowanych kanałów paliwowych na schemacie

// === Wspólne progi alarmowe UI i fizyki (spójność lamp i komunikatów) ===
export const ALARM_FUEL_OVERHEAT_C = 1200;                 // Próg alarmu przegrzania paliwa (°C)
export const ALARM_CRITICAL_REACTIVITY_BETA = 0.9;         // Próg alarmu krytyczności (β)
export const ALARM_BOILING_VOID_FRACTION = 0.01;           // Próg alarmu wrzenia (udział pary 0–1)

// === Indywidualne sterowanie pompami MCP (Tydzień 3) ===
export const PUMP_POWER_RAMP_PERCENT_PER_S = 25;           // Szybkość narastania/zaniku mocy pompy MCP (%/s)
export const CAVITATION_FLOW_LOSS_FACTOR = 0.65;           // Utrata wydatku pompy przy pełnej kawitacji (0–1)

// === Zawory wody zasilającej i poziom w separatorach (Tydzień 3) ===
export const INITIAL_FEEDWATER_VALVE_PERCENT = 50;         // Początkowe otwarcie zaworu wody zasilającej (%)
export const FEEDWATER_VALVE_SPEED_PERCENT_PER_S = 20;     // Prędkość przestawiania zaworu wody zasilającej (%/s)
export const MAX_FEEDWATER_FLOW_M3H = 40000;               // Przepływ wody zasilającej przy otwarciu 100% (m³/h)
export const SEPARATOR_LEVEL_INITIAL_PERCENT = 50;         // Początkowy i odniesieniowy poziom wody w separatorach (%)
export const SEPARATOR_LEVEL_RATE_PERCENT_PER_S = 6;       // Zmiana poziomu przy pełnym niedoborze przepływu (%/s)
export const FEEDWATER_LEVEL_REGAIN_M3H_PER_PERCENT = 150; // Uwzględnienie proporcjonalnego regulatora podtrzymania poziomu (m³/h na 1% odchylenia)
export const FEEDWATER_NORMAL_LEVEL_PERCENT = 25;          // Poziom separatora, poniżej którego spada odbiór ciepła (%)
export const FEEDWATER_MIN_LEVEL_HEAT_FACTOR = 0.3;        // Udział odbioru ciepła przy całkowitym spadku poziomu (0–1)
export const ALARM_FEEDWATER_LEVEL_PERCENT = 25;           // Próg alarmu niskiego poziomu wody w separatorze (%)
export const FEEDWATER_SUBCOOLING_GAIN_C_PER_PERCENT = 0.3;// Wpływ otwarcia zaworu na temperaturę chłodziwa (°C/%)

// === Logika stanów awaryjnych: kawitacja pomp MCP (Tydzień 3) ===
export const CAVITATION_MIN_PUMP_POWER_PERCENT = 25;       // Minimalna moc pompy podatna na kawitację (%)
export const CAVITATION_SUBCOOLING_BASE_C = 18;            // Bazowe podchłodzenie na wlocie pomp przy równowadze (°C)
export const CAVITATION_MAX_SUBCOOLING_C = 35;             // Maksymalne podchłodzenie poprawiające zapas (°C)
export const CAVITATION_FLOW_RATIO_INFLUENCE_C = 3;        // Wpływ chwilowego stosunku dopływu WW do pary (±°C)
export const CAVITATION_REF_PRESSURE_MPA = 6.8;            // Ciśnienie odniesienia zapasu przed kawitacją (MPa)
export const CAVITATION_PRESSURE_PENALTY_C_PER_MPA = 5;    // Utrata zapasu na 1 MPa spadku ciśnienia (°C/MPa)
export const CAVITATION_LEVEL_REF_PERCENT = 40;            // Poziom separatora powyżej którego brak kary (%)
export const CAVITATION_LEVEL_PENALTY_C_PER_PERCENT = 0.6; // Utrata zapasu na 1% spadku poziomu (°C/%)
export const CAVITATION_NPSH_THRESHOLD_C = 4;              // Próg zapasu, poniżej którego występuje kawitacja (°C)
export const CAVITATION_TIME_CONSTANT_S = 1.5;             // Stała czasowa narastania/zanikania kawitacji (s)
export const CAVITATION_ACTIVE_THRESHOLD = 0.2;            // Poziom kawitacji uznawany za aktywną (0–1)
export const CAVITATION_TRIP_TIME_S = 14;                  // Czas kawitacji do zadziałania wyłącznika pompy (s)
// Zróżnicowanie tolerancji zabezpieczeń poszczególnych pomp – wyłączniki działają kaskadowo, nie jednocześnie
export const PUMP_CAVITATION_TRIP_STAGGER = [1.0, 1.12, 0.93, 1.21, 1.04, 0.89, 1.17, 1.07];

// === Logika stanów awaryjnych: rozerwanie kanałów (Tydzień 3) ===
export const CHANNEL_RUPTURE_TEMP_C = 1650;                // Temperatura paliwa degradująca rurę ciśnieniową (°C)
export const CHANNEL_RUPTURE_PRESSURE_MPA = 8.6;           // Ciśnienie pary zwiększające naprężenie kanałów (MPa)
export const CHANNEL_DAMAGE_TEMP_GAIN_PER_S = 0.03;        // Tempo degradacji przy przekroczeniu temp. o 100 °C (1/s)
export const CHANNEL_DAMAGE_PRESSURE_GAIN_PER_S = 0.06;    // Tempo degradacji na 1 MPa ponad próg (1/s)
// Współczynniki wytrzymałości kolejnych kanałów – rozerwanie następuje przy uszkodzeniu 1.0 (progresywne)
export const CHANNEL_DAMAGE_STAGGER = [1.0, 1.14, 0.9, 1.24, 0.96, 1.2, 1.08, 1.32];
export const RUPTURE_PRESSURE_LOSS_PER_CHANNEL_MPA = 0.4;  // Upust ciśnienia przez jeden rozerwany kanał (MPa)
export const RUPTURE_VOID_FLASH_FRACTION = 0.035;          // Wybłysk parowy (przyrost udziału pary) przy rozerwaniu kanału
export const RUPTURE_MAX_HEAT_REMOVAL_LOSS = 0.75;         // Maks. utrata odbioru ciepła przy wszystkich rozerwanych kanałach

// === Logika stanów awaryjnych: eksplozja parowa (Tydzień 3) ===
export const STEAM_EXPLOSION_FUEL_TEMP_C = 1800;           // Minimalna temperatura paliwa dla gwałtownej interakcji z wodą (°C)
export const STEAM_EXPLOSION_POWER_MW = 3500;              // Minimalna moc cieplna gwałtownego uwolnienia energii (MW)
export const STEAM_EXPLOSION_VOID_FRACTION = 0.22;         // Alternatywny próg udziału pary przy braku rozerwań
export const STEAM_EXPLOSION_MIN_RUPTURED_CHANNELS = 1;    // Minimalna liczba rozerwanych kanałów (kontakt paliwa z wodą)
export const STEAM_EXPLOSION_BUILD_RATE_PER_S = 0.3;       // Tempo narastania zagrożenia eksplozją parową (1/s)
export const STEAM_EXPLOSION_DECAY_RATE_PER_S = 0.2;       // Tempo zanikania zagrożenia po zduszeniu mocy (1/s)
export const REACTOR_DESTROYED_REACTIVITY_BETA = -15;      // Wkład reaktywności po zniszczeniu geometrii rdzenia (β)
export const EXPLOSION_PRESSURE_VENT_TIME_S = 5;           // Stała czasowa wentylowania ciśnienia po eksplozji (s)
export const REACTOR_DESTROYED_POWER_DECAY_TIME_S = 1.4;   // Stała czasowa wygaszenia reakcji łańcuchowej po destrukcji (s)
export const REACTOR_DESTROYED_RESIDUAL_POWER_MW = 5;      // Początkowa moc ciepła rozpadu po wygaszeniu reakcji (MW)
export const REACTOR_DESTROYED_RESIDUAL_DECAY_TIME_S = 300;// Stała czasowa powolnego zaniku ciepła rozpadu (s)

// === Scenariusz 26 kwietnia 1986 i balans Tygodnia 4 ===
export const CHERNOBYL_INITIAL_THERMAL_POWER_MW = 720;
export const CHERNOBYL_INITIAL_ROD_WITHDRAWAL_PERCENT = 32;
export const CHERNOBYL_INITIAL_RUNNING_PUMP_COUNT = 6;
export const CHERNOBYL_INITIAL_FEEDWATER_VALVE_PERCENT = 42;

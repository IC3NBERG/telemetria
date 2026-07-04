import logging
from typing import Any, Optional
from packet_parser.types import get_tyre_name

log = logging.getLogger('telemetria.race_assistant')

TYRE_WEAR_CRITICAL = 85
TYRE_WEAR_WARNING = 70
DAMAGE_WARNING_THRESHOLD = 25
FUEL_WARNING_MARGIN_LAPS = 3
TYRE_WEAR_PER_LAP_THRESHOLD = 3.0
UNDERCUT_GAP_THRESHOLD = 2.0
OVERCUT_GAP_THRESHOLD = 1.5


class RaceAssistant:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialized = False
        return cls._instance

    def init(self):
        if self._initialized:
            return
        self._advice_history: list[dict] = []
        self._lap_history: list[dict] = []
        self._on_advice: Optional[callable] = None
        self._initialized = True

    def set_on_advice(self, callback: callable):
        self._on_advice = callback

    def feed(self, car_state: dict[str, Any], race_state: dict[str, Any],
             opponents: list[dict], lap_history: Optional[list[dict]] = None):
        if race_state.get('sessionType', 0) < 16 or race_state.get('totalLaps', 0) == 0:
            return

        advice_list = []
        laps_remaining = race_state.get('totalLaps', 0) - race_state.get('currentLap', 0)
        lh = lap_history or self._lap_history

        self._analyze_fuel(car_state, laps_remaining, advice_list)
        self._analyze_tyre_degradation(car_state, lh, advice_list)
        self._analyze_pit_window(race_state, advice_list)
        self._analyze_undercut_overcut(race_state, car_state, opponents, advice_list)
        self._analyze_damage(car_state, advice_list)
        self._analyze_fia_flags(car_state, advice_list)

        for adv in advice_list:
            if not self._is_duplicate(adv):
                self._advice_history.append(adv)
                if self._on_advice:
                    self._on_advice(adv)

    def _is_duplicate(self, adv: dict) -> bool:
        if not self._advice_history:
            return False
        last = self._advice_history[-1]
        return (last.get('type') == adv.get('type') and
                last.get('message') == adv.get('message'))

    def record_lap(self, lap_data: dict):
        self._lap_history.append(lap_data)
        if len(self._lap_history) > 100:
            self._lap_history.pop(0)

    def _analyze_fuel(self, car: dict, laps_remaining: int, advice: list):
        fuel_laps = car.get('fuelRemainingLaps', 0)
        fuel_tank = car.get('fuelInTank', 0)
        if fuel_laps <= 0 or fuel_tank <= 0:
            return

        if fuel_laps < laps_remaining:
            severity = 'critical' if fuel_laps < laps_remaining - FUEL_WARNING_MARGIN_LAPS else 'warning'
            advice.append({
                'type': 'fuel_warning', 'severity': severity,
                'message': f'Carburante: {fuel_laps:.1f} giri rimasti',
                'detail': f'Servono {laps_remaining} giri. ' + (
                    'CRITICO — carburante insufficiente senza risparmio o pit.'
                    if severity == 'critical'
                    else 'Considera lift-and-coast per allungare.'
                ),
            })
        else:
            surplus = fuel_laps - laps_remaining
            if surplus > 5:
                advice.append({
                    'type': 'fuel_warning', 'severity': 'info',
                    'message': f'Carburante: {fuel_laps:.1f} giri (+{surplus:.1f} surplus)',
                    'detail': 'Carico carburante confortevole. Considera mappa ricca per sorpassi.',
                })

    def _analyze_tyre_degradation(self, car: dict, lap_history: list, advice: list):
        tyres_age = car.get('tyresAgeLaps', 0)
        if tyres_age < 3:
            return

        tyre_wear = car.get('tyreWear', [0, 0, 0, 0])
        max_wear = max(tyre_wear) if tyre_wear else 0

        if max_wear > TYRE_WEAR_CRITICAL:
            advice.append({
                'type': 'tyre_warning', 'severity': 'critical',
                'message': f'Usura gomme critica: {max_wear:.1f}%',
                'detail': f'{get_tyre_name(car.get("tyreCompoundVisual", 0))} — '
                          f'usura massima su un asse. Pit immediato o rischio foratura.',
            })
        elif max_wear > TYRE_WEAR_WARNING:
            advice.append({
                'type': 'tyre_warning', 'severity': 'warning',
                'message': f'Usura gomme elevata: {max_wear:.1f}%',
                'detail': f'{get_tyre_name(car.get("tyreCompoundVisual", 0))} — '
                          f'{tyres_age} giri. Monitora degrado.',
            })

        tyre_inner = car.get('tyreInnerTemp', [0, 0, 0, 0])
        avg_temp = sum(tyre_inner) / 4 if tyre_inner else 0
        if avg_temp > 120:
            advice.append({
                'type': 'tyre_warning', 'severity': 'warning',
                'message': f'Temperatura gomme alta: {round(avg_temp)}°C',
                'detail': 'Gomme in surriscaldamento. Valuta camber/pressioni al prossimo pit.',
            })

        if len(lap_history) >= 3:
            recent = lap_history[-3:]
            wear_rate = (recent[-1].get('tyreWearMax', max_wear) -
                         recent[0].get('tyreWearMax', 0)) / 3
            if wear_rate > TYRE_WEAR_PER_LAP_THRESHOLD:
                laps_until = (TYRE_WEAR_CRITICAL - max_wear) / wear_rate if wear_rate > 0 else 99
                advice.append({
                    'type': 'tyre_warning', 'severity': 'info',
                    'message': f'Degrado: {wear_rate:.1f}%/giro',
                    'detail': f'Al ritmo attuale, gomme critiche in ~{round(laps_until)} giri.',
                })

    def _analyze_pit_window(self, race: dict, advice: list):
        ideal = race.get('pitStopWindowIdealLap', 0)
        latest = race.get('pitStopWindowLatestLap', 0)
        if ideal == 0 and latest == 0:
            return

        lap = race.get('currentLap', 0)
        if 0 < lap < ideal:
            advice.append({
                'type': 'pit_strategy', 'severity': 'info',
                'message': f'Finestra pit tra {ideal - lap} giri',
                'detail': f'Giro ideale: {ideal} | Ultimo: {latest}',
            })
        elif ideal <= lap <= latest:
            advice.append({
                'type': 'pit_strategy', 'severity': 'info',
                'message': f'Finestra pit APERTA (giro {lap}/{latest})',
                'detail': 'Momento ottimale per pit stop.',
            })
        elif lap > latest > 0:
            advice.append({
                'type': 'pit_strategy', 'severity': 'warning',
                'message': f'Finestra pit CHIUSA (era giro {latest})',
                'detail': 'Fermarsi ora costa tempo extra. Valuta alternative.',
            })

    def _analyze_undercut_overcut(self, race: dict, _car: dict, opponents: list, advice: list):
        if not opponents:
            return
        pos = race.get('position', 0)
        car_ahead = next((o for o in opponents if o.get('position') == pos - 1), None)
        if car_ahead and 0 < car_ahead.get('gapToPlayer', 99) < UNDERCUT_GAP_THRESHOLD:
            advice.append({
                'type': 'undercut', 'severity': 'info',
                'message': f'Finestra undercut: {car_ahead["gapToPlayer"]:.2f}s',
                'detail': f'P{car_ahead["position"]} è a portata. Pit ora potrebbe far guadagnare posizione.',
            })
        car_behind = next((o for o in opponents if o.get('position') == pos + 1), None)
        if car_behind and 0 < car_behind.get('gapToPlayer', 99) < OVERCUT_GAP_THRESHOLD:
            advice.append({
                'type': 'overcut', 'severity': 'warning',
                'message': f'Minaccia overcut: {car_behind["gapToPlayer"]:.2f}s',
                'detail': f'P{car_behind["position"]} è vicino. Rimanere fuori potrebbe costare la posizione.',
            })

    def _analyze_damage(self, car: dict, advice: list):
        damages = [
            ('Fondo', car.get('floorDamage', 0)),
            ('Diffusore', car.get('diffuserDamage', 0)),
            ('Alettone ant.', car.get('frontWingDamage', 0)),
            ('Alettone post.', car.get('rearWingDamage', 0)),
            ('Motore', car.get('engineDamage', 0)),
            ('Cambio', car.get('gearBoxDamage', 0)),
        ]
        critical = [(n, v) for n, v in damages if v > DAMAGE_WARNING_THRESHOLD * 2]
        warnings = [(n, v) for n, v in damages if DAMAGE_WARNING_THRESHOLD < v <= DAMAGE_WARNING_THRESHOLD * 2]

        if critical:
            advice.append({
                'type': 'damage_warning', 'severity': 'critical',
                'message': f'Danno critico: {", ".join(f"{n} {v}%" for n, v in critical)}',
                'detail': 'Prestazioni compromesse. Valuta box o ritiro.',
            })
        if warnings:
            advice.append({
                'type': 'damage_warning', 'severity': 'warning',
                'message': f'Danno: {", ".join(f"{n} {v}%" for n, v in warnings)}',
                'detail': 'Prestazioni influenzate. Monitora eventuali peggioramenti.',
            })
        if car.get('engineBlown') or car.get('engineSeized'):
            advice.append({
                'type': 'damage_warning', 'severity': 'critical',
                'message': 'MOTORE ROTTO' if car.get('engineSeized') else 'MOTORE ESPLOSO',
                'detail': 'Guasto motore imminente o avvenuto. Ritiro necessario.',
            })

    def _analyze_fia_flags(self, car: dict, advice: list):
        if car.get('vehicleFiaFlags') == 3:
            advice.append({
                'type': 'fia_flag', 'severity': 'critical',
                'message': 'BANDIERA GIALLA — rallenta',
                'detail': 'Pericolo in pista. Riduci velocità.',
            })

    def get_advice_history(self) -> list[dict]:
        return self._advice_history[-50:]


race_assistant = RaceAssistant()

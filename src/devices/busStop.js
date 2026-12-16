// -----------------------------------------------------------------------------
// Device type: BUS STOP
// One device for the stop chosen in the configuration, refreshed every minute
// from the theoretical timetable of the network:
//   - minutes before the next bus (a number, usable in scene conditions);
//   - the list of the next departures (text, for the dashboard and the chat).
//
// It also fires the `bus_approaching` scene trigger, once per departure, when a
// bus comes within the configured number of minutes.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { loadTimetable, upcomingDepartures } from '../timetable.js';

export const DEVICE_TYPE = 'bus-stop';

const logger = createLogger({ name: DEVICE_TYPE });

const FEATURE = { NEXT_MINUTES: 'next-minutes', DEPARTURES: 'departures' };

// Scene trigger key, as declared in the manifest. Keys are forever.
export const BUS_APPROACHING_TRIGGER = 'bus_approaching';

// Departures already announced to the scenes: one event per bus, not one per poll.
const announced = new Set();
const MAX_ANNOUNCED = 200;

/** One line of text per departure: "12:05 B → Langueux Poste (5 min)". */
export function describeDeparture(departure) {
  return `${departure.time} ${departure.line} → ${departure.destination} (${departure.minutes} min)`;
}

// A text feature state is short: keep it within 255 characters.
export function describeDepartures(departures) {
  const text = departures.map(describeDeparture).join(' · ');
  return text.length > 255 ? `${text.slice(0, 254)}…` : text;
}

async function announceApproaching(gladys, config, departures) {
  for (const departure of departures) {
    const key = `${departure.tripId}|${departure.epoch}`;
    if (departure.minutes > config.alert_minutes || announced.has(key)) {
      continue;
    }
    announced.add(key);
    if (announced.size > MAX_ANNOUNCED) {
      announced.delete(announced.values().next().value);
    }
    // `data` only carries the keys the trigger declares (fields and variables).
    await gladys.publishSceneEvent(BUS_APPROACHING_TRIGGER, {
      line: departure.line,
      destination: departure.destination,
      minutes: departure.minutes,
      time: departure.time,
    });
  }
}

export const busStop = {
  key: DEVICE_TYPE,

  // Scene triggers this device fires (checked against the manifest by the tests).
  sceneTriggers: [BUS_APPROACHING_TRIGGER],

  /** Is this external_id the one of a bus stop device? */
  owns(gladys, externalId) {
    return String(externalId).startsWith(gladys.externalIds(DEVICE_TYPE, '').device);
  },

  /**
   * Discovery payload. The external id is built from the id the network gives
   * the stop (never from its name, which the user can change).
   */
  async buildDevice(gladys, config) {
    const timetable = await loadTimetable(config);
    const ids = gladys.externalIds(DEVICE_TYPE, timetable.stationId);
    return {
      name: `TUB - ${timetable.stopName}`,
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        {
          name: 'Next bus',
          external_id: ids.feature(FEATURE.NEXT_MINUTES),
          category: DEVICE_FEATURE_CATEGORIES.DURATION,
          type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
          unit: DEVICE_FEATURE_UNITS.MINUTES,
          min: 0,
          max: 1440,
          read_only: true,
          has_feedback: false,
          keep_history: false,
        },
        {
          name: 'Next departures',
          external_id: ids.feature(FEATURE.DEPARTURES),
          category: DEVICE_FEATURE_CATEGORIES.TEXT,
          type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
          min: 0,
          max: 0,
          read_only: true,
          has_feedback: false,
          keep_history: false,
        },
      ],
    };
  },

  /** External id of the next-bus feature (the widget shows it live). */
  async nextMinutesFeatureId(gladys, config) {
    const timetable = await loadTimetable(config);
    return gladys.externalIds(DEVICE_TYPE, timetable.stationId).feature(FEATURE.NEXT_MINUTES);
  },

  // Manifest actions owned by this device (Configuration screen buttons).
  actions: {
    async test_timetable(gladys, { config }) {
      logger.info('Action test_timetable');
      const timetable = await loadTimetable(config);
      const [next] = await upcomingDepartures(config, { count: 1 });
      if (!next) {
        return {
          en: `Stop "${timetable.stopName}" found, but no departure is planned soon.`,
          fr: `Arrêt « ${timetable.stopName} » trouvé, mais aucun départ n'est prévu prochainement.`,
          de: `Haltestelle „${timetable.stopName}“ gefunden, aber bald ist keine Abfahrt geplant.`,
          es: `Parada «${timetable.stopName}» encontrada, pero no hay salidas previstas pronto.`,
        };
      }
      return {
        en: `Stop "${timetable.stopName}" found. Next bus: line ${next.line} to ${next.destination} at ${next.time}.`,
        fr: `Arrêt « ${timetable.stopName} » trouvé. Prochain bus : ligne ${next.line} vers ${next.destination} à ${next.time}.`,
        de: `Haltestelle „${timetable.stopName}“ gefunden. Nächster Bus: Linie ${next.line} nach ${next.destination} um ${next.time}.`,
        es: `Parada «${timetable.stopName}» encontrada. Próximo autobús: línea ${next.line} hacia ${next.destination} a las ${next.time}.`,
      };
    },
  },

  async onPoll(gladys, config) {
    const timetable = await loadTimetable(config);
    const ids = gladys.externalIds(DEVICE_TYPE, timetable.stationId);
    const departures = await upcomingDepartures(config, { count: 8 });
    const listed = departures.slice(0, config.departures_count);
    logger.info(`Polled ${timetable.stopName}: ${departures.length} departure(s)`);

    const states = [
      {
        device_feature_external_id: ids.feature(FEATURE.DEPARTURES),
        text: describeDepartures(listed),
      },
    ];
    if (listed.length > 0) {
      states.push({
        device_feature_external_id: ids.feature(FEATURE.NEXT_MINUTES),
        state: Math.min(listed[0].minutes, 1440),
      });
    }
    await gladys.publishStates(states);
    await announceApproaching(gladys, config, departures);
  },
};

/** Forget the announced departures (tests). */
export function resetAnnounced() {
  announced.clear();
}

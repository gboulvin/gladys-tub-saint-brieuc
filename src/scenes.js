// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Each one is
// declared in the manifest `scene_actions` (key, fields, outputs) and handled
// here under the same key; index.js registers them with `gladys.onSceneAction`.
//
// Handlers receive RESOLVED fields and resolve an object of the declared
// scalar `outputs`. Throwing fails this action only. Scene TRIGGERS are fired
// by the device, see src/devices/busStop.js.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { loadTimetable, upcomingDepartures } from './timetable.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Ask for the next bus, optionally of one line: a scene can then speak it or
  // gate its next actions on `found`.
  async get_next_departure(gladys, { fields, config }) {
    const line = String(fields.line ?? '').trim();
    logger.info(`Scene action get_next_departure <- line "${line}"`);
    const [next] = await upcomingDepartures(config, { line, count: 1 });
    if (!next) {
      return { found: false, minutes: -1, line: '', destination: '', time: '' };
    }
    return {
      found: true,
      minutes: next.minutes,
      line: next.line,
      destination: next.destination,
      time: next.time,
    };
  },

  // Download the timetable again, for the day the network publishes a new one.
  async refresh_timetable(gladys, { config }) {
    logger.info('Scene action refresh_timetable');
    await loadTimetable(config, { force: true });
    const departures = await upcomingDepartures(config);
    return { departures: departures.length };
  },
};

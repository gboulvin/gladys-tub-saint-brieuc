// -----------------------------------------------------------------------------
// Device registry. Each device type lives in its own file and exposes:
//   - key, owns(gladys, externalId), buildDevice(gladys, config) (async: the
//     external id comes from the timetable), onPoll, actions, sceneTriggers.
// -----------------------------------------------------------------------------

import { busStop } from './busStop.js';

export const DEVICE_BLUEPRINTS = [busStop];

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? []);

/** Build the discovery payload for Gladys (all devices). */
export function buildDiscoveredDevices(gladys, config) {
  return Promise.all(DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config)));
}

/** Find the blueprint that owns a device, from its external_id. */
export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.owns(gladys, device.external_id));
}

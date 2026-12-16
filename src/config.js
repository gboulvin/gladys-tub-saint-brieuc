// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of `gladys-assistant-integration.json`. This module provides
// the defaults and normalizes the received object, so the rest of the code never
// deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  stop_name: 'Gare Centre', // name of the stop, as in the TUB timetable
  line: '', // only this line (empty = every line)
  alert_minutes: 5, // the `bus_approaching` trigger fires this many minutes before
  departures_count: 5, // departures listed on the device and the widget
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function number(value, fallback, min, max) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && value !== '' && value !== null && value !== undefined
    ? clamp(Math.round(parsed), min, max)
    : fallback;
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const stopName = String(raw.stop_name ?? '').trim();
  return {
    stop_name: stopName || DEFAULT_CONFIG.stop_name,
    line: String(raw.line ?? DEFAULT_CONFIG.line).trim(),
    alert_minutes: number(raw.alert_minutes, DEFAULT_CONFIG.alert_minutes, 1, 60),
    departures_count: number(raw.departures_count, DEFAULT_CONFIG.departures_count, 1, 8),
  };
}

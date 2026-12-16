import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps and trims the user values', () => {
  const config = normalizeConfig({
    stop_name: '  Hôtel de Ville ',
    line: ' B ',
    alert_minutes: 10,
  });
  assert.equal(config.stop_name, 'Hôtel de Ville');
  assert.equal(config.line, 'B');
  assert.equal(config.alert_minutes, 10);
});

test('normalizeConfig coerces numbers from a form and keeps them in range', () => {
  assert.equal(normalizeConfig({ alert_minutes: '8' }).alert_minutes, 8);
  assert.equal(normalizeConfig({ alert_minutes: 500 }).alert_minutes, 60);
  assert.equal(normalizeConfig({ departures_count: 0 }).departures_count, 1);
  assert.equal(normalizeConfig({ departures_count: '' }).departures_count, 5);
  assert.equal(normalizeConfig({ departures_count: 'abc' }).departures_count, 5);
});

test('an empty stop name falls back to the default stop', () => {
  assert.equal(normalizeConfig({ stop_name: '   ' }).stop_name, DEFAULT_CONFIG.stop_name);
});

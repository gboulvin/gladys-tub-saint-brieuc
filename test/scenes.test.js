import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { BUS_APPROACHING_TRIGGER, busStop, resetAnnounced } from '../src/devices/busStop.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { setTimetableDeps } from '../src/timetable.js';
import { normalizeConfig } from '../src/config.js';
import { NOW, fakeFetch } from './fixture.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ stop_name: 'Gare Centre' });
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

let fetch;
beforeEach(async () => {
  fetch = fakeFetch();
  const dataDir = await mkdtemp(path.join(tmpdir(), 'tub-'));
  setTimetableDeps({ dataDir, now: () => NOW, fetch });
  resetAnnounced();
});

const assertDeclaredOutputs = (key, outputs) => {
  const declared = keysOf(declarationOf('scene_actions', key).outputs);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
};

test('get_next_departure answers the next bus with the declared outputs', async () => {
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.get_next_departure(gladys, { fields: {}, config });
  assert.deepEqual(outputs, {
    found: true,
    minutes: 5,
    line: 'B',
    destination: 'Langueux Poste',
    time: '08:00',
  });
  assertDeclaredOutputs('get_next_departure', outputs);
});

test('get_next_departure can look for one line', async () => {
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.get_next_departure(gladys, {
    fields: { line: 'teo' },
    config,
  });
  assert.equal(outputs.line, 'teo');
  assert.equal(outputs.minutes, 15);
});

test('get_next_departure reports "not found" through its output, never by failing', async () => {
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.get_next_departure(gladys, {
    fields: { line: 'zzz' },
    config,
  });
  assert.equal(outputs.found, false);
  assertDeclaredOutputs('get_next_departure', outputs);
});

test('refresh_timetable downloads the feed again and counts the coming departures', async () => {
  const gladys = createFakeGladys();
  await SCENE_ACTIONS.get_next_departure(gladys, { fields: {}, config });
  const before = fetch.calls;
  const outputs = await SCENE_ACTIONS.refresh_timetable(gladys, { fields: {}, config });
  assert.equal(fetch.calls, before + 1);
  assert.equal(outputs.departures, 5);
  assertDeclaredOutputs('refresh_timetable', outputs);
});

test('bus_approaching data only carries keys the trigger declares', async () => {
  const gladys = createFakeGladys();
  await busStop.onPoll(gladys, config);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, BUS_APPROACHING_TRIGGER);
  const trigger = declarationOf('scene_triggers', BUS_APPROACHING_TRIGGER);
  // The core keeps the `fields` keys (filters) and the `variables` keys.
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const [name, value] of Object.entries(data)) {
    assert.ok(declared.includes(name), `data.${name} is not declared, the core would drop it`);
    assert.ok(value === null || typeof value !== 'object', `data.${name} must be a primitive`);
  }
});

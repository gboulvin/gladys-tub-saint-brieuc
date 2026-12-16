import { test, beforeEach } from 'node:test';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import {
  BUS_APPROACHING_TRIGGER,
  busStop,
  describeDepartures,
  resetAnnounced,
} from '../src/devices/busStop.js';
import { setTimetableDeps } from '../src/timetable.js';
import { normalizeConfig } from '../src/config.js';
import { NOW, fakeFetch } from './fixture.js';

const config = normalizeConfig({ stop_name: 'Gare Centre', alert_minutes: 5 });

beforeEach(async () => {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'tub-'));
  setTimetableDeps({ dataDir, now: () => NOW, fetch: fakeFetch() });
  resetAnnounced();
});

test('Gladys accepts the discovery payload', async () => {
  // The SDK fake checks the payload like the host API does (external_id
  // prefix, known category/type/unit, poll_frequency, NOT NULL columns).
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('every feature carries the columns Gladys needs to create it', async () => {
  const gladys = createFakeGladys();
  for (const device of await buildDiscoveredDevices(gladys, config)) {
    assert.ok(device.features.length > 0);
    for (const feature of device.features) {
      for (const column of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(feature[column], undefined, `${feature.external_id}: ${column}`);
        assert.notEqual(feature[column], null, `${feature.external_id}: ${column}`);
      }
      assert.ok(feature.min <= feature.max);
    }
  }
});

test('the external id comes from the id of the station, not from its name', async () => {
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, config);
  assert.equal(device.external_id, gladys.externalIds('bus-stop', 'S1').device);
  const renamed = await buildDiscoveredDevices(
    gladys,
    normalizeConfig({ stop_name: 'GARE centre' }),
  );
  assert.equal(renamed[0].external_id, device.external_id);
});

test('a device is routed to its blueprint by external id', async () => {
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, config);
  assert.equal(findBlueprintByDevice(gladys, device), busStop);
  assert.equal(findBlueprintByDevice(gladys, { external_id: 'ext:other:thing:1' }), undefined);
  assert.equal(DEVICE_BLUEPRINTS.length, 1);
});

test('polling publishes the minutes before the next bus and the list of departures', async () => {
  const gladys = createFakeGladys();
  await busStop.onPoll(gladys, config);
  const ids = gladys.externalIds('bus-stop', 'S1');
  const states = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state ?? s.text]),
  );
  assert.equal(states[ids.feature('next-minutes')], 5);
  assert.match(
    states[ids.feature('departures')],
    /^08:00 B → Langueux Poste \(5 min\) · 08:10 teo/,
  );
});

test('the departures text stays within 255 characters', () => {
  const long = Array.from({ length: 8 }, () => ({
    time: '08:00',
    line: 'B',
    destination: 'A very long destination name '.repeat(2),
    minutes: 5,
  }));
  assert.ok(describeDepartures(long).length <= 255);
});

test('bus_approaching fires once per bus within the alert delay', async () => {
  const gladys = createFakeGladys();
  await busStop.onPoll(gladys, config); // 08:00 is 5 min away: inside the delay
  await busStop.onPoll(gladys, config); // same bus, same minute: not announced again
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, BUS_APPROACHING_TRIGGER);
  assert.deepEqual(gladys.fake.sceneEvents[0].data, {
    line: 'B',
    destination: 'Langueux Poste',
    minutes: 5,
    time: '08:00',
  });

  // A shorter delay: nothing is close enough.
  resetAnnounced();
  const quiet = createFakeGladys();
  await busStop.onPoll(quiet, normalizeConfig({ stop_name: 'Gare Centre', alert_minutes: 3 }));
  assert.equal(quiet.fake.sceneEvents.length, 0);
});

test('the test_timetable action names the stop and the next bus, in every language', async () => {
  const gladys = createFakeGladys();
  const message = await busStop.actions.test_timetable(gladys, { config });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(message[lang], /Gare Centre/);
    assert.match(message[lang], /08:00/);
  }
});

test('the test_timetable action fails on an unknown stop, so the user sees why', async () => {
  const gladys = createFakeGladys();
  await assert.rejects(
    busStop.actions.test_timetable(gladys, { config: normalizeConfig({ stop_name: 'Nowhere' }) }),
    /not found/,
  );
});

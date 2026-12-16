import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { NEXT_DEPARTURES, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { setTimetableDeps } from '../src/timetable.js';
import { normalizeConfig } from '../src/config.js';
import { NOW, fakeFetch } from './fixture.js';

const gladys = createFakeGladys();
const config = normalizeConfig({ stop_name: 'Gare Centre' });

// What the SDK passes to onWidgetGet, plus the config index.js adds.
const getContent = (cfg = config) =>
  NEXT_DEPARTURES.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });

beforeEach(async () => {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'tub-'));
  setTimetableDeps({ dataDir, now: () => NOW, fetch: fakeFetch() });
});

test('the next_departures content is rendered exactly as sent', async () => {
  // [] = nothing the core would drop, truncate or trim to the content budget.
  assert.deepEqual(validateWidgetContent(await getContent()), []);
});

test('the content lists the coming buses with their minutes', async () => {
  const { components } = await getContent();
  const list = components.find((c) => c.type === 'card-list');
  assert.equal(list.items.length, 5);
  assert.deepEqual(list.items[0], {
    title: 'B → Langueux Poste',
    subtitle: '08:00',
    badge: { text: '5 min', color: 'warning' },
  });
});

test('with no coming bus, the widget says so instead of showing an empty list', async () => {
  const content = await getContent(normalizeConfig({ stop_name: 'Gare Centre', line: 'zzz' }));
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(!content.components.some((c) => c.type === 'card-list'));
  assert.ok(content.components.some((c) => c.type === 'text' && c.text.fr));
});

test('the live tile references a feature the integration publishes', async () => {
  const featureIds = new Set(
    (await buildDiscoveredDevices(gladys, config)).flatMap((device) =>
      device.features.map((feature) => feature.external_id),
    ),
  );
  const live = (await getContent()).components.filter((c) => c.device_feature);
  assert.ok(live.length > 0);
  for (const tile of live) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('the refresh button is handled and answers a short toast in every language', async () => {
  const buttons = (await getContent()).components.filter((c) => c.type === 'button' && c.action);
  assert.ok(buttons.length > 0);
  for (const { action } of buttons) {
    const message = await NEXT_DEPARTURES.action(gladys, {
      actionKey: action.key,
      params: action.params ?? {},
      settings: {},
      config,
    });
    for (const lang of ['en', 'fr', 'de', 'es']) {
      assert.ok(message[lang] && message[lang].length <= 200, lang);
    }
  }
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    NEXT_DEPARTURES.action(gladys, { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});

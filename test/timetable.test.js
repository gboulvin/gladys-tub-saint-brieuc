import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  StopNotFoundError,
  loadTimetable,
  setTimetableDeps,
  upcomingDepartures,
} from '../src/timetable.js';
import { normalizeConfig } from '../src/config.js';
import { NOW, fakeFetch, gtfsZip } from './fixture.js';

const DAY = 24 * 60 * 60 * 1000;
const config = normalizeConfig({ stop_name: 'Gare Centre' });
let dataDir;

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'tub-'));
  setTimetableDeps({ dataDir, now: () => NOW, fetch: fakeFetch() });
});

test('the feed is downloaded once, kept on disk and reused for a day', async () => {
  const fetch = fakeFetch();
  setTimetableDeps({ fetch });
  await loadTimetable(config);
  await loadTimetable(config);
  assert.equal(fetch.calls, 1);

  // A restart (empty memory) reads the file from /data instead of the network.
  setTimetableDeps({ fetch });
  await loadTimetable(config);
  assert.equal(fetch.calls, 1);
});

test('a file older than a day is downloaded again', async () => {
  await writeFile(path.join(dataDir, 'gtfs.zip'), gtfsZip());
  const old = new Date(NOW - 2 * DAY);
  await utimes(path.join(dataDir, 'gtfs.zip'), old, old);
  const fetch = fakeFetch();
  setTimetableDeps({ fetch });
  await loadTimetable(config);
  assert.equal(fetch.calls, 1);
});

test('when the download fails, the previous file is kept', async () => {
  await writeFile(path.join(dataDir, 'gtfs.zip'), gtfsZip());
  const old = new Date(NOW - 2 * DAY);
  await utimes(path.join(dataDir, 'gtfs.zip'), old, old);
  setTimetableDeps({ fetch: fakeFetch(Buffer.alloc(0), 503) });
  const timetable = await loadTimetable(config);
  assert.equal(timetable.stationId, 'S1');
});

test('without any file and without network, loading fails', async () => {
  setTimetableDeps({ fetch: fakeFetch(Buffer.alloc(0), 503) });
  await assert.rejects(loadTimetable(config), /HTTP 503/);
});

test('a corrupted download never replaces the cache', async () => {
  setTimetableDeps({ fetch: fakeFetch(Buffer.from('definitely not a zip file at all')) });
  await assert.rejects(loadTimetable(config), /Not a ZIP/);
});

test('an unwritable data directory only costs the disk cache', async () => {
  // A path below a regular file cannot be created.
  await writeFile(path.join(dataDir, 'blocker'), 'x');
  setTimetableDeps({ dataDir: path.join(dataDir, 'blocker', 'data') });
  const timetable = await loadTimetable(config);
  assert.equal(timetable.stationId, 'S1');
});

test('force downloads the feed again', async () => {
  const fetch = fakeFetch();
  setTimetableDeps({ fetch });
  await loadTimetable(config);
  await loadTimetable(config, { force: true });
  assert.equal(fetch.calls, 2);
});

test('an unknown stop fails with suggestions', async () => {
  await assert.rejects(
    loadTimetable(normalizeConfig({ stop_name: 'Hotel de Vil' })),
    (err) => err instanceof StopNotFoundError && err.suggestions.join() === 'Hôtel de Ville, Nord',
  );
  await assert.rejects(loadTimetable(normalizeConfig({ stop_name: 'Nowhere' })), /not found/);
});

test('upcomingDepartures follows the line of the config, which a scene can narrow', async () => {
  const all = await upcomingDepartures(config, { count: 3 });
  assert.deepEqual(
    all.map((d) => d.line),
    ['B', 'teo', 'B'],
  );
  const onlyTeo = await upcomingDepartures(normalizeConfig({ line: 'teo' }), { count: 1 });
  assert.equal(onlyTeo[0].line, 'teo');
  const narrowed = await upcomingDepartures(config, { line: 'B', count: 1 });
  assert.equal(narrowed[0].line, 'B');
});

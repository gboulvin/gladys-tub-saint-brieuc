// -----------------------------------------------------------------------------
// Timetable source: download the GTFS feed of the network once a day, keep it
// in /data (the only writable volume) and serve the parsed timetable of the
// configured stop from memory.
//
// Network access goes through `deps.fetch`, so the tests never touch the
// network (see setTimetableDeps).
// -----------------------------------------------------------------------------

import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';
import { buildTimetable, nextDepartures, suggestStops } from './gtfs.js';
import { readZip } from './zip.js';

const logger = createLogger({ name: 'timetable' });

// Open GTFS feed of the Saint-Brieuc Armor Agglomération network (data.gouv.fr,
// "resource" URL: always redirects to the latest published file).
export const GTFS_URL =
  'https://www.data.gouv.fr/api/1/datasets/r/9bccfc79-5d35-4fc3-8296-526b791fc950';

const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const DOWNLOAD_TIMEOUT_MS = 60_000;

const deps = {
  fetch: (...args) => globalThis.fetch(...args),
  dataDir: process.env.GLADYS_DATA_DIR ?? '/data',
  now: () => Date.now(),
};

/** Replace the network, the data directory or the clock (tests only). */
export function setTimetableDeps(overrides) {
  Object.assign(deps, overrides);
  cache = null;
}

export class StopNotFoundError extends Error {
  constructor(stopName, suggestions) {
    const hint = suggestions.length > 0 ? ` Did you mean: ${suggestions.join(', ')}?` : '';
    super(`Stop "${stopName}" not found in the TUB timetable.${hint}`);
    this.name = 'StopNotFoundError';
    this.suggestions = suggestions;
  }
}

// { files, loadedAt, timetables: Map<normalized stop name, timetable> }
let cache = null;

const archivePath = () => path.join(deps.dataDir, 'gtfs.zip');

async function download() {
  const response = await deps.fetch(GTFS_URL, {
    redirect: 'follow',
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`GTFS download failed: HTTP ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const files = readZip(buffer); // refuses a corrupted file before it replaces the cache
  try {
    await mkdir(deps.dataDir, { recursive: true });
    await writeFile(archivePath(), buffer);
  } catch (err) {
    logger.warn(`Cannot keep the GTFS archive on disk: ${err.message}`);
  }
  return files;
}

async function readCachedArchive() {
  try {
    const [info, buffer] = await Promise.all([stat(archivePath()), readFile(archivePath())]);
    return { files: readZip(buffer), age: deps.now() - info.mtimeMs };
  } catch {
    return null;
  }
}

/** Make sure the GTFS files are in memory and fresh (once a day). */
async function loadFiles({ force = false } = {}) {
  if (!force && cache && deps.now() - cache.loadedAt < MAX_AGE_MS) {
    return cache;
  }
  const onDisk = force ? null : await readCachedArchive();
  if (onDisk && onDisk.age < MAX_AGE_MS) {
    cache = { files: onDisk.files, loadedAt: deps.now() - onDisk.age, timetables: new Map() };
    return cache;
  }
  try {
    logger.info('Downloading the GTFS timetable...');
    cache = { files: await download(), loadedAt: deps.now(), timetables: new Map() };
  } catch (err) {
    // A day-old timetable is far better than no timetable.
    const stale = onDisk ?? (cache && { files: cache.files });
    if (!stale) {
      throw err;
    }
    logger.warn(`GTFS refresh failed, keeping the previous file: ${err.message}`);
    cache = cache ?? { files: stale.files, loadedAt: deps.now(), timetables: new Map() };
    cache.loadedAt = deps.now() - MAX_AGE_MS + 60 * 60 * 1000; // retry in an hour
  }
  return cache;
}

/**
 * Timetable of the stop of the configuration.
 * @param {{ stop_name: string }} config
 * @param {{ force?: boolean }} options `force` downloads the feed again
 * @throws {StopNotFoundError} when no stop has this name
 */
export async function loadTimetable(config, options = {}) {
  const state = await loadFiles(options);
  const key = config.stop_name;
  if (!state.timetables.has(key)) {
    const timetable = buildTimetable(state.files, config.stop_name);
    if (!timetable) {
      throw new StopNotFoundError(config.stop_name, suggestStops(state.files, config.stop_name));
    }
    state.timetables.set(key, timetable);
  }
  return state.timetables.get(key);
}

/**
 * Next departures of the configured stop.
 * @param {object} config normalized config
 * @param {{ line?: string, count?: number, now?: number }} options `line`
 *   narrows the config's own line filter (a scene asking for one line)
 */
export async function upcomingDepartures(config, { line, count, now } = {}) {
  const timetable = await loadTimetable(config);
  return nextDepartures(timetable, now ?? deps.now(), {
    count: count ?? config.departures_count,
    line: line || config.line,
  });
}

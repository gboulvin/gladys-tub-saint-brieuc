import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readZip } from '../src/zip.js';
import {
  buildTimetable,
  formatClock,
  isServiceActive,
  nextDepartures,
  normalizeName,
  parisDate,
  parisEpoch,
  parseCsv,
  parseGtfsTime,
  suggestStops,
} from '../src/gtfs.js';
import { GTFS_FILES, NOW, gtfsZip, makeZip } from './fixture.js';

const files = readZip(gtfsZip());
const timetable = buildTimetable(files, 'gare centre');

test('readZip reads deflated and stored entries, and refuses garbage', () => {
  assert.equal(files.get('routes.txt').toString(), GTFS_FILES['routes.txt']);
  const stored = readZip(makeZip({ 'a.txt': 'hello' }, { stored: true }));
  assert.equal(stored.get('a.txt').toString(), 'hello');
  assert.throws(() => readZip(Buffer.from('not a zip at all, really not one')), /Not a ZIP/);
});

test('parseCsv handles BOM, quotes, commas in fields and CRLF', () => {
  const rows = parseCsv('﻿a,b\r\n1,"x, ""y"""\r\n2,\r\n');
  assert.deepEqual(rows, [
    { a: '1', b: 'x, "y"' },
    { a: '2', b: '' },
  ]);
});

test('names compare without case, accents or punctuation', () => {
  assert.equal(normalizeName('  Hôtel  de Ville, Nord '), 'hotel de ville nord');
  assert.equal(parseGtfsTime('25:10:00'), 25 * 3600 + 600);
  assert.equal(parseGtfsTime('oops'), null);
});

test('Paris time handles winter, summer and the DST change', () => {
  assert.equal(formatClock(Date.parse('2026-12-16T06:55:00Z')), '07:55');
  assert.equal(formatClock(Date.parse('2026-07-16T06:55:00Z')), '08:55');
  assert.deepEqual(parisDate(Date.parse('2026-12-16T23:30:00Z')), { y: 2026, m: 12, d: 17 });
  // 2026-03-29: the clocks jump at 02:00. 08:00 that day is UTC+2.
  assert.equal(parisEpoch({ y: 2026, m: 3, d: 29 }, 8 * 3600), Date.parse('2026-03-29T06:00:00Z'));
});

test('the timetable gathers every platform of the stop and the id of its station', () => {
  assert.equal(timetable.stationId, 'S1');
  assert.equal(timetable.stopName, 'Gare Centre');
  // T5 ends at the stop and is not a departure.
  assert.deepEqual(timetable.departures.map((d) => d.tripId).sort(), [
    'T1',
    'T2',
    'T3',
    'T4',
    'T6',
  ]);
  assert.equal(buildTimetable(files, 'Nowhere'), null);
});

test('service calendar: weekdays, exceptions and date range', () => {
  assert.equal(isServiceActive(timetable, 'WK', { y: 2026, m: 12, d: 16 }), true);
  assert.equal(isServiceActive(timetable, 'WK', { y: 2026, m: 12, d: 19 }), false); // Saturday
  assert.equal(isServiceActive(timetable, 'WK', { y: 2026, m: 12, d: 25 }), false); // removed
  assert.equal(isServiceActive(timetable, 'WE', { y: 2026, m: 12, d: 25 }), true); // added
  assert.equal(isServiceActive(timetable, 'WK', { y: 2028, m: 1, d: 5 }), false); // expired
});

test('nextDepartures lists the coming buses in order, with the minutes left', () => {
  const next = nextDepartures(timetable, NOW, { count: 4 });
  assert.deepEqual(
    next.map((d) => [d.time, d.line, d.destination, d.minutes]),
    [
      ['08:00', 'B', 'Langueux Poste', 5],
      ['08:10', 'teo', 'Plaines Villes', 15],
      ['08:30', 'B', 'Langueux Poste', 35],
      ['01:10', 'B', 'Langueux Poste', 1035], // the trip of the night, after 24:00
    ],
  );
  assert.equal(nextDepartures(timetable, NOW, { count: 2 }).length, 2);
});

test('nextDepartures filters one line and sees the trips running past midnight', () => {
  assert.deepEqual(
    nextDepartures(timetable, NOW, { line: 'TEO' }).map((d) => d.tripId),
    ['T3', 'T3'], // today's, then tomorrow's
  );
  // Thursday 00:30: the trip T6 of Wednesday leaves at 25:10 = Thursday 01:10.
  const night = Date.parse('2026-12-16T23:30:00Z');
  assert.equal(nextDepartures(timetable, night, { count: 1 })[0].time, '01:10');
});

test('suggestStops helps when the name is slightly wrong', () => {
  assert.deepEqual(suggestStops(files, 'Hotel de Ville'), ['Hôtel de Ville, Nord']);
  assert.deepEqual(suggestStops(files, 'zzz'), []);
});

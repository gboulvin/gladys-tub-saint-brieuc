// -----------------------------------------------------------------------------
// GTFS parsing and departure computation (pure functions, no network).
//
// The TUB network publishes its theoretical timetable as an open GTFS feed. We
// only keep what one stop needs: its departures (line, destination, time of the
// day) and the calendar telling which days each service runs.
// -----------------------------------------------------------------------------

export const TIME_ZONE = 'Europe/Paris';

/** Parse a CSV text (quotes, BOM, CRLF) into an array of objects. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < src.length; i += 1) {
    const char = src[i];
    if (quoted) {
      if (char === '"' && src[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && src[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') {
        rows.push(row);
      }
      row = [];
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header = [], ...data] = rows;
  return data.map((values) => Object.fromEntries(header.map((name, i) => [name, values[i] ?? ''])));
}

/** Lower case, no accent, single spaces: "Gare  Centre" matches "gare centre". */
export function normalizeName(name) {
  return String(name ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** "08:05:00" -> seconds since the service day started (hours may exceed 23). */
export function parseGtfsTime(value) {
  const [h, m, s] = String(value).trim().split(':').map(Number);
  if ([h, m, s].some((n) => !Number.isFinite(n))) {
    return null;
  }
  return h * 3600 + m * 60 + s;
}

// Built once: an Intl formatter holds native memory the GC does not see, so
// creating one at every call grows the container's memory.
const PARTS_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});
const CLOCK_FORMATTER = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Offset of Europe/Paris from UTC at a given instant, in milliseconds. */
function zoneOffsetMs(epoch) {
  const parts = Object.fromEntries(
    PARTS_FORMATTER.formatToParts(new Date(epoch)).map((p) => [p.type, Number(p.value)]),
  );
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - Math.floor(epoch / 1000) * 1000;
}

/** Calendar date (y, m, d) in Paris at a given instant. */
export function parisDate(epoch) {
  const shifted = new Date(epoch + zoneOffsetMs(epoch));
  return { y: shifted.getUTCFullYear(), m: shifted.getUTCMonth() + 1, d: shifted.getUTCDate() };
}

/** Instant of `seconds` after the Paris midnight of a calendar day. */
export function parisEpoch({ y, m, d }, seconds) {
  const wall = Date.UTC(y, m - 1, d, 0, 0, 0) + seconds * 1000;
  let epoch = wall - zoneOffsetMs(wall);
  epoch = wall - zoneOffsetMs(epoch);
  return epoch;
}

/** "HH:MM" in Paris time. */
export function formatClock(epoch) {
  return CLOCK_FORMATTER.format(new Date(epoch));
}

const dateKey = ({ y, m, d }) => `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`;

// Add days on a calendar date, without any time zone involved.
function addDays({ y, m, d }, days) {
  const moved = new Date(Date.UTC(y, m - 1, d + days));
  return { y: moved.getUTCFullYear(), m: moved.getUTCMonth() + 1, d: moved.getUTCDate() };
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** Does a service run on this calendar day? */
export function isServiceActive(timetable, serviceId, date) {
  const key = dateKey(date);
  const exception = timetable.calendarDates.get(`${serviceId}|${key}`);
  if (exception === '1') {
    return true;
  }
  if (exception === '2') {
    return false;
  }
  const rule = timetable.calendar.get(serviceId);
  if (!rule || key < rule.start_date || key > rule.end_date) {
    return false;
  }
  const weekday = new Date(Date.UTC(date.y, date.m - 1, date.d)).getUTCDay();
  return rule[WEEKDAYS[weekday]] === '1';
}

/**
 * Names of the stops matching a text, to help the user when the name is wrong.
 */
export function suggestStops(files, query, limit = 5) {
  const wanted = normalizeName(query);
  const names = new Set();
  for (const stop of parseCsv(files.get('stops.txt')?.toString('utf8') ?? '')) {
    const name = normalizeName(stop.stop_name);
    if (wanted && (name.includes(wanted) || wanted.includes(name))) {
      names.add(stop.stop_name);
    }
  }
  return [...names].slice(0, limit);
}

/**
 * Extract from the GTFS files the timetable of the stop named `stopName`.
 * @param {Map<string, Buffer>} files content of the GTFS archive
 * @returns {null | object} null when no stop has this name
 */
export function buildTimetable(files, stopName) {
  const text = (name) => files.get(name)?.toString('utf8') ?? '';
  const wanted = normalizeName(stopName);

  const stops = parseCsv(text('stops.txt'));
  const matching = stops.filter((s) => normalizeName(s.stop_name) === wanted);
  if (matching.length === 0) {
    return null;
  }
  // A station (location_type 1) has no departure itself: its platforms do.
  const stationIds = new Set(matching.filter((s) => s.location_type === '1').map((s) => s.stop_id));
  const platforms = stops.filter(
    (s) => s.location_type !== '1' && (matching.includes(s) || stationIds.has(s.parent_station)),
  );
  const stopIds = new Set(platforms.map((s) => s.stop_id));
  // The id of the stop as the network knows it: the station when there is one.
  const station = matching.find((s) => s.location_type === '1') ?? matching[0];
  const stationId = station.stop_id;

  const routes = new Map(parseCsv(text('routes.txt')).map((r) => [r.route_id, r]));
  const trips = new Map(parseCsv(text('trips.txt')).map((t) => [t.trip_id, t]));

  // A bus that ends its trip at the stop does not take anybody: find the last
  // stop of every trip first.
  const stopTimes = parseCsv(text('stop_times.txt'));
  const lastSequence = new Map();
  for (const st of stopTimes) {
    const sequence = Number(st.stop_sequence);
    if (!(lastSequence.get(st.trip_id) >= sequence)) {
      lastSequence.set(st.trip_id, sequence);
    }
  }

  const departures = [];
  for (const st of stopTimes) {
    if (!stopIds.has(st.stop_id) || st.pickup_type === '1') {
      continue;
    }
    if (Number(st.stop_sequence) === lastSequence.get(st.trip_id)) {
      continue;
    }
    const trip = trips.get(st.trip_id);
    const seconds = parseGtfsTime(st.departure_time || st.arrival_time);
    if (!trip || seconds === null) {
      continue;
    }
    const route = routes.get(trip.route_id) ?? {};
    departures.push({
      tripId: st.trip_id,
      serviceId: trip.service_id,
      line: route.route_short_name || route.route_long_name || trip.route_id,
      color: route.route_color || '',
      destination: st.stop_headsign || trip.trip_headsign || route.route_long_name || '',
      seconds,
    });
  }

  return {
    stationId,
    stopName: station.stop_name,
    calendar: new Map(parseCsv(text('calendar.txt')).map((c) => [c.service_id, c])),
    calendarDates: new Map(
      parseCsv(text('calendar_dates.txt')).map((c) => [
        `${c.service_id}|${c.date}`,
        c.exception_type,
      ]),
    ),
    departures,
  };
}

/**
 * Next departures from `now`.
 * @param {object} timetable result of buildTimetable
 * @param {number} now epoch in milliseconds
 * @param {{ count?: number, line?: string }} options `line` keeps one line
 * @returns {{ tripId: string, line: string, color: string, destination: string, epoch: number, minutes: number, time: string }[]}
 */
export function nextDepartures(timetable, now, { count = 5, line = '' } = {}) {
  const wantedLine = normalizeName(line);
  const today = parisDate(now);
  const result = [];
  // Yesterday matters too: a trip of the night can run past 24:00:00.
  for (const offset of [-1, 0, 1]) {
    const date = addDays(today, offset);
    for (const dep of timetable.departures) {
      if (wantedLine && normalizeName(dep.line) !== wantedLine) {
        continue;
      }
      if (!isServiceActive(timetable, dep.serviceId, date)) {
        continue;
      }
      const epoch = parisEpoch(date, dep.seconds);
      if (epoch < now) {
        continue;
      }
      result.push({
        tripId: dep.tripId,
        line: dep.line,
        color: dep.color,
        destination: dep.destination,
        epoch,
        minutes: Math.floor((epoch - now) / 60000),
        time: formatClock(epoch),
      });
    }
  }
  result.sort((a, b) => a.epoch - b.epoch);
  return result.slice(0, count);
}

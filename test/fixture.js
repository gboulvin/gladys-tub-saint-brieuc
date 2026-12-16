// Test support: a tiny GTFS feed, packed as a real ZIP archive (no network, no
// binary file in the repository).

import { deflateRawSync } from 'node:zlib';

const FILES = {
  'stops.txt': `stop_id,stop_code,stop_name,stop_desc,stop_lat,stop_lon,location_type,parent_station
S1,gare,Gare Centre,,48.5,-2.7,1,
P1,gare01,Gare Centre,,48.5,-2.7,0,S1
P2,gare02,Gare Centre,,48.5,-2.7,0,S1
H1,hotel,"Hôtel de Ville, Nord",,48.51,-2.76,0,
`,
  'routes.txt': `route_id,agency_id,route_short_name,route_long_name,route_color
R1,1,B,Lorraine - Langueux,ACC537
R2,1,teo,Cesson - Plaines Villes,009CAF
`,
  'trips.txt': `route_id,service_id,trip_id,trip_headsign
R1,WK,T1,Langueux Poste
R1,WK,T2,Langueux Poste
R2,WK,T3,Plaines Villes
R2,WE,T4,Plaines Villes
R1,WK,T5,Gare Centre
R1,WK,T6,Langueux Poste
`,
  // T5 ends at the stop: nobody boards there. T6 runs past midnight.
  'stop_times.txt': `\ufefftrip_id,arrival_time,departure_time,stop_id,stop_sequence,pickup_type,drop_off_type
T1,08:00:00,08:00:00,P1,1,0,0
T1,08:20:00,08:20:00,H1,2,0,0
T2,08:30:00,08:30:00,P1,1,0,0
T2,08:50:00,08:50:00,H1,2,0,0
T3,08:10:00,08:10:00,P2,1,0,0
T3,08:40:00,08:40:00,H1,2,0,0
T4,09:00:00,09:00:00,P2,1,0,0
T4,09:30:00,09:30:00,H1,2,0,0
T5,07:58:00,07:58:00,H1,1,0,0
T5,08:05:00,08:05:00,P1,2,0,0
T6,25:10:00,25:10:00,P1,1,0,0
T6,25:30:00,25:30:00,H1,2,0,0
`,
  'calendar.txt': `service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date
WK,1,1,1,1,1,0,0,20261101,20271231
WE,0,0,0,0,0,1,1,20261101,20271231
`,
  'calendar_dates.txt': `service_id,date,exception_type
WK,20261225,2
WE,20261225,1
`,
};

function crc32(buffer) {
  let crc = ~0;
  for (const byte of buffer) {
    crc ^= byte;
    for (let k = 0; k < 8; k += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return ~crc >>> 0;
}

/** Pack files into a ZIP archive ({ name: text }); `stored` skips compression. */
export function makeZip(files, { stored = false } = {}) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text, 'utf8');
    const body = stored ? data : deflateRawSync(data);
    const nameBuffer = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(stored ? 0 : 8, 8);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(stored ? 0 : 8, 10);
    central.writeUInt32LE(crc32(data), 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuffer.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuffer, body);
    centrals.push(central, nameBuffer);
    offset += 30 + nameBuffer.length + body.length;
  }
  const centralBuffer = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuffer, end]);
}

export const GTFS_FILES = FILES;
export const gtfsZip = () => makeZip(FILES);

// Wednesday 2026-12-16, 07:55 in Paris (winter time, UTC+1).
export const NOW = Date.parse('2026-12-16T06:55:00Z');

/** A fake `fetch` serving the fixture, counting the downloads. */
export function fakeFetch(body = gtfsZip(), status = 200) {
  const fetch = async () => {
    fetch.calls += 1;
    return { ok: status === 200, status, arrayBuffer: async () => body };
  };
  fetch.calls = 0;
  return fetch;
}

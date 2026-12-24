// Builds app/data/places.txt: every GeoNames place in cities.json with its IANA time zone.
// Usage: node build_places.mjs <node_modules dir holding cities.json, geo-tz, all-the-cities>
// Zones come from geo-tz (full-resolution time-zone boundaries), looked up once here so the
// app itself stays offline. Data: GeoNames, CC BY 4.0; time-zone boundaries, ODbL.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const modules = resolve(process.argv[2]);
const require = createRequire(join(modules, 'x.js'));
const { find } = require('geo-tz');
const cities = JSON.parse(readFileSync(join(modules, 'cities.json/cities.json')));
const admin = new Map(JSON.parse(readFileSync(join(modules, 'cities.json/admin1.json'))).map((a) => [a.code, a.name]));

// Population only ranks search results; a place with no match simply sorts last.
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const byName = new Map();
for (const c of require('all-the-cities')) {
  const key = `${c.country}|${fold(c.name)}`;
  if (!byName.has(key)) byName.set(key, []);
  byName.get(key).push(c);
}
const populationOf = (c, lat, lon) => {
  let best = 0;
  for (const m of byName.get(`${c.country}|${fold(c.name)}`) ?? []) {
    const [mlon, mlat] = m.loc.coordinates;
    if (Math.abs(mlat - lat) < 0.15 && Math.abs(mlon - lon) < 0.15) best = Math.max(best, m.population);
  }
  return best;
};

const zones = [], zoneIndex = new Map();
const regions = [], regionIndex = new Map();
const intern = (list, map, v) => { if (!map.has(v)) { map.set(v, list.length); list.push(v); } return map.get(v); };

const rows = [];
for (const c of cities) {
  const lat = Number(c.lat), lon = Number(c.lng);
  const zone = find(lat, lon)[0];
  if (!zone || /https?:|DUPLICATE OF/.test(c.name)) continue; // one entry in the source is a note, not a place
  const region = `${c.country}|${admin.get(`${c.country}.${c.admin1}`) ?? ''}`;
  rows.push([populationOf(c, lat, lon), [c.name.replace(/[\t\n]/g, ' '), intern(regions, regionIndex, region), lat.toFixed(4), lon.toFixed(4), intern(zones, zoneIndex, zone)].join('\t')]);
}
rows.sort((a, b) => b[0] - a[0]);
const out = [zones.join('\t'), regions.join('\t'), ...rows.map((r) => r[1])].join('\n');
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../app/data/places.txt'), out);
console.log(`${rows.length} places, ${zones.length} zones, ${(out.length / 1e6).toFixed(1)} MB`);

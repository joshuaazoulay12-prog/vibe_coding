// Offline place search over GeoNames data (CC BY 4.0), with a time zone stored for each place.
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['\u2018\u2019`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function createPlaces(text) {
  const lines = text.split('\n');
  const zones = lines[0].split('\t'), regions = lines[1].split('\t');
  const countryName = (() => { try { const d = new Intl.DisplayNames(['en'], { type: 'region' }); return (c) => d.of(c); } catch { return (c) => c; } })();
  const folded = lines.map((l, i) => (i < 2 ? '' : fold(l.slice(0, l.indexOf('\t')))));
  const regionFold = regions.map((r) => { const [cc, a] = r.split('|'); return `${fold(a)} ${fold(countryName(cc) ?? '')} ${cc.toLowerCase()}`; });
  const US = { al: 'alabama', ak: 'alaska', az: 'arizona', ar: 'arkansas', ca: 'california', co: 'colorado', ct: 'connecticut', de: 'delaware', fl: 'florida', ga: 'georgia', hi: 'hawaii', id: 'idaho', il: 'illinois', in: 'indiana', ia: 'iowa', ks: 'kansas', ky: 'kentucky', la: 'louisiana', me: 'maine', md: 'maryland', ma: 'massachusetts', mi: 'michigan', mn: 'minnesota', ms: 'mississippi', mo: 'missouri', mt: 'montana', ne: 'nebraska', nv: 'nevada', nh: 'new hampshire', nj: 'new jersey', nm: 'new mexico', ny: 'new york', nc: 'north carolina', nd: 'north dakota', oh: 'ohio', ok: 'oklahoma', or: 'oregon', pa: 'pennsylvania', ri: 'rhode island', sc: 'south carolina', sd: 'south dakota', tn: 'tennessee', tx: 'texas', ut: 'utah', vt: 'vermont', va: 'virginia', wa: 'washington', wv: 'west virginia', wi: 'wisconsin', wy: 'wyoming', dc: 'district of columbia', qc: 'quebec', on: 'ontario', bc: 'british columbia', ab: 'alberta', uk: 'united kingdom', usa: 'united states', england: 'england' };

  const read = (i) => {
    const [name, r, lat, lon, z] = lines[i].split('\t');
    const [cc, admin] = regions[r].split('|');
    return { name, admin, country: countryName(cc) ?? cc, lat: +lat, lon: +lon, zone: zones[z], label: [name, admin !== name ? admin : '', countryName(cc)].filter(Boolean).join(', ') };
  };
  /** The nearest of the 6,000 largest places, to tell two villages of one name apart. */
  let large; const largest = () => (large ??= lines.slice(2, 6002).map((l) => { const f = l.split('\t'); return [f[0], +f[2], +f[3]]; }));
  function beside(p) {
    let best = null, d = Infinity; const c = Math.cos((p.lat * Math.PI) / 180); for (const [name, la, lo] of largest()) { const dy = la - p.lat, dx = (((lo - p.lon + 540) % 360) - 180) * c, e = dy * dy + dx * dx; if (e < d) { d = e; best = name; } }
    const km = Math.sqrt(d) * 111.19; return km < 1 || best === p.name || km > 400 ? '' : `near ${best}, ${Math.round(km)} km`;
  }
  function search(query, max = 8) {
    const [head, ...rest] = query.split(',').map(fold).filter(Boolean);
    if (!head || head.length < 2) return [];
    const quals = rest.map((q) => US[q] ?? q);
    const exact = [], prefix = [];
    for (let i = 2; i < lines.length; i++) {
      const n = folded[i];
      if (!n.startsWith(head)) continue;
      if (quals.length) { const r = regionFold[lines[i].split('\t')[1]]; if (!quals.every((q) => ` ${r}`.includes(` ${q}`))) continue; }
      (n === head ? exact : prefix).push(i);
      if (exact.length >= max) break;
    }
    let hits = [...exact, ...prefix].slice(0, max);
    // "washington dc" or "paris texas" typed without a comma
    if (!hits.length && !rest.length && head.includes(' ')) { const w = head.split(' '); for (let k = w.length - 1; k > 0 && !hits.length; k--) return search(`${w.slice(0, k).join(' ')}, ${w.slice(k).join(' ')}`, max); }
    return hits.map((i) => { const p = read(i); return { ...p, near: i < 6002 ? '' : beside(p) }; });
  }
  function nearest(lat, lon) {
    let best = null, d = Infinity; const c = Math.cos((lat * Math.PI) / 180);
    for (let i = 2; i < lines.length; i++) {
      const f = lines[i].split('\t'), dy = f[2] - lat, dx = (((f[3] - lon + 540) % 360) - 180) * c, e = dy * dy + dx * dx;
      if (e < d) { d = e; best = i; }
    }
    return { ...read(best), distanceKm: Math.sqrt(d) * 111.19 };
  }
  /** The first, and so the largest, place listed in a time zone. */
  function largestIn(zone) { const z = String(zones.indexOf(zone)); if (z === '-1') return null; for (let i = 2; i < lines.length; i++) if (lines[i].endsWith(`\t${z}`)) return read(i); return null; }
  return { search, nearest, largestIn, count: lines.length - 2 };
}

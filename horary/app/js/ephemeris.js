// Loads Swiss Ephemeris 3 (WebAssembly) and exposes the few calls the app needs.
// Works unchanged in the browser and in Node. The planetary data for 1200 to 2399 CE and
// the fixed-star catalogue are compiled into the module, so no network is ever needed.

export const BODY = {
  Sun: 0, Moon: 1, Mercury: 2, Venus: 3, Mars: 4, Jupiter: 5, Saturn: 6,
  Uranus: 7, Neptune: 8, Pluto: 9, MeanNode: 10, TrueNode: 11,
};

export const FLAG = { SWIEPH: 2, SPEED: 256, EQUATORIAL: 2048, TOPOCTR: 32768, NONUT: 64 };
const MOSHIER = 4;

// The library only touches files that are not there (its data is built in), so the
// WASI file calls can all answer "no such file".
const ERRNO = { SUCCESS: 0, BADF: 8, NOENT: 44 };

function wasiImports(getMemory) {
  const u32 = (ptr, v) => new DataView(getMemory().buffer).setUint32(ptr, v, true);
  return {
    environ_get: () => ERRNO.SUCCESS,
    environ_sizes_get: (countPtr, sizePtr) => { u32(countPtr, 0); u32(sizePtr, 0); return ERRNO.SUCCESS; },
    fd_close: () => ERRNO.SUCCESS,
    fd_fdstat_get: () => ERRNO.BADF,
    fd_fdstat_set_flags: () => ERRNO.BADF,
    fd_prestat_get: () => ERRNO.BADF,
    fd_prestat_dir_name: () => ERRNO.BADF,
    fd_read: () => ERRNO.BADF,
    fd_seek: () => ERRNO.BADF,
    fd_write: () => ERRNO.BADF,
    path_open: () => ERRNO.NOENT,
    proc_exit: (code) => { throw new Error(`Swiss Ephemeris stopped (code ${code})`); },
  };
}

export async function loadEphemeris(wasmBytes) {
  let instance;
  const imports = { wasi_snapshot_preview1: wasiImports(() => instance.exports.memory) };
  ({ instance } = await WebAssembly.instantiate(wasmBytes, imports));
  const x = instance.exports;
  x._initialize();
  x.se_init();

  const pD = x.buf_d(), pS = x.buf_s(), pIn = x.buf_in();
  const outD = (n, offset = 0) => Array.from(new Float64Array(x.memory.buffer, pD + offset * 8, n));
  const outS = () => {
    const bytes = new Uint8Array(x.memory.buffer, pS, 512);
    return new TextDecoder('latin1').decode(bytes.subarray(0, bytes.indexOf(0)));
  };
  const setIn = (s) => {
    const bytes = new TextEncoder().encode(s).subarray(0, 250);
    const target = new Uint8Array(x.memory.buffer, pIn, 256);
    target.fill(0); target.set(bytes);
  };

  // A silent fall-back to the lower-precision Moshier model would break the precision promise.
  const requireSwiss = (flags, what) => {
    const missing = flags < 0 && /not found|outside/.test(outS());
    if (flags < 0 && !missing) throw new Error(`Swiss Ephemeris: ${what}: ${outS()}`);
    if (missing || flags & MOSHIER || !(flags & FLAG.SWIEPH)) throw new Error('This date is outside the planetary data. The app covers the years 1200 to 2399.');
  };

  const api = {
    version() { x.se_version(); return outS(); },

    julday: (y, m, d, hour, gregorian = true) => x.se_julday(y, m, d, hour, gregorian ? 1 : 0),
    revjul(jd, gregorian = true) {
      x.se_revjul(jd, gregorian ? 1 : 0);
      const [year, month, day, hour] = outD(4);
      return { year, month, day, hour };
    },
    /** UTC civil time to Julian day. Returns { tt, ut1 }; houses and planets use ut1. */
    utcToJd(y, m, d, h, min, s, gregorian = true) {
      if (x.se_utc_to_jd(y, m, d, h, min, s, gregorian ? 1 : 0) < 0) throw new Error(`Invalid date or time: ${outS()}`);
      const [tt, ut1] = outD(2);
      return { tt, ut1 };
    },
    deltaT: (jd) => x.se_deltat(jd, FLAG.SWIEPH),
    siderealTime: (jd) => x.se_sidtime(jd),
    /** Equation of time in days (apparent minus mean solar time). */
    equationOfTime(jd) {
      if (x.se_time_equ(jd) < 0) throw new Error(`Equation of time: ${outS()}`);
      return outD(1)[0];
    },

    setTopocentric: (lon, lat, alt = 0) => x.se_set_topo(lon, lat, alt),

    body(jd, id, extraFlags = 0) {
      const used = x.se_calc_ut(jd, id, FLAG.SWIEPH | FLAG.SPEED | extraFlags);
      requireSwiss(used, `body ${id}`);
      const [lon, lat, dist, lonSpeed, latSpeed, distSpeed] = outD(6);
      return { lon, lat, dist, lonSpeed, latSpeed, distSpeed };
    },

    /** cusps[1..12]; system is a Swiss Ephemeris house letter, e.g. 'R' for Regiomontanus. */
    houses(jd, lat, lon, system) {
      const r = x.se_houses(jd, 0, lat, lon, system.charCodeAt(0));
      const a = outD(10, 16), s = outD(10, 48);
      return {
        ok: r >= 0,
        cusps: outD(13), cuspSpeeds: outD(13, 32),
        asc: a[0], mc: a[1], armc: a[2], vertex: a[3],
        ascSpeed: s[0], mcSpeed: s[1],
      };
    },

    star(jd, name, extraFlags = 0) {
      setIn(name);
      const used = x.se_fixstar_ut(jd, FLAG.SWIEPH | FLAG.SPEED | extraFlags);
      if (used < 0) throw new Error(`Fixed star "${name}": ${outS()}`);
      const catalogueName = outS();
      const [lon, lat, , lonSpeed] = outD(6);
      setIn(name);
      const mag = x.se_fixstar_mag() < 0 ? null : outD(1)[0];
      return { name: catalogueName, lon, lat, lonSpeed, magnitude: mag };
    },

    /**
     * event: 'rise' | 'set'. By default the centre of the body on the true horizon, which is when it
     * stands on the Ascendant or Descendant; `visible` gives the upper limb with refraction instead.
     */
    riseSet(jd, id, event, lon, lat, alt = 0, visible = false) {
      const how = (event === 'rise' ? 1 : 2) | (visible ? 0 : 256 | 512); // disc centre, no refraction
      const r = x.se_rise_trans(jd, id, FLAG.SWIEPH, how, lon, lat, alt, 0, 0);
      return r === 0 ? outD(1)[0] : null; // null: the body does not rise or set (polar latitudes)
    },

    /** True altitude above the horizon and azimuth measured from south through west. */
    horizontal(jd, geoLon, geoLat, alt, lon, lat) {
      x.se_azalt(jd, geoLon, geoLat, alt, lon, lat);
      const [azimuth, altitude] = outD(2);
      return { azimuth, altitude };
    },
  };
  return api;
}

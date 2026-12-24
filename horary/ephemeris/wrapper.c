/* Thin WebAssembly wrapper around Swiss Ephemeris 3 (Astrodienst AG, AGPL-3.0).
 * Every function here only forwards to the library; no astronomy is computed in this file.
 * Strings and arrays are exchanged through the static buffers below. */
#include <string.h>
#include "swephexp.h"

#define EXPORT(name) __attribute__((export_name(#name)))

static double out_d[128];
static char   out_s[512];
static char   in_s[256];

EXPORT(buf_d)  double *buf_d(void) { return out_d; }
EXPORT(buf_s)  char *buf_s(void)   { return out_s; }
EXPORT(buf_in) char *buf_in(void)  { return in_s; }

EXPORT(se_init) void se_init(void) { out_s[0] = 0; swe_set_ephe_path("/nonexistent"); }

EXPORT(se_version) void se_version(void) { swe_version(out_s); }

/* calendar: gregflag 1 = Gregorian, 0 = Julian */
EXPORT(se_julday) double se_julday(int y, int m, int d, double h, int greg) { return swe_julday(y, m, d, h, greg); }
EXPORT(se_revjul) void se_revjul(double jd, int greg) {
  int y, m, d; double h;
  swe_revjul(jd, greg, &y, &m, &d, &h);
  out_d[0] = y; out_d[1] = m; out_d[2] = d; out_d[3] = h;
}

/* UTC calendar -> JD in TT (out[0]) and UT1 (out[1]) */
EXPORT(se_utc_to_jd) int se_utc_to_jd(int y, int m, int d, int h, int mi, double s, int greg) {
  out_s[0] = 0;
  return swe_utc_to_jd(y, m, d, h, mi, s, greg, out_d, out_s);
}

EXPORT(se_deltat) double se_deltat(double jd_ut, int iflag) { out_s[0] = 0; return swe_deltat_ex(jd_ut, iflag, out_s); }
EXPORT(se_sidtime) double se_sidtime(double jd_ut) { return swe_sidtime(jd_ut); }
/* equation of time, days: E = LAT - LMT */
EXPORT(se_time_equ) int se_time_equ(double jd_ut) { out_s[0] = 0; return swe_time_equ(jd_ut, out_d, out_s); }

EXPORT(se_set_topo) void se_set_topo(double lon, double lat, double alt) { swe_set_topo(lon, lat, alt); }

/* out[0..5]: lon, lat, dist, speed lon, speed lat, speed dist. Returns flags actually used, <0 on error. */
EXPORT(se_calc_ut) int se_calc_ut(double jd_ut, int ipl, int iflag) {
  out_s[0] = 0;
  return swe_calc_ut(jd_ut, ipl, iflag, out_d, out_s);
}

/* out[0..12] cusps (1-based), out[16..25] ascmc, out[32..44] cusp speeds, out[48..57] ascmc speeds */
EXPORT(se_houses) int se_houses(double jd_ut, int iflag, double lat, double lon, int hsys) {
  double cusps[37], ascmc[10], cs[37], as[10];
  int i, r;
  memset(cusps, 0, sizeof cusps); memset(ascmc, 0, sizeof ascmc);
  memset(cs, 0, sizeof cs); memset(as, 0, sizeof as);
  out_s[0] = 0;
  r = swe_houses_ex2(jd_ut, iflag, lat, lon, hsys, cusps, ascmc, cs, as, out_s);
  for (i = 0; i <= 12; i++) { out_d[i] = cusps[i]; out_d[32 + i] = cs[i]; }
  for (i = 0; i < 10; i++)  { out_d[16 + i] = ascmc[i]; out_d[48 + i] = as[i]; }
  return r;
}

/* star name is read from in_s; the resolved catalogue name is left in out_s, an error text after it */
EXPORT(se_fixstar_ut) int se_fixstar_ut(double jd_ut, int iflag) {
  char star[SE_MAX_STNAME * 2 + 2], err[AS_MAXCH];
  int r;
  err[0] = 0;
  strncpy(star, in_s, sizeof star - 1); star[sizeof star - 1] = 0;
  r = swe_fixstar2_ut(star, jd_ut, iflag, out_d, err);
  strncpy(out_s, r < 0 ? err : star, sizeof out_s - 1); out_s[sizeof out_s - 1] = 0;
  return r;
}
EXPORT(se_fixstar_mag) int se_fixstar_mag(void) {
  char star[SE_MAX_STNAME * 2 + 2], err[AS_MAXCH];
  err[0] = 0;
  strncpy(star, in_s, sizeof star - 1); star[sizeof star - 1] = 0;
  return swe_fixstar2_mag(star, out_d, err);
}

/* rsmi: 1 rise, 2 set, 4 upper transit, 8 lower transit, plus SE_BIT_*. Result JD(UT) in out[0]. */
EXPORT(se_rise_trans) int se_rise_trans(double jd_ut, int ipl, int epheflag, int rsmi,
                                        double lon, double lat, double alt, double press, double temp) {
  double geo[3];
  geo[0] = lon; geo[1] = lat; geo[2] = alt;
  out_s[0] = 0;
  return swe_rise_trans(jd_ut, ipl, NULL, epheflag, rsmi, geo, press, temp, out_d, out_s);
}

/* ecliptic (lon, lat) -> azimuth (from south, westward), true and apparent altitude */
EXPORT(se_azalt) void se_azalt(double jd_ut, double glon, double glat, double alt, double lon, double lat) {
  double geo[3], xin[3];
  geo[0] = glon; geo[1] = glat; geo[2] = alt; xin[0] = lon; xin[1] = lat; xin[2] = 1;
  swe_azalt(jd_ut, SE_ECL2HOR, geo, 0, 0, xin, out_d);
}

/* next (backward=0) or previous (backward=1) time a planet's longitude crosses x */
EXPORT(se_solcross_ut) double se_solcross_ut(double x, double jd_ut, int flag) { out_s[0] = 0; return swe_solcross_ut(x, jd_ut, flag, out_s); }
EXPORT(se_mooncross_ut) double se_mooncross_ut(double x, double jd_ut, int flag) { out_s[0] = 0; return swe_mooncross_ut(x, jd_ut, flag, out_s); }

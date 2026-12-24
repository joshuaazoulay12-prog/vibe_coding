/* Lets the unmodified Swiss Ephemeris source compile for WebAssembly.
 * The library asks the dynamic loader for its own file path (swe_get_library_path);
 * there is no dynamic loader here, so the lookup simply reports "not found". */
#ifndef WASI_SHIM_H
#define WASI_SHIM_H
typedef struct { const char *dli_fname; void *dli_fbase; const char *dli_sname; void *dli_saddr; } Dl_info;
static inline int dladdr(const void *addr, Dl_info *info) { (void)addr; info->dli_fname = 0; return 0; }
#endif

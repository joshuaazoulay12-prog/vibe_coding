// Opens the zip files that e-books and Word documents are: plain and deflated entries, nothing locked.
const TOO_BIG = 400 * 1024 * 1024, damaged = () => new Error('This file is damaged or was not saved to the end. Save or download it again.');

/** { names, has(name), size(name), bytes(name), text(name) } for the bytes of a zip file. Reading a name that is not there gives null. */
export function openZip(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength), entries = new Map(), utf8 = new TextDecoder(); let end = -1;
  for (let i = data.length - 22; i >= Math.max(0, data.length - 65557); i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw damaged(); const count = view.getUint16(end + 10, true); let at = view.getUint32(end + 16, true);
  for (let k = 0; k < count; k++) {
    if (at + 46 > data.length || view.getUint32(at, true) !== 0x02014b50) throw damaged();
    const long = view.getUint16(at + 28, true), next = at + 46 + long + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    entries.set(utf8.decode(data.subarray(at + 46, at + 46 + long)), { locked: !!(view.getUint16(at + 8, true) & 1), method: view.getUint16(at + 10, true), packed: view.getUint32(at + 20, true), size: view.getUint32(at + 24, true), start: view.getUint32(at + 42, true) }); at = next;
  }
  async function bytes(name) {
    const e = entries.get(name); if (!e) return null; if (e.locked) throw new Error('This file is locked with a password. Save an unlocked copy and add that.');
    if (e.size > TOO_BIG || e.start + 30 > data.length || view.getUint32(e.start, true) !== 0x04034b50) throw damaged();
    const from = e.start + 30 + view.getUint16(e.start + 26, true) + view.getUint16(e.start + 28, true), raw = data.subarray(from, from + e.packed); if (e.method === 0) return raw; if (e.method !== 8) throw damaged();
    try { return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch { throw damaged(); }
  }
  return { names: [...entries.keys()], has: (name) => entries.has(name), size: (name) => entries.get(name)?.size ?? 0, bytes, async text(name) { const b = await bytes(name); return b ? readableText(b) : null; } };
}

/** Text out of bytes: by its byte order mark, else UTF-8, else the old Windows alphabet. */
export function readableText(b) {
  const mark = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : null; if (mark) return new TextDecoder(mark).decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}

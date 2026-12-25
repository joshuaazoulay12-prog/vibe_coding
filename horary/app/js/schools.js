// The nine astrologers and where the app's knowledge of each one comes from.
//   book    = the person's own attached book; the rules below were taken from its pages
//   quoted  = no book attached; only what the attached books quote from them
//   general = no book attached and nothing quoted; general knowledge, not checked against a source
// Only `book` lenses count toward the verdict. The rest are shown for comparison until a book is added.
// Houses (Regiomontanus), terms (Ptolemy) and the tropical zodiac are the same for all nine: see FIXED in chart.js.
//
// `uses.lilly` turns on Lilly's own conditions and his rules kind by kind (js/lilly.js). Warnock and Houlding work
// from Christian Astrology and quote it, so it fills in where their books are silent. Frawley teaches several of
// these points differently, so his lens goes without. `ownLove` is Lilly's own finding about who loves more
// (CA 317), the reverse of the older rule he prints at CA 305 and that Warnock follows (35).

export const SOURCES = {
  lilly: { title: 'Christian Astrology, Books I and II', author: 'William Lilly', short: 'CA', pages: 'printed page' },
  frawley: { title: 'Horary Examples', author: 'John Frawley and students', short: 'Frawley', pages: 'printed page' },
  warnock: { title: 'Horary Case Book', author: 'Christopher Warnock', short: 'Warnock', pages: 'PDF page' },
  houlding: { title: 'The Houses: Temples of the Sky', author: 'Deborah Houlding', short: 'Houlding', pages: 'printed page' },
};

export const SCHOOLS = [
  {
    id: 'lilly', name: 'William Lilly', status: 'book', book: 'lilly',
    options: { fiveDegreeSameSign: false },
    uses: { strictures: true, hour: true, moonInHealth: true, stars: 1, outers: 0, antiscia: 0.7, applyPregnant: true, lilly: true, ownLove: true },
  },
  {
    id: 'frawley', name: 'John Frawley', status: 'book', book: 'frawley',
    options: { combust: 8, cazimi: 17.5 / 60, orbs: 'lillyNarrow' },
    uses: { strictures: false, hour: false, moonInHealth: false, stars: 0.4, outers: 0.5, antiscia: 1, applyPregnant: false, lilly: false },
  },
  {
    id: 'warnock', name: 'Christopher Warnock', status: 'book', book: 'warnock',
    options: { triplicity: 'dorothean', fiveDegreeSameSign: false },
    uses: { strictures: true, hour: true, moonInHealth: true, stars: 1, outers: 1, antiscia: 0.7, applyPregnant: true, lilly: true },
  },
  {
    id: 'houlding', name: 'Deborah Houlding', status: 'book', book: 'houlding',
    options: { fiveDegreeSameSign: false },
    uses: { strictures: true, hour: false, moonInHealth: true, stars: 0.5, outers: 0.7, antiscia: 0.5, applyPregnant: true, lilly: true },
  },
  {
    id: 'bonatti', name: 'Guido Bonatti', status: 'quoted', book: null,
    options: { triplicity: 'dorothean', fiveDegreeSameSign: false },
    uses: { strictures: true, hour: false, moonInHealth: true, stars: 0.7, outers: 0, antiscia: 0.5, applyPregnant: true, lilly: true },
    note: 'Quoted in Houlding (36, 46, 118), Warnock (25, 64, 69) and by Lilly. The triplicities set here are general knowledge.',
  },
  {
    id: 'barclay', name: 'Olivia Barclay', status: 'quoted', book: null,
    options: { fiveDegreeSameSign: false },
    uses: { strictures: true, hour: true, moonInHealth: true, stars: 0.7, outers: 0.7, antiscia: 0.5, applyPregnant: true, lilly: true },
    note: 'Quoted in Houlding (72 to 73, 91). Otherwise treated as a follower of Lilly, from general knowledge.',
  },
  {
    id: 'louis', name: 'Anthony Louis', status: 'general', book: null,
    options: { fiveDegreeSameSign: false },
    uses: { strictures: true, hour: false, moonInHealth: true, stars: 0.5, outers: 1, antiscia: 0.3, applyPregnant: true, lilly: true },
    note: 'No attached book. Settings are general knowledge and unverified.',
  },
  {
    id: 'caves', name: 'Wade Caves', status: 'general', book: null,
    options: { fiveDegreeSameSign: false },
    uses: { strictures: true, hour: false, moonInHealth: true, stars: 0.5, outers: 0.3, antiscia: 0.5, applyPregnant: true, lilly: true },
    note: 'No attached book. Settings are general knowledge and unverified.',
  },
  {
    id: 'lavoie', name: 'Alphee Lavoie', status: 'general', book: null,
    options: { fiveDegreeSameSign: false },
    uses: { strictures: true, hour: false, moonInHealth: true, stars: 0.3, outers: 1, antiscia: 0.3, applyPregnant: true, lilly: true },
    note: 'No attached book. Settings are general knowledge and unverified.',
  },
];
export const schoolById = (id) => SCHOOLS.find((s) => s.id === id);

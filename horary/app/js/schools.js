// The nine astrologers and where the app's knowledge of each one comes from.
//   book    = the person's own book is on the shelf from the start; the rules below were taken from its pages
//   quoted  = no book of theirs; only what the books quote from them, and what their own web pages say
//   general = no book of theirs and nothing quoted; general knowledge, and what their own web pages say
// `web` lists those pages. They were found through a web search and read in its extracts, not opened, so they set
// how a column is shown for comparison and never count toward an answer.
// Only `book` lenses count toward the verdict. The rest are shown for comparison until a book is added.
// Houses (Regiomontanus), terms (Ptolemy) and the tropical zodiac are the same for all nine: see FIXED in chart.js.
//
// `uses.lilly` turns on Lilly's own conditions and his rules kind by kind (js/lilly.js). Warnock and Houlding work
// from Christian Astrology and quote it, so it fills in where their books are silent. Frawley teaches several of
// these points differently, so his lens goes without. Bonatti's lens keeps the conditions Lilly shares with the older
// tradition (`lilly`), leaves out Lilly's rules kind by kind (`kinds: false`) and adds his own considerations
// (js/bonatti.js). `ownLove` is Lilly's own finding about who loves more (CA 317), the reverse of the older rule he
// prints at CA 305 and that Warnock follows (35).

export const SOURCES = {
  lilly: { title: 'Christian Astrology, Books I and II', author: 'William Lilly', short: 'CA', pages: 'printed page' },
  frawley: { title: 'Horary Examples', author: 'John Frawley and students', short: 'Frawley', pages: 'printed page' },
  warnock: { title: 'Horary Case Book', author: 'Christopher Warnock', short: 'Warnock', pages: 'PDF page' },
  houlding: { title: 'The Houses: Temples of the Sky', author: 'Deborah Houlding', short: 'Houlding', pages: 'printed page' },
  bonatti: { title: 'Anima Astrologiae', author: 'Guido Bonatti', short: 'Bonatti', pages: 'printed page' },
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
    // Three rulers to a triplicity: 7 to 8. Beams, combustion and the heart of the Sun: 42 to 43. The hour: 12 to 13. He never mentions antiscia.
    id: 'bonatti', name: 'Guido Bonatti', status: 'book', book: 'bonatti',
    options: { triplicity: 'dorothean', fiveDegreeSameSign: false, combust: 7, beams: 12, cazimi: 16 / 60 },
    uses: { strictures: true, hour: true, moonInHealth: true, stars: 1, outers: 0, antiscia: 0, applyPregnant: true, lilly: true, kinds: false, bonatti: true },
    note: 'Rules taken from his own Considerations, in the English edition of 1676. It is free of copyright, so the app brings it along.',
  },
  {
    id: 'barclay', name: 'Olivia Barclay', status: 'quoted', book: null,
    options: { fiveDegreeSameSign: false },
    uses: { strictures: true, hour: true, moonInHealth: true, stars: 0.7, outers: 0.3, antiscia: 0.5, applyPregnant: true, lilly: true, fortuneMoon: true },
    note: 'Quoted in Houlding (72 to 73, 91). From extracts of her work online: the Moon is not void while she still meets the Part of Fortune, and the outer planets only add detail. Otherwise treated as a follower of Lilly.',
    web: [
      { says: 'Judged with Regiomontanus houses.', url: 'https://en.wikipedia.org/wiki/Olivia_Barclay' },
      { says: 'The outer planets usually only add information. Combust within 8\u00BD degrees. Without aspects the Moon is void and nothing happens.', url: 'http://qhdc.org/barclay/guide2.htm' },
      { says: 'Aspects to the Part of Fortune count: a Moon that makes one is not void.', url: 'http://qhdc.org/barclay/exeter.htm' },
      { says: 'The planetary hour is a condition for a valid chart.', url: 'http://qhdc.org/barclay/hours.htm' },
    ],
  },
  {
    id: 'louis', name: 'Anthony Louis', status: 'general', book: null,
    options: { fiveDegreeSameSign: false },
    uses: { strictures: true, hour: false, moonInHealth: true, stars: 0.5, outers: 0.5, antiscia: 0.3, applyPregnant: true, lilly: true },
    note: 'No book of his is here. From his own web pages: Regiomontanus houses, a void Moon as Lilly defines it, and outer planets as extra detail and never as rulers. The rest is general knowledge and unverified.',
    web: [
      { says: 'Tends to use Regiomontanus for horary, to draw on Lilly\u2019s experience.', url: 'https://tonylouis.wordpress.com/2012/08/03/can-modern-planets-be-used-with-traditional-astrology/' },
      { says: 'The outer planets supplement the seven and do not rule signs.', url: 'https://tonylouis.wordpress.com/2021/03/30/the-use-of-modern-planets-in-traditional-astrology/' },
      { says: 'Void of course as Lilly defines it, with the visible planets only.', url: 'https://tonylouis.wordpress.com/2021/05/29/when-is-the-moon-truly-void-of-course/' },
      { says: 'Parallels, critical degrees and early or late degrees in his glossary.', url: 'https://tonylouis.wordpress.com/2012/10/14/a-horary-glossary/' },
      { says: 'The Ascendant\u2019s twelfth-part and its ruler show what is on the mind.', url: 'https://tonylouis.wordpress.com/2017/03/30/twelfth-parts-in-horary/' },
    ],
  },
  {
    id: 'caves', name: 'Wade Caves', status: 'general', book: null,
    options: { fiveDegreeSameSign: false },
    uses: { strictures: true, hour: false, moonInHealth: true, stars: 0.5, outers: 0.3, antiscia: 0.5, applyPregnant: true, lilly: true },
    note: 'No book of his is here. Online he keeps the Part of Fortune the same by day and by night, as this app does, and he teaches the course Houlding wrote. The rest is general knowledge and unverified.',
    web: [
      { says: 'The Part of Fortune is not turned round at night.', url: 'https://www.skyscript.co.uk/fortuna.html' },
      { says: 'What the course he teaches covers: dignities, reception, hours, considerations, timing, stars.', url: 'https://sta.co/pdf/STA_Horary_Practitioners_Course_Online_Prospectus.pdf' },
    ],
  },
  {
    id: 'lavoie', name: 'Alphee Lavoie', status: 'general', book: null,
    options: { fiveDegreeSameSign: false, rulers: 'modern' },
    uses: { strictures: true, hour: false, moonInHealth: true, stars: 0.3, outers: 1, antiscia: 0.3, applyPregnant: true, lilly: false },
    note: 'No book of his is here. From his own web pages: Pluto rules Scorpio, Uranus Aquarius and Neptune Pisces. That these three also count for a void Moon is inferred from it. The rest is general knowledge and unverified.',
    web: [
      { says: 'Uses only the modern rulers, from the Sun to Pluto.', url: 'https://alphee.com/shop/alphees-horary-certification-course/' },
      { says: 'An early Ascendant means that not enough is known yet; the Moon\u2019s last aspect before going void is the most telling; planets in one house count together.', url: 'https://alphee.com/a-question-should-i-hire-this-man/' },
      { says: 'Times by the Moon as seen from the place itself.', url: 'https://alphee.com/a-to-use-parallax-or-not-to-use-parallax/' },
    ],
  },
];
export const schoolById = (id) => SCHOOLS.find((s) => s.id === id);

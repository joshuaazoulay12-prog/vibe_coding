# Horary charts

A horary astrology app. You type a question, the time to the second (AM or PM) and the exact place.
It casts the chart with Swiss Ephemeris, judges it by the rules of traditional astrologers, has
Claude read the books on its shelf page by page, and gives an answer with its reasons and a
confidence from 0 to 100. Every chart is kept, and what really happened, right or wrong, is used to
weigh the next one.

Every chart uses Regiomontanus houses, the terms of Ptolemy and the tropical zodiac.

Horary has no accepted scientific support, and the confidence is not a proven chance of being right.
The Method page of the app says what the tests showed.

## Where it runs

| Where | What works |
| --- | --- |
| As a private artifact on claude.ai | Everything. Charts and books sit in the owner's private storage, and the readings use the owner's own Claude plan |
| From any plain web server, for example `python3 -m http.server --directory app 8000` | Casting, the rules, saving charts in the browser, adding books. The reading by Claude is switched off, and the shelf starts empty; one button puts Bonatti's book on it |

`app/` is the whole app: plain JavaScript modules, no build step.

## What is in the folders

| Folder or file | What it does |
| --- | --- |
| `app/data/` | Swiss Ephemeris 3.02.00 as WebAssembly with its data for 1200 to 2399, 172,219 places with their time zones, and Bonatti's *Anima Astrologiae* of 1676 |
| `app/js/ephemeris.js`, `time.js`, `places.js`, `sky.js`, `lunations.js`, `chart.js`, `edges.js`, `tables.js` | From a clock time and a place to a finished chart, with New and Full Moons, eclipses, and how near the moment stands to a change |
| `app/js/topics.js`, `judge.js`, `paths.js`, `describe.js`, `schools.js` | The kinds of question, the rules the books share, how two planets come together, and the nine astrologers |
| `app/js/lilly.js`, `lilly-terms.js`, `lilly-1-6.js`, `lilly-7.js`, `lilly-8-12.js`, `bonatti.js` | Lilly's own rules, house by house, and Bonatti's considerations, each with its printed page |
| `app/js/finer.js`, `lists.js`, `people.js` | The finer points of a chart, Lilly's longer lists, and the people in it. These describe and never vote |
| `app/js/guess.js`, `kinds.js`, `deadline.js` | The kind of question, the person it is about, whether it is put the other way round, and the last day it names: a first guess from the words, then Claude's check |
| `app/js/voice.js` | Speaks about the right person, and answers in the terms of the question |
| `app/js/reading.js`, `reader.js`, `library.js`, `facts.js`, `checklist.js`, `council.js`, `claims.js`, `asking.js` | The full reading: every page of every book, the check of every quotation against its page, three judgements made apart, every part of the chart, an audit, the answer, and a last check of its sentences against the chart |
| `app/js/talk.js`, `tools.js` | Facts from the web, further questions about a chart, and what Claude may look up while it answers them |
| `app/js/queue.js`, `formats.js`, `pdfs.js`, `scans.js`, `unzip.js`, `markup.js`, `study.js`, `books.js` | Adding books: opening PDF, EPUB, Word, web pages, text and photos of pages, typing out scans, and studying each book page by page |
| `app/js/confidence.js`, `learn.js`, `memory.js` | The 0 to 100 figure, what recorded outcomes change, and the lessons and working rules every later chart gets |
| `app/js/desk.js`, `store.js`, `platform.js` | The work behind the screens, saving, and what the page may use where it runs |
| `app/js/app.js`, `ask.js`, `result.js`, `answer.js`, `folder.js`, `remember.js`, `shelf.js`, `adding.js`, `method.js` and the rest | The screens, the figure and the text report |
| `ephemeris/` | Compiles the unmodified Swiss Ephemeris source to WebAssembly: `ephemeris/build.sh /path/to/swisseph3` |
| `tools/build_places.mjs`, `tools/bonatti.py` | Build the list of places, and Bonatti's book from the public transcription |
| `tests/` | `node --test tests/*.test.mjs`, 168 tests, no books needed |

## What is not here

The four books the rules were first written from are not in this repository and must not be added to
it: three of them are in copyright. The rules are written in our own words, with the page each one
comes from. The one exception is Bonatti's book in the English edition of 1676, whose transcription
is in the public domain (CC0 1.0). The text of the other books, the charts and questions of whoever
uses the app, and the worked examples taken from the books live only in that person's private
storage. A folder named `private/` is ignored by git for the same reason.

## Licence

GNU Affero General Public License 3.0, see `LICENSE`. Swiss Ephemeris is used under the same licence.
Everything else that is not ours is listed in `THIRD-PARTY.md`.

# Horary charts

A horary astrology app. You type a question, the time (AM or PM) and the exact place. It casts the
chart with Swiss Ephemeris, judges it by the rules of traditional astrologers, has Claude read the
books on its shelf page by page, and gives an answer with a confidence from 0 to 100. Every chart is
kept, and what really happened is used to weigh the next one.

Horary has no accepted scientific support, and the confidence is not a proven chance of being right.
The Method page of the app says what the tests showed.

## Where it runs

| Where | What works |
| --- | --- |
| As a private artifact on claude.ai | Everything. Charts and books sit in the owner's private storage, and the readings use the owner's own Claude plan |
| From any plain web server, for example `python3 -m http.server --directory app 8000` | Casting, the rules, saving charts in the browser, adding books. The reading by Claude is switched off, and the shelf starts empty |

`app/` is the whole app: plain JavaScript modules, no build step.

## What is in the folders

| Folder or file | What it does |
| --- | --- |
| `app/data/` | Swiss Ephemeris 3.02.00 as WebAssembly, with its data for 1200 to 2399, and 172,219 places with their time zones |
| `app/js/ephemeris.js`, `time.js`, `places.js`, `sky.js`, `chart.js`, `tables.js` | From a clock time and a place to a finished chart |
| `app/js/topics.js`, `judge.js`, `paths.js`, `describe.js`, `schools.js` | The kinds of question, the rules the books share, how two planets come together, and the nine astrologers |
| `app/js/lilly.js`, `lilly-terms.js`, `lilly-1-6.js`, `lilly-7.js`, `lilly-8-12.js` | Lilly's own rules, house by house, each with its printed page |
| `app/js/guess.js` | First guess, from the words, of the kind of question, the person it is about and whether it is put the other way round. Claude checks it (`reader.js`), and it can be changed on the chart |
| `app/js/voice.js` | Speaks about the right person, and answers in the terms of the question |
| `app/js/reader.js`, `library.js`, `books.js`, `facts.js` | The full-book reading, the check of every quotation against its page, and adding a book |
| `app/js/confidence.js`, `learn.js` | The 0 to 100 figure, and what recorded outcomes change |
| `app/js/desk.js`, `store.js`, `platform.js` | The work behind the screens, saving, and what the page may use where it runs |
| `app/js/app.js`, `ask.js`, `result.js`, `folder.js`, `shelf.js`, `method.js` and the rest | The screens and the figure |
| `ephemeris/` | Compiles the unmodified Swiss Ephemeris source to WebAssembly: `ephemeris/build.sh /path/to/swisseph3` |
| `tools/build_places.mjs` | Builds the list of places |
| `tests/` | `node --test tests/*.test.mjs`, 53 tests, no books needed |

## What is not here

The books are not in this repository and must not be added to it: three of them are in copyright. The
rules are written in our own words, with the page each one comes from. The text of the books, the
charts and questions of whoever uses the app, and the worked examples taken from the books live only
in that person's private storage. A folder named `private/` is ignored by git for the same reason.

## Licence

GNU Affero General Public License 3.0, see `LICENSE`. Swiss Ephemeris is used under the same licence.
Everything else that is not ours is listed in `THIRD-PARTY.md`.

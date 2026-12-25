# Third-party material

| What | Where it is used | Licence |
| --- | --- | --- |
| Swiss Ephemeris 3.02.00, Copyright (C) 2026 Astrodienst AG, Switzerland. Authors: Dieter Koch and Alois Treindl. Source: https://github.com/aloistr/swisseph3 | `app/data/swisseph3.wasm`, compiled from the unmodified source by `ephemeris/build.sh` | GNU AGPL 3.0 (the notice is below) |
| GeoNames, https://www.geonames.org, by way of the npm packages `cities.json` and `all-the-cities` | `app/data/places.txt`: names, coordinates and search ranking | Creative Commons Attribution 4.0. Changed: selected, joined and reformatted |
| Time-zone boundaries, https://github.com/evansiroky/timezone-boundary-builder, by way of the npm package `geo-tz` | `app/data/places.txt`: the time zone of each place | Open Database License 1.0 (contains data from OpenStreetMap contributors) |
| tz-lookup, `@photostructure/tz-lookup@11.8.0` | Loaded from jsDelivr when coordinates are typed | CC0 1.0 |
| PDF.js, `pdfjs-dist@6.5.438`, Mozilla Foundation, with its decoders for scanned pages: OpenJPEG (JPEG 2000) and PDFium's JBIG2 and fax decoder | Loaded from jsDelivr when a PDF book is added | Apache 2.0; OpenJPEG BSD 2-Clause; PDFium BSD 3-Clause |
| *Anima Astrologiae*, London 1676: Guido Bonatti's 146 considerations in Henry Coley's English, published by William Lilly. Text transcribed by the Early English Books Online Text Creation Partnership (EEBO-TCP, A48494), https://github.com/textcreationpartnership/a48494 | `app/data/bonatti.json`, made from the transcription by `tools/bonatti.py`. The one book that comes with the app | CC0 1.0. Changed: set as plain text page by page, marks for damaged letters resolved or left out |
| IM Fell French Canon, by Igino Marini; Alegreya Sans, by Juan Pablo del Peral | Loaded from Google Fonts | SIL Open Font License 1.1 |

Apart from Bonatti's 1676 text, the books the app reads are not part of this repository and must not
be added to it. The rules in `app/js` are written in our own words, with the page they come from.

## Swiss Ephemeris notice


      License conditions
      ------------------

      This file is part of Swiss Ephemeris.

      Swiss Ephemeris is distributed with NO WARRANTY OF ANY KIND.  No author
      or distributor accepts any responsibility for the consequences of using it,
      or for whether it serves any particular purpose or works at all, unless he
      or she says so in writing.

      Swiss Ephemeris is made available by its authors under a dual licensing
      system. The software developer, who uses any part of Swiss Ephemeris
      in his or her software, must choose between one of the two license models,
      which are
      a) GNU Affero General Public License (AGPL)
      b) Swiss Ephemeris Professional License

      The choice must be made before the software developer distributes software
      containing parts of Swiss Ephemeris to others, and before any public
      service using the developed software is activated.

      If the developer choses the AGPL software license, he or she must fulfill
      the conditions of that license, which includes the obligation to place his
      or her whole software project under the AGPL or a compatible license.
      See https://www.gnu.org/licenses/agpl-3.0.html

      If the developer choses the Swiss Ephemeris Professional license,
      he must follow the instructions as found in http://www.astro.com/swisseph/
      and purchase the Swiss Ephemeris Professional Edition from Astrodienst
      and sign the corresponding license contract.

      The License grants you the right to use, copy, modify and redistribute
      Swiss Ephemeris, but only under certain conditions described in the License.
      Among other things, the License requires that the copyright notices and
      this notice be preserved on all copies.

      Authors of the Swiss Ephemeris: Dieter Koch and Alois Treindl

      The authors of Swiss Ephemeris have no control or influence over any of
      the derived works, i.e. over software or services created by other
      programmers which use Swiss Ephemeris functions.

      The names of the authors or of the copyright holder (Astrodienst) must not
      be used for promoting any software, product or service which uses or contains

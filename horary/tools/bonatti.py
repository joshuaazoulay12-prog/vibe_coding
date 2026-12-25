"""Turns the Text Creation Partnership's transcription of Anima Astrologiae (London, 1676) into app/data/bonatti.json.

The transcription (EEBO-TCP A48494) is in the public domain under CC0 1.0. Get it with
  git clone --depth 1 https://github.com/textcreationpartnership/A48494
and run
  python3 -I tools/bonatti.py <folder>/A48494.xml app/data/bonatti.json

What it does: keeps the text page by page with the printed page numbers, joins words parted at the end of a line, writes the long s
as s, and puts a dot where the transcribers could not read a letter. Nothing else is changed, the old spelling and the printer's
own mistakes included.
"""
import json
import re
import sys
import xml.etree.ElementTree as ET

TEI = '{http://www.tei-c.org/ns/1.0}'
BLOCK = {'p', 'head', 'div', 'closer'}
LINE = {'l', 'opener', 'dateline', 'signed', 'salute', 'trailer', 'figure', 'argument', 'epigraph', 'q', 'lg', 'list', 'item', 'table', 'row', 'note'}


def pages_of(path):
    pages, now = [], {'p': None, 't': []}

    def walk(e):
        nonlocal now
        tag = e.tag.replace(TEI, '')
        if tag == 'pb':
            pages.append(now)
            now = {'p': e.get('n'), 't': []}
        elif tag == 'g':
            now['t'].append({'char:EOLhyphen': '', 'char:V': 'V', 'char:punc': '\u25aa'}.get(e.get('ref'), ''))
        elif tag == 'gap':
            now['t'].append('\u2022')
        elif tag != 'desc':
            now['t'].append('\n\n' if tag in BLOCK else '\n' if tag in LINE else ' | ' if tag == 'cell' else '')
            now['t'].append(re.sub(r'\s+', ' ', e.text or ''))
            for child in e:
                walk(child)
                now['t'].append(re.sub(r'\s+', ' ', child.tail or ''))
            if tag in {'p', 'head', 'div'}:
                now['t'].append('\n\n')

    walk(ET.parse(path).getroot().find(TEI + 'text'))
    pages.append(now)
    return pages


def tidy(parts):
    t = ''.join(parts).replace('\u017f', 's').replace('\u01b2', 'U')
    t = re.sub(r' *\n *', '\n', re.sub(r'[ \t]+', ' ', t))
    return re.sub(r'\n{3,}', '\n\n', t).strip()


def main(source, target):
    pages = []
    for i, page in enumerate(pages_of(source)):
        text = tidy(page['t'])
        if text:
            pages.append({'n': i, **({'p': int(page['p'])} if (page['p'] or '').isdigit() else {}), 't': text})
    book = {
        'id': 'bonatti', 'title': 'Anima Astrologiae', 'author': 'Guido Bonatti', 'lens': 'bonatti', 'short': 'Bonatti', 'builtIn': True, 'free': True,
        'about': 'His 146 Considerations in the English edition of 1676, published by William Lilly. Free of copyright: the text is the public transcription of the '
                 'Text Creation Partnership (EEBO-TCP A48494). Page numbers are the printed ones. A dot \u2022 stands for a letter nobody could read. The title page also '
                 'names aphorisms by Cardan, but the transcription ends with Bonatti\u2019s part.',
        'pageCount': len(pages), 'pdfPages': len(pages), 'characters': sum(len(p['t']) for p in pages), 'parts': 1,
    }
    with open(target, 'w', encoding='utf-8') as f:
        json.dump({'book': book, 'pages': pages}, f, ensure_ascii=False, separators=(',', ':'))
    print(len(pages), 'pages,', book['characters'], 'characters')


if __name__ == '__main__':
    main(*sys.argv[1:3])

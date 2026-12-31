"""Adds the letters that Turkish needs to the two fonts, built from parts of the same fonts. All other letters stay as they are.
Needs Python with fontTools and brotli. Not part of the build: the finished fonts are in src/fonts. The unchanged ones, which it starts from:
  git show c2cf86c:src/fonts/bagel-fat-one.woff2 > old/bagel-fat-one.woff2     (and londrina-solid.woff2)
  python scripts/letters.py old src/fonts
"""
import sys
from copy import deepcopy
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates

CHANGED = 'Changed for the game Sore Loser in 2026: letters for Turkish added.'


def add(font, name, glyph, width, char=None):
    """A new letter at the end, so that no other letter moves."""
    font.setGlyphOrder(font.getGlyphOrder() + [name])
    font['glyf'].glyphs[name] = glyph
    font['glyf'].glyphOrder = font.getGlyphOrder()
    glyph.recalcBounds(font['glyf'])
    font['hmtx'][name] = (width, glyph.xMin)
    if char:
        for table in font['cmap'].tables:
            table.cmap[ord(char)] = name


def part(font, source, picked, move=lambda x, y: (x, y)):
    """A closed line from some points of another letter. Each is the number of a point, or a new point (x, y, on the line)."""
    coords, _, flags = font['glyf'][source].getCoordinates(font['glyf'])
    points = [p if isinstance(p, tuple) else (*coords[p], flags[p] & 1) for p in picked]
    glyph = TTGlyphPen(None).glyph()
    glyph.numberOfContours, glyph.endPtsOfContours = 1, [len(points) - 1]
    glyph.coordinates = GlyphCoordinates([tuple(round(v) for v in move(x, y)) for x, y, _ in points])
    glyph.flags = bytearray(on for _, _, on in points)
    return glyph


def bowl(font, picked, middle, bottom, sx, sy):
    """The sign over the soft g is the U of the same font: the arms 330 shorter, everything smaller, and opened a little."""
    return part(font, 'U', picked, lambda x, y: ((x - middle) * sx + (15 if x > middle else -15), ((y - 330 if y > 560 else y) - bottom) * sy))


def together(font, base, mark, dx, dy):
    pen = TTGlyphPen(font.getGlyphSet())
    pen.addComponent(base, (1, 0, 0, 1, 0, 0))
    pen.addComponent(mark, (1, 0, 0, 1, dx, dy))
    glyph = pen.glyph()
    glyph.components[0].flags = 0x0604  # the first part gives the width, and the parts may lie over each other
    glyph.components[1].flags = 0x0004
    return glyph


def same_gaps(font, new):
    """The new letters keep the distance to their neighbours that the letter has which they are made from."""
    order = font.getGlyphID
    for lookup in font['GPOS'].table.LookupList.Lookup:
        for table in lookup.SubTable:
            if lookup.LookupType != 2:
                continue
            first = table.Coverage.glyphs
            if table.Format == 2:
                for classes in (table.ClassDef1.classDefs, table.ClassDef2.classDefs):
                    classes.update({n: classes[old] for n, old in new.items() if old in classes})
            else:
                for pairs in table.PairSet:
                    records = pairs.PairValueRecord
                    for n, old in new.items():
                        for r in [r for r in records if r.SecondGlyph == old]:
                            copy = type(r)()
                            copy.SecondGlyph, copy.Value1, copy.Value2 = n, getattr(r, 'Value1', None), getattr(r, 'Value2', None)
                            records.append(copy)
                    records.sort(key=lambda r: order(r.SecondGlyph))
                    pairs.PairValueCount = len(records)
                table.PairSet += [table.PairSet[first.index(old)] for old in new.values() if old in first]
                table.PairSetCount = len(table.PairSet)
            first += [n for n, old in new.items() if old in first]


def keep_dots(font):
    """f and i written as one sign lose the dot, and in Turkish that is another letter: not in text with lang="tr"."""
    table = font['GSUB'].table
    latin = deepcopy(table.ScriptList.ScriptRecord[0])
    latin.ScriptTag = 'latn'
    turkish = otTables.LangSysRecord()
    turkish.LangSysTag, turkish.LangSys = 'TRK ', deepcopy(latin.Script.DefaultLangSys)
    turkish.LangSys.FeatureIndex = [i for i in turkish.LangSys.FeatureIndex if table.FeatureList.FeatureRecord[i].FeatureTag != 'liga']
    turkish.LangSys.FeatureCount = len(turkish.LangSys.FeatureIndex)
    latin.Script.LangSysRecord, latin.Script.LangSysCount = [turkish], 1
    table.ScriptList.ScriptRecord.append(latin)
    table.ScriptList.ScriptCount += 1


def finish(font, new, names, path):
    same_gaps(font, new)
    if 'GDEF' in font:
        font['GDEF'].table.GlyphClassDef.classDefs.update({n: 1 for n in new})
    font['OS/2'].ulUnicodeRange1 |= 1 << 2  # Latin Extended-A
    font['OS/2'].ulCodePageRange1 |= 1 << 4  # Turkish
    table = font['name']
    for number, text in names.items():
        table.setName(text, number, 3, 1, 0x409)
    table.setName(table.getDebugName(5) + '; Turkish letters added', 5, 3, 1, 0x409)
    table.setName(CHANGED, 10, 3, 1, 0x409)
    font.save(path)


def bagel(old, new):
    f = TTFont(f'{old}/bagel-fat-one.woff2', recalcTimestamp=False)
    width = lambda n: f['hmtx'][n][0]
    arms = [*range(0, 13), *range(14, 18), *range(24, 36)]
    add(f, 'breve.part', bowl(f, arms, 332, -3, .56, .5), 0)
    add(f, 'breve.case.part', bowl(f, arms, 332, -3, .6, .54), 0)
    add(f, 'dot.part', part(f, 'i', range(0, 12)), 0)
    add(f, 'cedilla.part', part(f, 'ccedilla', [49, *range(0, 14), (292, 15, 1), (338, 15, 1)]), 0)
    add(f, 'gbreve', together(f, 'g', 'breve.part', 268, 555), width('g'), '\u011f')
    add(f, 'Gbreve', together(f, 'G', 'breve.case.part', 366, 758), width('G'), '\u011e')
    add(f, 'scedilla', together(f, 's', 'cedilla.part', 20, -10), width('s'), '\u015f')
    add(f, 'Scedilla', together(f, 'S', 'cedilla', 80, 6), width('S'), '\u015e')
    add(f, 'Idotaccent', together(f, 'I', 'dot.part', 15, 211), width('I'), '\u0130')
    keep_dots(f)
    finish(f, {'gbreve': 'g', 'Gbreve': 'G', 'scedilla': 's', 'Scedilla': 'S', 'Idotaccent': 'I'}, {}, f'{new}/bagel-fat-one.woff2')


def londrina(old, new):
    f = TTFont(f'{old}/londrina-solid.woff2', recalcTimestamp=False)
    width = lambda n: f['hmtx'][n][0]
    arms = [0, 1, 2, 3, 4, 7, 8, 9, 10, 11, 12, *range(14, 23), *range(25, 34), 36]
    add(f, 'breve.part', bowl(f, arms, 256, -16, .6, .47), 0)
    add(f, 'dot.part', part(f, 'i', range(22, 36)), 0)
    add(f, 'dotlessi', part(f, 'i', range(0, 22)), width('i'), '\u0131')
    add(f, 'gbreve', together(f, 'g', 'breve.part', 240, 590), width('g'), '\u011f')
    add(f, 'Gbreve', together(f, 'G', 'breve.part', 250, 752), width('G'), '\u011e')
    add(f, 'scedilla', together(f, 's', 'cedilla', 140, -2), width('s'), '\u015f')
    add(f, 'Scedilla', together(f, 'S', 'cedilla', 150, 8), width('S'), '\u015e')
    add(f, 'Idotaccent', together(f, 'I', 'dot.part', 25, 175), width('I'), '\u0130')
    # "Londrina Solid" is a reserved name: a changed font has to have another one.
    names = {1: 'Sore Loser Small', 3: '1.002;SoreLoserSmall-Regular', 4: 'Sore Loser Small Regular', 6: 'SoreLoserSmall-Regular'}
    finish(f, {'dotlessi': 'i', 'gbreve': 'g', 'Gbreve': 'G', 'scedilla': 's', 'Scedilla': 'S', 'Idotaccent': 'I'}, names, f'{new}/sore-loser-small.woff2')


if __name__ == '__main__':
    bagel(*sys.argv[1:])
    londrina(*sys.argv[1:])

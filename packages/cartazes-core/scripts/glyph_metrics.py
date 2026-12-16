"""Gera src/glyph-metrics.json (alturas reais dos glifos) a partir das fontes.
Uso: pip install fonttools && python3 scripts/glyph_metrics.py  (na pasta packages/cartazes-core)"""
import json
from fontTools.ttLib import TTFont

FONTS = {
    'display': 'fonts/Anton-Regular.ttf',
    'body': 'fonts/RobotoCondensed-Bold.ttf',
    'marker': 'fonts/PermanentMarker-Regular.ttf',
}
chars = ''.join(chr(c) for c in range(0x20, 0x7F)) + 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ°ªº½¼¾'
out = {}
for key, path in FONTS.items():
    f = TTFont(path)
    cm = f.getBestCmap(); g = f['glyf']; u = f['head'].unitsPerEm
    d = {}
    for ch in chars:
        if ord(ch) not in cm:
            continue
        gl = g[cm[ord(ch)]]
        if hasattr(gl, 'yMax') and gl.numberOfContours != 0:
            d[ch] = [round(gl.yMax / u, 4), round(gl.yMin / u, 4)]
    out[key] = {'capHeight': round(f['OS/2'].sCapHeight / u, 4) or 0.7, 'glyphs': d}
open('src/glyph-metrics.json', 'w').write(json.dumps(out, separators=(',', ':')))
print({k: len(v['glyphs']) for k, v in out.items()})

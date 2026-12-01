"""Build the MCB companion's shipped data + assets from the sibling ../_mcb_extract datamine.

usage: python tools/build_data.py [--strict] [--force]

In:   ../_mcb_extract/data/app/*.json (built there by tools/build_app_data.py) + game art / fonts in
      ../_mcb_extract/recovered/ (UI numbers: ../_mcb_extract/code/procedural/08_ui_survey.md)
Out:  data/data.js          window.MCB = {...} (the only data file the app loads)
      data/provenance.json  every shipped asset -> its source file in the extract (not loaded by the app)
      assets/<group>/*      sticker, icon, card-frame and UI art (lossless WebP, never upscaled) and the game's fonts
Guards (A-provenance-guards): every path in data.js exists and has provenance; --strict exits non-zero on any error.
"""
import json
import os
import re
import sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.dirname(APP)
X = os.path.join(WS, '_mcb_extract')
REC = os.path.join(X, 'recovered')
DATA = os.path.join(X, 'data', 'app')
sys.path.insert(0, os.path.join(WS, 'tools', 'app'))
from assets import Shipper  # noqa: E402

STRICT = '--strict' in sys.argv
sh = Shipper(APP, REC, force='--force' in sys.argv)
errors = sh.errors


def load(name):
    with open(os.path.join(DATA, f'{name}.json'), encoding='utf-8') as f:
        return json.load(f)


def res(path):
    """res://X -> path under recovered/"""
    return path[len('res://'):] if path.startswith('res://') else path


def img(path, group, size=None):
    return sh.ver(sh.ship(res(path), group, size=size))


# ---------------------------------------------------------------- card bases (08_ui_survey.md § 1.1, 5.2)
# effect-line face / lip, box-shadow tint and cost-number shadow per card colour: StickerEffect_<C>.tscn,
# Card_<C>.tscn DescriptionBoxShadow, Cost_Candy_<C>.tscn LabelSettings (values copied unchanged)
COLOURS = {
    'Blue': ('#2C8FFF', '#3861E9', '#1D34EC', '#2337E9'),
    'Purple': ('#8842FD', '#7000DC', '#4500EF', '#4801EB'),
    'Teal': ('#23BF7D', '#007456', '#1E7388', '#1E7287'),
    'Green': ('#79A200', '#506D00', '#8AA90D', '#7B9713'),
    'Orange': ('#D54E51', '#A13236', '#A3196B', '#9F1C69'),
    'Holo': ('#C734FD', '#8603AF', '#7900FF', '#8711FE'),
}
CB = 'Art/Textures/Cardbases/'
bases = []
for cid, (face, lip, boxsh, costsh) in COLOURS.items():
    candy = f'Art/Textures/Icons/Icon_Cost_Candy_{cid}_Texture.png'
    if not os.path.isfile(os.path.join(REC, candy)):
        candy = 'Art/Textures/Icons/Icon_Cost_Candy_Texture.png'   # Blue / Teal reuse the base candy (§ 1.3)
    bases.append({
        'id': cid, 'face': face, 'lip': lip, 'boxShadow': boxsh, 'costShadow': costsh,
        'bg': img(f'{CB}CardBase_{cid}_Background_Texture.png', 'card'),
        'box': img(f'{CB}CardBase_{cid}_Box_Texture.png', 'card'),
        'cost': img(f'{CB}CardBase_{cid}_Cost_Background_Texture.png', 'card'),
        'candy': img(candy, 'card'),
        **({'edgeHolo': img(f'{CB}CardBase_Holo_Edge_Texture.png', 'card')} if cid == 'Holo' else {}),
    })
ui = {
    'boxShadow': img(f'{CB}CardBase_Box_Shadow_Texture.png', 'card'),
    'edge': img(f'{CB}CardBase_Edge_Base_Texture.png', 'card'),
    'cardShadow': img(f'{CB}CardBase_Shadow_Texture.png', 'card'),
    'star': img('Art/Textures/UI/LittleStar_Texture.png', 'ui'),
    'goldEdge': img('Art/Textures/VFX/Gold_Edge_Texture.png', 'ui', size=512),
    'holoEdge': img('Art/Textures/VFX/Holo_Edge_Texture.png', 'ui', size=512),
}
fonts = {w: sh.ver(sh.copy(f'Art/Fonts/Grandstander-{n}.ttf', 'fonts'))
         for w, n in ((500, 'Medium'), (600, 'SemiBold'), (800, 'ExtraBold'), (900, 'Black'))}

# ---------------------------------------------------------------- text icons ([icon=name], Utu.cs:31)
icons = {}
for name, d in load('icons').items():
    if d.get('texture'):
        icons[name] = img(d['texture'], 'icons', size=64)

# ---------------------------------------------------------------- stickers
STK = load('stickers')
keywords = {k: {'t': v['title'], 'd': v['description']} for k, v in load('keywords').items()}
used_icons = set()
stickers, index = [], {}
# not offered: NameLabel is the runtime name tag (no art file; built by LabelStickerInitialize,
# res://Core/Collections/CollectionsPack.cs:82; Can Drop FALSE, factor 0)
LEFT_OUT = {'NameLabel'}
for s in STK:
    if s['id'] in LEFT_OUT:
        continue
    tex = re.sub(r'\.png$', '', res(s['texture'])) + '_Texture.png'
    t = s['text']
    rec = {
        'id': s['id'], 'n': s['name'], 'r': s['rarity'][0], 'c': s['categories'], 'cc': s['candy_cost'],
        'sc': s['script'], 'kw': s['keywords'], 'tr': s['triggers'], 'mx': s['mechanics'],
        'img': img(tex, 'stickers'),
    }
    if 'by_q' in t:
        rec['t'] = t['by_q']
    else:
        rec['tpl'] = t.get('template') or ''
    if s['name_source'] != 'id':
        rec['ns'] = 1
    a = s['audit']
    if a['verdict'] in ('differs', 'omits'):
        rec['a'] = [a['verdict'][0], a['note']]
    st = s.get('stars') or {}
    if st and st.get('kind') != 'none':
        rec['sv'] = [st.get('kind'), st.get('stars_1'), st.get('stars_holo2'), st.get('stars_per_candy'),
                     st.get('note') or '']
    if s['turns_into'] and s['turns_into']['stickers']:
        rec['into'] = s['turns_into']['stickers']
    for txt in rec.get('t', []) + [rec.get('tpl', '')]:
        used_icons |= set(re.findall(r'\[icon=([^\]]+)\]', txt))
    for k in rec['kw']:
        if k not in keywords:
            errors.append(f'sticker {s["id"]}: keyword {k} has no tooltip')
    index[s['id']] = len(stickers)
    stickers.append(rec)
missing_icons = sorted(i for i in used_icons if i not in icons)
if missing_icons:
    errors.append(f'text uses icons with no art: {missing_icons}')

# ---------------------------------------------------------------- synergy links between stickers (graph_links.json)
with open(os.path.join(X, 'data', 'graph_links.json'), encoding='utf-8') as f:
    G = json.load(f)
channels, links, seen = [], [], set()
for l in G['links']:
    a, b = l['from'], l['to']
    if not (a.startswith('sticker:') and b.startswith('sticker:')):
        continue
    ia, ib = index.get(a[8:]), index.get(b[8:])
    if ia is None or ib is None:
        errors.append(f'link to unknown sticker {a} -> {b}')
        continue
    ch = l.get('ch') or l.get('via') or ''
    if ch not in channels:
        channels.append(ch)
    key = (ia, ib, channels.index(ch))
    if key not in seen:
        seen.add(key)
        links.append(list(key))
against = [[index[a[8:]], index[b[8:]]] for a, b in G['against']
           if a.startswith('sticker:') and b.startswith('sticker:') and a[8:] in index and b[8:] in index]

out = {'bases': bases, 'ui': ui, 'fonts': fonts, 'icons': icons, 'keywords': keywords, 'stickers': stickers,
       'channels': channels, 'links': links, 'against': against}


def walk(o):
    if isinstance(o, dict):
        for v in o.values():
            yield from walk(v)
    elif isinstance(o, list):
        for v in o:
            yield from walk(v)
    elif isinstance(o, str) and o.startswith('assets/'):
        yield o


sh.check(walk(out))
for e in errors:
    print('ERROR', e)
if errors and STRICT:
    sys.exit(1)
os.makedirs(os.path.join(APP, 'data'), exist_ok=True)
with open(os.path.join(APP, 'data', 'data.js'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('window.MCB=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
sh.write_provenance()
print(f'stickers {len(stickers)} | icons {len(icons)} | links {len(links)} on {len(channels)} channels | '
      f'against {len(against)} | assets {len(sh.prov)} | errors {len(errors)}')
stamp = os.path.join(WS, 'tools', 'app', 'stamp_cache.py')
if os.path.isfile(stamp) and os.path.isfile(os.path.join(APP, 'index.html')):
    os.system(f'python "{stamp}" "{APP}"')

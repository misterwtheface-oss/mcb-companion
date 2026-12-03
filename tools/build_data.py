"""Build the MCB companion's shipped data + assets from the sibling ../_mcb_extract datamine.

usage: python tools/build_data.py [--strict] [--force]

In:   ../_mcb_extract/data/app/*.json (built there by tools/build_app_data.py) + game art / fonts in
      ../_mcb_extract/recovered/ (UI numbers: ../_mcb_extract/code/procedural/08_ui_survey.md)
Out:  data/data.js          window.MCB = {...} (the only data file the app loads)
      data/provenance.json  every shipped asset -> its source file in the extract (not loaded by the app)
      assets/<group>/*      sticker, icon, card-frame and UI art (lossless WebP, never upscaled) and the game's fonts
Guards (A-provenance-guards): every path in data.js exists and has provenance; --strict exits non-zero on any error.
"""
import hashlib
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
from PIL import Image  # noqa: E402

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


def wh(path):
    """native pixel size of a source image (the card window lays stickers out by it)"""
    full = os.path.join(REC, res(path))
    if not os.path.isfile(full):
        return [160, 150]
    with Image.open(full) as im:
        return list(im.size)


def text(key):
    return TEXT.get(key) or ''


with open(os.path.join(X, 'data', 'text_en.json'), encoding='utf-8') as f:
    TEXT = json.load(f)


def table(name):
    with open(os.path.join(X, 'data', 'tables', f'{name}.json'), encoding='utf-8') as f:
        t = json.load(f)
    return t['rows'] if isinstance(t, dict) else t


def tscn_textures(path):
    """{node name: texture path} for TextureRect overrides in a .tscn (plus its ext_resource map)"""
    src = open(os.path.join(REC, res(path)), encoding='utf-8').read()
    ext = dict((m[1], m[0]) for m in re.findall(r'\[ext_resource type="Texture2D"[^\]]*path="([^"]+)" id="([^"]+)"', src))
    out = {}
    for blk in re.split(r'\n(?=\[node )', src):
        n = re.match(r'\[node name="([^"]+)"', blk)
        t = re.search(r'\ntexture = ExtResource\("([^"]+)"\)', blk)
        if n and t and t.group(1) in ext:
            out[n.group(1)] = ext[t.group(1)]
    return out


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
        'wh': wh(tex),
        # drop rules (02_stickers.md § 8-9): [can drop, drop factor, stage mask early|mid|late = 1|2|4]
        'dp': [int(s['drop']['can_drop']), s['drop']['factor'],
               sum(b for st, b in (('early', 1), ('mid', 2), ('late', 4)) if st in s['drop']['stages'])],
    }
    if s['unlock']['all'] or s['unlock']['any']:
        rec['ul'] = [s['unlock']['all'], s['unlock']['any']]
    if 'by_q' in t:
        rec['t'] = t['by_q']
    else:
        rec['tpl'] = t.get('template') or ''
    if s['name_source'] != 'id':
        rec['ns'] = 1
    a = s['audit']
    if a['verdict'] in ('differs', 'omits'):
        rec['a'] = [a['verdict'][0], a['note']]
    if s.get('tips'):
        # hidden-effect tooltips (../_mcb_extract/data/sticker_tips.json): game keyword-tooltip style, code-cited
        rec['tips'] = [[t['title'], t['text']] for t in s['tips']]
        for t in s['tips']:
            used_icons.update(re.findall(r'\[icon=([^\]]+)\]', t['text']))
            for k in re.findall(r'\[keyword=([^\]]+)\]', t['text']):
                if k.upper().replace(' ', '').replace(':', '') not in keywords and k not in keywords:
                    errors.append(f'sticker {s["id"]}: tooltip keyword {k} has no game tooltip')
    st = s.get('stars') or {}
    if st and st.get('kind') != 'none':
        rec['sv'] = [st.get('kind'), st.get('stars_1'), st.get('stars_holo2'), st.get('stars_per_candy'),
                     st.get('note') or '']
        sl = st.get('slots')
        if sl and sl.get('by') in ('above', 'below'):
            rec['sv'].append([sl['by'], sl['q1'], sl['q2']])   # expected stars per position 0-7 (star_value.py)
        elif sl:
            errors.append(f'sticker {s["id"]}: star slots by {sl.get("by")} not shown by the app')
    if s.get('aliases'):
        rec['al'] = s['aliases']   # search-only names from the art (sticker_aliases.json)
    if s['drop']['excluded_from_themes']:
        rec['xb'] = s['drop']['excluded_from_themes']   # ExcludeFromBoosterThemes: never from that theme's pack
    if s['turns_into'] and s['turns_into']['stickers']:
        rec['into'] = s['turns_into']['stickers']
    sub = s.get('sub_text')
    if sub:
        # the card's second text box under the line (GetCardSubDescription: usually the token's own tooltip, e.g.
        # Carrot -> CarrotCounter) + its badge icon (GetSubLabelType); one string when no copy count changes it
        q = sub.get('by_q') or [sub.get('template') or '']
        rec['sub'] = q[0] if len(set(q)) == 1 else q
        if sub.get('badge'):
            rec['sb'] = sub['badge']
        used_icons |= set(re.findall(r'\[icon=([^\]]+)\]', ''.join(q) + (sub.get('badge') or '')))
    for txt in rec.get('t', []) + [rec.get('tpl', '')]:
        used_icons |= set(re.findall(r'\[icon=([^\]]+)\]', txt))
    # generic group icon (leaf / fruit / shieldcategory / snake) for each token group the line produces, from the
    # code's produces rows (../_mcb_extract makes_groups); skipped when the text already shows that icon
    mg = [g['icon'] for g in s.get('makes_groups', []) if f"[icon={g['icon']}]" not in ''.join(rec.get('t', [])) + rec.get('tpl', '')]
    if mg:
        rec['mg'] = mg
        used_icons |= set(mg)
    for k in rec['kw']:
        if k not in keywords:
            errors.append(f'sticker {s["id"]}: keyword {k} has no tooltip')
    index[s['id']] = len(stickers)
    stickers.append(rec)
# art variants: ids sharing one script with identical rows apart from art (Bug1-4, Candy1-3, Clue/Clue2/Clue3;
# 02_stickers.md § 2 "Several ids share one script"). The game merges them into one effect line (Card.cs:1227-1268),
# so the app lists one sticker per set: the first id carries 'alts', the others 'alt' -> first; all share one name.
by_row = {}
for k, (s, rec) in enumerate(zip([x for x in STK if x['id'] not in LEFT_OUT], stickers)):
    sig = json.dumps([s['script'], s['rarity'], s['categories'], s['params'], s['drop'], s['unlock'], s['candy_cost'],
                      s['text'].get('by_q') or s['text'].get('template')], sort_keys=True)
    by_row.setdefault(sig, []).append(k)
for ks in by_row.values():
    if len(ks) < 2:
        continue
    head = stickers[ks[0]]
    name = re.sub(r'\s*\d+$', '', head['n'])
    head['alts'] = ks[1:]
    # only the head is searched, so it carries every version's art names (Bug2 ladybug, Bug3 dragonfly ...)
    al = list(dict.fromkeys(a for k in ks for a in stickers[k].get('al', [])))
    if al:
        head['al'] = al
    for k in ks:
        stickers[k]['n'] = name
        if k != ks[0]:
            stickers[k]['alt'] = ks[0]
missing_icons = sorted(i for i in used_icons if i not in icons)
if missing_icons:
    errors.append(f'text uses icons with no art: {missing_icons}')

# ---------------------------------------------------------------- toys (03_items.md)
toys, toy_index, toy_icons = [], {}, set()
for t in load('toys'):
    tx = t['text']
    rec = {'id': t['id'], 'n': t['name'], 'r': t['rarity'][0], 'img': img(t['texture'], 'toys', size=256),
           't': tx.get('en') or tx.get('template') or ''}
    if tx.get('status') != 'exact':
        rec['blank'] = 1
    if t['unlock']['all'] or t['unlock']['any']:
        rec['ul'] = [t['unlock']['all'], t['unlock']['any']]
    if t['keywords']:
        rec['kw'] = t['keywords']
        errors += [f'toy {t["id"]}: keyword {k} has no tooltip' for k in t['keywords'] if k not in keywords]
    if t['sub_text']:   # second text box (GetSubLabel), same look as a sticker line's
        rec['sub'] = t['sub_text'].get('en') or t['sub_text'].get('template') or ''
        if t['sub_text'].get('badge'):
            rec['sb'] = t['sub_text']['badge']
        toy_icons.update(re.findall(r'\[icon=([^\]]+)\]', rec['sub'] + rec.get('sb', '')))
    toy_icons.update(re.findall(r'\[icon=([^\]]+)\]', rec['t']))
    mg = [g['icon'] for g in t.get('makes_groups', []) if f"[icon={g['icon']}]" not in rec['t']]
    if mg:
        rec['mg'] = mg
        toy_icons.update(mg)
    toy_index[t['id']] = len(toys)
    toys.append(rec)
missing_icons = sorted(i for i in toy_icons if i not in icons)
if missing_icons:
    errors.append(f'toy text uses icons with no art: {missing_icons}')

# ---------------------------------------------------------------- achievements named by unlocks
ACH = load('achievements')
achievements = {}


def need(ul, what):
    for ids in ul or []:
        for a in ids:
            if a not in ACH:
                errors.append(f'{what}: unknown achievement {a}')
            else:
                achievements[a] = [ACH[a]['title'] or a, ACH[a]['description'] or '']


for r in stickers + toys:
    need(r.get('ul'), r['id'])

# ---------------------------------------------------------------- synergy links (graph_links.json)
# one index space: stickers 0..S-1, toys S..S+T-1 (tokens are the channels between them, not units here)
with open(os.path.join(X, 'data', 'graph_links.json'), encoding='utf-8') as f:
    G = json.load(f)


def unit(u):
    kind, _, uid = u.partition(':')
    if kind == 'sticker':
        return index.get(uid)
    if kind == 'toy':
        return None if uid not in toy_index else len(stickers) + toy_index[uid]
    return False   # token: not a unit in the app


channels, links, seen = [], [], set()
for l in G['links']:
    ia, ib = unit(l['from']), unit(l['to'])
    if ia is False or ib is False:
        continue
    if ia is None or ib is None:
        if l['from'] != 'sticker:NameLabel' and l['to'] != 'sticker:NameLabel':
            errors.append(f'link to unknown unit {l["from"]} -> {l["to"]}')
        continue
    ch = l.get('ch') or l.get('via') or ''
    if ch not in channels:
        channels.append(ch)
    key = (ia, ib, channels.index(ch))
    if key not in seen:
        seen.add(key)
        links.append(list(key))
against = []
for a, b in G['against']:
    ia, ib = unit(a), unit(b)
    if ia not in (None, False) and ib not in (None, False):
        against.append([ia, ib])

# ---------------------------------------------------------------- decks (shipped in data/decks.js, loaded on demand)
DECKS = load('decks')
base_ids = [b['id'] for b in bases]
deck_out = {}


def ship_deck(did, what):
    if did in deck_out:
        return
    if did not in DECKS:
        errors.append(f'{what}: unknown deck {did}')
        return
    cards = []
    for c in DECKS[did]:
        if c['base'] not in base_ids:
            errors.append(f'deck {did}: card base {c["base"]} not shipped')
            continue
        st = []
        for s in c['stickers']:
            if s['id'] not in index:
                errors.append(f'deck {did}: unknown sticker {s["id"]}')
                continue
            st.append(str(index[s['id']]) + {'holo': 'h', 'gold': 'g', 'worn': 'w'}.get(s.get('finish'), ''))
        cards.append(f'{base_ids.index(c["base"])}:{",".join(st)}')
    deck_out[did] = cards


# ---------------------------------------------------------------- starter packs (05_run_economy_meta.md § 3.2)
# grid icon = StarterPackIcon_<Theme>.tscn: "Deck" + "Sticker" TextureRects over the base scene's defaults
# (res://Art/UI/StarterPackIcon.tscn); panel = ChooseStarterPack.tscn Notepad + StarterPack.tscn card stack
ICON_BASE = tscn_textures('res://Art/UI/StarterPackIcon.tscn')
starters = []
for p in load('starter_packs'):
    if p['hidden']:
        continue
    tex = {**ICON_BASE, **tscn_textures(p['icon_scene'])}
    theme = re.sub(r'^New', '', p['icon_scene'].rsplit('StarterPackIcon_', 1)[1][:-5])
    if p['toy'] not in toy_index:
        errors.append(f'starter {p["id"]}: unknown toy {p["toy"]}')
    ship_deck(p['deck'], p['id'])
    need([p['unlock']['all'], p['unlock']['any']], p['id'])
    starters.append({'id': p['id'], 'n': theme, 'd': p['description'], 'toy': toy_index.get(p['toy']),
                     'deck': p['deck'], 'coins': p['coins'], 'ul': [p['unlock']['all'], p['unlock']['any']],
                     'deckImg': img(tex['Deck'], 'starter'), 'stImg': img(tex['Sticker'], 'starter', size=128)})
starter_ui = {
    'notepad': img('Art/Textures/StarterPack/StarterPack_Notepad_Texture.png', 'starter'),
    'cardBack': img('Art/Textures/StarterPack/Card_Blue_Texture.png', 'starter'),
    'lock': img('Art/Textures/StarterPack/Lock_Texture.png', 'starter'),
}

# ---------------------------------------------------------------- booster packs (05_run_economy_meta.md § 6.1, § 7.2, § 9)
# picture = the pack as the game draws it (art + stacked title labels + overlays), rendered by Godot from
# BoosterPack_Product_<X>.tscn: ../_mcb_extract/data/renders/packs/<Id>.png (tools/render_packs.py, 08_ui_survey.md § 9);
# title text = the scene's Label key
PACK_RENDERS = os.path.join(X, 'data', 'renders', 'packs')
def godot_color(v):
    r, g, b, a = (float(x) for x in v.split(','))
    return '#%02x%02x%02x' % tuple(round(max(0, min(1, c)) * 255) for c in (r, g, b))


def tscn_labels(path):
    """{label node path: {settings key: value}} for Size/Title labels, with LabelSettings sub-resources resolved"""
    src = open(os.path.join(REC, res(path)), encoding='utf-8').read()
    subs = {}
    for m in re.finditer(r'\[sub_resource type="LabelSettings" id="([^"]+)"\]\n(.*?)(?=\n\[|\Z)', src, re.S):
        subs[m.group(1)] = {k: godot_color(c) for k, c in re.findall(r'^(\w+) = Color\(([^)]+)\)', m.group(2), re.M)}
    out = {}
    for blk in re.split(r'\n(?=\[node )', src):
        n = re.match(r'\[node name="([^"]+)"(?:[^\]]*parent="([^"]+)")?', blk)
        if not n:
            continue
        key = (n.group(2) + '/' if n.group(2) else '') + n.group(1)
        d = {}
        ls = re.search(r'\nlabel_settings = SubResource\("([^"]+)"\)', blk)
        if ls:
            d['settings'] = subs.get(ls.group(1), {})
        t = re.search(r'\ntext = "([^"\n]+)', blk)
        if t:
            d['text'] = t.group(1)
        tex = re.search(r'\ntexture = ExtResource\("([^"]+)"\)', blk)
        if tex:
            d['tex'] = tex.group(1)
        out[key] = d
    ext = dict((m[1], m[0]) for m in re.findall(r'\[ext_resource type="Texture2D"[^\]]*path="([^"]+)" id="([^"]+)"', src))
    return out, ext


PACK_BASE, PACK_BASE_EXT = tscn_labels('res://Core/BoosterPackStore/BoosterPacks/BoosterPack_Product.tscn')
POOLS = load('reward_pools')
BP_POOL = {e['reward']: e['weight'] for e in POOLS['BoosterPacks'] if e['type'] == 'BoosterPack'}
# story options that hand out one pack (Content/StorySelections.dat: Daytrip rows name the pool in Parameter1);
# Playtime and Forest trip reach their pools through a ChanceBetween / SpendWithChance step (05 § 9)
STORY_POOL = {r['Parameter1']: r for r in table('StorySelections') if r['Parameter1'].startswith('Story-')
              and r['Selection'] == 'Daytrip'}
STORY_LABEL = {'Story-PlaytimeNeung': 'Playtime story: 60% chance', 'Story-PlaytimeSamantha': 'Playtime story: 60% chance',
               'Story-ForestBooster': 'Forest trip story: pay 3 coins, 50% chance'}
packs = []
for p in load('booster_packs'):
    lab, ext = tscn_labels(p['scene'])
    look = {k: {**v, **lab.get(k, {})} for k, v in PACK_BASE.items()}
    art = {**PACK_BASE_EXT, **ext}.get(look.get('Size/BoosterPackTextureRect', {}).get('tex'))   # Space = base default
    if not art:
        errors.append(f'booster {p["id"]}: no pack art in {p["scene"]}')
        continue
    shot = os.path.join(PACK_RENDERS, f'{p["id"]}.png')
    if not os.path.isfile(shot):
        errors.append(f'booster {p["id"]}: no render (run ../_mcb_extract/tools/render_packs.py)')
        continue
    title = text((look.get('Size/Title/Label') or {}).get('text', ''))
    if not title:
        errors.append(f'booster {p["id"]}: no title text')
    rec = {'id': p['id'], 'n': title.title().replace("'S ", "'s ").replace(' & ', ' & '), 'img': sh.ver(sh.ship(shot, 'packs', size=540)),
           'r': p['rarity'][0], 'price': p['price'], 'stock': p['stock'], 'count': p['count'],
           'special': p['guaranteed_specials'], 'src': p['source'],
           'w': BP_POOL.get(p['id'], 0)}
    if p['source'] == 'pool':
        rows = POOLS.get(p['pool']) or []
        rec['pool'] = [[index[e['reward']], e['weight']] for e in rows if e['type'] == 'Sticker' and e['reward'] in index]
        if len(rec['pool']) != len(rows):
            errors.append(f'booster {p["id"]}: pool {p["pool"]} has rows the app does not ship')
    elif p['source'] == 'theme':
        rec['theme'] = p['forced_theme']
    get = []
    for pid, rows in POOLS.items():
        if pid.startswith('Story-') and any(e['reward'] == p['id'] and e['type'] == 'BoosterPack' for e in rows):
            st = STORY_POOL.get(pid)
            label = STORY_LABEL.get(pid) or (st and 'Day trip story: ' + text(st['DescriptionLocalizationKey']).strip())
            if not label:
                errors.append(f'booster {p["id"]}: story pool {pid} has no label')
                continue
            get.append(label)
    if get:
        rec['story'] = get
    if p['unlock']['all'] or p['unlock']['any']:
        rec['ul'] = [p['unlock']['all'], p['unlock']['any']]
        need(rec['ul'], p['id'])
    packs.append(rec)
pack_ui = {'guaranteed': text('BOOSTERPACK_LABEL_GUARANTEED')}

# ---------------------------------------------------------------- sticker collection book (../_mcb_extract/tools/build_collection.py)
# pages in the game's order, each the empty page (silhouette spots, as before collecting) + the stickers' spots in % of
# the page so the app lays the sticker art over it; the book order is the sticker order in the app
COLL = load('collection')
book = []
for pg in COLL['pages']:
    shot = os.path.join(X, 'data', 'renders', 'collection', f'{pg["id"]}_empty.png')
    W, H = pg['size']
    spots = []
    for st in pg['stickers']:
        if st['id'] not in index:
            errors.append(f'collection {pg["id"]}: {st["id"]} not shipped')
            continue
        w, h = stickers[index[st['id']]]['wh']
        spots.append([index[st['id']]] + [round(v * 100, 3) for v in (st['x'] / W, st['y'] / H, w / W, h / H)])
    book.append({'id': pg['id'], 'n': pg['name'], 'img': sh.ver(sh.ship(shot, 'book', size=1280)), 'ar': [W, H],
                 'spots': spots})
book_order = [index[i] for i in COLL['order'] if i in index]

# ---------------------------------------------------------------- opponents (04_opponents_ai_challenges.md § 4, 6, 8)
OPP = load('opponents')
DIFF = {'relaxed': 'R', 'normal': 'N', 'hard': 'H'}


def family(oid):
    """Char1-A1-D1 -> Char1, Char1-A1-Boss -> Char1-Boss, Boss1-RELAXED -> Boss1"""
    k = re.sub(r'-(A1|RELAXED|NORMAL)(?=-|$)', '', oid)
    return re.sub(r'-D\d+$', '', k)


def portrait(scene):
    p = os.path.basename(res(scene))[:-5]
    t = tscn_textures(scene)
    if t:
        return img(next(iter(t.values())), 'portraits', size=256)
    for cand in (p, p.replace('Patissiere', 'Patissier')):
        f = f'Art/Textures/Portraits/{cand}_Texture.png'
        if os.path.isfile(os.path.join(REC, f)):
            return img(f, 'portraits', size=256)
    errors.append(f'no portrait art for {scene}')
    return None


fams = {}
for o in OPP:
    if not o['enabled']:
        continue
    k = family(o['id'])
    f = fams.setdefault(k, {'id': k, 'n': o['name'], 'img': portrait(o['avatar']), 'ai': o['ai'], 'rows': {}})
    var = re.search(r'Portrait_Character_\d+_(\w+)\.tscn', o['avatar'])
    if var and var.group(1) not in f['n']:
        f['n'] = f"{o['name']} ({ {'Patissiere': 'Patissière', 'Fruit': 'Fruits'}.get(var.group(1), var.group(1)) })"
    if o['unlock']['all'] or o['unlock']['any']:
        f['ul'] = [o['unlock']['all'], o['unlock']['any']]
        need(f['ul'], o['id'])
    for t in o['toys']:
        if t not in toy_index:
            errors.append(f'opponent {o["id"]}: unknown toy {t}')
    ship_deck(o['deck'], o['id'])
    dv = DIFF.get(o['difficulty']) or ('R' if '-RELAXED' in o['id'] else 'N' if '-NORMAL' in o['id'] else 'H')
    key = dv + (str(o['day']) if o['day'] else '')
    if key in f['rows']:
        errors.append(f'opponent {o["id"]}: two rows for {k} {key}')
    f['rows'][key] = [o['deck'], [toy_index[t] for t in o['toys'] if t in toy_index]]

# which pools put each family in a run; challenge bosses per ChallengeBoss*.cs (04 § 8)
SECTIONS = [('daily', 'Daily battles'), ('elite', 'Super battles'), ('w1', 'Week 1 boss'), ('w2', 'Week 2 boss'),
            ('w3', 'Tournament'), ('challenge', 'Challenge bosses'), ('story', 'Story battles')]
POOL_SECTION = {'Combat': 'daily', 'EliteCombat': 'elite', 'Boss-W1': 'w1', 'Boss-W2': 'w2', 'Boss-W3-1': 'w3',
                'Boss-W3-2': 'w3', 'Boss-W3': 'w3', 'Combat-Dnd': 'story'}
pool_fav = {}
for r in table('CombatPools'):
    sec = POOL_SECTION.get(re.sub(r'-D\d+$', '', r['Id']))
    k = family(r['OpponentId'])
    if sec and k in fams:
        fams[k].setdefault('sec', [])
        if sec not in fams[k]['sec']:
            fams[k]['sec'].append(sec)
        day = re.search(r'-D(\d+)$', r['Id'])
        pool_fav.setdefault(sec, {})[day.group(1) if day else ''] = int(r['Fav'])
CHALLENGE_OPP = {'Gisele': 'Challenge-Boss1', 'Leonardo': 'ChallengeBossLeonardo', 'Dragon': 'Challenge-BossDragon',
                 'Amit': 'Challenge-Boss2'}
for r in table('ChallengeBosses'):
    k = CHALLENGE_OPP.get(r['Id'])
    if r['Enabled'] != 'TRUE' or not k:
        continue
    if k not in fams:
        errors.append(f'challenge boss {r["Id"]}: no opponent {k}')
        continue
    fams[k]['sec'] = ['challenge']
    fams[k]['n'] = text(r['Name']) or fams[k]['n']
    fams[k]['rule'] = text(r['Description'])
opponents = [f for f in fams.values() if f.get('sec')]
for f in opponents:
    f['who'] = next(o['name'] for o in OPP if family(o['id']) == f['id'])
    if f['sec'] == ['story']:
        f['n'] += ' (D&D story)'   # the Dnd story event's battle (Content/StoryEventPools.dat line 4)

# ---------------------------------------------------------------- daily activities (05 § 5.4, § 7)
EVROW = {r['Id']: r for r in table('Events')}
ETYPE = {r['Id']: r for r in table('EventTypes')}
# what each activity does, in plain words (05_run_economy_meta.md § 7.1-7.12, § 8)
ACT_NOTE = {
    'TreasureHunt': 'Dig 1 or 2 times; each dig gives a free random sticker.',
    'FleaMarket': '3 ready-made cards with 3-4 stickers each (your main themes), priced 2-7 coins.',
    'Shop-small': '3 stickers for sale (Common / Rare 2 coins, Legendary 3); reroll once for 1 coin.',
    'Shop-medium': '5 stickers for sale; reroll once for 2 coins.',
    'Shop-large': '5 stickers for sale (the 8 in the data is capped by the shelf); reroll once for 3 coins.',
    'ToyBox': 'Pick 1 of 3 random toys you do not own, or skip.',
    'CardTrade': 'Swap one card for one of 3 offers: one more sticker, all from one theme you are not playing.',
    'StickerBookTrade': 'Swap your whole sticker book for the same number of random stickers.',
    'Combat': 'An extra card battle.',
    'ClawMachine': '5 prizes (70% toys, 30% booster packs), 2 coins per try; 30% to get the prize you aimed for.',
    'VendingMachine': '12 capsules for 2 coins each: 1 Gold sticker and 4 plain stickers (2-3 copies each).',
    'BoosterPackStore': '3 booster packs (3 stickers each, one of them Holo or Gold).',
    'ArchaeologySite': 'Open 1 or 2 piles: dinosaur eggs, 16% Holo, 4% Gold.',
    'EliteCombat': 'A super battle against a tougher opponent: 2 reward picks. Once per run.',
    'RecyclingCenter': 'Destroy up to 2 cards to thin your deck (their stickers are lost). Once per week.',
    'StickerUpgrade-Holo': 'Pick 1 of 5 plain stickers on your cards: 90% it turns Holo, 10% Worn.',
    'StickerUpgrade-Gold': 'Pick 1 of 5 plain stickers on your cards: 90% it turns Gold, 10% Worn.',
    'TimeCapsule': 'Store up to 3 cards or toys for a later run, or take out what an earlier run left.',
    'Story': 'A story event with choices (booster packs, shops, coins, upgrades).',
}
DAYS = ['1', '2', '3', '4', '8', '9', '10', '11', '15', '16', '17', '18']
acts = {}
totals = {d: 0 for d in DAYS}
for r in table('ScheduleSelectionPools'):
    m = re.fullmatch(r'HourSelection-D(\d+)', r['Id'])
    if not m:
        continue
    d, ev = m.group(1), EVROW.get(r['EventId'])
    if ev is None:
        errors.append(f'activity pool {r["Id"]}: unknown event {r["EventId"]}')
        continue
    fam = re.sub(r'-[DW]\d+$', '', r['EventId'])
    key = 'Story' if fam.startswith('Story-') else fam
    tip = ev['EventTooltip'] or ETYPE[ev['EventTypeId']]['EventTooltip']
    if key not in acts:
        name = {'Combat': 'Extra card battle', 'Story': 'Story event'}.get(key) or text(tip)
        if key.startswith('StickerUpgrade-'):
            name += ' (' + key.split('-')[1] + ')'
        acts[key] = {'id': key, 'n': name, 'w': {}, 'note': ACT_NOTE.get(key, ''),
                     'img': img(ev['EventTexturePath'] or ETYPE[ev['EventTypeId']]['EventTexturePath'], 'events', size=192)}
    a = acts[key]
    a['w'][d] = a['w'].get(d, 0) + int(r['Weight'])
    totals[d] += int(r['Weight'])
    if ev['LimitPerRun']:
        a['limit'] = int(ev['LimitPerRun'])
    ul = [[x for x in ev['UnlockRequirement'].split(';') if x], [x for x in ev['UnlockRequirement (AnyOf)'].split(';') if x]]
    if (ul[0] or ul[1]) and key != 'Story':
        a['ul'] = ul
        need(ul, key)
    if not a['note']:
        errors.append(f'activity {key}: no description')
activities = sorted(acts.values(), key=lambda a: -sum(a['w'].values()))

out = {'bases': bases, 'ui': ui, 'fonts': fonts, 'icons': icons, 'keywords': keywords, 'stickers': stickers,
       'toys': toys, 'channels': channels, 'links': links, 'against': against, 'achievements': achievements,
       'starters': starters, 'starterUi': starter_ui, 'opponents': opponents, 'sections': SECTIONS,
       'fav': pool_fav, 'activities': activities, 'actTotals': totals, 'packs': packs, 'packUi': pack_ui, 'book': book, 'bookOrder': book_order,
       # reward odds per difficulty (02_stickers.md § 8 step 1; RunInfo.cs:228-242)
       'rarityOdds': {'Relaxed': [75, 18, 7], 'Normal': [80, 15, 5], 'Hard': [85, 12, 3]}}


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
# decks.js is loaded on demand by app.js, so its ?v= stamp travels in data.js
decks_js = 'window.MCB_DECKS=' + json.dumps(deck_out, ensure_ascii=False, separators=(',', ':')) + ';\n'
out['decksJs'] = 'data/decks.js?v=' + hashlib.md5(decks_js.encode('utf-8')).hexdigest()[:8]
with open(os.path.join(APP, 'data', 'decks.js'), 'w', encoding='utf-8', newline='\n') as f:
    f.write(decks_js)   # card = "<base index>:<sticker index>[h|g|w],..."
with open(os.path.join(APP, 'data', 'data.js'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('window.MCB=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')

# Installable app (PWA tier 2, user 2026-12-02): the game's title logo (MyCard_Logo.png, downscale only, Lanczos) on
# the app's --bg field -> assets/app/*.png + manifest.webmanifest. Plain icons fill ~86% of the tile; the maskable one
# keeps the logo inside the 80% safe circle. A missing logo is an error.
LOGO = 'Art/Textures/Logo/MyCard_Logo.png'
BG = (0x2a, 0x1a, 0x6e)
icon_ver = {}
if not os.path.isfile(os.path.join(REC, LOGO)):
    print(f'ERROR app icon: logo missing {LOGO}')
    if STRICT:
        sys.exit(1)
else:
    logo = Image.open(os.path.join(REC, LOGO)).convert('RGBA')
    logo = logo.crop(logo.getbbox())
    os.makedirs(os.path.join(APP, 'assets', 'app'), exist_ok=True)
    for fn, fill, px in (('icon-192.png', 0.86, 192), ('icon-512.png', 0.86, 512),
                         ('icon-512-maskable.png', 0.62, 512), ('apple-touch-icon.png', 0.8, 180)):
        rel = f'assets/app/{fn}'
        tile = Image.new('RGBA', (px, px), BG + (255,))
        s = fill * px / max(logo.size)
        a = logo.resize((round(logo.width * s), round(logo.height * s)), Image.LANCZOS)
        tile.alpha_composite(a, ((px - a.width) // 2, (px - a.height) // 2))
        tile.convert('RGB').save(os.path.join(APP, rel), 'PNG', optimize=True)
        sh.prov[rel] = LOGO
        icon_ver[fn] = sh.ver(rel)
    bg = '#%02x%02x%02x' % BG
    man = {'name': 'My Card Is Better Than Your Card! Companion', 'short_name': 'MCB Companion',
           'description': 'Starter decks, stickers with their synergies, toys, packs and battles of '
                          'My Card Is Better Than Your Card!, plus a card crafter.',
           'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'any',
           'background_color': bg, 'theme_color': bg,
           'icons': [{'src': icon_ver['icon-192.png'], 'sizes': '192x192', 'type': 'image/png'},
                     {'src': icon_ver['icon-512.png'], 'sizes': '512x512', 'type': 'image/png'},
                     {'src': icon_ver['icon-512-maskable.png'], 'sizes': '512x512', 'type': 'image/png',
                      'purpose': 'maskable'}]}
    with open(os.path.join(APP, 'manifest.webmanifest'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(man, f, indent=2)
        f.write('\n')
# Offline (sw.js): every URL the app can fetch beyond the shell, exactly as requested (with ?v=), so one online visit
# caches the whole app. The version hashes the stamped URLs, so it also rotates when a file's bytes change.
urls = sorted(set(walk(out)) | {out['decksJs']})
with open(os.path.join(APP, 'precache-list.json'), 'w', encoding='utf-8', newline='\n') as f:
    json.dump({'v': hashlib.md5('\n'.join(urls).encode()).hexdigest()[:8], 'urls': urls}, f, indent=0)
    f.write('\n')
sh.write_provenance()
print(f'starters {len(starters)} | opponents {len(opponents)} | decks {len(deck_out)} | toys {len(toys)} | '
      f'activities {len(activities)} | packs {len(packs)} | achievements {len(achievements)}')
print(f'stickers {len(stickers)} | icons {len(icons)} | links {len(links)} on {len(channels)} channels | '
      f'against {len(against)} | assets {len(sh.prov)} | errors {len(errors)}')
stamp = os.path.join(WS, 'tools', 'app', 'stamp_cache.py')
if os.path.isfile(stamp) and os.path.isfile(os.path.join(APP, 'index.html')):
    os.system(f'python "{stamp}" "{APP}"')

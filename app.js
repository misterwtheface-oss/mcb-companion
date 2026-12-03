'use strict';
/* MCB companion: build prep. Starter decks (landing), sticker book with synergies, toys, battles and activities, and the
   card crafter. One card = a base colour + stickers; stickers of the same script class merge into one effect line whose
   quantity = copies + Holo copies (game: res://Core/Card/Card.cs:1227-1268, :1828); lines fire top to bottom.
   Data: window.MCB (data/data.js) and window.MCB_DECKS (data/decks.js, loaded on demand), built by tools/build_data.py. */
const FEATURES = { synergy: true, keywordTips: true, codeNotes: true, starValue: true };
const D = window.MCB;
const S = D.stickers, T = D.toys, NS = S.length;
const BY_ID = Object.fromEntries(S.map((s, i) => [s.id, i]));
const FIN = ['none', 'holo', 'gold', 'worn'];
const FIN_LABEL = { none: 'Plain', holo: 'Holographic', gold: 'Gold', worn: 'Worn' };
const FIN_CODE = { h: 'holo', g: 'gold', w: 'worn' };
const RAR = { C: 'Common', R: 'Rare', L: 'Legendary' };
// sticker categories (Stickers.dat "Category"); quest = the Fantasy theme (FantasySet forces it, 05 § 7.2)
const CAT_NAME = { general: 'General', candy: 'Candy', draw: 'Draw', bug: 'Bug', fish: 'Fish', dino: 'Dinosaur',
  quest: 'Fantasy', fruit: 'Fruit', robot: 'Robot', farm: 'Farm', vehicle: 'Vehicle', detective: 'Detective',
  flower: 'Flower', music: 'Music', sport: 'Sports', pirate: 'Pirate', shield: 'Shield', star: 'Star', snow: 'Snow',
  hfever: 'High Fever', lfever: 'Low Fever' };
const CATS = Object.entries(S.flatMap(s => s.c).reduce((m, c) => (m[c] = (m[c] || 0) + 1, m), {}))
  .sort((a, b) => b[1] - a[1]).map(([c]) => c);
const catName = c => CAT_NAME[c] || c;
const canon = u => u < NS && S[u].alt !== undefined ? S[u].alt : u;

// ---------------------------------------------------------------- fonts (versioned URLs from the data build)
(function fonts() {
  const css = Object.entries(D.fonts).map(([w, u]) =>
    `@font-face{font-family:'Grandstander';font-weight:${w};font-display:swap;src:url('${u}') format('truetype')}`).join('');
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
})();

// ---------------------------------------------------------------- small helpers
const $ = sel => document.querySelector(sel);
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pct = (a, b) => b ? (a / b * 100 >= 10 ? Math.round(a / b * 100) : (a / b * 100).toFixed(1).replace(/\.0$/, '')) + '%' : '–';
function rich(t) {
  let h = esc(t || '');
  h = h.replace(/\[icon=([^\]]+)\]/g, (m, n) => D.icons[n] ? `<img class="icon" alt="${n}" src="${D.icons[n]}">` : n);
  h = h.replace(/\[keyword=([^\]]+)\]/g, '<span class="kw">$1</span>');
  h = h.replace(/\[color=#?([0-9a-fA-F]{6,8})\]/g, '<span style="color:#$1">').replace(/\[\/color\]/g, '</span>');
  h = h.replace(/\[b\]/g, '<b>').replace(/\[\/b\]/g, '</b>');
  h = h.replace(/\[p\]\[\/p\]|\[p\]/g, '<br>').replace(/\[\/p\]/g, '');
  h = h.replace(/\[table=\d+\]/g, '<span class="tbl">').replace(/\[\/table\]/g, '</span>')
    .replace(/\[cell\]\s*/g, '<span class="cell">').replace(/\s*\[\/cell\]\s*/g, '</span>').replace(/\n/g, '<br>');
  h = h.replace(/\[\/?(center|i|u|wave|shake|outline_size|outline_color|font_size)[^\]]*\]/g, '');
  return `<span class="rt">${h}</span>`;
}
const stickerText = (s, q = 1) => s.t ? s.t[Math.min(q, s.t.length) - 1] : (s.tpl || '');
// the line's second text box (GetCardSubDescription, mostly the token's own tooltip) with its badge icon (GetSubLabelType)
function subHtml(s, q = 1) {
  if (!s.sub) return '';
  const t = Array.isArray(s.sub) ? s.sub[Math.min(q, s.sub.length) - 1] : s.sub;
  return `<div class="sub">${s.sb ? `<span class="sb">${rich(s.sb)}</span>` : ''}${rich(t)}</div>`;
}
// token groups the line produces (code produces rows): the group's generic icon on the line's top-left corner
const mgHtml = s => s.mg ? `<span class="mg">${s.mg.map(n => rich(`[icon=${n}]`)).join('')}</span>` : '';
function unlockText(ul, short) {
  if (!ul || (!ul[0].length && !ul[1].length)) return '';
  const name = a => !D.achievements[a] ? esc(a) : short ? `<b>${esc(D.achievements[a][0])}</b>`
    : `<b>${esc(D.achievements[a][0])}</b> <span class="dim">(${esc(D.achievements[a][1])})</span>`;
  const parts = [];
  if (ul[0].length) parts.push(ul[0].map(name).join(' and '));
  if (ul[1].length) parts.push((ul[1].length > 1 ? 'one of ' : '') + ul[1].map(name).join(' / '));
  return parts.join(', plus ');
}

// ---------------------------------------------------------------- decks.js (on demand)
let decksReady = null;
function loadDecks() {
  if (window.MCB_DECKS) return Promise.resolve();
  if (!decksReady) {
    decksReady = new Promise((ok, fail) => {
      const sc = document.createElement('script');
      sc.src = D.decksJs || 'data/decks.js';
      sc.onload = ok; sc.onerror = fail;
      document.head.appendChild(sc);
    });
  }
  return decksReady;
}
// "<base index>:<sticker index>[h|g|w],..." -> {base, stickers:[{i, f}]}
function parseCard(str) {
  const [b, st] = str.split(':');
  return { base: D.bases[+b].id, stickers: (st || '').split(',').filter(Boolean).map(t => {
    const m = t.match(/^(\d+)([hgw]?)$/);
    return { i: +m[1], f: FIN_CODE[m[2]] };
  }) };
}
// identical cards grouped: [{card, n}]
function deckGroups(id) {
  const g = new Map();
  for (const c of (window.MCB_DECKS || {})[id] || []) {
    if (!g.has(c)) g.set(c, { card: parseCard(c), n: 0 });
    g.get(c).n++;
  }
  return [...g.values()];
}
function deckCount(id) {
  const d = (window.MCB_DECKS || {})[id] || [];
  return { cards: d.length, stickers: d.reduce((a, c) => a + (c.split(':')[1] || '').split(',').filter(Boolean).length, 0) };
}

// ---------------------------------------------------------------- the card model (shared by crafter and deck views)
function linesOf(stickers, order = []) {
  const by = new Map();
  for (const x of stickers) {
    const sc = S[x.i].sc;
    if (!by.has(sc)) by.set(sc, { sc, items: [] });
    by.get(sc).items.push(x);
  }
  const ord = order.filter(sc => by.has(sc));
  for (const sc of by.keys()) if (!ord.includes(sc)) ord.push(sc);
  return { order: ord, ls: ord.map(sc => {
    const l = by.get(sc);
    const count = l.items.length, holo = l.items.filter(x => x.f === 'holo').length;
    return { ...l, s: S[l.items[0].i], count, holo, q: count + holo,
      gold: l.items.some(x => x.f === 'gold'), worn: l.items.filter(x => x.f === 'worn').length };
  }) };
}
// Card.UpdateCardCost (res://Core/Card/Card.cs:1061-1145) without the in-battle modifiers
function cost(ls) {
  let c = 0;
  for (const l of ls) {
    c += l.worn;
    if (l.sc === 'StickerEffect_Clover') continue;
    if (l.sc === 'StickerEffect_Candy') { c -= l.q; continue; }
    c += l.count * l.s.cc;
  }
  return Math.max(0, c);
}

// the game scatters stickers in the 317 x 230 window (StickerBook / Card.AddSticker); here they share it evenly
function stickerWindow(stickers) {
  const W = 317, H = 230;
  const area = stickers.reduce((a, s) => a + s.wh[0] * s.wh[1], 0);
  const k = Math.min(1, Math.sqrt(W * H * 0.55 / area));
  return stickers.map(s => `<img alt="${esc(s.n)}" src="${s.img}" style="width:calc(${(s.wh[0] * k).toFixed(1)}px * var(--s));height:calc(${(s.wh[1] * k).toFixed(1)}px * var(--s))">`).join('');
}
// card = {base, stickers:[{i, f}], order}; opts.lineAttr(l) -> attributes for each effect line
function cardHtml(card, opts = {}) {
  const b = D.bases.find(x => x.id === card.base) || D.bases[0];
  const { ls } = linesOf(card.stickers, card.order);
  const c = cost(ls);
  const win = card.stickers.length ? stickerWindow(card.stickers.map(x => S[x.i]))
    : `<div class="empty">${opts.empty || ''}</div>`;
  const candies = c === 0 ? '' : c <= 5 ? Array(c).fill(`<img alt="" src="${b.candy}">`).join('')
    : `<img alt="" src="${b.candy}"><b>x</b><b class="n">${c}</b>`;
  const attr = opts.lineAttr || (l => `data-sticker="${BY_ID[l.s.id]}"`);
  return `<div class="card ${b.id === 'Holo' ? 'holo' : ''} ${opts.cls || ''}" style="--face:${b.face};--lip:${b.lip};--cost-shadow:${b.costShadow};--boxsh:${b.boxShadow};${opts.style || ''}">
      <div class="layer bg" style="border-image-source:url('${b.bg}')"></div>
      <div class="layer boxsh" style="-webkit-mask-box-image:url('${D.ui.boxShadow}') 270 20 50 20 / calc(270px * var(--s)) calc(20px * var(--s)) calc(50px * var(--s)) calc(20px * var(--s));mask-border:url('${D.ui.boxShadow}') 270 20 50 20 / calc(270px * var(--s)) calc(20px * var(--s)) calc(50px * var(--s)) calc(20px * var(--s))"></div>
      <div class="layer box" style="border-image-source:url('${b.box}')"></div>
      <div class="layer edge" style="border-image-source:url('${b.edgeHolo || D.ui.edge}')"></div>
      <div class="window">${win}</div>
      ${c ? `<div class="cost" style="border-image-source:url('${b.cost}')">${candies}</div>` : ''}
      <div class="content ${c ? 'has-cost' : ''}">${ls.map(l => lineHtml(l, attr(l))).join('')}</div>
      ${opts.badge || ''}
    </div>`;
}
function lineHtml(l, attr) {
  const fin = l.gold ? 'gold' : l.holo ? 'holo' : '';
  const rim = fin ? `--rim:url('${fin === 'gold' ? D.ui.goldEdge : D.ui.holoEdge}')` : '';
  return `<div class="line ${fin}" style="${rim}" ${attr}>
    ${l.count > 1 || l.holo ? `<span class="copies">x${l.q}</span>` : ''}${mgHtml(l.s)}${rich(stickerText(l.s, l.q))}${subHtml(l.s, l.q)}</div>`;
}
// craft: a Craft button under each card (opponent decks; starter decks preview without it)
function deckGridHtml(id, craft = true) {
  if (!window.MCB_DECKS) return '<p class="note">Loading deck…</p>';
  return `<div class="deck-grid">${deckGroups(id).map(g => `<div class="deck-card">
      ${cardHtml(g.card, { cls: 'mini', badge: g.n > 1 ? `<span class="count">x${g.n}</span>` : '' })}
      ${craft ? `<button class="btn slim" data-craft-card="${esc(JSON.stringify(g.card))}">Craft</button>` : ''}</div>`).join('')}</div>`;
}
function toyChip(k, big) {
  const t = T[k];
  return `<button class="toy-chip ${big ? 'big' : ''}" data-unit="${NS + k}"><img alt="" src="${t.img}"><span>${esc(t.n)}</span></button>`;
}

// ---------------------------------------------------------------- routing: #/decks, #/stickers, #/toys, #/battles, #/craft
const PAGES = [['decks', 'Decks'], ['stickers', 'Stickers'], ['packs', 'Packs'], ['toys', 'Toys'], ['battles', 'Battles'], ['craft', 'Craft']];
function route() {
  const h = decodeURIComponent(location.hash);
  if (h.startsWith('#c=')) return { page: 'craft', arg: [h.slice(3)] };   // v1 share links
  const [page, ...arg] = h.replace(/^#\/?/, '').split('/');
  return { page: PAGES.some(p => p[0] === page) ? page : 'decks', arg };
}
function go(hash) {
  closeAllSheets();
  if (location.hash === hash) render(); else location.hash = hash;
}
window.addEventListener('hashchange', () => { closeAllSheets(); render(true); });

function render(nav) {
  const r = route();
  $('#nav').innerHTML = PAGES.map(([id, label]) =>
    `<button data-go="#/${id}" aria-current="${r.page === id ? 'page' : 'false'}">${label}</button>`).join('');
  const html = { decks: pageDecks, stickers: pageStickers, packs: pagePacks, toys: pageToys, battles: pageBattles, craft: pageCraft }[r.page](r.arg);
  const keep = window.scrollY;
  $('#main').className = 'page-' + r.page;
  $('#main').innerHTML = html;
  const key = r.page + '/' + (r.arg[0] === 'opp' ? r.arg[1] : r.page === 'battles' ? r.arg[0] || '' : '');
  window.scrollTo(0, nav && key !== renderedPage ? 0 : keep);
  renderedPage = key;
  if (r.page === 'stickers') renderBook();
}
let renderedPage = '';

// ---------------------------------------------------------------- page: starter decks (landing)
function pageDecks(arg) {
  const sel = D.starters.find(p => p.id === arg[0]) || D.starters.find(p => p.id === store.get('deck')) || D.starters[0];
  store.set('deck', sel.id);
  if (!window.MCB_DECKS) loadDecks().then(() => render());
  const toy = T[sel.toy];
  const dc = deckCount(sel.deck);
  const groups = window.MCB_DECKS ? deckGroups(sel.deck) : [];
  const ex = (window.MCB_DECKS || {})[sel.deck] || [];
  const unlock = unlockText(sel.ul);
  return `
  <div class="pack-grid" role="radiogroup" aria-label="Starter decks">
    ${D.starters.map(p => `<button class="pack" role="radio" aria-checked="${p === sel}" data-pack="${p.id}">
      <span class="pack-icon"><img class="deck" alt="" src="${p.deckImg}">
        <img class="st" alt="" src="${p.stImg}"></span><span class="nm">${esc(p.n)}</span></button>`).join('')}
  </div>
  <section class="pack-info">
    <div class="notepad" style="background-image:url('${D.starterUi.notepad}')">
      <div class="blurb">${esc(sel.d)}</div>
      <ul class="rows">
        <li>${dc.cards || 10} cards${dc.stickers ? ` · ${dc.stickers} stickers` : ''}</li>
        <li>${esc(toy.n)}</li>
        <li>${sel.coins} coins</li>
        <li>${unlock ? 'Unlock: ' + unlock : 'Unlocked from the start'}</li>
      </ul>
    </div>
    <div class="stack">
      ${[0, 1, 2].map(k => `<img class="back b${k}" alt="" src="${D.starterUi.cardBack}">`).join('')}
      ${ex[1] ? `<div class="ex ex2">${cardHtml(parseCard(ex[1]))}</div>` : ''}
      ${ex[0] ? `<div class="ex ex1">${cardHtml(parseCard(ex[0]))}</div>` : ''}
      <button class="toy" data-unit="${NS + sel.toy}" aria-label="${esc(toy.n)}"><img alt="" src="${toy.img}"></button>
    </div>
  </section>
  <section class="full-deck">
    <h2>${esc(sel.n)} deck</h2>
    <div class="toy-line">${toyChip(sel.toy, true)}<div class="tip slim">${rich(toy.t)}${subHtml(toy)}</div></div>
    ${deckGridHtml(sel.deck, false)}
    ${groups.length ? deckSynergyHtml(groups, sel.toy) : ''}
  </section>`;
}
// stickers in the deck that feed each other (and the toy)
function deckSynergyHtml(groups, toyK) {
  const units = new Set();
  for (const g of groups) for (const x of g.card.stickers) units.add(canon(x.i));
  if (toyK !== undefined) units.add(NS + toyK);
  const pairs = new Map();
  for (const a of units) for (const [b, ch] of OUT.get(a) || []) {
    if (a === b || !units.has(b)) continue;
    const k = a + ':' + b;
    if (!pairs.has(k)) pairs.set(k, new Set());
    pairs.get(k).add(D.channels[ch]);
  }
  if (!pairs.size) return '';
  const rows = [...pairs].map(([k, via]) => {
    const [a, b] = k.split(':').map(Number);
    return `<li>${unitLink(a)} feeds ${unitLink(b)} <span class="via">(${[...via].join(', ')})</span></li>`;
  });
  return `<h2>Synergies in this deck</h2><ul class="syn">${rows.join('')}</ul>`;
}
function unitName(u) { return u < NS ? S[u].n : T[u - NS].n; }
function unitImg(u) { return u < NS ? S[u].img : T[u - NS].img; }
function unitLink(u) { return `<button class="ulink" data-unit="${u}">${esc(unitName(u))}</button>`; }

// ---------------------------------------------------------------- page: sticker book
// drop-down filter: data-pick names the filter field, read by the change handler
function pickHtml(key, label, val, opts) {
  return `<select class="pick" data-pick="${key}" aria-label="${label}">${opts.map(([v, l]) =>
    `<option value="${v}"${v === val ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
}
const book = { q: '', cat: '', rar: '', page: '' };
// sticker order = the game's collection book (pages in order, spots in scene order); stickers not in the book last
const BOOK_POS = new Map(D.bookOrder.map((i, k) => [canon(i), k]));
const bookPos = i => BOOK_POS.has(i) ? BOOK_POS.get(i) : 1e6 + i;
function pageStickers() {
  return `
  <div class="toolbar">
    <input type="search" id="q" placeholder="Search stickers or effect text" value="${esc(book.q)}">
    ${pickHtml('page', 'Book page', book.page, [['', 'All pages'], ...D.book.map(p => [p.id, p.n])])}
    ${pickHtml('cat', 'Category', book.cat, [['', 'All categories'], ...CATS.map(c => [c, catName(c)])])}
    ${pickHtml('rar', 'Rarity', book.rar, [['', 'All rarities'], ['C', 'Common'], ['R', 'Rare'], ['L', 'Legendary']])}
    <button class="help" data-sheet="overlap" aria-label="Category overlap" title="Category overlap">&#9638;</button>
    <button class="help" data-sheet="drops" aria-label="When stickers drop" title="When stickers drop">?</button>
  </div>
  <div class="book" id="book"></div>`;
}
// search: accents folded (Piñata = pinata), [icon=candy] / [keyword=x] read as words, each copy level's text searched
// as its own line (with the name); a {0} placeholder in a template-only effect counts as any number
const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/['’]/g, '').replace(/\{\d+\}/g, ' # ').replace(/[^a-z0-9#]+/g, ' ').trim();
const searchText = t => fold(String(t || '').replace(/\[(?:icon|keyword)=([^\]]+)\]/g, ' $1 ').replace(/\[[^\]]*\]/g, ' '));
let BOOK_IDX = null, NAME_IDX = null;
function bookIndex() {
  // the art names (s.al: what a player may call the picture) count as one more line, so they rank like the name
  return BOOK_IDX || (BOOK_IDX = S.map(s => [...(s.t || [s.tpl]), ...(s.tips || []).flat(), ...(s.al || [])].map(t => {
    const words = searchText(s.n + ' ' + t).split(' ');
    return { text: words.join(' '), nums: new Set(words.filter(w => /^\d+$/.test(w))), anyNum: words.includes('#') };
  })));
}
// names are built from code ids (no display name in the game), so the name and category words also match loosely:
// typos, spacing (lady bug = ladybug, t rex = trex) and plurals
function nameIndex() {
  return NAME_IDX || (NAME_IDX = S.map(s => {
    const words = fold([s.n, ...s.c.map(catName), ...(s.al || [])].join(' ')).split(' ').filter(w => !/^\d+$/.test(w));
    return { words, joined: [s.n, ...(s.al || [])].map(n => fold(n).replace(/ /g, '')) };
  }));
}
// optimal string alignment distance (one swap of neighbours counts as one edit), stops early past max
function editDist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = [], p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    if (Math.min(...c) > max) return max + 1;
    p2 = p; p = c;
  }
  return p[b.length];
}
// a query word close to a name word: inside it, or within 1 edit (4-7 letters) / 2 edits (8+) of it or of its start
function nearWord(w, nw) {
  if (nw.includes(w)) return true;
  const max = w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0;
  return max > 0 && (editDist(w, nw, max) <= max || (nw.length > w.length && editDist(w, nw.slice(0, w.length), max) <= max));
}
// 3 = the query as a phrase in one line, 2 = every query word in one line (numbers whole, words anywhere in a word)
// or the name with spacing ignored,
// 1 = loose: every word in a line or close to a name / category word, 0 = miss
function bookPhrase(qw) {
  return new RegExp(qw.map(w => /^\d+$/.test(w) ? `(?<![0-9])(?:${w}|#)(?![0-9])` : w).join(' '));
}
function bookMatch(lines, qw, phrase, name) {
  if (lines.some(ix => phrase.test(ix.text))) return 3;
  const inLine = (ix, w) => /^\d+$/.test(w) ? ix.anyNum || ix.nums.has(w) : ix.text.includes(w);
  if (lines.some(ix => qw.every(w => inLine(ix, w)))) return 2;
  const qj = qw.join('');   // spacing ignored: an exact hit ranks with the word hits, a near one with the loose ones
  if (qj.length >= 3 && name.joined.some(j => j.includes(qj))) return 2;
  if (qj.length >= 4 && name.joined.some(j => nearWord(qj, j))) return 1;
  return lines.some(ix => qw.every(w => inLine(ix, w) || (!/^\d+$/.test(w) && name.words.some(nw => nearWord(w, nw))))) ? 1 : 0;
}
function renderBook() {
  const el = $('#book');
  if (!el) return;
  const qw = fold(book.q).split(' ').filter(w => w && w !== '#');
  const idx = qw.length ? bookIndex() : null, phrase = idx && bookPhrase(qw);
  const hit = i => { const s = S[i]; return (!book.cat || s.c.includes(book.cat)) && (!book.rar || s.r === book.rar) ?
    (idx ? bookMatch(idx[i], qw, phrase, nameIndex()[i]) : 1) : 0; };
  const pg = D.book.find(p => p.id === book.page);
  if (pg) {   // the book page: matching stickers stuck on their spots, the rest left as the game's empty silhouettes
    const shown = pg.spots.filter(([i]) => hit(i));
    el.innerHTML = `<div class="bookpage" style="aspect-ratio:${pg.ar[0]} / ${pg.ar[1]};background-image:url('${pg.img}')">
      ${shown.map(([i, x, y, w, h]) => `<button class="spot" data-unit="${canon(i)}" title="${esc(S[i].n)}"
        style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"><img alt="${esc(S[i].n)}" src="${S[i].img}"></button>`).join('')}
    </div>${shown.length ? '' : '<p class="note">No stickers on this page match.</p>'}`;
    el.className = 'book paged';
    return;
  }
  el.className = 'book';
  const list = S.map((s, i) => [s, i, s.alt === undefined ? hit(i) : 0]).filter(([, , h]) => h)
    .sort((a, b) => b[2] - a[2] || bookPos(a[1]) - bookPos(b[1]));
  el.innerHTML = list.length ? list.map(([s, i]) => `<button class="r-${s.r}" data-unit="${i}" title="${esc(s.n)}">
    <img loading="lazy" alt="" src="${s.img}"><span>${esc(s.n)}</span></button>`).join('')
    : '<p class="note">No stickers match.</p>';
}

// ---------------------------------------------------------------- page: toys
const toyF = { rar: '' };
function pageToys() {
  const list = T.map((t, k) => [t, k]).filter(([t]) => !toyF.rar || t.r === toyF.rar);
  return `
  <div class="toolbar">
    <div class="seg" role="radiogroup" aria-label="Rarity">${[['', 'All'], ['C', 'Common'], ['R', 'Rare'], ['L', 'Legendary']].map(([r, l]) =>
      `<button role="radio" data-toyrar="${r}" aria-checked="${toyF.rar === r}">${l}</button>`).join('')}</div>
  </div>
  <div class="toy-list">${list.map(([t, k]) => `<button class="toy-row r-${t.r}" data-unit="${NS + k}">
    <img loading="lazy" alt="" src="${t.img}"><span class="txt"><span class="nm">${esc(t.n)}</span>${rich(t.t)}</span></button>`).join('')}</div>`;
}

// ---------------------------------------------------------------- page: booster packs (05_run_economy_meta.md § 6.1, § 7.2)
const P = D.packs;
// the pack as the game draws it: art + title + overlays, pre-rendered by Godot (08_ui_survey.md § 9)
function packArt(p) {
  return `<span class="pack-art"><img alt="${esc(p.n)}" src="${p.img}"></span>`;
}
function pagePacks() {
  return `<p class="lead">Every pack holds ${P[0].count} stickers; the last one is always special: 90% Holo, 10% Gold.</p>
  <div class="bpack-grid">${P.map((p, k) => `<button class="bpack" data-booster="${k}">${packArt(p)}
    <span class="meta"><span class="r-${p.r}">${RAR[p.r]}</span> · ${p.price} coins</span></button>`).join('')}</div>`;
}
// chance per sticker slot, keyed by sticker index (art variants added onto their first id); f = packF
// pool packs: the pool's own weights (RewardOverlay.cs:471-480), x the favourite-theme boost for stickers sharing one of
// the 3 most common themes on your cards (Pool.cs:57-94, RunInfo.cs:171-226). Theme packs: forced theme
// (RewardFactory.cs:405-416, :615-649): rarity rolled by difficulty, dropping a step when nothing fits; weight
// floor(1000 / (1 + min(2, b))^3 x drop factor), b = per other theme of the sticker: 1, or (1 - share) x 0.5 for one of
// your main themes (main = top 3 without general / candy / draw; equal shares assumed)
const NOT_MAIN = ['general', 'candy', 'draw'];
// RunInfo.cs:171-180 with every starter deck unlocked (p = 1); the low end is p = 1/13
const FAV_MULT = { Relaxed: [5.4, 10], Normal: [2.7, 5], Hard: [1.5, 2] };
const packF = { diff: 'Normal', len: 3, day: 1, themes: [] };
const RUN_LAST = [5, 12, 19];
const runDays = len => [1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19].filter(d => d <= RUN_LAST[len - 1]);
// RunInfo.cs:41-56: day / last day of the run; early up to 0.33, mid up to 0.66, late after
const stageOf = (day, last) => day / last <= 0.33 ? 0 : day / last <= 0.66 ? 1 : 2;
function packOdds(p, f) {
  const out = new Map();
  const add = (i, v) => out.set(canon(i), (out.get(canon(i)) || 0) + v);
  if (p.pool) {
    const m = FAV_MULT[f.diff][1];
    const ws = p.pool.map(([i, w]) => [i, S[i].c.some(c => f.themes.includes(c)) ? Math.floor(w * m) : w]);
    const tot = ws.reduce((a, [, w]) => a + w, 0);
    for (const [i, w] of ws) add(i, w / tot);
    return out;
  }
  if (!p.theme) return out;
  const stage = stageOf(Math.min(f.day, RUN_LAST[f.len - 1]), RUN_LAST[f.len - 1]);
  const main = f.themes.filter(c => !NOT_MAIN.includes(c));
  const byR = { C: [], R: [], L: [] };
  S.forEach((s, i) => {
    const [can, factor, mask] = s.dp;
    if (!can || !(mask & (1 << stage)) || !s.c.includes(p.theme) || (s.xb || []).includes(p.theme)) return;
    const b = s.c.filter(c => c !== p.theme).reduce((a, c) => a + (main.includes(c) ? (1 - 1 / main.length) * 0.5 : 1), 0);
    const w = Math.floor(1000 / Math.pow(1 + Math.min(2, b), 3) * factor);
    if (w > 0) byR[s.r].push([i, w]);
  });
  const odds = D.rarityOdds[f.diff];
  ['C', 'R', 'L'].forEach((r, k) => {
    let j = k;
    while (j > 0 && !byR['CRL'[j]].length) j--;
    const list = byR['CRL'[j]], tot = list.reduce((a, [, w]) => a + w, 0);
    for (const [i, w] of list) add(i, odds[k] / 100 * w / tot);
  });
  return out;
}
// which packs a sticker can come out of
function packsOf(i) {
  const s = S[i];
  return P.map((p, k) => [p, k]).filter(([p]) => p.pool ? p.pool.some(([j]) => canon(j) === i)
    : p.theme ? s.dp[0] && s.c.includes(p.theme) && !(s.xb || []).includes(p.theme) : false);
}
function packLink(k) { return `<button class="ulink" data-booster="${k}">${esc(P[k].n)}</button>`; }
function packSheet(st) {
  const p = P[st.id];
  const odds = packOdds(p, packF);
  const rows = [...odds].sort((a, b) => b[1] - a[1]);
  let body;
  if (p.src === 'any') body = `<p>Any random sticker, picked the usual way: rarity by difficulty, then General, your main themes, other themes, Candy or Draw.</p>
    <button class="link" data-sheet="drops">How random stickers are picked</button>`;
  else if (p.src === 'collectors') body = `<p>Any random sticker, but only <b>Rare</b> or <b>Legendary</b>: Legendary ${D.rarityOdds.Relaxed[2]}% on Relaxed, ${D.rarityOdds.Normal[2]}% on Normal, ${D.rarityOdds.Hard[2]}% on Hard, otherwise Rare.</p>
    <button class="link" data-sheet="drops">How random stickers are picked</button>`;
  else {
    const f = packF, last = RUN_LAST[f.len - 1], day = Math.min(f.day, last);
    const groups = ['C', 'R', 'L'].map(r => [r, rows.filter(([i]) => S[i].r === r)]).filter(([, l]) => l.length);
    const [lo, hi] = FAV_MULT[f.diff];
    // run length is profile progress, not a choice: unlocked week = 3 after any *_WEEK2_WIN, 2 after any *_WEEK1_WIN
    // (Achievements.cs:153-164; 05 § 4)
    const run = p.theme ? `<h3>Bosses you have ever beaten <span class="dim">any run, any difficulty</span></h3>
      <div class="seg" role="radiogroup" aria-label="Bosses beaten">${[[1, 'None yet'], [2, 'Week 1 boss'], [3, 'Week 2 boss']].map(([n, l]) =>
        `<button role="radio" data-plen="${n}" aria-checked="${n === f.len}">${l}</button>`).join('')}</div>
      <h3>Day of the run</h3>
      <div class="tabs days">${runDays(f.len).map(d => `<button data-pday="${d}" aria-selected="${d === day}">W${Math.ceil(d / 7)} D${(d - 1) % 7 + 1}</button>`).join('')}</div>
      <p class="dim">Your runs last <b>${f.len} week${f.len > 1 ? 's' : ''}</b> (${['until you beat a week 1 boss', 'until you beat a week 2 boss', 'from now on'][f.len - 1]}), so day ${day} of ${last} is the <b>${STAGE[stageOf(day, last)].toLowerCase()} run</b>. The game splits a run by day ÷ last day: early up to a third, mid up to two thirds, late after.</p>` : '';
    const picks = CATS.filter(c => p.pool || !NOT_MAIN.includes(c));
    body = `<div class="seg" role="radiogroup" aria-label="Difficulty">${Object.keys(D.rarityOdds).map(d =>
        `<button role="radio" data-pdiff="${d}" aria-checked="${d === f.diff}">${d}</button>`).join('')}</div>
      ${run}
      <h3>Your deck's top themes <span class="dim">pick up to 3</span></h3>
      <div class="tabs" aria-label="Top themes">${picks.map(c => `<button data-ptheme="${c}" aria-selected="${f.themes.includes(c)}">${esc(catName(c))}</button>`).join('')}</div>
      <p class="dim">${p.pool
        ? `The game boosts stickers that share one of the 3 most common themes on your cards: ×${hi} on ${f.diff} with every starter deck unlocked (×${lo} with few). Difficulty and run stage change nothing else in this pack.`
        : `Your 3 most common themes (General, Candy and Draw don't count) make stickers that also carry them less rare. Stickers whose other theme is not one of yours are 8 times rarer, with two other themes 27 times.`}</p>
      ${groups.map(([r, l]) => `<h3>${RAR[r]} <span class="dim">${pct(l.reduce((a, [, v]) => a + v, 0), 1)} of slots</span></h3>
        <div class="units">${l.map(([i, v]) => unitThumb(i, pct(v, 1))).join('')}</div>`).join('')}
      <p class="dim">Chance for each sticker slot, with everything unlocked${p.pool ? `, from the pack's own list (it can repeat a sticker)` : ''}.</p>`;
  }
  const same = P.filter(x => x.r === p.r).length;
  const wTot = P.reduce((a, x) => a + x.w, 0);
  const get = [`<b>Booster pack store</b>: ${p.price} coins, ${p.stock} in stock. Each of its 3 shelf slots is a ${RAR[p.r]} pack ${D.rarityOdds.Normal['CRL'.indexOf(p.r)]}% of the time on Normal, split between ${same} ${RAR[p.r]} pack${same > 1 ? 's' : ''}.`,
    `<b>Pack picks</b> (week 1 and 2 boss reward, Water fight, Bike race, Party stories): ${pct(p.w, wTot)} of the packs offered.`,
    `<b>Claw machine</b>: 30% of its prizes are packs, rolled like the store.`,
    ...(p.story || []).map(x => esc(x))];
  const ul = unlockText(p.ul);
  return `${sheetHead(esc(p.n))}
  <div class="scroll">
    <div class="pack-hero">${packArt(p)}</div>
    <div class="pills"><span class="pill r-${p.r}">${RAR[p.r]}</span><span class="pill dim">${p.price} coins</span><span class="pill dim">${p.count} stickers</span></div>
    <ul class="facts"><li>The last sticker is a <b>${esc(D.packUi.guaranteed.toLowerCase())}</b>: 90% Holo, 10% Gold.</li>
      <li>${ul ? 'Unlock: ' + ul : 'Unlocked from the start.'}</li></ul>
    <section><h2>What's inside</h2>${body}</section>
    <section><h2>Where to get it</h2><ul class="facts">${get.map(x => `<li>${x}</li>`).join('')}</ul></section>
  </div>`;
}

// ---------------------------------------------------------------- page: battles and activities
const BTABS = [['activities', 'Activities'], ['daily', 'Daily battles'], ['elite', 'Super battles'],
  ['bosses', 'Week bosses'], ['challenge', 'Challenge bosses']];
const SEC_TAB = { daily: 'daily', story: 'daily', elite: 'elite', w1: 'bosses', w2: 'bosses', w3: 'bosses', challenge: 'challenge' };
const BOSS_HEAD = { w1: 'Week 1 boss · day 5', w2: 'Week 2 boss · day 12',
  w3: 'Tournament · day 19 (two of these four, then Leonardo)' };
function pageBattles(arg) {
  if (arg[0] === 'opp') return pageOpponent(arg[1], arg[2]);
  const tab = BTABS.some(t => t[0] === arg[0]) ? arg[0] : 'activities';
  const tabs = `<div class="tabs" role="tablist">${BTABS.map(([id, l]) =>
    `<button role="tab" data-go="#/battles/${id}" aria-selected="${tab === id}">${l}</button>`).join('')}</div>`;
  if (tab === 'activities') return tabs + activitiesHtml();
  const opps = D.opponents.filter(o => o.sec.some(s => SEC_TAB[s] === tab));
  if (tab === 'bosses') {
    return tabs + ['w1', 'w2', 'w3'].map(w => `<h2>${BOSS_HEAD[w]}</h2>${oppGrid(opps.filter(o => o.sec.includes(w))
      .sort((a, b) => (a.id === 'Boss3') - (b.id === 'Boss3')))}`).join('');
  }
  return tabs + oppGrid(opps);
}
function oppGrid(opps) {
  return `<div class="opp-grid">${opps.map(o => `<button class="opp" data-go="#/battles/opp/${o.id}">
    <img alt="" src="${o.img}"><b>${esc(o.n)}</b>${o.ul ? '<span class="lock">locked at first</span>' : ''}</button>`).join('')}</div>`;
}
function activitiesHtml() {
  const cols = [['1', 'Day 1'], ['2', 'Day 2'], ['3', 'Day 3'], ['4', 'Day 4'], ['8', 'Week 2'], ['15', 'Week 3']];
  return `<p class="lead">Each day you pick one of two calendars: a card battle plus three activity slots. Chance for each slot, with everything unlocked:</p>
  <div class="acts">${D.activities.map(a => `<div class="act">
    <img alt="" src="${a.img}">
    <div class="body"><b>${esc(a.n)}</b><div class="dim">${esc(a.note)}${a.limit ? ` Max ${a.limit} per run.` : ''}</div>
      ${a.ul ? `<div class="dim">Unlock: ${unlockText(a.ul, true)}</div>` : ''}
      <div class="odds">${cols.map(([d, l]) => `<span><i>${l}</i>${a.w[d] ? pct(a.w[d], D.actTotals[d]) : '–'}</span>`).join('')}</div></div>
  </div>`).join('')}</div>`;
}
const DIFF_NAME = { R: 'Relaxed', N: 'Normal', H: 'Hard' };
function pageOpponent(id, key) {
  const o = D.opponents.find(x => x.id === id);
  if (!o) return '<p class="note">Unknown opponent.</p>';
  if (!window.MCB_DECKS) loadDecks().then(() => render());
  const keys = Object.keys(o.rows);
  const days = [...new Set(keys.map(k => k.slice(1)))].sort((a, b) => a - b);
  const diffs = ['R', 'N', 'H'].filter(d => keys.some(k => k[0] === d));
  let cur = keys.includes(key) ? key : (keys.includes('N' + days[0]) ? 'N' + days[0] : keys[0]);
  const [deck, toys] = o.rows[cur];
  const d = cur[0], day = cur.slice(1);
  const back = BTABS.find(t => t[0] === SEC_TAB[o.sec[0]]);
  const sec = o.sec[0];
  const favBase = (D.fav[sec] || {})[day] || (D.fav[sec] || {})[''];
  // Game.cs:1841-1849: fav cap x 0.8 / 0.9 / 1.0 by difficulty
  const fav = favBase ? Math.floor(favBase * { R: 0.8, N: 0.9, H: 1 }[d]) : sec === 'challenge' ? 1000 : null;
  return `
  <button class="back-link" data-go="#/battles/${back[0]}">‹ ${back[1]}</button>
  <section class="opp-head">
    <img alt="" src="${o.img}">
    <div><h2>${esc(o.n)}</h2>${o.n.includes(o.who) ? '' : `<div class="dim">${esc(o.who)}</div>`}
      ${o.rule ? `<div class="note">${rich(o.rule)}</div>` : ''}
      ${o.ul ? `<div class="dim">Shows up after: ${unlockText(o.ul)}</div>` : ''}</div>
  </section>
  ${diffs.length > 1 ? `<div class="seg" role="radiogroup" aria-label="Difficulty">${diffs.map(x =>
    `<button role="radio" data-go="#/battles/opp/${o.id}/${x + (keys.includes(x + day) ? day : days[0])}" aria-checked="${x === d}">${DIFF_NAME[x]}</button>`).join('')}</div>` : ''}
  ${days.length > 1 ? `<div class="tabs days">${days.map(x =>
    `<button data-go="#/battles/opp/${o.id}/${d + x}" aria-selected="${x === day}">Day ${x}</button>`).join('')}</div>` : ''}
  <div class="opp-meta">${deckCount(deck).cards} cards · ${deckCount(deck).stickers} stickers${fav ? ` · fav cap ${fav}` : ''}</div>
  ${toys.length ? `<div class="toy-row-wrap">${toys.map(k => toyChip(k)).join('')}</div>` : ''}
  ${deckGridHtml(deck)}
  ${window.MCB_DECKS ? deckSynergyHtml(deckGroups(deck)) : ''}`;
}

// ---------------------------------------------------------------- page: card crafter
const store = {
  get(k) { try { return localStorage.getItem('mcb.' + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('mcb.' + k, v); } catch (e) { /* private mode */ } },
};
const state = loadCraft() || { base: 'Blue', stickers: [], order: [] };
function encode() {
  return [state.base, state.stickers.map(x => S[x.i].id + (x.f ? '.' + x.f : '')).join(','), state.order.join(',')].join('|');
}
function decode(str) {
  const [base, st, ord] = (str || '').split('|');
  if (!D.bases.some(b => b.id === base)) return null;
  const stickers = (st || '').split(',').filter(Boolean).map(t => {
    const [id, f] = t.split('.');
    return BY_ID[id] === undefined ? null : { i: BY_ID[id], f: FIN.includes(f) && f !== 'none' ? f : undefined };
  }).filter(Boolean);
  return { base, stickers, order: (ord || '').split(',').filter(Boolean) };
}
function loadCraft() {
  const r = route();
  if (r.page === 'craft' && r.arg[0]) { const s = decode(r.arg.join('/')); if (s) return s; }
  return decode(store.get('card'));
}
function saveCraft() {
  const enc = encode();
  store.set('card', enc);
  if (route().page === 'craft') history.replaceState(history.state, '', state.stickers.length ? '#/craft/' + encodeURIComponent(enc) : '#/craft');
}
function craftLines() {
  const r = linesOf(state.stickers, state.order);
  state.order = r.order;
  return r.ls;
}
function pageCraft() {
  const ls = craftLines();
  saveCraft();
  return `
  <div class="craft-top"><div id="bases" role="radiogroup" aria-label="Card">${D.bases.map(b =>
    `<button class="swatch" role="radio" aria-checked="${b.id === state.base}" aria-label="${b.id}" data-base="${b.id}" style="background:${b.face}"></button>`).join('')}</div></div>
  <div class="craft">
    <section id="card-wrap">${cardHtml(state, { empty: 'Add stickers to craft your card', lineAttr: l => `data-line="${l.sc}"` })}</section>
    <div id="actions"><button class="btn" data-go="#/stickers">Add sticker</button><button class="btn slim" id="clear">Clear</button></div>
    <section id="below">${craftBelow(ls)}</section>
  </div>`;
}
function craftBelow(ls) {
  const parts = [];
  if (FEATURES.synergy && ls.length > 1) parts.push(cardSynergyHtml(ls));
  if (FEATURES.keywordTips) {
    const kws = [...new Set(ls.flatMap(l => l.s.kw))];
    const hidden = ls.flatMap(l => (l.s.tips || []).map(t => [l.s.n + ': ' + t[0], t[1]]));
    if (kws.length || hidden.length) parts.push(`<div class="tips">${hidden.map(hiddenTipHtml).join('')}${kws.map(tipHtml).join('')}</div>`);
  }
  return parts.join('');
}
// what the game's text hides, written from the code in the game's tooltip style (marked as ours)
function hiddenTipHtml([title, text]) {
  return `<div class="tip hidden-tip"><img class="star" alt="" src="${D.ui.star}"><span class="ours">from the code</span><h3>${esc(title)}</h3>${rich(text)}</div>`;
}
function tipHtml(k) {
  const t = D.keywords[k];
  if (!t) return '';
  return `<div class="tip"><img class="star" alt="" src="${D.ui.star}"><h3>${rich(t.t || k)}</h3>${rich(t.d || '')}</div>`;
}
function cardSynergyHtml(ls) {
  const rows = [];
  for (const A of ls) for (const B of ls) {
    if (A === B) continue;
    const ia = canon(BY_ID[A.s.id]), ib = canon(BY_ID[B.s.id]);
    const via = (OUT.get(ia) || []).filter(([b]) => b === ib).map(([, ch]) => D.channels[ch]);
    if (via.length) rows.push(`<li>${unitLink(ia)} feeds ${unitLink(ib)} <span class="via">(${[...new Set(via)].join(', ')})</span></li>`);
    if (AGAINST.has(ia + ':' + ib)) rows.push(`<li class="against">${unitLink(ia)} works against ${unitLink(ib)}</li>`);
  }
  return `<div><h2>On this card</h2>${rows.length ? `<ul class="syn">${rows.join('')}</ul>`
    : '<p class="note">No links between these stickers.</p>'}</div>`;
}

// ---------------------------------------------------------------- synergy graph (../_mcb_extract/data/graph_links.json)
// units: stickers 0..NS-1, toys NS.. ; a link a -> b on channel ch = a produces what b reacts to or counts
// art variants (Bug 1-4, Candy 1-3, Clue 1-3) are one unit: links are read on the first id of the set
const OUT = new Map(), IN = new Map(), seenLink = new Set();
for (let [a, b, ch] of D.links) {
  a = canon(a); b = canon(b);
  if (seenLink.has(a + ':' + b + ':' + ch)) continue;
  seenLink.add(a + ':' + b + ':' + ch);
  if (!OUT.has(a)) OUT.set(a, []);
  OUT.get(a).push([b, ch]);
  if (!IN.has(b)) IN.set(b, []);
  IN.get(b).push([a, ch]);
}
const AGAINST_PAIRS = D.against.map(([a, b]) => [canon(a), canon(b)]);
const AGAINST = new Set(AGAINST_PAIRS.map(([a, b]) => a + ':' + b));
const AGAINST_OF = new Map();
for (const [a, b] of AGAINST_PAIRS) {
  if (!AGAINST_OF.has(a)) AGAINST_OF.set(a, new Set());
  AGAINST_OF.get(a).add(b);
}
const SHOW = 12;
function synGroups(list, u, title, open) {
  const by = new Map();
  for (const [v, ch] of list || []) {
    if (v === u) continue;
    const name = D.channels[ch];
    if (!by.has(name)) by.set(name, new Set());
    by.get(name).add(v);
  }
  if (!by.size) return '';
  const groups = [...by].sort((a, b) => a[1].size - b[1].size).map(([name, set]) => {
    const all = [...set].sort((a, b) => (a >= NS) - (b >= NS) || unitName(a).localeCompare(unitName(b)));
    const key = title + ':' + name, more = !open.has(key) && all.length > SHOW;
    return `<div class="syn-grp"><div class="ch">${esc(name)} <span class="dim">${all.length}</span></div>
      <div class="units">${(more ? all.slice(0, SHOW) : all).map(unitThumb).join('')}
      ${more ? `<button class="more" data-more="${esc(key)}">+${all.length - SHOW}</button>` : ''}</div></div>`;
  });
  return `<h3>${title}</h3>${groups.join('')}`;
}
function unitThumb(v, sub) {
  return `<button class="uthumb ${v >= NS ? 'toy' : ''}" data-unit="${v}" title="${esc(unitName(v))}"><img loading="lazy" alt="" src="${unitImg(v)}"><span>${esc(unitName(v))}</span>${sub ? `<b class="sub">${sub}</b>` : ''}</button>`;
}
function synergyHtml(u, open) {
  const ag = [...(AGAINST_OF.get(u) || [])];
  const html = synGroups(OUT.get(u), u, 'Feeds', open) + synGroups(IN.get(u), u, 'Fed by', open) +
    (ag.length ? `<h3>Works against</h3><div class="units">${ag.map(unitThumb).join('')}</div>` : '');
  return html ? `<section class="synergy"><h2>Synergies</h2>${html}</section>` : '';
}

// ---------------------------------------------------------------- sheets (history-backed layer stack)
const sheets = [];   // [{kind, id, q, open:Set}]
function openSheet(kind, id) {
  if (kind === 'unit') id = canon(id);
  sheets.push({ kind, id, q: 1, open: new Set() });
  history.pushState({ sheet: sheets.length }, '');
  drawSheet(true);
}
function closeAllSheets() {
  sheets.length = 0;
  drawSheet();
}
window.addEventListener('popstate', () => {
  if (sheets.length) { sheets.pop(); drawSheet(true); }
});
function drawSheet(top) {
  const root = $('#sheet-root');
  const s = sheets[sheets.length - 1];
  if (!s) { root.classList.add('hidden'); root.innerHTML = ''; document.body.classList.remove('sheet-open'); return; }
  const sc = root.querySelector('.scroll'), keep = !top && sc ? sc.scrollTop : 0;
  root.innerHTML = `<div class="panel" role="dialog">${sheetHtml(s)}</div>`;
  root.classList.remove('hidden');
  document.body.classList.add('sheet-open');
  root.querySelector('.scroll').scrollTop = keep;
}
function sheetHead(title, img) {
  return `<header>${img ? `<img class="head-img" alt="" src="${img}">` : ''}<h2>${title}</h2>
    <button class="close" data-close aria-label="Close">&#10005;</button></header>`;
}
function sheetHtml(s) {
  if (s.kind === 'unit') return s.id < NS ? stickerSheet(s) : toySheet(s);
  if (s.kind === 'drops') return dropsSheet();
  if (s.kind === 'overlap') return overlapSheet(s);
  if (s.kind === 'booster') return packSheet(s);
  if (s.kind === 'line') return lineSheet(s);
  return '';
}

const STAGE = ['Early', 'Mid', 'Late'];
function stickerSheet(st) {
  const i = st.id, s = S[i];
  const max = s.t ? s.t.length : 1;
  const notes = [];
  if (FEATURES.codeNotes && s.a && !s.tips) notes.push(`<div class="note"><b>${s.a[0] === 'd' ? 'The game text is wrong here' : 'The text leaves out'}:</b> ${esc(s.a[1])}</div>`);
  if (FEATURES.starValue && s.sv) notes.push(starValueHtml(s.sv));
  if (s.into) notes.push(`<div class="note"><b>Turns into:</b> ${s.into.map(id => BY_ID[id] !== undefined ? unitLink(BY_ID[id]) : esc(id)).join(', ')}</div>`);
  if (!s.t) notes.push(`<div class="note">This effect's numbers depend on the battle, so the text shows the game's blanks.</div>`);
  const [can, factor, mask] = s.dp;
  const stages = STAGE.filter((x, k) => mask & (1 << k));
  const odds = D.rarityOdds.Normal[['C', 'R', 'L'].indexOf(s.r)];
  const drop = !can ? '<li>Never offered as a random reward (made by other stickers or fixed pools only).</li>' : `
    <li><b>${RAR[s.r]}</b>: ${odds}% of random sticker rolls are ${RAR[s.r]} on Normal (${D.rarityOdds.Relaxed[['C', 'R', 'L'].indexOf(s.r)]}% Relaxed, ${D.rarityOdds.Hard[['C', 'R', 'L'].indexOf(s.r)]}% Hard).</li>
    <li>Offered in the <b>${stages.length === 3 ? 'whole run' : stages.join(' and ').toLowerCase() + ' run'}</b>${stages.length === 3 ? '' : ' only'}.</li>
    ${factor !== 1 ? `<li>Drop weight <b>×${factor}</b> compared with other stickers.</li>` : ''}`;
  const ul = unlockText(s.ul);
  const inPacks = packsOf(i);
  return `${sheetHead(esc(s.n), s.img)}
  <div class="scroll">
    <div class="pills"><span class="pill r-${s.r}">${RAR[s.r]}</span>${s.c.map(c => `<button class="pill" data-catgo="${c}">${esc(catName(c))}</button>`).join('')}
      <span class="pill dim">${s.cc} candy</span></div>
    ${s.alts ? `<div class="variants">${[i, ...s.alts].map(k => `<img alt="" src="${S[k].img}">`).join('')}<span class="dim">${s.alts.length + 1} art versions, same sticker: they merge into one line on a card.</span></div>` : ''}
    <div class="preview"><div class="line">${max > 1 ? `<span class="copies">x${st.q}</span>` : ''}${mgHtml(s)}${rich(stickerText(s, st.q))}${subHtml(s, st.q)}</div></div>
    ${max > 1 ? `<div class="stepper"><button class="btn slim" data-q="-1" ${st.q <= 1 ? 'disabled' : ''}>−</button>
      <span>${st.q} ${st.q === 1 ? 'copy' : 'copies'} on one card</span><button class="btn slim" data-q="1" ${st.q >= max ? 'disabled' : ''}>+</button></div>` : ''}
    ${s.tips ? `<div class="tips">${s.tips.map(hiddenTipHtml).join('')}</div>` : ''}
    <button class="btn" data-addcard="${i}">Add to my card</button>
    ${notes.join('')}
    <section><h2>When it shows up</h2><ul class="facts">${drop}${ul ? `<li>Unlock: ${ul}</li>` : '<li>Unlocked from the start.</li>'}
      ${inPacks.length ? `<li>Booster packs: ${inPacks.map(([, k]) => packLink(k)).join(', ')}${s.dp[0] ? `, plus any ${esc(P.find(p => p.src === 'any').n)}` : ''}.</li>` : ''}
      ${(s.xb || []).length ? `<li>Never in the ${s.xb.map(c => esc(catName(c))).join(' / ')} theme pack.</li>` : ''}</ul>
      <button class="link" data-sheet="drops">How random stickers are picked</button></section>
    ${FEATURES.synergy ? synergyHtml(i, st.open) : ''}
    ${FEATURES.keywordTips ? `<div class="tips">${s.kw.map(tipHtml).join('')}</div>` : ''}
  </div>`;
}
// stars one play gives (../_mcb_extract/tools/star_value.py, evaluated from each script's own AddFav expression)
const n2 = v => Number.isInteger(v) ? String(v) : String(+v.toFixed(2));
function starValueHtml(sv) {
  const [kind, one, two, , note, slots] = sv;
  const pair = two != null ? ` · ${n2(two)} with a Holo copy` : "";
  let body;
  if (kind === 'fixed') body = `<b>${n2(one)}</b> every play${pair}.`;
  else if (kind === 'round') body = `<b>${n2(one)}</b> on average per play (${esc(note)})${pair}.`;
  else if (kind === 'chance') body = one != null ? `<b>${n2(one)}</b> on average per play (${esc(note)})${pair}.` : esc(note) + '.';
  else if (kind === 'condition') body = `<b>${n2(one)}</b> per play ${esc(note)}${pair}.`;
  else if (kind === 'slot' && slots) {
    const [by, q1, q2] = slots, best = q1.indexOf(Math.max(...q1));
    body = `Depends on how many effect lines are ${by} it on the card. Average per play:
      <table class="grid slots"><thead><tr><th>Lines ${by}</th>${q1.map((v, k) => `<th class="num">${k}</th>`).join('')}</tr></thead>
      <tbody><tr><td>1 copy</td>${q1.map((v, k) => `<td class="num${k === best ? ' best' : ''}">${n2(v)}</td>`).join('')}</tr>
      <tr><td>Holo copy</td>${q2.map(v => `<td class="num">${n2(v)}</td>`).join('')}</tr></tbody></table>`;
  } else body = esc(note.replace(/^stars without playing: /, 'Not from playing it: ')) + '.';
  return `<div class="note"><b>Stars:</b> ${body}</div>`;
}
function toySheet(st) {
  const k = st.id - NS, t = T[k];
  const starters = D.starters.filter(p => p.toy === k);
  const opps = D.opponents.filter(o => Object.values(o.rows).some(r => r[1].includes(k)));
  const ul = unlockText(t.ul);
  return `${sheetHead(esc(t.n), t.img)}
  <div class="scroll">
    <div class="pills"><span class="pill r-${t.r}">${RAR[t.r]}</span></div>
    <div class="tip">${mgHtml(t)}${rich(t.t)}${subHtml(t)}</div>
    ${t.blank ? '<div class="note">The numbers grow during the run, so the text shows the game\'s blanks.</div>' : ''}
    <ul class="facts">${ul ? `<li>Unlock: ${ul}</li>` : '<li>Unlocked from the start.</li>'}
      ${starters.length ? `<li>Starter toy of: ${starters.map(p => `<button class="ulink" data-gosheet="#/decks/${p.id}">${esc(p.n)} deck</button>`).join(', ')}</li>` : ''}
      ${opps.length ? `<li>Carried by: ${opps.map(o => `<button class="ulink" data-gosheet="#/battles/opp/${o.id}">${esc(o.n)}</button>`).join(', ')}</li>` : ''}</ul>
    ${FEATURES.synergy ? synergyHtml(st.id, st.open) : ''}
    ${FEATURES.keywordTips && t.kw ? `<div class="tips">${t.kw.map(tipHtml).join('')}</div>` : ''}
  </div>`;
}
// category overlap: stickers carrying both categories (art variants count once). Order: biggest category first, then
// always the one sharing most with the last placed, so categories that mix sit side by side.
let OVERLAP = null;
function overlapData() {
  if (OVERLAP) return OVERLAP;
  const units = S.map((s, i) => i).filter(i => S[i].alt === undefined);
  const pair = new Map(), key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  for (const i of units) {
    const cs = [...new Set(S[i].c)];
    for (const a of cs) for (const b of cs) if (a <= b) {
      const k = key(a, b);
      if (!pair.has(k)) pair.set(k, []);
      pair.get(k).push(i);
    }
  }
  const get = (a, b) => pair.get(key(a, b)) || [];
  const left = [...CATS].sort((a, b) => get(b, b).length - get(a, a).length), order = [left.shift()];
  while (left.length) {
    const last = order[order.length - 1];
    left.sort((a, b) => get(last, b).length - get(last, a).length || get(b, b).length - get(a, a).length);
    order.push(left.shift());
  }
  let max = 0;
  for (const a of order) for (const b of order) if (a !== b) max = Math.max(max, get(a, b).length);
  return (OVERLAP = { order, get, max });
}
function overlapSheet(st) {
  const { order, get, max } = overlapData();
  const [a, b] = st.pair || [];
  const cell = (r, c) => {
    const n = get(r, c).length, on = r === a && c === b;
    if (r === c) return `<td class="diag${on ? ' on' : ''}" data-pair="${r}|${c}">${n}</td>`;
    if (!n) return '<td class="nil"></td>';
    const t = Math.sqrt(n / max);   // share of the largest pair, square root so 1-3 stay visible
    return `<td class="${t > .55 ? 'hi' : ''}${on ? ' on' : ''}" style="--t:${(0.18 + 0.82 * t).toFixed(2)}" data-pair="${r}|${c}">${n}</td>`;
  };
  let pick = '<p class="dim">Tap a number to list its stickers.</p>';
  if (a) {
    const list = get(a, b).sort((x, y) => S[x].n.localeCompare(S[y].n));
    const solo = a === b ? list.filter(i => S[i].c.length === 1).length : 0;
    pick = `<h3>${a === b ? `${esc(catName(a))}: ${list.length} stickers, ${solo} only in this category`
      : `${esc(catName(a))} + ${esc(catName(b))}: ${list.length} in both`}</h3>
      <div class="units">${list.map(i => unitThumb(i)).join('')}</div>
      ${a === b ? `<button class="link" data-catgo="${a}">Open ${esc(catName(a))} in the book</button>` : ''}`;
  }
  return `${sheetHead('Category overlap')}
  <div class="scroll">
    <p class="lead">Stickers in both categories. The yellow diagonal is each category's size.</p>
    <div class="overlap"><table>
      <thead><tr><th></th>${order.map(c => `<th class="col${c === b ? ' on' : ''}"><span>${esc(catName(c))}</span></th>`).join('')}</tr></thead>
      <tbody>${order.map(r => `<tr><th class="${r === a ? 'on' : ''}">${esc(catName(r))}</th>${order.map(c => cell(r, c)).join('')}</tr>`).join('')}</tbody>
    </table></div>
    <div class="overlap-pick">${pick}</div>
  </div>`;
}
// item 7: what decides when a sticker can be offered (02_stickers.md § 8)
function dropsSheet() {
  const run = RUN_LAST.map((last, k) => [`${k + 1} week${k ? 's' : ''}`, last]);
  const days = (last, stage) => {
    const d = []; for (let x = 1; x <= last; x++) if (stageOf(x, last) === stage) d.push(x);
    return d.length ? (d.length > 1 ? `${d[0]}-${d[d.length - 1]}` : `${d[0]}`) : '–';
  };
  const cnt = {};
  for (const s of S) if (s.dp[0] && s.alt === undefined) for (let k = 0; k < 3; k++) if (s.dp[2] & (1 << k)) cnt[s.r + k] = (cnt[s.r + k] || 0) + 1;
  return `${sheetHead('When stickers drop')}
  <div class="scroll">
    <p class="lead">Yes: rarity sets how often a sticker comes up, and each sticker is also limited to parts of the run.</p>
    <h3>Rarity of each random sticker</h3>
    <table class="grid"><thead><tr><th>Difficulty</th><th>Common</th><th>Rare</th><th>Legendary</th></tr></thead>
      <tbody>${Object.entries(D.rarityOdds).map(([d, o]) => `<tr><td>${d}</td>${o.map(x => `<td class="num">${x}%</td>`).join('')}</tr>`).join('')}</tbody></table>
    <h3>Run stage (day ÷ last day of the run)</h3>
    <table class="grid"><thead><tr><th>Run length</th><th>Early</th><th>Mid</th><th>Late</th></tr></thead>
      <tbody>${run.map(([l, last]) => `<tr><td>${l}</td>${[0, 1, 2].map(k => `<td class="num">${days(last, k)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <h3>Stickers that can drop in each stage</h3>
    <table class="grid"><thead><tr><th></th><th>Early</th><th>Mid</th><th>Late</th></tr></thead>
      <tbody>${['C', 'R', 'L'].map(r => `<tr><td>${RAR[r]}</td>${[0, 1, 2].map(k => `<td class="num">${cnt[r + k] || 0}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <details class="explain"><summary>How a random sticker is picked</summary>
      <ol>
        <li><b>Rarity</b> is rolled first with the table above. If nothing fits at that rarity, it drops one step (Legendary → Rare → Common).</li>
        <li><b>Pool</b>: General, your <b>main themes</b> (the 3 themes you own most stickers of), other themes, Candy or Draw. Candy doubles while under 15% of your stickers are candy; Draw doubles while you have fewer draw stickers than a fifth of your card count.</li>
        <li><b>Sticker</b>: only unlocked stickers that can drop, of that rarity and allowed in the current run stage. Stickers with extra themes outside your main ones are much rarer (one extra theme: 1/8 the weight). Some stickers carry a drop weight such as ×0.5.</li>
        <li><b>No repeats</b> within one shop, market or reward screen.</li>
      </ol>
      <p class="dim">Shops and booster packs with a theme skip step 2. Fixed pools (Animal, Hat and Bird packs, eggs) use their own weights.</p>
    </details>
  </div>`;
}
// crafter: one effect line (finish per copy, remove, fire order)
function lineSheet(st) {
  const l = craftLines().find(x => x.sc === st.id);
  if (!l) return '';
  const s = l.s;
  const rows = l.items.map(x => {
    const k = state.stickers.indexOf(x);
    return `<div class="sticker-row"><img alt="" src="${S[x.i].img}"><span class="nm">${esc(S[x.i].n)}</span>
      <select data-fin="${k}" aria-label="Finish">${FIN.map(f => `<option value="${f}" ${(x.f || 'none') === f ? 'selected' : ''}>${FIN_LABEL[f]}</option>`).join('')}</select>
      <button class="rm" data-rm="${k}" aria-label="Remove">&#10005;</button></div>`;
  }).join('');
  const k = state.order.indexOf(l.sc), n = state.order.length;
  const b = D.bases.find(x => x.id === state.base);
  return `${sheetHead(esc(s.n), s.img)}
  <div class="scroll">
    <div class="preview" style="--face:${b.face};--lip:${b.lip}"><div class="line">${rich(stickerText(s, l.q))}${subHtml(s, l.q)}</div></div>
    ${n > 1 ? `<div class="moves"><button class="btn slim" data-move="-1" ${k === 0 ? 'disabled' : ''}>Fire earlier</button>
      <button class="btn slim" data-move="1" ${k === n - 1 ? 'disabled' : ''}>Fire later</button></div>` : ''}
    ${rows}
    ${l.gold ? '<div class="note"><b>Gold:</b> the whole line runs once more.</div>' : ''}
    <button class="link" data-unit="${BY_ID[s.id]}">Sticker details and synergies</button>
  </div>`;
}

// ---------------------------------------------------------------- events (delegated)
let toastTimer = null;
function toast(html) {
  const el = $('#toast');
  el.innerHTML = html;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3500);
}
function rerenderCraft() { if (route().page === 'craft') render(); else saveCraft(); }
document.addEventListener('click', e => {
  const t = e.target.closest('button, .line, summary, a, td[data-pair]');
  if (!t) { if (e.target.id === 'sheet-root') history.back(); return; }
  const top = sheets[sheets.length - 1];
  const ds = t.dataset;
  if (ds.close !== undefined) { history.back(); return; }
  if (ds.go) { go(ds.go); return; }
  if (ds.gosheet) { go(ds.gosheet); return; }
  if (ds.pack) { history.replaceState(history.state, '', '#/decks/' + ds.pack); render(); return; }
  if (ds.unit !== undefined) { openSheet('unit', +ds.unit); return; }
  if (ds.sticker !== undefined) { openSheet('unit', +ds.sticker); return; }
  if (ds.sheet) { openSheet(ds.sheet); return; }
  if (ds.booster !== undefined) { openSheet('booster', +ds.booster); return; }
  if (ds.pdiff) { packF.diff = ds.pdiff; drawSheet(); return; }
  if (ds.plen) { packF.len = +ds.plen; drawSheet(); return; }
  if (ds.pday) { packF.day = +ds.pday; drawSheet(); return; }
  if (ds.ptheme) {
    const th = packF.themes, k = th.indexOf(ds.ptheme);
    if (k >= 0) th.splice(k, 1); else { th.push(ds.ptheme); if (th.length > 3) th.shift(); }
    drawSheet(); return;
  }
  if (ds.pair && top) {   // keep the matrix's sideways scroll across the redraw
    const x = document.querySelector('.overlap')?.scrollLeft || 0;
    top.pair = ds.pair.split('|'); drawSheet();
    const o = document.querySelector('.overlap'); if (o) o.scrollLeft = x;
    return;
  }
  if (ds.more && top) { top.open.add(ds.more); drawSheet(); return; }
  if (ds.q && top) { top.q = Math.max(1, top.q + +ds.q); drawSheet(); return; }
  if (ds.catgo !== undefined) { book.cat = ds.catgo; book.rar = ''; go('#/stickers'); return; }
  if (ds.toyrar !== undefined) { toyF.rar = ds.toyrar; render(); return; }
  if (ds.addcard !== undefined) {
    state.stickers.push({ i: +ds.addcard });
    saveCraft();
    toast(`Added <b>${esc(S[+ds.addcard].n)}</b> · ${state.stickers.length} on your card <button class="link" data-go="#/craft">Open card</button>`);
    return;
  }
  if (ds.craftCard) {
    const c = JSON.parse(ds.craftCard);
    state.base = c.base; state.stickers = c.stickers; state.order = [];
    go('#/craft');
    return;
  }
  if (ds.base) { state.base = ds.base; rerenderCraft(); return; }
  if (t.id === 'clear') { state.stickers = []; state.order = []; rerenderCraft(); return; }
  if (ds.line) { openSheet('line', ds.line); return; }
  if (ds.move && top) {
    const sc = top.id, k = state.order.indexOf(sc), j = k + +ds.move;
    if (j >= 0 && j < state.order.length) {
      [state.order[k], state.order[j]] = [state.order[j], state.order[k]];
      rerenderCraft(); drawSheet();
    }
    return;
  }
  if (ds.rm !== undefined) {
    state.stickers.splice(+ds.rm, 1);
    rerenderCraft();
    if (!state.stickers.some(x => S[x.i].sc === top.id)) history.back(); else drawSheet();
  }
});
document.addEventListener('change', e => {
  if (e.target.dataset.pick) { book[e.target.dataset.pick] = e.target.value; renderBook(); return; }
  if (e.target.dataset.fin !== undefined) {
    const x = state.stickers[+e.target.dataset.fin];
    x.f = e.target.value === 'none' ? undefined : e.target.value;
    rerenderCraft(); drawSheet();
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { book.q = e.target.value; renderBook(); }
});

render();

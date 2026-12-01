'use strict';
/* MCB companion: card crafter. One card = a base colour + stickers; stickers of the same script class merge into one
   effect line whose quantity = copies + Holo copies (game: res://Core/Card/Card.cs:1227-1268, :1828). Lines fire top
   to bottom in the order shown. Data: window.MCB (data/data.js, built by tools/build_data.py). */
const FEATURES = { synergy: true, keywordTips: true, codeNotes: true, starValue: true };
const D = window.MCB;
const S = D.stickers;
const BY_ID = Object.fromEntries(S.map((s, i) => [s.id, i]));
const FIN = ['none', 'holo', 'gold', 'worn'];
const FIN_LABEL = { none: 'Plain', holo: 'Holographic', gold: 'Gold', worn: 'Worn' };
const CAT_ORDER = [...new Set(S.flatMap(s => s.c))].sort();

// ---------------------------------------------------------------- fonts (versioned URLs from the data build)
(function fonts() {
  const css = Object.entries(D.fonts).map(([w, u]) =>
    `@font-face{font-family:'Grandstander';font-weight:${w};font-display:swap;src:url('${u}') format('truetype')}`).join('');
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
})();

// ---------------------------------------------------------------- state: {base, stickers:[{i, f}], order:[script]}
const state = load() || { base: 'Blue', stickers: [], order: [] };

function encode() {
  return [state.base, state.stickers.map(x => S[x.i].id + (x.f ? '.' + x.f : '')).join(','), state.order.join(',')].join('|');
}
function decode(str) {
  const [base, st, ord] = str.split('|');
  if (!D.bases.some(b => b.id === base)) return null;
  const stickers = (st || '').split(',').filter(Boolean).map(t => {
    const [id, f] = t.split('.');
    return BY_ID[id] === undefined ? null : { i: BY_ID[id], f: FIN.includes(f) ? f : undefined };
  }).filter(Boolean);
  return { base, stickers, order: (ord || '').split(',').filter(Boolean) };
}
function load() {
  const h = decodeURIComponent(location.hash.replace(/^#c=/, ''));
  if (h) { const s = decode(h); if (s) return s; }
  try { const s = decode(localStorage.getItem('mcb.card') || ''); if (s) return s; } catch (e) { /* none */ }
  return null;
}
function save() {
  const enc = encode();
  try { localStorage.setItem('mcb.card', enc); } catch (e) { /* private mode */ }
  history.replaceState(history.state, '', state.stickers.length ? '#c=' + encodeURIComponent(enc)
    : location.pathname + location.search);
}

// ---------------------------------------------------------------- the card model
function lines() {
  const by = new Map();
  for (const x of state.stickers) {
    const sc = S[x.i].sc;
    if (!by.has(sc)) by.set(sc, { sc, items: [] });
    by.get(sc).items.push(x);
  }
  for (const sc of by.keys()) if (!state.order.includes(sc)) state.order.push(sc);
  state.order = state.order.filter(sc => by.has(sc));
  return state.order.map(sc => {
    const l = by.get(sc);
    const count = l.items.length, holo = l.items.filter(x => x.f === 'holo').length;
    return { ...l, s: S[l.items[0].i], count, holo, q: count + holo,
      gold: l.items.some(x => x.f === 'gold'), worn: l.items.filter(x => x.f === 'worn').length };
  });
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
function lineText(l) {
  const s = l.s;
  if (s.t) return s.t[Math.min(l.q, s.t.length) - 1];
  return s.tpl || '';
}

// ---------------------------------------------------------------- rich text (the game's BBCode subset)
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function rich(t) {
  let h = esc(t);
  h = h.replace(/\[icon=([^\]]+)\]/g, (m, n) => D.icons[n] ? `<img class="icon" alt="${n}" src="${D.icons[n]}">` : n);
  h = h.replace(/\[keyword=([^\]]+)\]/g, '<span class="kw">$1</span>');
  h = h.replace(/\[color=([0-9a-fA-F]{6,8})\]/g, '<span style="color:#$1">').replace(/\[\/color\]/g, '</span>');
  h = h.replace(/\[b\]/g, '<b>').replace(/\[\/b\]/g, '</b>');
  h = h.replace(/\[p\]\[\/p\]|\[p\]/g, '<br>').replace(/\[\/p\]/g, '');
  h = h.replace(/\[\/?(center|i|u|wave|shake)[^\]]*\]/g, '');
  return `<span class="rt">${h}</span>`;
}

// ---------------------------------------------------------------- render
const $ = sel => document.querySelector(sel);
function base() { return D.bases.find(b => b.id === state.base); }

function renderBases() {
  $('#bases').innerHTML = D.bases.map(b =>
    `<button class="swatch" role="radio" aria-checked="${b.id === state.base}" aria-label="${b.id}" data-base="${b.id}"
      style="background:${b.face}"></button>`).join('');
}

function renderCard() {
  const b = base(), ls = lines(), c = cost(ls);
  const wrap = $('#card-wrap');
  const keep = window.scrollY;
  const stickers = state.stickers.map(x => S[x.i]);
  const win = stickers.length ? stickerWindow(stickers) : `<div class="empty">Add stickers to craft your card</div>`;
  const candies = c === 0 ? '' : c <= 5 ? Array(c).fill(`<img alt="" src="${b.candy}">`).join('')
    : `<img alt="" src="${b.candy}"><b>x</b><b class="n">${c}</b>`;
  wrap.innerHTML = `
    <div class="card ${b.id === 'Holo' ? 'holo' : ''}" style="--face:${b.face};--lip:${b.lip};--cost-shadow:${b.costShadow};--boxsh:${b.boxShadow}">
      <div class="layer bg" style="border-image-source:url('${b.bg}')"></div>
      <div class="layer boxsh" style="-webkit-mask-box-image:url('${D.ui.boxShadow}') 270 20 50 20 / calc(270px * var(--s)) calc(20px * var(--s)) calc(50px * var(--s)) calc(20px * var(--s));mask-border:url('${D.ui.boxShadow}') 270 20 50 20 / calc(270px * var(--s)) calc(20px * var(--s)) calc(50px * var(--s)) calc(20px * var(--s))"></div>
      <div class="layer box" style="border-image-source:url('${b.box}')"></div>
      <div class="layer edge" style="border-image-source:url('${b.edgeHolo || D.ui.edge}')"></div>
      <div class="window">${win}</div>
      ${c ? `<div class="cost" style="border-image-source:url('${b.cost}')">${candies}</div>` : ''}
      <div class="content ${c ? 'has-cost' : ''}">
        ${ls.map((l, k) => lineHtml(l, k, ls.length)).join('')}
      </div>
    </div>`;
  window.scrollTo(0, keep);
}

function lineHtml(l, k, n) {
  const fin = l.gold ? 'gold' : l.holo ? 'holo' : '';
  const rim = fin ? `--rim:url('${fin === 'gold' ? D.ui.goldEdge : D.ui.holoEdge}')` : '';
  return `<div class="line ${fin}" style="${rim}" data-line="${l.sc}">
    ${l.count > 1 || l.holo ? `<span class="copies">x${l.q}</span>` : ''}
    ${rich(lineText(l))}</div>`;
}

// the game scatters stickers in the 317 x 230 window (StickerBook / Card.AddSticker); here they share it evenly
function stickerWindow(stickers) {
  const W = 317, H = 230;
  const sizes = stickers.map(s => imgSize(s));
  const area = sizes.reduce((a, [w, h]) => a + w * h, 0);
  const k = Math.min(1, Math.sqrt(W * H * 0.55 / area));
  return stickers.map((s, j) => {
    const [w, h] = sizes[j];
    return `<img alt="${s.n}" src="${s.img}" style="width:calc(${(w * k).toFixed(1)}px * var(--s));height:calc(${(h * k).toFixed(1)}px * var(--s))">`;
  }).join('');
}
const SIZE = {};
function imgSize(s) {
  if (SIZE[s.id]) return SIZE[s.id];
  const im = new Image();
  im.onload = () => { SIZE[s.id] = [im.naturalWidth, im.naturalHeight]; scheduleRender(); };
  im.src = s.img;
  return [160, 150];
}
let pending = false;
function scheduleRender() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; renderCard(); });
}

function renderBelow() {
  const ls = lines();
  const parts = [];
  if (FEATURES.synergy && ls.length > 1) parts.push(synergyHtml(ls));
  if (FEATURES.keywordTips) {
    const kws = [...new Set(ls.flatMap(l => l.s.kw))];
    if (kws.length) parts.push(`<div style="display:grid;gap:12px">${kws.map(tipHtml).join('')}</div>`);
  }
  $('#below').innerHTML = parts.join('');
}

function tipHtml(k) {
  const t = D.keywords[k];
  if (!t) return '';
  return `<div class="tip"><img class="star" alt="" src="${D.ui.star}"><h3>${rich(t.t || k)}</h3>${rich(t.d || '')}</div>`;
}

// links between stickers on the card (synergy graph, ../_mcb_extract/data/graph_links.json)
const OUT = new Map();
for (const [a, b, ch] of D.links) {
  if (!OUT.has(a)) OUT.set(a, []);
  OUT.get(a).push([b, ch]);
}
const AGAINST = new Set(D.against.map(([a, b]) => a + ':' + b));
function synergyHtml(ls) {
  const rows = [];
  for (const A of ls) for (const B of ls) {
    if (A === B) continue;
    const ia = BY_ID[A.s.id], ib = BY_ID[B.s.id];
    const via = (OUT.get(ia) || []).filter(([b]) => b === ib).map(([, ch]) => D.channels[ch]);
    if (via.length) rows.push(`<li><b>${A.s.n}</b> feeds <b>${B.s.n}</b> <span class="via">(${[...new Set(via)].join(', ')})</span></li>`);
    if (AGAINST.has(ia + ':' + ib)) rows.push(`<li class="against"><b>${A.s.n}</b> works against <b>${B.s.n}</b></li>`);
  }
  return `<div><h2>On this card</h2>${rows.length ? `<ul class="syn">${rows.join('')}</ul>`
    : '<p class="note">No links between these stickers.</p>'}</div>`;
}

function render() { renderBases(); renderCard(); renderBelow(); save(); }

// ---------------------------------------------------------------- overlays (house style: history-backed layers)
const roots = { pick: $('#overlay-root'), detail: $('#detail-overlay-root') };
function openLayer(kind, html) {
  roots[kind].innerHTML = html;
  roots[kind].classList.remove('hidden');
  history.pushState({ layer: kind }, '');
}
function closeLayer(kind) {
  if (!roots[kind].classList.contains('hidden')) history.back();
}
window.addEventListener('popstate', () => {
  for (const k of ['detail', 'pick']) {
    if (!roots[k].classList.contains('hidden')) { roots[k].classList.add('hidden'); roots[k].innerHTML = ''; break; }
  }
});

const book = { q: '', cat: null, rar: null, scroll: 0 };
function openBook() {
  openLayer('pick', `<div class="panel" role="dialog" aria-label="Sticker book">
    <header><h2>Sticker book</h2><button class="close" data-close="pick" aria-label="Close">&#10005;</button></header>
    <div class="filters"><input type="search" id="q" placeholder="Search stickers or effect text" value="${esc(book.q)}">
      ${['C', 'R', 'L'].map(r => `<button class="chip" data-rar="${r}" aria-pressed="${book.rar === r}">${{ C: 'Common', R: 'Rare', L: 'Legendary' }[r]}</button>`).join('')}
      ${CAT_ORDER.map(c => `<button class="chip" data-cat="${c}" aria-pressed="${book.cat === c}">${c}</button>`).join('')}
    </div>
    <div class="scroll" id="book-scroll"><div class="book" id="book"></div></div></div>`);
  renderBook();
  $('#book-scroll').scrollTop = book.scroll;
}
function plain(t) { return (t || '').replace(/\[[^\]]*\]/g, ' ').toLowerCase(); }
function renderBook() {
  const q = book.q.trim().toLowerCase();
  const on = {};
  for (const x of state.stickers) on[x.i] = (on[x.i] || 0) + 1;
  const list = S.map((s, i) => [s, i]).filter(([s]) =>
    (!book.cat || s.c.includes(book.cat)) && (!book.rar || s.r === book.rar) &&
    (!q || s.n.toLowerCase().includes(q) || plain(s.t ? s.t[0] : s.tpl).includes(q)));
  $('#book').innerHTML = list.map(([s, i]) => `<button data-add="${i}" title="${esc(s.n)}">
    ${on[i] ? `<span class="on">${on[i]}</span>` : ''}<img loading="lazy" alt="" src="${s.img}">${esc(s.n)}</button>`).join('');
}

function openDetail(sc) {
  const l = lines().find(x => x.sc === sc);
  if (!l) return;
  openLayer('detail', detailHtml(l));
}
function detailHtml(l) {
  const s = l.s;
  const rows = l.items.map(x => {
    const k = state.stickers.indexOf(x);
    return `<div class="sticker-row"><img alt="" src="${S[x.i].img}"><span class="nm">${esc(S[x.i].n)}</span>
      <select data-fin="${k}" aria-label="Finish">${FIN.map(f => `<option value="${f}" ${(x.f || 'none') === f ? 'selected' : ''}>${FIN_LABEL[f]}</option>`).join('')}</select>
      <button class="rm" data-rm="${k}" aria-label="Remove">&#10005;</button></div>`;
  }).join('');
  const notes = [];
  if (FEATURES.codeNotes && s.a) notes.push(`<div class="note"><b>${s.a[0] === 'd' ? 'The game text is wrong here' : 'The text leaves out'}:</b> ${esc(s.a[1])}</div>`);
  if (FEATURES.starValue && s.sv) notes.push(`<div class="note"><b>Stars per play:</b> ${s.sv[1]} with 1 copy, ${s.sv[2]} with 2 (${s.sv[0]})${s.sv[4] ? ' — ' + esc(s.sv[4]) : ''}</div>`);
  if (l.gold) notes.push(`<div class="note"><b>Gold:</b> the whole line runs once more.</div>`);
  if (s.into) notes.push(`<div class="note"><b>Turns into:</b> ${s.into.map(id => esc(S[BY_ID[id]] ? S[BY_ID[id]].n : id)).join(', ')}</div>`);
  if (!s.t) notes.push(`<div class="note">This line's numbers depend on the battle, so the text shows the game's blanks.</div>`);
  return `<div class="panel detail" role="dialog" aria-label="${esc(s.n)}">
    <header><h2>${esc(s.n)}</h2><button class="close" data-close="detail" aria-label="Close">&#10005;</button></header>
    <div class="scroll">
      <div class="preview" style="--face:${base().face};--lip:${base().lip}"><div class="line">${rich(lineText(l))}</div></div>
      ${movesHtml(l)}
      ${rows}
      ${notes.join('')}
      ${FEATURES.keywordTips ? s.kw.map(tipHtml).join('') : ''}
    </div></div>`;
}
function movesHtml(l) {
  const k = state.order.indexOf(l.sc), n = state.order.length;
  if (n < 2) return '';
  return `<div class="moves"><button class="btn slim" data-move="-1" ${k === 0 ? 'disabled' : ''}>Fire earlier</button>
    <button class="btn slim" data-move="1" ${k === n - 1 ? 'disabled' : ''}>Fire later</button></div>`;
}
function refreshDetail(sc) {
  const l = lines().find(x => x.sc === sc);
  const r = roots.detail;
  if (!l) { closeLayer('detail'); return; }
  const sc0 = r.querySelector('.scroll'), keep = sc0 ? sc0.scrollTop : 0;
  r.innerHTML = detailHtml(l);
  r.querySelector('.scroll').scrollTop = keep;
}

// ---------------------------------------------------------------- events (delegated)
let detailOf = null;
document.addEventListener('click', e => {
  const t = e.target.closest('button, .line, [data-close]');
  if (!t) {
    for (const k of ['detail', 'pick']) if (e.target === roots[k]) closeLayer(k);
    return;
  }
  if (t.dataset.base) { state.base = t.dataset.base; render(); return; }
  if (t.id === 'add') { openBook(); return; }
  if (t.id === 'clear') { state.stickers = []; state.order = []; render(); return; }
  if (t.dataset.close) { closeLayer(t.dataset.close); return; }
  if (t.dataset.rar) { book.rar = book.rar === t.dataset.rar ? null : t.dataset.rar; markChips(); renderBook(); return; }
  if (t.dataset.cat) { book.cat = book.cat === t.dataset.cat ? null : t.dataset.cat; markChips(); renderBook(); return; }
  if (t.dataset.add !== undefined) { state.stickers.push({ i: +t.dataset.add }); render(); renderBook(); return; }
  if (t.dataset.move) {
    const sc = detailOf, k = state.order.indexOf(sc), j = k + +t.dataset.move;
    if (j >= 0 && j < state.order.length) {
      [state.order[k], state.order[j]] = [state.order[j], state.order[k]];
      render(); refreshDetail(sc);
    }
    return;
  }
  if (t.dataset.rm !== undefined) { state.stickers.splice(+t.dataset.rm, 1); render(); refreshDetail(detailOf); return; }
  if (t.classList.contains('line') && t.dataset.line) { detailOf = t.dataset.line; openDetail(detailOf); }
});
document.addEventListener('change', e => {
  if (e.target.dataset.fin !== undefined) {
    const x = state.stickers[+e.target.dataset.fin];
    x.f = e.target.value === 'none' ? undefined : e.target.value;
    render(); refreshDetail(detailOf);
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { book.q = e.target.value; renderBook(); }
});
document.addEventListener('scroll', e => {
  if (e.target.id === 'book-scroll') book.scroll = e.target.scrollTop;
}, true);
function markChips() {
  document.querySelectorAll('[data-rar]').forEach(c => c.setAttribute('aria-pressed', book.rar === c.dataset.rar));
  document.querySelectorAll('[data-cat]').forEach(c => c.setAttribute('aria-pressed', book.cat === c.dataset.cat));
}

render();

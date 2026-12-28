// Sermon notes. Content lives in sermons/, looks live in themes/. Nothing here changes week to week.
{
const CHURCH = 'The Church Gathering';
const $ = id => document.getElementById(id);
const page = $('page');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const json = async p => { const r = await fetch(p, {cache: 'no-cache'}); if (!r.ok) throw Error(p); return r.json(); };
const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const longDate = d => { const [y, m, n] = d.split('-'); return new Date(y, m - 1, n).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}); };
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };

let index = [], cur = null, store = {}, answers = {}, canSave = true, pdfReady = null;

// ---------- Saving: notes are filed by each blank's own id, so later edits to a page never shuffle them
const key = id => 'tcg-notes:' + id;
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch { return false; } };
canSave = write('tcg-notes:test', '1');
function save() {
  const ok = canSave && write(key(cur.id), JSON.stringify(store));
  $('status').textContent = ok ? 'Saved on this device' : 'Not saving. Send yourself a copy.';
}

// ---------- Text with blanks: [[id:answer|also accepted]]
const parts = t => t.split(/(\[\[.+?\]\])/).filter(Boolean).map(p => {
  const m = p.match(/^\[\[([\w-]+):(.+)\]\]$/);
  return m ? {id: m[1], answers: m[2].split('|')} : {text: p};
});
const rich = t => parts(t).map(p => {
  if (!p.id) return esc(p.text);
  answers[p.id] = p.answers;
  return `<span class="blank" data-b="${p.id}" style="--w:${Math.max(4.2, p.answers[0].length * .62 + 1).toFixed(1)}em"><input id="${p.id}" aria-label="Fill in the blank" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done"><button type="button" aria-label="Show the answer"><svg class="eye" viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><svg class="tick" viewBox="0 0 24 24"><path d="M5 13l5 5L20 7"/></svg></button></span>`;
}).join('');
const draw = {
  point: b => `<h2 class="point">${rich(b.text)}</h2>`,
  verse: b => `<blockquote class="verse">${esc(b.text)}<cite>${esc(b.ref)}</cite></blockquote>`,
  text: b => `<p class="text">${rich(b.text)}</p>`,
  stats: b => `<div class="stats">${b.items.map(i => `<div><b>${esc(i.num)}</b><span>${esc(i.text)}</span></div>`).join('')}<small>Source: ${esc(b.source)}</small></div>`,
  notes: b => `<label class="notes"><span>${esc(b.label || 'Notes')}</span><textarea id="${b.id}" rows="3"></textarea></label>`,
  big: b => `</div><section class="band"${cur.theme.bandArt ? ` style="background-image:url('${cur.theme.bandArt}')"` : ''}><div class="wrap"><h2 class="point">${rich(b.text)}</h2></div></section><div class="wrap">`
};

async function useTheme(t) {
  const c = t.colors, r = document.documentElement.style;
  for (const k in c) r.setProperty('--' + k, c[k]);
  r.setProperty('--accentText', t.name === 'The Art of Living' ? c.ink : c.label);
  r.setProperty('--field', c.soft);
  r.setProperty('--display', `"${t.display.family}"`); r.setProperty('--body', `"${t.body.family}"`); r.setProperty('--bs', t.bodyScale);
  await Promise.all([[t.display.family, t.display.web, '400'], [t.body.family, t.body.web, '500'], [t.body.family, t.bold.web, '700']].map(async ([f, u, w]) => {
    try { document.fonts.add(await new FontFace(f, `url(${u})`, {weight: w}).load()); } catch {}
  }));
}
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 3 + 'px'; };
const growAll = () => page.querySelectorAll('textarea').forEach(grow);

async function openSermon(meta) {
  const [body, theme] = await Promise.all([json(`sermons/${meta.id}.json`), json(`themes/${meta.theme}.json`)]);
  cur = {...meta, ...body, theme}; answers = {};
  try { store = JSON.parse(read(key(meta.id))) || {}; } catch { store = {}; }
  await useTheme(theme);
  const h = theme.hero;
  page.innerHTML = `<header class="hero"><img src="${h.src}" alt="${esc(h.alt)}" style="object-position:${h.position}"></header>
<div class="wrap"><div class="top">${cur.series ? `<p class="series">${esc(cur.series)}</p>` : ''}<h1${h.titleInArt ? ' class="hide"' : ''}>${esc(cur.title)}</h1>
<p class="meta"><b>${esc(longDate(cur.date))}</b><br>${esc(cur.scripture)}</p><button type="button" id="all">All sermon notes</button>${cur.draftNote ? `<p class="draft">${esc(cur.draftNote)}</p>` : ''}${canSave ? '' : '<p class="warn">Notes can’t be saved on this device. Before you close this page, save a PDF or send yourself a copy.</p>'}</div>
${cur.blocks.map(b => draw[b.type](b)).join('')}
<p class="foot">${CHURCH}</p></div>`;
  $('all').onclick = () => { location.hash = 'all'; };
  page.querySelectorAll('textarea').forEach(t => { t.value = store[t.id] || ''; t.oninput = () => { store[t.id] = t.value; grow(t); save(); }; });
  page.querySelectorAll('.blank').forEach(b => {
    const i = b.querySelector('input'); i.value = store[i.id] || ''; mark(b);
    i.oninput = () => { store[i.id] = i.value; mark(b); save(); };
    i.onkeydown = e => { if (e.key === 'Enter') i.blur(); };
    b.querySelector('button').onclick = () => { fill(b); save(); };
  });
  growAll(); $('bar').hidden = false;
  $('status').textContent = canSave ? 'Saves as you type' : 'Not saving. Send yourself a copy.';
  document.title = cur.title + ' sermon notes'; scrollTo(0, 0);
  pdfReady = null; setTimeout(() => { warmPdf().catch(() => {}); }, 800);
}
const mark = b => { const i = b.querySelector('input'); b.classList.toggle('ok', answers[i.id].some(a => norm(a) === norm(i.value))); };
const fill = b => { const i = b.querySelector('input'); i.value = store[i.id] = answers[i.id][0]; mark(b); };

async function openList() {
  $('bar').hidden = true; cur = null;
  const themes = {}; for (const m of index) themes[m.theme] ||= await json(`themes/${m.theme}.json`);
  await useTheme(themes[index[0].theme]);
  page.innerHTML = `<div class="wrap list"><h1>Sermon notes</h1>${index.map(m => `<a href="#${m.id}"><img src="${themes[m.theme].hero.src}" alt="" style="object-position:${themes[m.theme].hero.position}"><span><b>${esc(m.title)}</b>${esc(longDate(m.date).replace(/^\w+, /, ''))}${m.series ? '<br>' + esc(m.series) : ''}${m.draft ? '<br>Preview' : ''}</span></a>`).join('')}<p class="foot">${CHURCH}</p></div>`;
  document.title = 'TCG sermon notes'; scrollTo(0, 0);
}
async function route() {
  const id = location.hash.slice(1);
  if (id === 'all') return openList();
  // The plain link always opens the latest sermon whose Sunday has arrived.
  await openSermon(index.find(m => m.id === id) || index.find(m => !m.draft && m.date <= today()) || index[0]);
}

// ---------- Toolbar
let undo, timer;
function toast(msg, action) {
  const t = $('toast'); t.textContent = msg; clearTimeout(timer);
  if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo'; b.onclick = () => { action(); t.className = ''; }; t.append(b); }
  t.className = 'on'; timer = setTimeout(() => { t.className = ''; }, action ? 9000 : 5000);
}
const sizes = [1, 1.15, 1.3]; let size = +read('tcg-notes:size') || 0;
const setSize = () => { document.documentElement.style.setProperty('--s', sizes[size]); growAll(); };
$('size').onclick = () => { size = (size + 1) % 3; write('tcg-notes:size', String(size)); setSize(); };
$('more').onclick = () => $('sheet').showModal();
$('close').onclick = () => $('sheet').close();
const val = id => (store[id] || '').trim();
const plain = t => parts(t).map(p => p.id ? val(p.id) || '______' : p.text).join('');
function asText() {
  const out = [cur.title, longDate(cur.date), cur.scripture, ''];
  for (const b of cur.blocks) {
    if (b.type === 'notes') { if (val(b.id)) out.push(`${b.label || 'Notes'}: ${val(b.id)}`, ''); }
    else if (b.type === 'verse') out.push(b.ref, '');
    else if (b.type !== 'stats') out.push(plain(b.text), '');
  }
  return out.join('\n').trim();
}
async function copyText() {
  try { await navigator.clipboard.writeText(asText()); toast('Copied. Paste it into an email or your notes app.'); }
  catch {
    const t = document.createElement('textarea'); t.value = asText(); $('sheet').open ? $('sheet').append(t) : document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); toast(ok ? 'Copied. Paste it into an email or your notes app.' : 'This app blocked copying. Try Save PDF.');
  }
}
$('copy').onclick = async () => { await copyText(); $('sheet').close(); };
$('send').onclick = async () => {
  if (navigator.share) { try { await navigator.share({title: cur.title, text: asText()}); $('sheet').close(); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await copyText(); $('sheet').close();
};
$('show').onclick = () => { page.querySelectorAll('.blank:not(.ok)').forEach(b => { if (!b.querySelector('input').value.trim()) fill(b); }); save(); $('sheet').close(); };
$('clear').onclick = () => {
  const old = store, put = s => { store = s; page.querySelectorAll('input,textarea').forEach(i => { i.value = s[i.id] || ''; }); page.querySelectorAll('.blank').forEach(mark); growAll(); save(); };
  put({}); $('sheet').close(); toast('Page cleared.', () => put(old));
};

// ---------- PDF, made on the phone itself. Nobody's notes leave the device.
const b64 = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); const a = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
const warmPdf = () => pdfReady ||= (async () => {
  if (!window.jspdf) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/jspdf.umd.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  const t = cur.theme, [d, b, x, art] = await Promise.all([t.display.pdf, t.body.pdf, t.bold.pdf, t.pdfArt.src].map(b64));
  return {d, b, x, art};
})().catch(e => { pdfReady = null; throw e; });

function makePdf(a) {
  const doc = new jspdf.jsPDF({unit: 'pt', format: 'letter'}), t = cur.theme, c = t.colors, W = 612, H = 792, M = 58, R = W - M, bs = t.bodyScale;
  for (const [n, f] of [['D', a.d], ['B', a.b], ['X', a.x]]) { doc.addFileToVFS(n + '.ttf', f); doc.addFont(n + '.ttf', n, 'normal'); }
  let y = 0;
  const room = h => { if (y + h > H - 62) { doc.addPage(); y = 62; } };
  const set = (f, s, col) => { doc.setFont(f, 'normal'); doc.setFontSize(s); doc.setTextColor(col); };
  // Letters and emoji outside the series font are drawn with the phone's own fonts instead of vanishing.
  const odd = s => /[^\u0020-\u00FF\u0131\u0152\u0153\u2013\u2014\u2018-\u201E\u2022\u2026\u20AC\u2122]/.test(s);
  const cv = document.createElement('canvas'), cx = cv.getContext('2d');
  const sys = s => `${s * 3}px system-ui, sans-serif`;
  const width = (s, z) => { if (!odd(s)) return doc.getTextWidth(s); cx.font = sys(z); return cx.measureText(s).width / 3; };
  const put = (s, x, z, col) => {
    if (!odd(s)) return doc.text(s, x, y);
    const w = width(s, z); cv.width = Math.ceil(w * 3) + 4; cv.height = Math.ceil(z * 4.5); cx.font = sys(z); cx.fillStyle = col; cx.fillText(s, 0, z * 3.3);
    doc.addImage(cv.toDataURL('image/png'), 'PNG', x, y - z * 1.1, cv.width / 3, cv.height / 3);
  };
  // Lays out runs of words, underlining the ones a person filled in.
  function flow(runs, f, s, col, {lead = 1.35, x0 = M, x1 = R, gap = 0} = {}) {
    set(f, s, col); y += gap;
    const words = [];
    for (const r of runs) for (const w of r.text.split(/([ \t\n]+)/)) if (w) words.push({w, u: r.u});
    let x = x0, line = [];
    const flush = () => { while (line.length && line.at(-1).w === ' ') line.pop(); room(s * lead); set(f, s, col); y += s * lead; for (const q of line) { put(q.w, q.x, s, col); if (q.u) { doc.setDrawColor(c.accent); doc.setLineWidth(1.4); doc.line(q.x, y + 4, q.x + q.wd, y + 4); } } line = []; x = x0; };
    for (let {w, u} of words) {
      if (/^[ \t\n]+$/.test(w)) { if (x > x0) { const wd = width(' ', s); line.push({w: ' ', x, wd, u}); x += wd; } continue; }
      let wd = width(w, s);
      if (x + wd > x1 && x > x0) flush();
      while (wd > x1 - x0) { let ch = [...w], n = ch.length; while (n > 1 && width(ch.slice(0, n).join(''), s) > x1 - x0) n--; const p = ch.slice(0, n).join(''); line.push({w: p, x, wd: width(p, s), u}); flush(); w = ch.slice(n).join(''); wd = width(w, s); }
      line.push({w, x, wd, u}); x += wd;
    }
    if (line.length) flush();
  }
  const runs = txt => parts(txt).map(p => p.id ? {text: val(p.id) || '\u00A0'.repeat(14), u: true} : {text: p.text});
  const ah = W * t.pdfArt.ratio;
  doc.addImage(a.art, 'JPEG', 0, 0, W, ah); y = ah + 14;
  if (!t.hero.titleInArt) { flow([{text: cur.series}], 'X', 12, c.label); flow([{text: cur.title}], 'D', 34, c.ink, {lead: 1.2}); y += 12; }
  flow([{text: longDate(cur.date)}], 'X', 12.5 * bs, c.ink); flow([{text: cur.scripture}], 'B', 12.5 * bs, c.ink);
  const B = 11.5 * bs;
  for (const b of cur.blocks) {
    if (b.type === 'point' || b.type === 'big') { room(100); flow(runs(b.text), 'D', 20, c.ink, {gap: 20, lead: 1.4}); y += 4; }
    if (b.type === 'text') flow(runs(b.text), 'B', B, c.ink, {gap: 2});
    if (b.type === 'verse') { room(70); flow([{text: b.text}], 'B', B, c.ink, {gap: 10}); flow([{text: b.ref}], 'X', B * .9, c.label, {gap: 1}); }
    if (b.type === 'stats') { room(60); y += 8; for (const i of b.items) flow([{text: i.num + ' ' + i.text}], 'B', B, c.ink); flow([{text: 'Source: ' + b.source}], 'B', B * .82, c.label, {gap: 1}); }
    if (b.type === 'notes' && val(b.id)) {
      room(54); flow([{text: b.label || 'My notes'}], 'X', B * .9, c.label, {gap: 10});
      for (const l of val(b.id).split('\n')) { const p = doc.getNumberOfPages(), y0 = y + 3; if (l.trim()) flow([{text: l}], 'B', B, c.ink, {x0: M + 14}); else y += B * .7; doc.setDrawColor(c.accent); doc.setLineWidth(2); if (doc.getNumberOfPages() === p) doc.line(M + 3, y0, M + 3, y + 4); else { doc.line(M + 3, 62, M + 3, y + 4); } }
      y += 4;
    }
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); set('B', 9.5, c.label); doc.text(CHURCH, M, H - 30); doc.text(`${i} of ${n}`, R, H - 30, {align: 'right'}); }
  doc.setProperties({title: cur.title + ' sermon notes'});
  return doc.output('blob');
}
$('pdf').onclick = async () => {
  const btn = $('pdf'), name = cur.title.replace(/[^\w .-]+/g, '') + ' notes.pdf'; btn.disabled = true; btn.textContent = 'Making…';
  try {
    const blob = makePdf(await warmPdf()), file = new File([blob], name, {type: 'application/pdf'});
    const dl = window.claude?.use && await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(r, 3000, null))]);
    if (dl) { await dl.save({filename: name, data: blob}); return; }
    // Phones: the share menu, which has Save to Files, Mail and Messages.
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({files: [file]})) { await navigator.share({files: [file]}); return; }
    const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = name; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 60000);
    toast('Check your downloads. If nothing appears, tap More, then Copy as text.');
  } catch (e) { if (e.name !== 'AbortError') toast('The PDF didn’t save. Tap More to send or copy your notes instead.'); }
  finally { btn.disabled = false; btn.textContent = 'Save PDF'; }
};

const fail = () => { $('bar').hidden = true; page.innerHTML = '<p class="loading">The notes didn’t load. Check your connection, then open this page again.</p>'; };
addEventListener('hashchange', () => route().catch(fail)); addEventListener('resize', growAll);
json('sermons/index.json').then(async l => { index = l.sort((a, b) => b.date.localeCompare(a.date)); setSize(); await route(); }).catch(fail);
}

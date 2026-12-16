/* Mis cuentas — PWA. Todo se guarda en este dispositivo (IndexedDB + copia en localStorage). */
'use strict';
(() => {
const VERSION = '1.0.0';

/* ================= utilidades ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const mkNF = d => { try { return new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:'always'}); } catch (e) { return new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',minimumFractionDigits:d,maximumFractionDigits:d}); } };
const NF0 = mkNF(0), NF2 = mkNF(2);
const r2 = n => Math.round((n || 0) * 100) / 100;
const eur = n => { const v = r2(n); return (Number.isInteger(v) ? NF0 : NF2).format(v); };
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
let NOW = new Date(), TODAY = ymd(NOW), TM = TODAY.slice(0, 7);
const mk = (y, m) => { const d = new Date(y, m-1, 1); return `${d.getFullYear()}-${pad(d.getMonth()+1)}`; };
const addM = (k, n) => { const [y, m] = k.split('-').map(Number); return mk(y, m + n); };
const diffM = (a, b) => { const [ay, am] = a.split('-').map(Number), [by, bm] = b.split('-').map(Number); return (by-ay)*12 + bm - am; };
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const fDY = s => parseD(s).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'});
const monthName = k => { const [y, m] = k.split('-').map(Number); return cap(new Date(y, m-1, 1).toLocaleDateString('es-ES',{month:'long'})); };
const mName = k => monthName(k) + ' ' + k.slice(0, 4);
const addMD = (s, n) => { const [y, m, d] = s.split('-').map(Number); const last = new Date(y, m + n, 0).getDate(); return ymd(new Date(y, m-1+n, Math.min(d, last))); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => { let s = String(v ?? '').trim().replace(/[\s€]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const n = parseFloat(s); return isFinite(n) ? r2(n) : NaN; };
const sum = a => a.reduce((x, y) => x + (+y || 0), 0);
const dec = n => String(r2(n)).replace('.', ',');
const FREQ = {3:'Cada trimestre', 6:'Cada semestre', 12:'Cada año', 0:'Una sola vez'};
const CHEV = '<svg class="chev" width="9" height="15" viewBox="0 0 9 15" aria-hidden="true"><path d="M1.5 1.5l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SHARE = '<svg class="share" width="18" height="20" viewBox="0 0 18 22" aria-label="Compartir"><path d="M9 14V2M5 6l4-4 4 4M4 9H2v11h14V9h-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const defaults = () => ({
  cats: {
    in: ['Nómina','Beca','Trabajos extra','Regalos','Otros ingresos'].map((n, i) => ({id:'i'+i, name:n})),
    out: ['Casa','Supermercado','Transporte','Comida fuera','Ocio','Ropa','Suscripciones','Estudios','Salud y deporte','Otros gastos'].map((n, i) => ({id:'o'+i, name:n}))
  },
  budgets: {}, funds: []
});

/* ================= almacenamiento ================= */
const LS = 'mis-cuentas-v1';
const idb = {
  db: null,
  open() {
    return new Promise(res => {
      if (!('indexedDB' in window)) return res(null);
      let r; try { r = indexedDB.open('mis-cuentas', 1); } catch (e) { return res(null); }
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = r.onblocked = () => res(null);
    });
  },
  get(k) { return new Promise((res, rej) => { const q = this.db.transaction('kv','readonly').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  set(k, v) { return new Promise((res, rej) => { const t = this.db.transaction('kv','readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = t.onabort = () => rej(t.error); }); }
};

let R = {S: defaults(), M: {}, meta: {}}, S = R.S, M = R.M, demo = false, persisted = null, saveErr = false;
function normalize(d) {
  const base = defaults();
  const s = d && d.S ? d.S : base;
  s.cats = s.cats && s.cats.in && s.cats.out ? s.cats : base.cats;
  s.budgets = s.budgets || {}; s.funds = Array.isArray(s.funds) ? s.funds : [];
  s.funds.forEach(f => { f.log = Array.isArray(f.log) ? f.log : []; f.base = +f.base || 0; f.amount = +f.amount || 0; f.freq = +f.freq || 0; });
  const m = d && d.M && typeof d.M === 'object' ? d.M : {};
  for (const k in m) if (!Array.isArray(m[k])) delete m[k];
  return {S: s, M: m, meta: (d && d.meta) || {}};
}
async function load() {
  let data = null;
  if (await idb.open()) { try { data = await idb.get('state'); } catch (e) {} }
  if (!data) { try { data = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) {} }
  R = normalize(data); S = R.S; M = R.M;
}
let saveT = null;
function save() { if (demo) return; clearTimeout(saveT); saveT = setTimeout(flush, 120); }
async function flush() {
  clearTimeout(saveT); saveT = null;
  if (demo) return;
  const data = {v: 1, S: R.S, M: R.M, meta: R.meta, savedAt: Date.now()};
  let ok = false;
  if (idb.db) { try { await idb.set('state', JSON.parse(JSON.stringify(data))); ok = true; } catch (e) {} }
  try { localStorage.setItem(LS, JSON.stringify(data)); ok = true; } catch (e) {}
  if (!ok && !saveErr) toast('No se ha podido guardar en este dispositivo. Haz una copia de seguridad en Ajustes.');
  saveErr = !ok;
  if (ok && persisted === null) askPersist();
}
async function askPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      persisted = await navigator.storage.persisted();
      if (!persisted) persisted = await navigator.storage.persist();
    } else persisted = false;
  } catch (e) { persisted = false; }
  if (view === 'settings') render();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && saveT) flush();
  if (document.visibilityState === 'visible') { refreshToday(); if (swReg) swReg.update().catch(() => {}); }
});
window.addEventListener('pagehide', () => { if (saveT) flush(); });

/* ================= cálculos ================= */
const tx = k => M[k] || [];
const catName = (t, id) => (S.cats[t].find(c => c.id === id) || {name:'Sin categoría'}).name;
const savedOf = f => (f.base || 0) + sum(f.log.map(l => l.amt));
const savedBefore = (f, k) => (f.base || 0) + sum(f.log.filter(l => l.m < k).map(l => l.amt));
const contribIn = (f, k) => sum(f.log.filter(l => l.m === k && !l.pay).map(l => l.amt));
function quota(f, k) {
  if (f.done || (f.created && k < f.created)) return 0;
  const left = diffM(k, f.due.slice(0, 7));
  const need = Math.max(0, f.amount - savedBefore(f, k));
  return left > 0 ? need / left : need;
}
function summary(k) {
  const t = tx(k);
  const inc = sum(t.filter(x => x.type === 'in').map(x => x.amt));
  const out = sum(t.filter(x => x.type === 'out').map(x => x.amt));
  const paid = sum(t.filter(x => x.type === 'fund').map(x => x.amt));
  const ap = sum(S.funds.map(f => contribIn(f, k)));
  const bud = sum(Object.values(S.budgets));
  const q = sum(S.funds.map(f => quota(f, k)));
  return {inc, out, paid, ap, bud, q, free: inc - out - ap};
}
const defDate = () => cur === TM ? TODAY : cur + '-01';
function refreshToday() {
  const n = new Date(), t = ymd(n);
  if (t === TODAY) return;
  const wasCur = cur === TM;
  NOW = n; TODAY = t; TM = t.slice(0, 7);
  if (wasCur) cur = TM;
  render();
}

/* ================= estado de la interfaz ================= */
let cur = TM, view = 'home', txFilter = 'all';
const scrollPos = {};
let sheetState = null;

/* ================= pintar ================= */
function render(animate) {
  $('#month').innerHTML = esc(mName(cur)) + (cur !== TM ? '<small>Volver a hoy</small>' : '');
  $('#top').classList.toggle('notabs', view === 'settings');
  $('#demo').hidden = !demo;
  document.querySelectorAll('.tabbar [data-tab]').forEach(b => { if (b.dataset.tab === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const html = {home, tx: txView, funds: fundsView, settings}[view]();
  const v = $('#view');
  v.innerHTML = html;
  if (animate) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); }
}

/* ---------- Resumen ---------- */
const isIOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
let installPrompt = null, hideInstall = false;
try { hideInstall = localStorage.getItem('mc-hide-install') === '1'; } catch (e) {}

function installCard() {
  if (standalone() || hideInstall) return '';
  let how;
  if (isIOS) how = `En Safari toca ${SHARE} <b>Compartir</b> y después <b>Añadir a pantalla de inicio</b>. Hazlo antes de empezar a apuntar: lo que guardes en Safari no pasa a la app instalada.`;
  else if (installPrompt) how = 'Puedes instalarla como una app. <button class="pill main" data-act="install" style="margin-top:8px">Instalar</button>';
  else return '';
  return `<div class="card install"><img src="icons/apple-touch-icon.png" alt=""><p><b>Instálala en tu iPhone</b><br>${how}</p><button class="x" data-act="hide-install" aria-label="Cerrar">×</button></div>`;
}
function home() {
  const any = Object.keys(M).some(k => tx(k).length) || S.funds.length;
  let h = installCard();
  if (!any && !demo) {
    return h + `<h1 class="lt">Hola</h1><div class="card"><p style="font-size:17px;font-weight:600">Tres pasos para empezar</p>
      <ol class="steps"><li><span>Toca + y apunta lo que te entra este mes como <b>Ingreso</b>.</span></li><li><span>Pon un límite a cada categoría en <b>Presupuesto</b>, aquí abajo.</span></li><li><span>En <b>Huchas</b>, crea una para cada gasto trimestral o anual.</span></li></ol>
      <button class="btn primary" data-act="new-tx" data-v="in">Apuntar mi primer ingreso</button><div class="gap" style="height:8px"></div>
      <button class="btn" data-act="demo-on" style="background:var(--bg)">Ver con datos de ejemplo</button></div>` + budgetsBlock();
  }
  const s = summary(cur);
  let capt, big, sub, cls = '';
  if (s.bud > 0) {
    const left = s.bud - s.out;
    if (left >= 0) {
      capt = 'Te quedan'; big = eur(left); sub = `de tu presupuesto de ${eur(s.bud)}`;
      if (cur === TM) { const d = new Date(NOW.getFullYear(), NOW.getMonth()+1, 0).getDate() - NOW.getDate() + 1; sub += ` · unos ${eur(Math.floor(left / d))} al día durante ${d} día${d > 1 ? 's' : ''}`; }
    } else { capt = 'Te has pasado'; big = eur(-left); sub = `de tu presupuesto de ${eur(s.bud)}`; cls = ' over'; }
  } else { capt = 'Has gastado'; big = eur(s.out); sub = 'Pon límites en Presupuesto para saber cuánto te queda'; }
  const total = Math.max(s.inc, s.out + Math.max(0, s.ap));
  const w = v => total > 0 ? Math.max(0, v) / total * 100 : 0;
  const free = Math.max(0, s.free);
  h += `<h1 class="lt">Resumen</h1>
  <section class="card hero" id="hero">
    <p class="cap">${capt}</p><p class="big${cls}">${big}</p><p class="sub">${sub}</p>
    <div class="alloc" role="img" aria-label="Reparto de tus ingresos: gastos ${eur(s.out)}, huchas ${eur(s.ap)}, libre ${eur(free)}"><i class="g" style="width:${w(s.out)}%"></i><i class="h" style="width:${w(s.ap)}%"></i><i class="l" style="width:${w(free)}%"></i></div>
    <div class="stats">
      <div><span><i class="dot" style="background:var(--fill);outline:1px solid var(--sep)"></i>Ingresos</span><b>${eur(s.inc)}</b></div>
      <div><span><i class="dot" style="background:var(--ink)"></i>Gastos</span><b>${eur(s.out)}</b></div>
      <div><span><i class="dot" style="background:var(--fund)"></i>A huchas</span><b>${eur(s.ap)}</b></div>
      <div><span><i class="dot" style="background:var(--in)"></i>Ahorro libre</span><b${s.free < 0 ? ' style="color:var(--out)"' : ''}>${eur(s.free)}</b></div>
    </div>
    ${s.inc > 0 && s.free < 0 ? `<p class="note o">Este mes sale más de lo que entra: ${eur(-s.free)} de diferencia.</p>` : ''}
    ${s.inc === 0 ? '<p class="note">Aún no has apuntado ingresos este mes.</p>' : ''}
    ${s.paid > 0 ? `<p class="note">Además, ${eur(s.paid)} pagados con dinero de tus huchas.</p>` : ''}
    ${s.inc > 0 && (s.bud > 0 || s.q > 0) ? `<div class="plan">Plan: ${eur(s.inc)} de ingresos − ${eur(s.bud)} de presupuesto − ${eur(s.q)} para huchas = <b>${eur(s.inc - s.bud - s.q)} de ahorro previsto</b></div>` : ''}
  </section>
  <p class="swipe-hint">Desliza el resumen para cambiar de mes</p>`;
  h += budgetsBlock() + incomeBlock() + yearBlock();
  return h;
}
function budgetsBlock() {
  const t = tx(cur).filter(x => x.type === 'out');
  const spent = id => sum(t.filter(x => x.cat === id).map(x => x.amt));
  const bud = sum(Object.values(S.budgets)), out = sum(t.map(x => x.amt));
  const known = new Set(S.cats.out.map(c => c.id));
  const orphan = sum(t.filter(x => !known.has(x.cat)).map(x => x.amt));
  let h = `<h2 class="sh">Presupuesto <span>${bud > 0 ? `${eur(out)} de ${eur(bud)}` : 'sin límites aún'}</span></h2><div class="list">`;
  h += S.cats.out.map(c => {
    const sp = spent(c.id), lim = S.budgets[c.id] || 0, p = lim ? sp / lim : 0;
    const v = lim ? (p > 1 ? `<span class="v o">${eur(sp)} / ${eur(lim)}</span>` : `<span class="v">${eur(sp)} / ${eur(lim)}</span>`) : `<span class="v">${sp ? eur(sp) + ' · ' : ''}sin límite</span>`;
    return `<button class="row" data-act="budget" data-id="${esc(c.id)}"><span class="grow"><span class="line"><span>${esc(c.name)}</span>${v}</span>${lim ? `<span class="bar"><i class="${p > 1 ? 'o' : ''}" style="width:${Math.min(100, p*100)}%"></i></span>` : ''}</span>${CHEV}</button>`;
  }).join('');
  if (orphan) h += `<div class="row"><span class="grow"><span class="line"><span>Sin categoría</span><span class="v">${eur(orphan)}</span></span></span></div>`;
  return h + '</div><p class="hint">El límite de cada categoría se repite todos los meses.</p>';
}
function incomeBlock() {
  const t = tx(cur).filter(x => x.type === 'in');
  const tot = sum(t.map(x => x.amt));
  let h = `<h2 class="sh">De dónde viene <span>${tot ? eur(tot) : ''}</span></h2><div class="list">`;
  if (!tot) return h + '<p class="empty">Aún no hay ingresos este mes.</p></div>';
  const g = {}; t.forEach(x => g[x.cat] = (g[x.cat] || 0) + x.amt);
  return h + Object.entries(g).sort((a, b) => b[1] - a[1]).map(([id, v]) =>
    `<div class="row"><span class="grow"><span class="line"><span>${esc(catName('in', id))}</span><span class="v">${eur(v)} · ${Math.round(v / tot * 100)} %</span></span><span class="bar"><i class="n" style="width:${v / tot * 100}%"></i></span></span></div>`).join('') + '</div>';
}
function yearBlock() {
  const y = cur.slice(0, 4);
  const ks = Array.from({length: 12}, (_, i) => `${y}-${pad(i+1)}`);
  const d = ks.map(k => { const t = tx(k); return {k, i: sum(t.filter(x => x.type === 'in').map(x => x.amt)), o: sum(t.filter(x => x.type === 'out').map(x => x.amt)), a: sum(S.funds.map(f => contribIn(f, k)))}; });
  const mx = Math.max(1, ...d.map(v => Math.max(v.i, v.o)));
  const I = sum(d.map(v => v.i)), O = sum(d.map(v => v.o)), A = sum(d.map(v => v.a));
  return `<h2 class="sh">Tu ${y} <span><i class="dot" style="background:var(--in)"></i> ingresos <i class="dot" style="background:var(--ink)"></i> gastos</span></h2>
  <div class="card"><div class="yr">${d.map(v => `<button class="ym${v.k === cur ? ' on' : ''}" data-act="goto" data-k="${v.k}" aria-label="${esc(mName(v.k))}: ingresos ${eur(v.i)}, gastos ${eur(v.o)}"><span class="bars"><i class="bi" style="height:${v.i / mx * 100}%"></i><i class="bo" style="height:${v.o / mx * 100}%"></i></span><span>${monthName(v.k).charAt(0)}</span></button>`).join('')}</div>
  <div class="ytot"><span>Ingresos<b>${eur(I)}</b></span><span>Gastos<b>${eur(O)}</b></span><span>A huchas<b>${eur(A)}</b></span><span>Ahorro libre<b${I - O - A < 0 ? ' style="color:var(--out)"' : ''}>${eur(I - O - A)}</b></span></div></div>`;
}

/* ---------- Movimientos ---------- */
function dayTitle(d) {
  if (d === TODAY) return 'Hoy';
  const y = new Date(NOW); y.setDate(y.getDate() - 1);
  if (d === ymd(y)) return 'Ayer';
  return cap(parseD(d).toLocaleDateString('es-ES', {weekday:'long', day:'numeric', month:'long'}));
}
function txView() {
  const all = tx(cur);
  const inc = sum(all.filter(x => x.type === 'in').map(x => x.amt)), out = sum(all.filter(x => x.type === 'out').map(x => x.amt));
  let h = `<h1 class="lt">Movimientos</h1>
  <div class="filter" role="group" aria-label="Filtrar">${[['all','Todos'],['out','Gastos'],['in','Ingresos']].map(([v, l]) => `<button data-act="filter" data-v="${v}" aria-pressed="${txFilter === v}">${l}</button>`).join('')}</div>
  <p class="mtot"><span>Entra <b>${eur(inc)}</b></span><span>Sale <b>${eur(out)}</b></span></p>`;
  const t = all.filter(x => txFilter === 'all' || x.type === txFilter || (txFilter === 'out' && x.type === 'fund')).slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  if (!t.length) return h + `<div class="list"><p class="empty">No hay movimientos en ${esc(monthName(cur).toLowerCase())}. Toca + para añadir uno.</p></div>`;
  const groups = [];
  t.forEach(x => { const g = groups[groups.length - 1]; if (g && g.d === x.date) g.items.push(x); else groups.push({d: x.date, items: [x]}); });
  return h + groups.map(g => {
    const net = sum(g.items.map(x => x.type === 'in' ? x.amt : x.type === 'out' ? -x.amt : 0));
    return `<p class="daytitle"><span>${esc(dayTitle(g.d))}</span><span>${net ? (net > 0 ? '+' : '−') + eur(Math.abs(net)) : ''}</span></p><div class="list">` + g.items.map(x => {
      const f = x.type === 'fund', name = f ? 'Pagado con hucha' : catName(x.type, x.cat);
      return `<button class="row tx" data-act="edit" data-id="${esc(x.id)}"><span class="ico ${f ? 'f' : x.type}" aria-hidden="true">${esc(name.charAt(0).toUpperCase())}</span><span class="grow" style="gap:0"><span class="cat">${esc(name)}</span>${x.note ? `<small>${esc(x.note)}</small>` : ''}</span><span class="a ${f ? 'f' : x.type}">${x.type === 'in' ? '+' : '−'}${eur(x.amt)}</span></button>`;
    }).join('') + '</div>';
  }).join('');
}

/* ---------- Huchas ---------- */
function fundsView() {
  const act = S.funds.filter(f => !f.done).sort((a, b) => a.due < b.due ? -1 : 1);
  const q = sum(act.map(f => quota(f, cur))), ap = sum(S.funds.map(f => contribIn(f, cur)));
  let h = `<h1 class="lt">Huchas</h1>`;
  h += act.length ? `<p class="fsum">En ${esc(monthName(cur).toLowerCase())} conviene apartar <b>${eur(q)}</b> · llevas <b>${eur(ap)}</b></p>`
    : `<p class="fsum">Para gastos que no llegan cada mes: matrícula, seguros, viajes, regalos… La app divide cada pago entre los meses que faltan.</p>`;
  h += '<div class="funds">' + act.map(f => {
    const s = savedOf(f), pct = f.amount ? Math.min(100, Math.max(0, s / f.amount * 100)) : 0, left = diffM(cur, f.due.slice(0, 7));
    const qq = quota(f, cur), c = contribIn(f, cur), rem = Math.max(0, qq - c);
    const dl = left > 1 ? `en ${left} meses` : left === 1 ? 'el mes que viene' : left === 0 ? 'este mes' : 'vencido';
    const st = s >= f.amount - .004 ? '<div class="quota ok">Ya tienes todo el dinero apartado.</div>'
      : rem <= .004 ? `<div class="quota ok">Cuota de ${esc(monthName(cur).toLowerCase())} cubierta (${eur(c)}).</div>`
      : `<div class="quota">Aparta <b>${eur(rem)}</b> este mes${c > 0 ? ` · llevas ${eur(c)}` : ''}${left > 0 && c > 0 ? '' : left > 0 ? ` <span class="mut">(${eur(qq)}/mes)</span>` : ''}</div>`;
    return `<article class="card fund">
      <div class="fund-head"><div><h3>${esc(f.name)}</h3><p class="meta">${eur(f.amount)} · ${FREQ[f.freq] || ''}</p></div><button class="more" data-act="fedit" data-id="${esc(f.id)}" aria-label="Editar ${esc(f.name)}"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg></button></div>
      <p class="due${left < 0 ? ' o' : ''}">Próximo pago ${dl} · ${esc(fDY(f.due))}</p>
      <div class="fbar"><i style="width:${pct}%"></i></div>
      <div class="fnums"><span>Ahorrado <b>${eur(s)}</b></span><span>Falta <b>${eur(Math.max(0, f.amount - s))}</b></span></div>
      ${st}
      <div class="acts">${rem > .004 && s < f.amount ? `<button class="pill main" data-act="fquota" data-id="${esc(f.id)}">Apartar ${eur(rem)}</button>` : ''}<button class="pill" data-act="famt" data-id="${esc(f.id)}">Otra cantidad</button><button class="pill" data-act="fpay" data-id="${esc(f.id)}">Pagar</button>${c ? `<button class="pill" data-act="fundo" data-id="${esc(f.id)}">Deshacer</button>` : ''}</div>
    </article>`;
  }).join('') + '</div>';
  h += `<div class="gap"></div><button class="btn" data-act="fnew">+ Nueva hucha</button>`;
  const dn = S.funds.filter(f => f.done);
  if (dn.length) h += `<p class="done">Completadas: ${dn.map(f => `${esc(f.name)} <button data-act="fdel" data-id="${esc(f.id)}">quitar</button>`).join(' · ')}</p>`;
  return h;
}

/* ---------- Ajustes ---------- */
function settings() {
  const n = sum(Object.keys(M).map(k => tx(k).length));
  const lb = R.meta.lastBackup;
  const st = standalone() ? 'Instalada como app' : isIOS ? 'Abierta en Safari (no instalada)' : 'Abierta en el navegador';
  const cats = t => `<div class="chips">${S.cats[t].map(c => `<span class="chip">${esc(c.name)}<button data-act="delcat" data-t="${t}" data-id="${esc(c.id)}" aria-label="Quitar ${esc(c.name)}">×</button></span>`).join('')}</div>
    <div class="addrow"><input class="field" id="nc-${t}" placeholder="${t === 'out' ? 'Nueva categoría de gasto' : 'Nueva fuente de ingreso'}" maxlength="30" enterkeyhint="done"><button class="pill" data-act="addcat" data-t="${t}">Añadir</button></div>`;
  return `<h1 class="lt">Ajustes</h1>
  <h2 class="sh">Categorías de gasto</h2><div class="list">${cats('out')}</div>
  <h2 class="sh">Fuentes de ingreso</h2><div class="list">${cats('in')}</div>
  <h2 class="sh">Copia de seguridad</h2>
  <div class="list"><div class="row"><span class="grow"><span class="kv"><span>Última copia</span><span>${lb ? esc(fDY(lb)) : 'nunca'}</span></span></span></div>
  <button class="row" data-act="export" style="color:var(--in)"><span class="grow">Guardar copia en Archivos</span>${CHEV}</button>
  <label class="row" style="color:var(--in);cursor:pointer"><span class="grow">Restaurar desde una copia</span>${CHEV}<input type="file" id="import" accept="application/json,.json" hidden></label>
  <button class="row" data-act="csv" style="color:var(--in)"><span class="grow">Copiar movimientos (CSV)</span>${CHEV}</button></div>
  <p class="hint">Tus datos solo están en este dispositivo. Haz una copia de vez en cuando: si borras la app o cambias de iPhone, es la forma de recuperarlos.</p>
  <h2 class="sh">Este dispositivo</h2>
  <div class="list">
   <div class="row"><span class="grow"><span class="kv"><span>Estado</span><span>${st}</span></span></span></div>
   <div class="row"><span class="grow"><span class="kv"><span>Movimientos guardados</span><span>${n}</span></span></span></div>
   <div class="row"><span class="grow"><span class="kv"><span>Almacenamiento protegido</span><span>${persisted === null ? '—' : persisted ? 'Sí' : 'No (iOS decide)'}</span></span></span></div>
   <div class="row"><span class="grow"><span class="kv"><span>Funciona sin conexión</span><span>${'serviceWorker' in navigator && navigator.serviceWorker.controller ? 'Sí' : 'Tras la primera carga'}</span></span></span></div>
  </div>
  <div class="gap"></div>
  <div class="list">${demo ? '<button class="row" data-act="demo-off" style="color:var(--in)"><span class="grow">Salir de los datos de ejemplo</span></button>' : '<button class="row" data-act="demo-on" style="color:var(--in)"><span class="grow">Ver con datos de ejemplo</span></button>'}
  <button class="row" data-act="wipe" style="color:var(--out)"><span class="grow">Borrar todos mis datos</span></button></div>
  <p class="ver">Mis cuentas ${VERSION}</p>`;
}

/* ================= hoja inferior ================= */
const sheet = $('#sheet'), scrim = $('#scrim');
let lastFocus = null;
function openSheet(html, focusSel) {
  lastFocus = document.activeElement;
  $('#sheet-body').innerHTML = html;
  sheet.hidden = false; scrim.hidden = false;
  sheet.scrollTop = 0;
  document.documentElement.style.overflow = 'hidden';
  requestAnimationFrame(() => { sheet.classList.add('on'); scrim.classList.add('on'); });
  fitAmt();
  const f = focusSel && sheet.querySelector(focusSel);
  if (f) f.focus({preventScroll: true});
}
function fitAmt() { const i = $('#s-amt'); if (i) i.style.width = Math.max(2, (i.value || i.placeholder).length + 0.5) + 'ch'; }
document.addEventListener('input', e => { if (e.target.id === 's-amt') fitAmt(); });
function closeSheet() {
  sheetState = null;
  if (document.activeElement && sheet.contains(document.activeElement)) document.activeElement.blur();
  sheet.classList.remove('on'); scrim.classList.remove('on');
  document.documentElement.style.overflow = '';
  setTimeout(() => { if (!sheet.classList.contains('on')) { sheet.hidden = true; scrim.hidden = true; $('#sheet-body').innerHTML = ''; } }, 360);
  if (lastFocus && document.contains(lastFocus) && lastFocus.focus) lastFocus.focus({preventScroll: true});
}
scrim.addEventListener('click', closeSheet);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
/* arrastrar hacia abajo para cerrar */
(() => {
  let y0 = null, dy = 0;
  sheet.addEventListener('touchstart', e => {
    const onGrab = e.target.closest('.grab,.sh-head');
    if (!onGrab && sheet.scrollTop > 0) return;
    if (e.target.closest('input,select,textarea')) return;
    y0 = e.touches[0].clientY; dy = 0;
  }, {passive: true});
  sheet.addEventListener('touchmove', e => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy > 0) { sheet.classList.add('drag'); sheet.style.transform = `translateY(${dy}px)`; }
  }, {passive: true});
  const end = () => {
    if (y0 === null) return;
    sheet.classList.remove('drag'); sheet.style.transform = '';
    if (dy > 110) closeSheet();
    y0 = null; dy = 0;
  };
  sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', end);
})();
/* teclado de iOS: subir la hoja por encima del teclado */
if (window.visualViewport) {
  const vv = window.visualViewport;
  const upd = () => { const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop); document.documentElement.style.setProperty('--kb', (kb > 60 ? kb : 0) + 'px'); };
  vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd);
}
const sheetHead = (title, saveLabel, saveAct) => `<div class="sh-head"><button data-act="close">Cancelar</button><b id="sheet-title">${esc(title)}</b>${saveAct ? `<button data-act="${saveAct}">${esc(saveLabel)}</button>` : '<span></span>'}</div>`;

/* ---------- hoja: movimiento ---------- */
function findTx(id) { for (const k in M) { const x = tx(k).find(t => t.id === id); if (x) return {k, x}; } return null; }
function txSheet(id, type) {
  let x = null, k = null;
  if (id) { const r = findTx(id); if (!r) return; x = r.x; k = r.k; }
  if (x && x.type === 'fund') {
    sheetState = {kind: 'fundtx', id};
    openSheet(sheetHead('Pago con hucha') + `<p class="lead">${eur(x.amt)} de «${esc(x.note)}» el ${esc(fDY(x.date))}.</p><p class="lead">Los pagos con hucha no se editan. Si lo borras, el dinero vuelve a la hucha y la fecha del próximo pago se restaura.</p><button class="btn danger" data-act="del">Deshacer este pago</button>`);
    return;
  }
  sheetState = {kind: 'tx', id: x ? x.id : null, m: k, type: x ? x.type : (type || 'out'), cat: x ? x.cat : null, newCat: false};
  openSheet(sheetHead(x ? 'Editar' : 'Nuevo', x ? 'Guardar' : 'Añadir', 'txsave') + `
    <div class="seg type" role="group" aria-label="Tipo"><button data-act="ttype" data-v="out">Gasto</button><button data-act="ttype" data-v="in">Ingreso</button></div>
    <div class="amtw"><input id="s-amt" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0" aria-label="Importe en euros" value="${x ? dec(x.amt) : ''}"><span>€</span></div>
    <div class="catgrid" id="s-cats" role="group" aria-label="Categoría"></div>
    <div class="list form"><div class="row" id="s-ncrow" hidden><label for="s-nc">Nueva categoría</label><input id="s-nc" maxlength="30" placeholder="Nombre" enterkeyhint="done"></div>
      <div class="row"><label for="s-date">Fecha</label><input id="s-date" type="date" value="${esc(x ? x.date : defDate())}"></div>
      <div class="row"><label for="s-note">Nota</label><input id="s-note" maxlength="80" placeholder="Opcional" enterkeyhint="done" value="${esc(x ? x.note || '' : '')}"></div></div>
    <p class="err" id="s-err" role="alert"></p>
    ${x ? '<button class="btn danger" data-act="del">Eliminar movimiento</button>' : ''}`, x ? null : '#s-amt');
  paintTxSheet();
}
function paintTxSheet() {
  const st = sheetState; if (!st || st.kind !== 'tx') return;
  sheet.querySelectorAll('.seg.type button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.type));
  const list = S.cats[st.type];
  if (!st.newCat && !list.some(c => c.id === st.cat)) st.cat = list.length ? list[0].id : null;
  $('#s-cats').innerHTML = list.map(c => `<button data-act="tcat" data-id="${esc(c.id)}" aria-pressed="${!st.newCat && st.cat === c.id}">${esc(c.name)}</button>`).join('') + `<button class="newc" data-act="tnewcat" aria-pressed="${st.newCat}">+ Nueva</button>`;
  $('#s-ncrow').hidden = !st.newCat;
}
function saveTx() {
  const st = sheetState;
  const amt = num($('#s-amt').value);
  const err = m => { $('#s-err').textContent = m; };
  if (!(amt > 0)) { err('Escribe un importe mayor que 0.'); $('#s-amt').focus(); return; }
  let cat = st.cat;
  if (st.newCat) {
    const n = $('#s-nc').value.trim();
    if (!n) { err('Ponle nombre a la nueva categoría.'); $('#s-nc').focus(); return; }
    const ex = S.cats[st.type].find(c => c.name.toLowerCase() === n.toLowerCase());
    if (ex) cat = ex.id; else { const c = {id: uid(), name: n}; S.cats[st.type].push(c); cat = c.id; }
  }
  if (!cat) { err('Elige una categoría.'); return; }
  const date = $('#s-date').value || defDate(), k = date.slice(0, 7), note = $('#s-note').value.trim().slice(0, 80);
  if (st.id) M[st.m] = tx(st.m).filter(x => x.id !== st.id);
  (M[k] = M[k] || []).push({id: st.id || uid(), type: st.type, amt, cat, date, note});
  const wasEdit = !!st.id;
  save(); closeSheet(); render();
  toast(wasEdit ? 'Movimiento actualizado' : k === cur ? (st.type === 'out' ? `Gasto de ${eur(amt)} añadido` : `Ingreso de ${eur(amt)} añadido`) : 'Añadido a ' + mName(k).toLowerCase());
}
function delTx(id) {
  const r = findTx(id); if (!r) return;
  M[r.k] = tx(r.k).filter(x => x.id !== id);
  if (r.x.type === 'fund') {
    const f = S.funds.find(f => f.id === r.x.fid);
    if (f) { f.log = f.log.filter(l => l.id !== id); if (r.x.prevDue) f.due = r.x.prevDue; f.done = false; }
    save(); closeSheet(); render(); toast('Pago deshecho: el dinero vuelve a la hucha'); return;
  }
  save(); closeSheet(); render();
  toast('Movimiento eliminado', () => { (M[r.k] = M[r.k] || []).push(r.x); save(); render(); });
}

/* ---------- hoja: presupuesto ---------- */
function budgetSheet(id) {
  const c = S.cats.out.find(c => c.id === id); if (!c) return;
  const sp = sum(tx(cur).filter(x => x.type === 'out' && x.cat === id).map(x => x.amt)), lim = S.budgets[id] || 0;
  sheetState = {kind: 'budget', id};
  openSheet(sheetHead(c.name, 'Guardar', 'bsave') + `<p class="lead">Límite mensual · llevas ${eur(sp)} en ${esc(monthName(cur).toLowerCase())}</p>
    <div class="amtw"><input id="s-amt" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0" aria-label="Límite mensual en euros" value="${lim ? dec(lim) : ''}"><span>€</span></div>
    <p class="err" id="s-err" role="alert"></p>${lim ? '<button class="btn danger" data-act="bclear">Quitar límite</button>' : ''}`, '#s-amt');
}

/* ---------- hoja: hucha ---------- */
function fundSheet(id) {
  const f = id ? S.funds.find(x => x.id === id) : null;
  sheetState = {kind: 'fund', id: f ? f.id : null, freq: f ? f.freq : 12};
  const due = f ? f.due : addM(TM, 3) + '-01';
  openSheet(sheetHead(f ? f.name : 'Nueva hucha', f ? 'Guardar' : 'Crear', 'fsave') + `
    <div class="list form">
      <div class="row"><label for="s-fn">Nombre</label><input id="s-fn" maxlength="40" placeholder="p. ej. Matrícula" enterkeyhint="next" value="${esc(f ? f.name : '')}"></div>
      <div class="row"><label for="s-fa">Importe</label><input id="s-fa" inputmode="decimal" placeholder="0 €" enterkeyhint="next" value="${f ? dec(f.amount) : ''}"></div>
      <div class="row"><label for="s-fd">Próximo pago</label><input id="s-fd" type="date" value="${esc(due)}"></div>
      <div class="row"><label for="s-fs">Ya ahorrado</label><input id="s-fs" inputmode="decimal" placeholder="0 €" enterkeyhint="done" value="${f ? dec(savedOf(f)) : ''}"></div>
      <div class="row"><label for="s-fc">Categoría</label><select id="s-fc"><option value="">Sin categoría</option>${S.cats.out.map(c => `<option value="${esc(c.id)}"${f && f.cat === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
    </div>
    <p class="hint" style="margin:14px 4px 8px">Se repite</p>
    <div class="seg freq" role="group" aria-label="Se repite">${[[3,'Trimestral'],[6,'Semestral'],[12,'Anual'],[0,'Una vez']].map(([v, l]) => `<button data-act="ffreq" data-v="${v}" aria-pressed="${sheetState.freq === v}">${l}</button>`).join('')}</div>
    <p class="hint" style="margin:-6px 4px 0">La categoría se usa si al pagar falta dinero en la hucha: la diferencia cuenta como gasto de esa categoría.</p>
    <p class="err" id="s-err" role="alert"></p>
    ${f ? '<button class="btn danger" data-act="fdel" data-id="' + esc(f.id) + '">Borrar hucha</button>' : ''}`, f ? null : '#s-fn');
}
function saveFund() {
  const st = sheetState;
  const name = $('#s-fn').value.trim(), amount = num($('#s-fa').value), due = $('#s-fd').value, sv = $('#s-fs').value.trim() ? num($('#s-fs').value) : 0, cat = $('#s-fc').value;
  const err = m => { $('#s-err').textContent = m; };
  if (!name) return err('Ponle un nombre.');
  if (!(amount > 0)) return err('Escribe el importe que tendrás que pagar.');
  if (!due) return err('Elige la fecha del próximo pago.');
  if (!(sv >= 0)) return err('Lo ya ahorrado debe ser 0 o más.');
  if (st.id) {
    const f = S.funds.find(x => x.id === st.id);
    if (f) { Object.assign(f, {name, amount, freq: st.freq, due, cat, done: false}); f.base = sv - sum(f.log.map(l => l.amt)); }
  } else S.funds.push({id: uid(), name, amount, freq: st.freq, due, cat, base: sv, log: [], created: TM < due.slice(0, 7) ? TM : due.slice(0, 7)});
  const wasEdit = !!st.id;
  save(); closeSheet(); render(); toast(wasEdit ? 'Hucha actualizada' : 'Hucha creada');
}
function fundAmtSheet(id, pay) {
  const f = S.funds.find(x => x.id === id); if (!f) return;
  sheetState = {kind: pay ? 'fpay' : 'famt', id};
  const s = savedOf(f);
  openSheet(sheetHead(f.name, pay ? 'Pagar' : 'Guardar', pay ? 'fpayok' : 'famtok') + (pay
    ? `<p class="lead">¿Cuánto has pagado al final? Se usan los ${eur(s)} ahorrados y, si falta, la diferencia cuenta como gasto del mes.</p>`
    : `<p class="lead">Ahorrado: ${eur(s)}. Para sacar dinero de la hucha, escribe la cantidad en negativo.</p>`) +
    `<div class="amtw"><input id="s-amt" inputmode="${pay ? 'decimal' : 'text'}" enterkeyhint="done" autocomplete="off" placeholder="0" aria-label="Importe" value="${pay ? dec(f.amount) : ''}"><span>€</span></div>
    ${pay ? '' : '<div class="seg" style="margin:0 auto 8px;max-width:260px"><button data-act="fsign" data-v="1" aria-pressed="true">Aportar</button><button data-act="fsign" data-v="-1" aria-pressed="false">Retirar</button></div>'}
    <p class="err" id="s-err" role="alert"></p>`, '#s-amt');
  if (!pay) sheetState.sign = 1;
}
function fundAdd() {
  const f = S.funds.find(x => x.id === sheetState.id); if (!f) return closeSheet();
  let n = num($('#s-amt').value);
  if (!n) { $('#s-err').textContent = 'Escribe un importe.'; return; }
  n = Math.abs(n) * (sheetState.sign || 1);
  if (n < 0 && -n > savedOf(f) + .001) { $('#s-err').textContent = 'No puedes retirar más de lo ahorrado.'; return; }
  f.log.push({id: uid(), m: cur, amt: n});
  save(); closeSheet(); render(); toast(n > 0 ? `${eur(n)} apartados en ${f.name}` : `${eur(-n)} retirados de ${f.name}`);
}
function fundPay() {
  const f = S.funds.find(x => x.id === sheetState.id); if (!f) return closeSheet();
  const real = num($('#s-amt').value);
  if (!(real > 0)) { $('#s-err').textContent = 'Escribe lo que has pagado.'; return; }
  const covered = r2(Math.min(Math.max(savedOf(f), 0), real)), date = defDate(), k = date.slice(0, 7), tid = uid();
  M[k] = M[k] || [];
  M[k].push({id: tid, type: 'fund', amt: covered, fid: f.id, date, note: f.name, prevDue: f.due});
  f.log.push({id: tid, m: k, amt: -covered, pay: true});
  if (real - covered > .004) M[k].push({id: uid(), type: 'out', amt: r2(real - covered), cat: f.cat || (S.cats.out[S.cats.out.length - 1] || {}).id || '', date, note: f.name + ' · lo que no cubría la hucha'});
  if (f.freq > 0) f.due = addMD(f.due, f.freq); else f.done = true;
  save(); closeSheet(); render();
  toast(f.done ? `${f.name} pagado. Hucha completada.` : `${f.name} pagado. Próximo pago: ${fDY(f.due)}`);
}

/* ---------- hoja: confirmar ---------- */
let confirmFn = null;
function confirmSheet(title, text, label, fn) {
  confirmFn = fn; sheetState = {kind: 'confirm'};
  openSheet(sheetHead(title) + `<p class="lead">${text}</p><button class="btn danger" data-act="confirm">${esc(label)}</button>`);
}

/* ================= copia de seguridad ================= */
async function exportBackup() {
  const data = JSON.stringify({app: 'mis-cuentas', v: 1, exportedAt: new Date().toISOString(), S: R.S, M: R.M}, null, 1);
  const name = `mis-cuentas-${TODAY}.json`;
  const done = () => { R.meta.lastBackup = TODAY; save(); render(); };
  try {
    const file = new File([data], name, {type: 'application/json'});
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      await navigator.share({files: [file], title: 'Copia de Mis cuentas'});
      done(); toast('Copia guardada'); return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try {
    const url = URL.createObjectURL(new Blob([data], {type: 'application/json'}));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    done(); toast('Copia descargada');
  } catch (e) { toast('No se pudo crear la copia'); }
}
function importBackup(file) {
  const rd = new FileReader();
  rd.onload = () => {
    let d; try { d = JSON.parse(rd.result); } catch (e) { toast('Ese archivo no es una copia válida'); return; }
    if (!d || d.app !== 'mis-cuentas' || !d.S) { toast('Ese archivo no es una copia de Mis cuentas'); return; }
    const n = sum(Object.values(d.M || {}).map(a => Array.isArray(a) ? a.length : 0));
    confirmSheet('Restaurar copia', `La copia del ${esc(d.exportedAt ? fDY(d.exportedAt.slice(0, 10)) : '¿?')} tiene ${n} movimientos y ${(d.S.funds || []).length} huchas. Reemplazará todo lo que hay ahora en este dispositivo.`, 'Reemplazar mis datos', () => {
      const meta = R.meta;
      R = normalize({S: d.S, M: d.M}); R.meta = meta;
      demo = false; S = R.S; M = R.M; save(); render(); toast('Copia restaurada');
    });
  };
  rd.readAsText(file);
}
document.addEventListener('change', e => { if (e.target.id === 'import' && e.target.files[0]) { importBackup(e.target.files[0]); e.target.value = ''; } });

/* ================= acciones ================= */
function go(tab) {
  if (tab === view) { window.scrollTo({top: 0, behavior: 'smooth'}); return; }
  scrollPos[view] = window.scrollY;
  view = tab; render(true);
  window.scrollTo(0, scrollPos[tab] || 0);
}
function setMonth(k) { cur = k; render(true); }
document.addEventListener('click', e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { go(tab.dataset.tab); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id, v = b.dataset.v;
  const F = () => S.funds.find(f => f.id === id);
  switch (a) {
    case 'prev': setMonth(addM(cur, -1)); break;
    case 'next': setMonth(addM(cur, 1)); break;
    case 'today': if (cur !== TM) setMonth(TM); else window.scrollTo({top: 0, behavior: 'smooth'}); break;
    case 'goto': setMonth(b.dataset.k); break;
    case 'filter': txFilter = v; render(); break;
    case 'close': closeSheet(); break;
    case 'new-tx': txSheet(null, v); break;
    case 'edit': txSheet(id); break;
    case 'ttype': sheetState.type = v; sheetState.newCat = false; paintTxSheet(); break;
    case 'tcat': sheetState.cat = id; sheetState.newCat = false; paintTxSheet(); break;
    case 'tnewcat': sheetState.newCat = true; paintTxSheet(); $('#s-nc').focus(); break;
    case 'txsave': saveTx(); break;
    case 'del': delTx(sheetState && sheetState.id); break;
    case 'budget': budgetSheet(id); break;
    case 'bsave': {
      const n = num($('#s-amt').value), raw = $('#s-amt').value.trim();
      if (!raw || n === 0) delete S.budgets[sheetState.id]; else if (n > 0) S.budgets[sheetState.id] = n; else { $('#s-err').textContent = 'Escribe un número positivo.'; return; }
      save(); closeSheet(); render(); break;
    }
    case 'bclear': delete S.budgets[sheetState.id]; save(); closeSheet(); render(); break;
    case 'fnew': fundSheet(null); break;
    case 'fedit': fundSheet(id); break;
    case 'ffreq': sheetState.freq = +v; sheet.querySelectorAll('.seg.freq button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); break;
    case 'fsave': saveFund(); break;
    case 'fquota': {
      const f = F(); if (!f) return;
      const rem = r2(Math.max(0, quota(f, cur) - contribIn(f, cur))); if (rem <= 0) return;
      f.log.push({id: uid(), m: cur, amt: rem}); save(); render(); toast(`${eur(rem)} apartados en ${f.name}`); break;
    }
    case 'famt': fundAmtSheet(id, false); break;
    case 'fsign': sheetState.sign = +v; sheet.querySelectorAll('[data-act=fsign]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); break;
    case 'famtok': fundAdd(); break;
    case 'fpay': fundAmtSheet(id, true); break;
    case 'fpayok': fundPay(); break;
    case 'fundo': {
      const f = F(); if (!f) return;
      for (let j = f.log.length - 1; j >= 0; j--) if (f.log[j].m === cur && !f.log[j].pay) { f.log.splice(j, 1); break; }
      save(); render(); toast('Último aporte deshecho'); break;
    }
    case 'fdel': {
      const f = F(); if (!f) return;
      confirmSheet('Borrar hucha', `Se borrará «${esc(f.name)}» y su historial de aportes. Los pagos ya hechos seguirán en Movimientos.`, 'Borrar hucha', () => {
        S.funds.splice(S.funds.indexOf(f), 1); save(); render(); toast('Hucha borrada');
      });
      break;
    }
    case 'confirm': { const fn = confirmFn; confirmFn = null; closeSheet(); if (fn) fn(); break; }
    case 'addcat': {
      const t = b.dataset.t, i = $('#nc-' + t), n = i.value.trim(); if (!n) { i.focus(); return; }
      if (S.cats[t].some(c => c.name.toLowerCase() === n.toLowerCase())) { toast('Esa categoría ya existe'); return; }
      S.cats[t].push({id: uid(), name: n}); save(); render(); toast('Categoría añadida'); break;
    }
    case 'delcat': {
      const t = b.dataset.t, used = Object.keys(M).reduce((n, k) => n + tx(k).filter(x => x.cat === id && x.type === t).length, 0);
      if (used) { toast(`No se puede quitar: la usan ${used} movimiento${used > 1 ? 's' : ''}`); return; }
      S.cats[t] = S.cats[t].filter(c => c.id !== id); delete S.budgets[id]; save(); render(); break;
    }
    case 'export': exportBackup(); break;
    case 'csv': {
      const rows = [['fecha','tipo','categoria','importe','nota']];
      Object.keys(M).sort().forEach(k => tx(k).slice().sort((p, q) => p.date < q.date ? -1 : 1).forEach(x => rows.push([x.date, x.type === 'in' ? 'ingreso' : x.type === 'out' ? 'gasto' : 'pago con hucha', x.type === 'fund' ? 'Hucha' : catName(x.type, x.cat), dec(x.type === 'in' ? x.amt : -x.amt), x.note || ''])));
      const csv = rows.map(r => r.map(c => /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(';')).join('\n');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(csv).then(() => toast(`${rows.length - 1} movimientos copiados`), () => toast('No se pudo copiar'));
      else toast('Tu navegador no permite copiar');
      break;
    }
    case 'wipe': confirmSheet('Borrar todos mis datos', 'Se borrarán todos los movimientos, presupuestos y huchas de este dispositivo. No se puede deshacer: si quieres conservarlos, guarda antes una copia.', 'Borrar todo', () => {
      R = normalize(null); demo = false; S = R.S; M = R.M; save(); render(); toast('Datos borrados');
    }); break;
    case 'demo-on': { const d = demoData(); demo = true; S = d.S; M = d.M; cur = TM; view = 'home'; render(true); window.scrollTo(0, 0); break; }
    case 'demo-off': demo = false; S = R.S; M = R.M; cur = TM; render(true); break;
    case 'hide-install': hideInstall = true; try { localStorage.setItem('mc-hide-install', '1'); } catch (er) {} render(); break;
    case 'install': if (installPrompt) { installPrompt.prompt(); installPrompt = null; render(); } break;
    case 'update': if (swReg && swReg.waiting) { reloading = true; swReg.waiting.postMessage('skip'); } break;
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const t = e.target;
  if (!sheet.hidden && sheet.contains(t) && t.tagName === 'INPUT') {
    e.preventDefault();
    const act = {tx: 'txsave', budget: 'bsave', fund: 'fsave', famt: 'famtok', fpay: 'fpayok'}[sheetState && sheetState.kind];
    const btn = act && sheet.querySelector(`[data-act="${act}"]`); if (btn) btn.click();
  } else if (t.id && t.id.startsWith('nc-')) { e.preventDefault(); const btn = document.querySelector(`[data-act=addcat][data-t="${t.id.slice(3)}"]`); if (btn) btn.click(); }
});
/* deslizar el resumen para cambiar de mes */
(() => {
  let x0 = null, y0 = null;
  document.addEventListener('touchstart', e => { const h = e.target.closest('#hero'); if (!h) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, {passive: true});
  document.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) setMonth(addM(cur, dx < 0 ? 1 : -1));
  }, {passive: true});
})();
/* borde de la barra superior al hacer scroll */
window.addEventListener('scroll', () => $('#top').classList.toggle('scrolled', window.scrollY > 4), {passive: true});

/* ================= avisos ================= */
let tt;
function toast(msg, undo) {
  const el = $('#toast');
  $('#toast-msg').textContent = msg;
  const u = $('#toast-undo'); u.hidden = !undo; u.onclick = undo ? () => { undo(); el.hidden = true; } : null;
  el.hidden = false; clearTimeout(tt); tt = setTimeout(() => el.hidden = true, undo ? 6000 : 2800);
}
const net = () => { $('#net').hidden = navigator.onLine; };
window.addEventListener('online', net); window.addEventListener('offline', net);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (view === 'home') render(); });

/* ================= service worker ================= */
let swReg = null, reloading = false;
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    swReg = reg;
    const show = () => { if (reg.waiting && navigator.serviceWorker.controller) $('#update').hidden = false; };
    show();
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') show(); }); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) { flush().finally(() => location.reload()); } });
}

/* ================= datos de ejemplo (no se guardan) ================= */
function demoData() {
  const s = defaults(), m = {};
  s.budgets = {o0: 450, o1: 180, o2: 40, o3: 70, o4: 60, o5: 40, o6: 20, o7: 30, o8: 35, o9: 25};
  for (let i = 5; i >= 0; i--) {
    const k = addM(TM, -i), days = k === TM ? NOW.getDate() : 28, t = [];
    const add = (type, cat, amt, d, note = '') => { if (d <= days) t.push({id: uid(), type, cat, amt, date: `${k}-${pad(d)}`, note}); };
    add('in', 'i0', 1150, 1, 'Trabajo a media jornada'); add('in', 'i2', 100 + (i*37) % 70, 15, 'Clases particulares'); if (i % 3 === 0) add('in', 'i3', 50, 20, 'Cumpleaños');
    add('out', 'o0', 400, 2, 'Alquiler'); add('out', 'o0', 38 + (i%3)*7, 10, 'Luz e internet');
    [4, 11, 18, 25].forEach((d, j) => add('out', 'o1', 36 + ((i+j)*13) % 26, d));
    add('out', 'o2', 20, 3, 'Abono transporte'); add('out', 'o3', 14 + (i*7) % 20, 8); add('out', 'o3', 22, 21, 'Cena con amigas');
    add('out', 'o4', 18 + (i*11) % 30, 13); add('out', 'o6', 12.99, 5, 'Streaming'); add('out', 'o8', 29.9, 1, 'Gimnasio');
    if (i % 2) add('out', 'o5', 35 + (i*9) % 40, 17); if (i === 0) add('out', 'o7', 24.5, 9, 'Apuntes y fotocopias');
    m[k] = t;
  }
  const lg = (q, n) => Array.from({length: n}, (_, j) => ({id: uid(), m: addM(TM, -n + 1 + j), amt: q}));
  s.funds = [
    {id: 'd1', name: 'Matrícula universidad', amount: 780, freq: 12, due: addM(TM, 8) + '-10', cat: 'o7', base: 200, log: lg(65, 5), created: addM(TM, -5)},
    {id: 'd2', name: 'Viaje de verano', amount: 600, freq: 0, due: addM(TM, 7) + '-01', cat: 'o4', base: 0, log: lg(70, 3), created: addM(TM, -3)},
    {id: 'd3', name: 'Seguro del coche', amount: 340, freq: 12, due: addM(TM, 2) + '-20', cat: 'o2', base: 120, log: lg(50, 3).slice(0, 2), created: addM(TM, -3)},
    {id: 'd4', name: 'Libros y material', amount: 120, freq: 6, due: addM(TM, 1) + '-15', cat: 'o7', base: 40, log: lg(20, 4).slice(0, 3), created: addM(TM, -4)}
  ];
  return {S: s, M: m};
}

/* ================= arranque ================= */
net();
load().then(() => render(true));
})();

/* Mis cuentas — PWA. Todo se guarda en este dispositivo (IndexedDB + copia en localStorage). */
'use strict';
(() => {
const VERSION = '1.4.0';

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
const cents = n => Number.isInteger(r2(n)) ? String(r2(n)) : r2(n).toFixed(2).replace('.', ',');
const FREQ = {3:'Cada trimestre', 6:'Cada semestre', 12:'Cada año', 0:'Una sola vez'};
const CHEV = '<svg class="chev" width="9" height="15" viewBox="0 0 9 15" aria-hidden="true"><path d="M1.5 1.5l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SHARE = '<svg class="share" width="18" height="20" viewBox="0 0 18 22" aria-label="Compartir"><path d="M9 14V2M5 6l4-4 4 4M4 9H2v11h14V9h-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const DEF_ICON = {o0:'🏠', o1:'🛒', o2:'🚌', o3:'🍝', o4:'🎬', o5:'👗', o6:'📺', o7:'📚', o8:'💪', o9:'🧾', i0:'💼', i1:'🎓', i2:'✨', i3:'🎁', i4:'💰'};
const ICON_SET = ['🏠','🛒','🍝','☕','🍔','🥗','🍰','🍷','🚌','🚗','⛽','✈️','🚆','🎬','🎉','🎧','🎮','📺','📱','💡','📶','👗','👟','👜','💄','💅','💇‍♀️','💊','💪','🧘‍♀️','📚','✏️','🎓','💻','🐶','🐱','🌸','🪴','🎁','❤️','✨','🧾','💼','💰','🐷','📈','🏦','🏷️'];
const ICON_WORDS = [['caf','☕'],['gim','💪'],['gym','💪'],['deport','💪'],['regal','🎁'],['viaj','✈️'],['vacacion','✈️'],['coche','🚗'],['gasol','⛽'],['mascot','🐶'],['perr','🐶'],['gat','🐱'],['bellez','💅'],['uña','💅'],['maquill','💄'],['pelu','💇‍♀️'],['farm','💊'],['salud','💊'],['médic','💊'],['medic','💊'],['libro','📚'],['estud','📚'],['univ','🎓'],['beca','🎓'],['ropa','👗'],['zapat','👟'],['bolso','👜'],['comida','🍝'],['restaur','🍝'],['cena','🍝'],['super','🛒'],['compra','🛒'],['casa','🏠'],['alquil','🏠'],['hogar','🏠'],['luz','💡'],['internet','📶'],['wifi','📶'],['móvil','📱'],['movil','📱'],['ocio','🎬'],['cine','🎬'],['fiesta','🎉'],['salir','🎉'],['música','🎧'],['musica','🎧'],['concierto','🎧'],['juego','🎮'],['suscrip','📺'],['netflix','📺'],['transp','🚌'],['bus','🚌'],['tren','🚆'],['nómina','💼'],['nomina','💼'],['sueldo','💼'],['trabaj','💼'],['clase','✏️'],['ahorro','🐷'],['invers','📈'],['banco','🏦'],['planta','🪴'],['flor','🌸'],['yoga','🧘‍♀️'],['vino','🍷'],['postre','🍰'],['dulce','🍰']];
const guessIcon = n => { const l = (n || '').toLowerCase(); const hit = ICON_WORDS.find(([w]) => l.includes(w)); return hit ? hit[1] : '🏷️'; };
const defaults = () => ({
  cats: {
    in: ['Nómina','Beca','Trabajos extra','Regalos','Otros ingresos'].map((n, i) => ({id:'i'+i, name:n, icon: DEF_ICON['i'+i]})),
    out: ['Casa','Supermercado','Transporte','Comida fuera','Ocio','Ropa','Suscripciones','Estudios','Salud y deporte','Otros gastos'].map((n, i) => ({id:'o'+i, name:n, icon: DEF_ICON['o'+i]}))
  },
  budgets: {}, funds: [], goals: [], challenges: [], debts: []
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
  ['in', 'out'].forEach(t => s.cats[t].forEach(c => { if (!c.icon) c.icon = DEF_ICON[c.id] || guessIcon(c.name); }));
  s.budgets = s.budgets || {}; s.funds = Array.isArray(s.funds) ? s.funds : [];
  s.funds.forEach(f => { f.log = Array.isArray(f.log) ? f.log : []; f.base = +f.base || 0; f.amount = +f.amount || 0; f.freq = +f.freq || 0; });
  s.goals = Array.isArray(s.goals) ? s.goals : [];
  s.goals.forEach(g => { g.log = Array.isArray(g.log) ? g.log : []; g.base = +g.base || 0; g.target = +g.target || 0; });
  s.debts = Array.isArray(s.debts) ? s.debts : [];
  s.debts.forEach(d => { d.pays = Array.isArray(d.pays) ? d.pays : []; d.amt = +d.amt || 0; });
  s.challenges = Array.isArray(s.challenges) ? s.challenges : [];
  s.challenges.forEach(c => { c.marks = c.marks && typeof c.marks === 'object' ? c.marks : {}; if (c.type === 'wheel') c.spins = c.spins || {}; if (c.type === 'advent') { c.opened = c.opened || {}; c.items = Array.isArray(c.items) ? c.items : []; } });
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
const catOf = (t, id) => { const i = S.cats[t].findIndex(c => c.id === id); return i < 0 ? {icon: '🏷️', name: 'Sin categoría', b: 'b7'} : {icon: S.cats[t][i].icon || '🏷️', name: S.cats[t][i].name, b: 'b' + ((i + (t === 'in' ? 3 : 0)) % 8)}; };
const bubble = (t, id, extra = '') => { const c = catOf(t, id); return `<span class="ico ${c.b}${extra}" aria-hidden="true">${esc(c.icon)}</span>`; };
const spentCat = (k, id) => sum(tx(k).filter(x => x.type === 'out' && x.cat === id).map(x => x.amt));
/* exceso de un mes en cada categoría con límite */
const overs = k => S.cats.out.map(c => ({c, lim: S.budgets[c.id] || 0, sp: spentCat(k, c.id)})).filter(o => o.lim > 0 && o.sp > o.lim + .004).map(o => ({...o, x: r2(o.sp - o.lim)}));
/* aviso al acercarse al límite: [clase, texto] o null */
function warnOf(sp, lim) {
  if (!lim) return null;
  const p = sp / lim, left = Math.max(0, Math.round((1 - p) * 100));
  if (p > 1.0001) return null;
  if (p >= .999) return ['o', '¡Límite justo!'];
  if (p >= .95) return ['o', left < 1 ? '¡Cuidado! Queda menos del 1\u00a0%' : `¡Cuidado! Queda un ${left}\u00a0%`];
  if (p >= .85) return ['w', `Ojo, te queda un ${left}\u00a0%`];
  if (p >= .75) return ['w', `Vas por el ${Math.round(p * 100)}\u00a0%`];
  return null;
}
/* etiquetas */
const normTag = t => String(t || '').trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 24);
const allTags = () => { const c = {}; for (const k in M) tx(k).forEach(x => (x.tags || []).forEach(t => c[t] = (c[t] || 0) + 1)); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(e => e[0]); };
/* deudas */
const debtLeft = d => r2(d.amt - sum(d.pays.map(p => p.amt)));
const debtOpen = d => !d.done && debtLeft(d) > .004;
const people = () => [...new Set(S.debts.map(d => d.who))].sort((a, b) => a.localeCompare(b, 'es'));
const hashB = str => 'b' + ([...String(str)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 8);
/* lo que toca compensar este mes por haberse pasado el mes anterior */
const compOf = (k, id) => { const lim = S.budgets[id] || 0; if (!lim) return 0; const x = spentCat(addM(k, -1), id) - lim; return x > .004 ? r2(x) : 0; };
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
  const ap = apartado(k);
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
let txSeg = 'list', tagSel = null;
let cur = TM, view = 'home', txFilter = 'all', prevView = 'home', savTab = 'funds', ySel = null, gridPick = null;
try { savTab = localStorage.getItem('mc-savtab') || 'funds'; } catch (e) {}
const scrollPos = {};
let sheetState = null;

/* ================= pintar ================= */
function render(animate) {
  const st = view === 'settings';
  $('#month').innerHTML = view === 'year' ? esc(cur.slice(0, 4)) + (cur.slice(0, 4) !== TM.slice(0, 4) ? '<small>Volver a este año</small>' : '')
    : esc(mName(cur)) + (cur !== TM ? '<small>Volver a hoy</small>' : '');
  $('#mnav').hidden = st; $('#ttl').hidden = !st;
  $('#back').style.visibility = st ? 'visible' : 'hidden';
  $('#gear').style.visibility = st ? 'hidden' : 'visible';
  $('#demo').hidden = !demo;
  document.querySelectorAll('.tabbar [data-tab]').forEach(b => { if (b.dataset.tab === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const html = {home, tx: txView, save: savingsView, year: yearView, settings}[view]();
  const v = $('#view');
  v.innerHTML = html;
  v.classList.remove('enter', 'slide-l', 'slide-r');
  if (animate && !reduced()) {
    void v.offsetWidth;
    v.classList.add(animate === 'l' ? 'slide-l' : animate === 'r' ? 'slide-r' : 'enter');
    [...v.children].forEach((el, i) => el.style.setProperty('--d', Math.min(i, 10) * 35 + 'ms'));
    v.querySelectorAll('[data-count]').forEach(countUp);
  }
  if (view === 'year') drawYear(!!animate);
}
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function countUp(el) {
  const to = +el.dataset.count, pre = el.dataset.pre || '', t0 = performance.now(), dur = 750;
  const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = pre + eur(p < 1 ? Math.round(to * e) : to); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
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
  const any = Object.keys(M).some(k => tx(k).length) || S.funds.length || S.goals.length || S.challenges.length;
  let h = installCard();
  if (!any && !demo) {
    return h + `<h1 class="lt">Hola</h1><div class="card"><p style="font-size:17px;font-weight:600">Tres pasos para empezar</p>
      <ol class="steps"><li><span>Toca + y apunta lo que te entra este mes como <b>Ingreso</b>.</span></li><li><span>Pon un límite a cada categoría en <b>Presupuesto</b>, aquí abajo.</span></li><li><span>En <b>Huchas</b>, crea una para cada gasto trimestral o anual.</span></li></ol>
      <button class="btn primary" data-act="new-tx" data-v="in">Apuntar mi primer ingreso</button><div class="gap" style="height:8px"></div>
      <button class="btn" data-act="demo-on" style="background:var(--bg)">Ver con datos de ejemplo</button></div>` + budgetsBlock();
  }
  const s = summary(cur);
  const net = s.inc - s.out;                 // lo que de verdad ahorras este mes (incluye lo apartado)
  const losing = s.inc > 0 && net < 0;       // solo esto pinta el resumen en rojo
  const comp = sum(S.cats.out.map(c => compOf(cur, c.id)));
  let capt, bigN, sub, cls = '';
  if (s.bud > 0) {
    const left = s.bud - s.out;
    if (left >= 0) {
      capt = 'Te quedan'; bigN = left; sub = `de tu presupuesto de ${eur(s.bud)}`;
      if (cur === TM) { const d = new Date(NOW.getFullYear(), NOW.getMonth()+1, 0).getDate() - NOW.getDate() + 1; sub += ` · unos ${eur(Math.floor((left - (left > comp ? comp : 0)) / d))} al día durante ${d} día${d > 1 ? 's' : ''}${comp > 0 && left > comp ? ', contando lo que toca compensar' : ''}`; }
    } else if (losing) { capt = 'Te has pasado'; bigN = -left; sub = `de tu presupuesto de ${eur(s.bud)} y este mes gastas más de lo que entra`; cls = ' over'; }
    else { capt = 'Te has pasado del presupuesto'; bigN = -left; sub = s.inc > 0 ? `pero sigues ahorrando ${eur(net)} este mes` : `de tu presupuesto de ${eur(s.bud)}`; cls = ' soft'; }
  } else { capt = 'Has gastado'; bigN = s.out; sub = 'Pon límites en Presupuesto para saber cuánto te queda'; }
  const big = `<span data-count="${r2(bigN)}">${eur(bigN)}</span>`;
  const total = Math.max(s.inc, s.out + Math.max(0, s.ap));
  const w = v => total > 0 ? Math.max(0, v) / total * 100 : 0;
  const free = Math.max(0, s.free);
  h += wrapBanner() + `<h1 class="lt">Resumen</h1>
  <section class="card hero" id="hero">
    <p class="cap">${capt}</p><p class="big${cls}">${big}</p><p class="sub">${sub}</p>
    <div class="alloc" role="img" aria-label="Reparto de tus ingresos: gastos ${eur(s.out)}, apartado ${eur(s.ap)}, libre ${eur(free)}"><i class="g" style="width:${w(s.out)}%"></i><i class="h" style="width:${w(s.ap)}%"></i><i class="l" style="width:${w(free)}%"></i></div>
    <div class="stats">
      <div><span><i class="dot" style="background:var(--fill);outline:1px solid var(--sep)"></i>Ingresos</span><b>${eur(s.inc)}</b></div>
      <div><span><i class="dot" style="background:var(--sp)"></i>Gastos</span><b>${eur(s.out)}</b></div>
      <div><span><i class="dot" style="background:var(--fund)"></i>Apartado</span><b>${eur(s.ap)}</b></div>
      <div><span><i class="dot" style="background:var(--in)"></i>Ahorro libre</span><b${losing ? ' style="color:var(--over)"' : ''}>${eur(s.free)}</b></div>
    </div>
    ${losing ? `<p class="note o">Este mes sale más de lo que entra: ${eur(-net)} de diferencia.</p>` : s.inc > 0 && s.free < 0 ? `<p class="note">Has apartado un poco más de lo que te quedaba libre, pero en total sigues ahorrando ${eur(net)}.</p>` : ''}
    ${s.inc === 0 ? '<p class="note">Aún no has apuntado ingresos este mes.</p>' : ''}
    ${s.paid > 0 ? `<p class="note">Además, ${eur(s.paid)} pagados con dinero de tus huchas.</p>` : ''}
    ${s.inc > 0 && (s.bud > 0 || s.q > 0) ? `<div class="plan">Plan: ${eur(s.inc)} de ingresos − ${eur(s.bud)} de presupuesto − ${eur(s.q)} para huchas = <b>${eur(s.inc - s.bud - s.q)} de ahorro previsto</b></div>` : ''}
  </section>
  <p class="swipe-hint">Desliza el resumen para cambiar de mes</p>` + alertsBlock(losing);
  const owed = sum(S.debts.filter(d => d.dir === 'in' && debtOpen(d)).map(debtLeft));
  if (owed > 0) h += `<button class="golink" data-act="godebts"><span>👥 Te deben ${eur(owed)}</span>${CHEV}</button>`;
  h += budgetsBlock() + incomeBlock() + `<button class="golink" data-tab="year"><span>Ver tu ${cur.slice(0, 4)} completo</span>${CHEV}</button>`;
  return h;
}
function alertsBlock(losing) {
  const ov = overs(cur), cp = S.cats.out.map(c => ({c, x: compOf(cur, c.id)})).filter(o => o.x > 0);
  let h = '';
  if (ov.length) {
    const tot = r2(sum(ov.map(o => o.x)));
    const list = ov.map(o => `${esc(o.c.icon)} ${esc(o.c.name)} <b>+${eur(o.x)}</b>`).join(' · ');
    h += `<div class="alert${losing ? ' o' : ''}"><p><b>${ov.length > 1 ? 'Te has pasado en ' + ov.length + ' categorías' : 'Te has pasado en una categoría'}</b></p><p>${list}</p>
      <p class="mut">${cur >= TM ? `El mes que viene intenta gastar ${eur(tot)} menos ${ov.length > 1 ? 'en ellas' : 'ahí'} para compensar.` : `En ${esc(monthName(addM(cur, 1)).toLowerCase())} tocaba compensar ${eur(tot)}.`}</p></div>`;
  }
  const near = S.cats.out.map(c => ({c, w: warnOf(spentCat(cur, c.id), S.budgets[c.id] || 0)})).filter(o => o.w && o.w[1] !== '' && (o.w[0] === 'o' || /queda/.test(o.w[1])));
  if (near.length) h += `<div class="alert warn"><p><b>Casi al límite</b></p><p>${near.map(o => `${esc(o.c.icon)} ${esc(o.c.name)}: ${o.w[1].replace(/^¡Cuidado! |^Ojo, /, '').replace(/^Queda/, 'queda').toLowerCase()}`).join(' · ')}</p></div>`;
  if (cp.length) {
    h += `<div class="alert soft"><p><b>Este mes toca compensar</b></p><p>${cp.map(o => `${esc(o.c.icon)} ${esc(o.c.name)}: ${eur(o.x)} menos`).join(' · ')}</p><p class="mut">Es lo que te pasaste en ${esc(monthName(addM(cur, -1)).toLowerCase())}. Lo verás marcado en cada burbuja.</p></div>`;
  }
  return h;
}
function budgetsBlock() {
  const t = tx(cur).filter(x => x.type === 'out');
  const bud = sum(Object.values(S.budgets)), out = sum(t.map(x => x.amt));
  const known = new Set(S.cats.out.map(c => c.id));
  const orphan = sum(t.filter(x => !known.has(x.cat)).map(x => x.amt));
  const R0 = 30, C0 = 2 * Math.PI * R0;
  let h = `<h2 class="sh">Presupuesto <span>${bud > 0 ? `${eur(out)} de ${eur(bud)}` : 'toca una burbuja para ponerle límite'}</span></h2><div class="bubbles">`;
  h += S.cats.out.map(c => {
    const sp = spentCat(cur, c.id), lim = S.budgets[c.id] || 0, p = lim ? sp / lim : 0, cp = compOf(cur, c.id), over = lim && p > 1;
    const off = lim ? C0 * (1 - Math.min(1, p)) : C0;
    const tgt = lim && cp ? Math.max(0, lim - cp) : 0;
    let foot;
    if (!lim) foot = `<span class="v">${sp ? eur(sp) + ' · ' : ''}sin límite</span>`;
    else if (over) foot = `<span class="v o">Te pasas ${eur(sp - lim)}</span>`;
    else if (cp) foot = `<span class="v c">${sp > tgt ? 'Ya pasas lo de compensar' : `Compensa: hasta ${eur(tgt)}`}</span>`;
    else foot = `<span class="v">Quedan ${eur(lim - sp)}</span>`;
    const wn = over ? null : warnOf(sp, lim);
    const mk = tgt ? (() => { const a = 2 * Math.PI * Math.min(1, tgt / lim) - Math.PI / 2; return `<circle class="mk" cx="${36 + R0 * Math.cos(a)}" cy="${36 + R0 * Math.sin(a)}" r="3.5"/>`; })() : '';
    return `<button class="bub${over ? ' over' : ''}${wn ? ' warn ' + wn[0] : ''}${lim ? '' : ' nolim'}" data-act="budget" data-id="${esc(c.id)}" aria-label="${esc(c.name)}: ${eur(sp)}${lim ? ' de ' + eur(lim) : ', sin límite'}${wn ? '. ' + wn[1] : ''}">
      ${wn ? `<span class="tip ${wn[0]}">${wn[1]}</span>` : ''}<span class="bwrap"><svg class="bring" viewBox="0 0 72 72" aria-hidden="true"><circle class="rb" cx="36" cy="36" r="${R0}"/>${lim ? `<circle class="rf" cx="36" cy="36" r="${R0}" stroke-dasharray="${C0.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" style="--c:${C0.toFixed(1)}"/>` : ''}${mk}</svg>
      ${bubble('out', c.id, ' in-ring')}</span>
      <b>${esc(c.name)}</b><span class="amt">${eur(sp)}${lim ? ` <small>/ ${eur(lim)}</small>` : ''}</span>${foot}</button>`;
  }).join('');
  h += '</div>';
  if (orphan) h += `<p class="hint">Además, ${eur(orphan)} en gastos sin categoría.</p>`;
  return h + '<p class="hint">El límite de cada categoría se repite todos los meses. Toca una burbuja para cambiarlo.</p>';
}
function incomeBlock() {
  const t = tx(cur).filter(x => x.type === 'in');
  const tot = sum(t.map(x => x.amt));
  let h = `<h2 class="sh">De dónde viene <span>${tot ? eur(tot) : ''}</span></h2><div class="list">`;
  if (!tot) return h + '<p class="empty">Aún no hay ingresos este mes.</p></div>';
  const g = {}; t.forEach(x => g[x.cat] = (g[x.cat] || 0) + x.amt);
  return h + Object.entries(g).sort((a, b) => b[1] - a[1]).map(([id, v]) =>
    `<div class="row">${bubble('in', id)}<span class="grow"><span class="line"><span>${esc(catName('in', id))}</span><span class="v">${eur(v)} · ${Math.round(v / tot * 100)} %</span></span><span class="bar"><i class="n" style="width:${v / tot * 100}%"></i></span></span></div>`).join('') + '</div>';
}
/* ---------- Movimientos ---------- */
function dayTitle(d) {
  if (d === TODAY) return 'Hoy';
  const y = new Date(NOW); y.setDate(y.getDate() - 1);
  if (d === ymd(y)) return 'Ayer';
  return cap(parseD(d).toLocaleDateString('es-ES', {weekday:'long', day:'numeric', month:'long'}));
}
function txRow(x) {
  const f = x.type === 'fund', name = f ? 'Pagado con hucha' : catName(x.type, x.cat);
  const sub = [];
  if (x.note) sub.push(esc(x.note));
  if (x.lent) { const d = S.debts.find(d => d.id === x.debt); sub.push(`pagaste ${eur(x.total || x.amt + x.lent)}${d ? ` · ${esc(d.who)} te debe ${eur(x.lent)}` : ''}`); }
  const tags = (x.tags || []).map(t => `<span class="tg">#${esc(t)}</span>`).join('');
  return `<button class="row tx" data-act="edit" data-id="${esc(x.id)}">${f ? '<span class="ico b0" aria-hidden="true">🐷</span>' : bubble(x.type, x.cat)}<span class="grow" style="gap:0"><span class="cat">${esc(name)}</span>${sub.length ? `<small>${sub.join(' · ')}</small>` : ''}${tags ? `<span class="tgs">${tags}</span>` : ''}</span><span class="a ${f ? 'f' : x.type}">${x.type === 'in' ? '+' : '−'}${eur(x.amt)}</span></button>`;
}
function groupRows(t, withYear) {
  const groups = [];
  t.forEach(x => { const g = groups[groups.length - 1]; if (g && g.d === x.date) g.items.push(x); else groups.push({d: x.date, items: [x]}); });
  return groups.map(g => {
    const net = sum(g.items.map(x => x.type === 'in' ? x.amt : x.type === 'out' ? -x.amt : 0));
    return `<p class="daytitle"><span>${esc(withYear ? cap(fDY(g.d)) : dayTitle(g.d))}</span><span>${net ? (net > 0 ? '+' : '−') + eur(Math.abs(net)) : ''}</span></p><div class="list">` + g.items.map(txRow).join('') + '</div>';
  }).join('');
}
function txView() {
  let h = `<h1 class="lt">Movimientos</h1><div class="seg savseg" role="group" aria-label="Sección">${[['list', 'Historial'], ['debts', 'Deudas']].map(([v, l]) => `<button data-act="txseg" data-v="${v}" aria-pressed="${txSeg === v}">${l}</button>`).join('')}</div>`;
  if (txSeg === 'debts') return h + debtsView();
  const tags = allTags();
  if (tagSel && !tags.includes(tagSel)) tagSel = null;
  if (tags.length) h += `<div class="hscroll tagbar" role="group" aria-label="Etiquetas">${tags.map(t => `<button class="tchip" data-act="tagsel" data-v="${esc(t)}" aria-pressed="${tagSel === t}">#${esc(t)}</button>`).join('')}</div>`;
  if (tagSel) {
    const t = []; for (const k in M) tx(k).forEach(x => { if ((x.tags || []).includes(tagSel)) t.push(x); });
    t.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    const o = sum(t.filter(x => x.type === 'out').map(x => x.amt)), i = sum(t.filter(x => x.type === 'in').map(x => x.amt));
    return h + `<div class="card tagsum"><p class="cap">#${esc(tagSel)} · desde siempre</p><p class="mid">${eur(o)} <small>gastados</small></p><p class="sub">${t.length} movimiento${t.length > 1 ? 's' : ''}${i ? ` · ${eur(i)} de ingresos` : ''}</p><button class="pill" data-act="tagsel" data-v="${esc(tagSel)}">Quitar filtro</button></div>` + groupRows(t, true);
  }
  const all = tx(cur);
  const inc = sum(all.filter(x => x.type === 'in').map(x => x.amt)), out = sum(all.filter(x => x.type === 'out').map(x => x.amt));
  h += `<div class="filter" role="group" aria-label="Filtrar">${[['all','Todos'],['out','Gastos'],['in','Ingresos']].map(([v, l]) => `<button data-act="filter" data-v="${v}" aria-pressed="${txFilter === v}">${l}</button>`).join('')}</div>
  <p class="mtot"><span>Entra <b>${eur(inc)}</b></span><span>Sale <b>${eur(out)}</b></span></p>`;
  const t = all.filter(x => txFilter === 'all' || x.type === txFilter || (txFilter === 'out' && x.type === 'fund')).slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  if (!t.length) return h + `<div class="list"><p class="empty">No hay movimientos en ${esc(monthName(cur).toLowerCase())}. Toca + para añadir uno.</p></div>`;
  return h + groupRows(t, false);
}
function debtsView() {
  const open = S.debts.filter(debtOpen);
  const owed = sum(open.filter(d => d.dir === 'in').map(debtLeft)), owe = sum(open.filter(d => d.dir === 'out').map(debtLeft));
  let h = `<div class="hl"><div><span>Te deben</span><b style="color:var(--in)">${eur(owed)}</b></div><div><span>Debes</span><b>${eur(owe)}</b></div></div><div class="gap" style="height:12px"></div>
    <button class="btn primary" data-act="debtnew">+ Apuntar una deuda</button>`;
  if (!S.debts.length) return h + '<p class="hint" style="margin-top:12px">Cuando pagues algo por alguien (o alguien por ti), apúntalo aquí. También puedes hacerlo al añadir un gasto con «Lo pagué por alguien».</p>';
  const byWho = {};
  open.forEach(d => (byWho[d.who] = byWho[d.who] || []).push(d));
  h += '<div class="funds" style="margin-top:14px">' + Object.keys(byWho).sort((a, b) => a.localeCompare(b, 'es')).map(who => {
    const ds = byWho[who].sort((a, b) => a.date < b.date ? -1 : 1);
    const net = r2(sum(ds.map(d => (d.dir === 'in' ? 1 : -1) * debtLeft(d))));
    const head = net > 0 ? `Te debe <b style="color:var(--in)">${eur(net)}</b>` : net < 0 ? `Le debes <b>${eur(-net)}</b>` : 'Estáis en paz';
    return `<article class="card debtc"><div class="fund-head"><div class="who"><span class="ico ${hashB(who)} av">${esc(who.charAt(0).toUpperCase())}</span><div><h3>${esc(who)}</h3><p class="meta">${head}</p></div></div>${net > 0 ? `<button class="pill" data-act="debtremind" data-v="${esc(who)}">Recordar</button>` : ''}</div>
      <div class="list inner">${ds.map(d => { const l = debtLeft(d); return `<div class="row"><span class="grow" style="gap:1px"><span class="line"><span>${esc(d.note || 'Sin concepto')}</span><span class="v ${d.dir === 'in' ? 'pos' : ''}">${d.dir === 'in' ? '+' : '−'}${eur(l)}</span></span><small class="mut">${esc(cap(fDY(d.date)))}${l < d.amt ? ` · quedan ${eur(l)} de ${eur(d.amt)}` : ''}${d.dir === 'out' ? ' · le debes tú' : ''}</small></span>
        <button class="pill sm main" data-act="debtpay" data-id="${esc(d.id)}">${d.dir === 'in' ? 'Devuelto' : 'Pagado'}</button><button class="more" data-act="debtedit" data-id="${esc(d.id)}" aria-label="Editar">${DOTS}</button></div>`; }).join('')}</div></article>`;
  }).join('') + '</div>';
  const done = S.debts.filter(d => !debtOpen(d)).sort((a, b) => a.date < b.date ? 1 : -1);
  if (done.length) h += `<details class="tbl"><summary>Saldadas (${done.length})</summary><div class="list">${done.map(d => `<div class="row"><span class="grow"><span class="line"><span>${esc(d.who)} · ${esc(d.note || 'Sin concepto')}</span><span class="v">${eur(d.amt)}</span></span><small class="mut">${d.forgiven ? 'No se devolvió · contado como gasto' : d.dir === 'in' ? 'Te lo devolvió' : 'Se lo devolviste'}</small></span><button class="more" data-act="debtdel" data-id="${esc(d.id)}" aria-label="Borrar">×</button></div>`).join('')}</div></details>`;
  return h;
}

/* ---------- Huchas ---------- */
function fundsBody() {
  const act = S.funds.filter(f => !f.done).sort((a, b) => a.due < b.due ? -1 : 1);
  const q = sum(act.map(f => quota(f, cur))), ap = sum(S.funds.map(f => contribIn(f, cur)));
  let h = '';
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
  const cats = t => `<div class="chips">${S.cats[t].map(c => `<button class="chip" data-act="catedit" data-t="${t}" data-id="${esc(c.id)}"><span class="ci">${esc(c.icon || '🏷️')}</span>${esc(c.name)}</button>`).join('')}</div><p class="hint" style="margin:-6px 16px 10px">Toca una para cambiar su icono o nombre.</p>
    <div class="addrow"><input class="field" id="nc-${t}" placeholder="${t === 'out' ? 'Nueva categoría de gasto' : 'Nueva fuente de ingreso'}" maxlength="30" enterkeyhint="done"><button class="pill" data-act="addcat" data-t="${t}">Añadir</button></div>`;
  return `<h1 class="lt">Ajustes</h1>
  <h2 class="sh">Apariencia</h2><div class="card appear">
    <p class="hint" style="margin:0 0 10px">Color</p><div class="swatches">${Object.entries(THEMES).map(([k, t]) => `<button class="sw" data-act="theme" data-v="${k}" aria-pressed="${theme === k}" style="--a:${t.c[0]};--b:${t.c[1]}"><span></span>${t.name}</button>`).join('')}</div>
    <p class="hint" style="margin:14px 0 10px">Modo</p><div class="seg" role="group" aria-label="Modo">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, l]) => `<button data-act="mode" data-v="${k}" aria-pressed="${mode === k}">${l}</button>`).join('')}</div></div>
  <h2 class="sh">Categorías de gasto</h2><div class="list">${cats('out')}</div>
  <h2 class="sh">Fuentes de ingreso</h2><div class="list">${cats('in')}</div>
  <h2 class="sh">Copia de seguridad</h2>
  <div class="list"><div class="row"><span class="grow"><span class="kv"><span>Última copia</span><span>${lb ? esc(fDY(lb)) : 'nunca'}</span></span></span></div>
  <button class="row" data-act="export" style="color:var(--acc)"><span class="grow">Guardar copia en Archivos</span>${CHEV}</button>
  <label class="row" style="color:var(--acc);cursor:pointer"><span class="grow">Restaurar desde una copia</span>${CHEV}<input type="file" id="import" accept="application/json,.json" hidden></label>
  <button class="row" data-act="csv" style="color:var(--acc)"><span class="grow">Copiar movimientos (CSV)</span>${CHEV}</button></div>
  <p class="hint">Tus datos solo están en este dispositivo. Haz una copia de vez en cuando: si borras la app o cambias de iPhone, es la forma de recuperarlos.</p>
  <h2 class="sh">Este dispositivo</h2>
  <div class="list">
   <div class="row"><span class="grow"><span class="kv"><span>Estado</span><span>${st}</span></span></span></div>
   <div class="row"><span class="grow"><span class="kv"><span>Movimientos guardados</span><span>${n}</span></span></span></div>
   <div class="row"><span class="grow"><span class="kv"><span>Almacenamiento protegido</span><span>${persisted === null ? '—' : persisted ? 'Sí' : 'No (iOS decide)'}</span></span></span></div>
   <div class="row"><span class="grow"><span class="kv"><span>Funciona sin conexión</span><span>${'serviceWorker' in navigator && navigator.serviceWorker.controller ? 'Sí' : 'Tras la primera carga'}</span></span></span></div>
  </div>
  <div class="gap"></div>
  <div class="list">${demo ? '<button class="row" data-act="demo-off" style="color:var(--acc)"><span class="grow">Salir de los datos de ejemplo</span></button>' : '<button class="row" data-act="demo-on" style="color:var(--acc)"><span class="grow">Ver con datos de ejemplo</span></button>'}
  <button class="row" data-act="wipe" style="color:var(--over)"><span class="grow">Borrar todos mis datos</span></button></div>
  <p class="ver">Mis cuentas ${VERSION}</p>`;
}

/* ================= v1.1: apartado, año, metas, retos, logros ================= */
const DOTS = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>';
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const CH = {
  '52w': {name: 'Reto de las 52 semanas', n: () => 52, amt: (c, i) => (c.mode === 'down' ? 53 - i : i) * (c.mult || 1)},
  grid: {name: 'Reto de las casillas', n: c => c.n || 30, amt: (c, i) => i * (c.mult || 1)},
  wheel: {name: 'Ruleta semanal', n: c => c.weeks || 12, amt: (c, i) => ((c.spins || {})[i] || {}).amt || 0},
  advent: {name: 'Calendario de adviento', n: () => 24, amt: (c, i) => ((c.items || [])[i - 1] || {}).amt || 0}
};
/* importes pequeños de verdad */
const WHEEL = {mini: [0.5, 1, 1.5, 0.5, 2, 1, 3, 1.5], peq: [1, 2, 1.5, 3, 1, 2, 5, 1.5]};
const ADV_MONEY = {mini: [0.2, 0.3, 0.5, 0.5, 0.5, 0.5, 1, 1, 1, 1, 1.5, 1.5, 0.5, 2], peq: [0.5, 1, 1, 1, 1.5, 1.5, 2, 2, 2, 2.5, 3, 3, 1, 2]};
const ADV_LAST = {mini: 1.24, peq: 2.4};
const ADV_TASKS = [
  ['🚫', 'Día sin gastar nada'], ['🪙', 'Guarda las monedas que lleves en la cartera'], ['🥪', 'Lleva la comida o la merienda de casa'],
  ['📱', 'Revisa tus suscripciones y quita una que no uses'], ['🛍️', 'Hoy, nada de compras online'], ['♻️', 'Vende o regala algo que ya no uses'],
  ['☕', 'Hoy el café, en casa'], ['✂️', 'Haz un regalo a mano en vez de comprarlo'], ['📝', 'Apunta todo lo que gastes hoy'], ['🚶‍♀️', 'Ve andando en vez de pagar transporte']
];
const MONEY_ICONS = ['💝', '🪙', '🎁', '⭐', '🍬', '🧦', '🍪'];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function adventItems(tier) {
  const money = ADV_MONEY[tier].map((amt, i) => ({icon: MONEY_ICONS[i % MONEY_ICONS.length], t: `Guarda ${eur(amt)}`, amt}));
  const tasks = shuffle(ADV_TASKS.slice()).slice(0, 9).map(([icon, t]) => ({icon, t, amt: 0}));
  return shuffle(money.concat(tasks)).concat([{icon: '🎄', t: `¡Nochebuena! Guarda ${eur(ADV_LAST[tier])}`, amt: ADV_LAST[tier]}]);
}
const adventTotal = tier => r2(sum(ADV_MONEY[tier]) + ADV_LAST[tier]);
const weekOf = c => Math.min(c.weeks || 52, Math.max(1, Math.floor(daysBetween(c.start, TODAY) / 7) + 1));
const chTotal = c => { const d = CH[c.type]; let t = 0; for (let i = 1; i <= d.n(c); i++) t += d.amt(c, i); return t; };
const chSaved = c => CH[c.type] ? sum(Object.keys(c.marks).map(i => CH[c.type].amt(c, +i))) : 0;
const chMonth = (c, k) => CH[c.type] ? sum(Object.entries(c.marks).filter(e => e[1] === k).map(e => CH[c.type].amt(c, +e[0]))) : 0;
function apartado(k) {
  return sum(S.funds.map(f => contribIn(f, k))) + sum((S.goals || []).map(g => contribIn(g, k))) + sum((S.challenges || []).map(c => chMonth(c, k)));
}
function nsStatus(c) {
  const end = addDays(c.start, c.days - 1);
  const until = TODAY < end ? TODAY : end;
  let hit = null;
  if (c.start <= until) {
    for (let k = c.start.slice(0, 7); k <= until.slice(0, 7); k = addM(k, 1))
      for (const x of tx(k)) if (x.type === 'out' && x.cat === c.cat && x.date >= c.start && x.date <= until && (!hit || x.date < hit.date)) hit = x;
  }
  const day = Math.min(c.days, Math.max(0, daysBetween(c.start, TODAY) + 1));
  return {end, hit, day, done: !hit && TODAY > end, future: TODAY < c.start};
}
const chDone = c => c.type === 'nospend' ? nsStatus(c).done : CH[c.type] ? Object.keys(c.marks).length >= CH[c.type].n(c) : false;

function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const w = document.createElement('div'); w.className = 'confetti';
  const cols = ['#f07aae', '#ffd1e1', '#5cb98b', '#ffe08a', '#d6487f'];
  for (let i = 0; i < 44; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%'; p.style.background = cols[i % cols.length];
    p.style.setProperty('--dx', (Math.random() * 140 - 70) + 'px'); p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
    p.style.animationDelay = Math.random() * .35 + 's';
    w.appendChild(p);
  }
  document.body.appendChild(w); setTimeout(() => w.remove(), 2400);
}

/* ---------- Ahorro: huchas, metas y retos ---------- */
function savingsView() {
  const tabs = [['funds', 'Huchas'], ['goals', 'Metas'], ['ch', 'Retos']];
  return `<h1 class="lt">Ahorro</h1><div class="seg savseg" role="group" aria-label="Tipo de ahorro">${tabs.map(([v, l]) => `<button data-act="savtab" data-v="${v}" aria-pressed="${savTab === v}">${l}</button>`).join('')}</div>`
    + (savTab === 'goals' ? goalsBody() : savTab === 'ch' ? chBody() : fundsBody());
}
function ring(p) {
  const r = 29, c = 2 * Math.PI * r, q = Math.max(0, Math.min(1, p));
  return `<svg class="ring" viewBox="0 0 68 68" aria-hidden="true"><circle class="rb" cx="34" cy="34" r="${r}"/><circle class="rf" cx="34" cy="34" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - q)).toFixed(1)}" style="--c:${c.toFixed(1)}"/><text x="34" y="35">${Math.round(q * 100)}%</text></svg>`;
}
function goalsBody() {
  const act = S.goals.filter(g => !g.done);
  let h = act.length
    ? `<p class="fsum">Llevas <b>${eur(sum(act.map(g => savedOf(g))))}</b> para tus metas · en ${esc(monthName(cur).toLowerCase())} <b>${eur(sum(S.goals.map(g => contribIn(g, cur))))}</b></p>`
    : '<p class="fsum">Ponle nombre a aquello para lo que ahorras (un viaje, un ordenador, un colchón para imprevistos) y mira cómo se va llenando.</p>';
  h += '<div class="funds">' + act.map(g => {
    const sv = savedOf(g), need = Math.max(0, g.target - sv), id = esc(g.id);
    let plan = `Faltan ${eur(need)}`;
    if (g.date) {
      const left = diffM(cur, g.date.slice(0, 7));
      plan = left > 0 ? `Para el ${fDY(g.date)}: aparta ${eur(need / left)} al mes` : left === 0 ? `Es este mes: faltan ${eur(need)}` : `La fecha ya pasó: faltan ${eur(need)}`;
    }
    return `<article class="card goalw"><div class="goal">${ring(g.target ? sv / g.target : 0)}<div style="flex:1"><h3>${esc(g.name)}</h3><p>${eur(sv)} de ${eur(g.target)}</p><p>${esc(plan)}</p></div><button class="more" data-act="gedit" data-id="${id}" aria-label="Editar ${esc(g.name)}">${DOTS}</button></div>
      <div class="acts"><button class="pill main" data-act="gadd" data-id="${id}">Aportar</button>${contribIn(g, cur) ? `<button class="pill" data-act="gundo" data-id="${id}">Deshacer</button>` : ''}</div></article>`;
  }).join('') + '</div><div class="gap"></div><button class="btn" data-act="gnew">+ Nueva meta</button>';
  const dn = S.goals.filter(g => g.done);
  if (dn.length) h += `<p class="done">Cumplidas: ${dn.map(g => `${esc(g.name)} (${eur(g.target)}) <button data-act="gdel" data-id="${esc(g.id)}">quitar</button>`).join(' · ')}</p>`;
  return h;
}
function chBody() {
  let h = S.challenges.length ? '' : '<p class="fsum">Pequeños juegos para ahorrar casi sin darte cuenta. Elige uno y ve tachando.</p>';
  h += '<div class="funds">' + S.challenges.map(chCard).join('') + '</div><div class="gap"></div><button class="btn" data-act="chnew">+ Nuevo reto</button>';
  return h + badgesBlock();
}
function wheelSVG(c) {
  const v = WHEEL[c.tier] || WHEEL.mini, n = v.length, R = 100;
  let g = '';
  v.forEach((amt, i) => {
    const a0 = i / n * 2 * Math.PI - Math.PI / 2, a1 = (i + 1) / n * 2 * Math.PI - Math.PI / 2;
    g += `<path class="sl s${i % 4}" d="M110 110L${(110 + R * Math.cos(a0)).toFixed(2)} ${(110 + R * Math.sin(a0)).toFixed(2)}A${R} ${R} 0 0 1 ${(110 + R * Math.cos(a1)).toFixed(2)} ${(110 + R * Math.sin(a1)).toFixed(2)}Z"/>`;
    const am = (i + .5) / n * 2 * Math.PI - Math.PI / 2, tx = 110 + R * .66 * Math.cos(am), ty = 110 + R * .66 * Math.sin(am);
    g += `<text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" transform="rotate(${(() => { const th = (i + .5) / n * 360; return (th > 90 && th < 270 ? th + 180 : th).toFixed(1); })()} ${tx.toFixed(2)} ${ty.toFixed(2)})">${cents(amt)}€</text>`;
  });
  return `<div class="wheelw"><span class="pointer" aria-hidden="true"></span><svg class="wheel" id="wh-${esc(c.id)}" viewBox="0 0 220 220" aria-hidden="true" style="transform:rotate(${c.rot || 0}deg)">${g}<circle cx="110" cy="110" r="104" class="rim"/><circle cx="110" cy="110" r="17" class="hub"/></svg></div>`;
}
function wheelCard(c, more) {
  const id = esc(c.id), n = c.weeks || 12, wk = weekOf(c), over = daysBetween(c.start, TODAY) >= n * 7;
  const sp = c.spins[wk], marked = Object.keys(c.marks).length, saved = chSaved(c), v = WHEEL[c.tier] || WHEEL.mini;
  let act;
  if (Object.keys(c.marks).length >= n) act = `<div class="status ok">¡Reto completado! Has ahorrado ${eur(saved)}.</div>`;
  else if (over && c.marks[wk]) act = '<div class="status">Ya han pasado todas las semanas. Toca las que te falten para girar o marcarlas.</div>';
  else if (!sp) act = `<button class="btn primary spinbtn" data-act="spin" data-id="${id}" data-v="${wk}">Girar la ruleta · semana ${wk}</button>`;
  else if (!c.marks[wk]) act = `<div class="pickbox"><span>Semana ${wk}:<br>te ha tocado</span><b>${eur(sp.amt)}</b><button class="pill main" data-act="chmark" data-id="${id}" data-v="${wk}">Hecho</button></div>`;
  else act = `<div class="status ok">Semana ${wk} hecha. ¡La semana que viene, otra tirada!</div>`;
  const cells = Array.from({length: n}, (_, i) => {
    const k = i + 1, s1 = c.spins[k], on = !!c.marks[k];
    const cls = (on ? ' on' : '') + (k === wk && !on ? ' now' : '') + (!s1 && k < wk ? ' miss' : '');
    return `<button class="cell${cls}" data-act="wcell" data-id="${id}" data-v="${k}" aria-label="Semana ${k}${s1 ? ': ' + eur(s1.amt) : ''}">${s1 ? cents(s1.amt) : k}</button>`;
  }).join('');
  return `<article class="card chal"><div class="fund-head"><div><h3>Ruleta semanal</h3><p class="meta">${n} semanas · cada semana te toca entre ${eur(Math.min(...v))} y ${eur(Math.max(...v))}</p></div>${more}</div>
    ${wheelSVG(c)}${act}
    <div class="fnums"><span>${marked} de ${n} semanas</span><span>Llevas <b>${eur(saved)}</b></span></div><div class="cells">${cells}</div>
    <p class="hint" style="margin:0">Si se te pasa una semana, toca su casilla para girar la ruleta de esa semana.</p></article>`;
}
function adventCard(c, more) {
  const id = esc(c.id), y = c.year, avail = d => TODAY >= `${y}-12-${pad(d)}`;
  const todayD = TODAY.slice(0, 7) === `${y}-12` ? +TODAY.slice(8) : 0;
  const marked = Object.keys(c.marks).length, saved = chSaved(c), opened = Object.keys(c.opened).length;
  const pend = Array.from({length: 24}, (_, i) => i + 1).filter(d => avail(d) && !c.opened[d]);
  let top;
  if (marked >= 24) top = `<div class="status ok">¡Calendario completo! Has ahorrado ${eur(saved)}. Feliz Navidad.</div>`;
  else if (!avail(1)) top = `<div class="status">Las casillas se abren desde el 1 de diciembre de ${y}.</div>`;
  else if (todayD && todayD <= 24 && !c.opened[todayD]) top = `<div class="pickbox"><span>¡La casilla de hoy<br>está esperando!</span><b>${todayD}</b><button class="pill main" data-act="adv" data-id="${id}" data-v="${todayD}">Abrir</button></div>`;
  else if (pend.length) top = `<div class="status">Tienes ${pend.length} casilla${pend.length > 1 ? 's' : ''} por abrir. ¡Ponte al día!</div>`;
  else top = '';
  const boxes = Array.from({length: 24}, (_, i) => {
    const d = i + 1, it = c.items[i] || {icon: '🎁', amt: 0}, op = c.opened[d], dn = c.marks[d], av = avail(d);
    const cls = `abox b${(d * 3) % 8}` + (op ? ' open' : '') + (dn ? ' done' : '') + (!av ? ' locked' : '') + (d === todayD && !op ? ' today' : '') + (d === 24 ? ' last' : '');
    const inner = op ? `<span class="ae">${esc(it.icon)}</span><small>${it.amt ? dec(it.amt) + ' €' : 'reto'}</small>` : `<span class="an">${d}</span>`;
    return `<button class="${cls}" data-act="adv" data-id="${id}" data-v="${d}" aria-label="Día ${d}${op ? ': ' + esc(it.t) : av ? ', sin abrir' : ', aún cerrado'}${dn ? ', hecho' : ''}">${inner}</button>`;
  }).join('');
  return `<article class="card chal advent"><div class="fund-head"><div><h3>Calendario de adviento ${y}</h3><p class="meta">24 sorpresas pequeñas hasta Nochebuena · ${opened} abiertas</p></div>${more}</div>
    ${top}<div class="agrid">${boxes}</div>
    <div class="fnums"><span>${marked} de 24 hechas</span><span>Llevas <b>${eur(saved)}</b></span></div></article>`;
}
let spinning = false;
function spin(c, week) {
  if (spinning) return;
  const v = WHEEL[c.tier] || WHEEL.mini, n = v.length, idx = Math.floor(Math.random() * n);
  const target = ((360 - (idx + .5) * 360 / n) % 360 + 360) % 360, r0 = c.rot || 0;
  const rot = r0 + 360 * 5 + ((target - (r0 % 360)) + 360) % 360;
  const el = document.getElementById('wh-' + c.id);
  spinning = true;
  const btn = document.querySelector('.spinbtn'); if (btn) { btn.disabled = true; btn.textContent = 'Girando…'; }
  const finish = () => {
    if (!spinning) return; spinning = false;
    c.rot = rot % 360; c.spins[week] = {amt: v[idx]};
    save(); render(); celebrate(); toast(`¡Semana ${week}: te ha tocado ${eur(v[idx])}!`);
  };
  if (!el || reduced()) { finish(); return; }
  el.style.transition = 'transform 3.6s cubic-bezier(.12,.75,.12,1)';
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = `rotate(${rot}deg)`; }));
  el.addEventListener('transitionend', finish, {once: true});
  setTimeout(finish, 4100);
}
function advSheet(c, d) {
  const it = c.items[d - 1] || {icon: '🎁', t: 'Sorpresa', amt: 0}, dn = c.marks[d];
  openSheet(sheetHead(`${d} de diciembre`) + `<div class="catprev"><span class="ico xl pop b${(d * 3) % 8}">${esc(it.icon)}</span></div>
    <p class="advt">${esc(it.t)}</p><p class="lead">${it.amt ? 'Pásalo a tu hucha o a tu cuenta de ahorro y márcalo como hecho.' : 'Este día no va de dinero: es un pequeño reto. Márcalo cuando lo cumplas.'}</p>
    ${dn ? `<button class="btn" data-act="advundo" data-id="${esc(c.id)}" data-v="${d}">Desmarcar</button>` : `<button class="btn primary" data-act="advdone" data-id="${esc(c.id)}" data-v="${d}">¡Hecho!</button>`}`);
  sheetState = {kind: 'advent'};
}
function chCard(c) {
  const id = esc(c.id), more = `<button class="more" data-act="chmenu" data-id="${id}" aria-label="Opciones del reto">${DOTS}</button>`;
  if (c.type === 'wheel') return wheelCard(c, more);
  if (c.type === 'advent') return adventCard(c, more);
  if (c.type === 'nospend') {
    const st = nsStatus(c), name = catName('out', c.cat);
    const days = Array.from({length: c.days}, (_, i) => { const d = addDays(c.start, i); const cls = st.hit && d === st.hit.date ? 'x' : st.hit && d > st.hit.date ? '' : d <= TODAY ? 'on' : ''; return `<i class="${cls}"></i>`; }).join('');
    let msg;
    if (st.hit) msg = `<div class="status ko">El ${esc(fDY(st.hit.date))} gastaste ${eur(st.hit.amt)} en ${esc(name.toLowerCase())}. No pasa nada: vuelve a intentarlo.</div><div class="acts"><button class="pill main" data-act="nsretry" data-id="${id}">Empezar de nuevo hoy</button></div>`;
    else if (st.done) msg = `<div class="status ok">¡Reto superado! ${c.days} días sin gastar en ${esc(name.toLowerCase())}.</div>`;
    else if (st.future) msg = `<div class="status">Empieza el ${esc(fDY(c.start))}.</div>`;
    else msg = `<div class="status">Día ${st.day} de ${c.days}. ¡Vas genial! Termina el ${esc(fDY(st.end))}.</div>`;
    return `<article class="card chal"><div class="fund-head"><div><h3>Sin gastar en ${esc(name)}</h3><p class="meta">${c.days} días · se comprueba solo con tus movimientos</p></div>${more}</div><div class="days" aria-hidden="true">${days}</div>${msg}</article>`;
  }
  const d = CH[c.type]; if (!d) return '';
  const n = d.n(c), marked = Object.keys(c.marks).length, saved = chSaved(c), total = chTotal(c);
  let now = 0, extra = '';
  if (c.type === '52w') {
    now = Math.min(52, Math.max(1, Math.floor(daysBetween(c.start, TODAY) / 7) + 1));
    extra = c.marks[now] ? `<div class="status ok">Semana ${now} hecha.${now < 52 ? ` La siguiente: ${eur(d.amt(c, now + 1))}.` : ''}</div>`
      : `<div class="pickbox"><span>Semana ${now}:<br>toca guardar</span><b>${eur(d.amt(c, now))}</b><button class="pill main" data-act="chmark" data-id="${id}" data-v="${now}">Hecho</button></div>`;
  } else if (gridPick && gridPick.id === c.id && !c.marks[gridPick.n]) {
    extra = `<div class="pickbox"><span>Hoy toca<br>guardar</span><b>${eur(d.amt(c, gridPick.n))}</b><button class="pill main" data-act="chmark" data-id="${id}" data-v="${gridPick.n}">Hecho</button></div>`;
  } else if (marked < n) extra = `<div class="acts"><button class="pill main" data-act="chpick" data-id="${id}">Elegir casilla al azar</button></div>`;
  if (marked >= n) extra = `<div class="status ok">¡Reto completado! Has ahorrado ${eur(total)}.</div>`;
  const cells = Array.from({length: n}, (_, i) => {
    const k = i + 1, on = !!c.marks[k];
    const cls = (on ? ' on' : '') + (k === now && !on ? ' now' : '') + (gridPick && gridPick.id === c.id && gridPick.n === k ? ' pick' : '');
    return `<button class="cell${cls}" data-act="chcell" data-id="${id}" data-v="${k}" aria-pressed="${on}" aria-label="${c.type === '52w' ? 'Semana ' + k : 'Casilla'}: ${eur(d.amt(c, k))}">${c.type === '52w' ? k : dec(d.amt(c, k))}</button>`;
  }).join('');
  const sub = c.type === '52w'
    ? (c.mode === 'down' ? `De ${eur(d.amt(c, 1))} a ${eur(d.amt(c, 52))}` : `${eur(d.amt(c, 1))}, ${eur(d.amt(c, 2))}, ${eur(d.amt(c, 3))}… hasta ${eur(d.amt(c, 52))}`) + ` · total ${eur(total)}`
    : `${n} casillas · cada una vale lo que marca · total ${eur(total)}`;
  return `<article class="card chal"><div class="fund-head"><div><h3>${d.name}</h3><p class="meta">${sub}</p></div>${more}</div>
    <div class="fbar"><i style="width:${saved / total * 100}%"></i></div><div class="fnums"><span>${marked} de ${n}</span><span>Llevas <b>${eur(saved)}</b></span></div>
    ${extra}<div class="cells">${cells}</div></article>`;
}

/* ---------- Logros ---------- */
const BADGE_ICONS = [
  '<path d="M22 9l3.6 7.6 8.2 1-6 5.7 1.6 8.2L22 27.5l-7.4 4 1.6-8.2-6-5.7 8.2-1z" fill="var(--acc)"/>',
  '<path d="M22 33s-10-6.2-10-12.6a5.4 5.4 0 0 1 10-2.8 5.4 5.4 0 0 1 10 2.8C32 26.8 22 33 22 33z" fill="var(--acc)"/>',
  '<path d="M22 8c1.5 8 6 12.5 14 14-8 1.5-12.5 6-14 14-1.5-8-6-12.5-14-14 8-1.5 12.5-6 14-14z" fill="var(--acc)"/>'
];
function badges() {
  const ks = Object.keys(M).filter(k => tx(k).length).sort();
  const past = ks.filter(k => k < TM);
  const bud = sum(Object.values(S.budgets));
  let run = 0, best = 0;
  if (past.length && bud > 0) for (let k = past[0]; k <= past[past.length - 1]; k = addM(k, 1)) {
    const s = summary(k);
    if (s.out > 0 && s.out <= bud) { run++; best = Math.max(best, run); } else run = 0;
  }
  return [
    ['Primer paso', 'Apunta tu primer movimiento', ks.length > 0],
    ['Mes en verde', 'Cierra un mes con ahorro libre', past.some(k => { const s = summary(k); return s.inc > 0 && s.free > 0; })],
    ['Sin pasarse', 'Cierra un mes dentro del presupuesto', best >= 1],
    ['Racha de 3', 'Tres meses seguidos sin pasarte', best >= 3],
    ['Ahorradora', 'Ahorra el 20 % de lo que ingresas en un mes', past.some(k => { const s = summary(k); return s.inc > 0 && (s.inc - s.out) / s.inc >= .2; })],
    ['Hucha llena', 'Completa el dinero de una hucha', S.funds.some(f => f.done || savedOf(f) >= f.amount - .004)],
    ['Meta cumplida', 'Llega a un objetivo de ahorro', S.goals.some(g => g.done)],
    ['Reto superado', 'Termina un reto', S.challenges.some(chDone)],
    ['Precavida', 'Guarda una copia de seguridad', !!R.meta.lastBackup]
  ];
}
function badgesBlock() {
  const b = badges(), n = b.filter(x => x[2]).length;
  return `<h2 class="sh">Logros <span>${n} de ${b.length}</span></h2><div class="badges">${b.map(([t, d, ok], i) =>
    `<div class="badge${ok ? '' : ' off'}"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="var(--blush)"/>${BADGE_ICONS[i % 3]}</svg><b>${t}</b><span>${d}</span>${ok ? '' : '<span class="sr" style="position:absolute;left:-9999px">(pendiente)</span>'}</div>`).join('')}</div>`;
}

/* ---------- Año ---------- */
let YD = null, yro = null;
function yearData(y) {
  return Array.from({length: 12}, (_, i) => {
    const k = `${y}-${pad(i + 1)}`, t = tx(k);
    return {k, i: sum(t.filter(x => x.type === 'in').map(x => x.amt)), o: sum(t.filter(x => x.type === 'out').map(x => x.amt)), a: apartado(k), n: t.length};
  });
}
function yearView() {
  const y = cur.slice(0, 4), d = yearData(y); YD = d;
  const ty = TM.slice(0, 4), last = y === ty ? +TM.slice(5) - 1 : y < ty ? 11 : -1;
  const act = d.filter((v, i) => i <= last && v.n > 0);
  const I = sum(d.map(v => v.i)), O = sum(d.map(v => v.o)), A = sum(d.map(v => v.a)), net = I - O;
  let h = `<h1 class="lt">Tu ${y}</h1>`;
  if (!d.some(v => v.n)) return h + `<div class="card"><p class="mut">Aún no hay movimientos en ${y}. Cuando apuntes algunos, aquí verás tu año de un vistazo.</p></div>`;
  const rate = I > 0 ? Math.round(net / I * 100) : null, nm = Math.max(1, act.length);
  h += `<section class="card hero"><p class="cap">${net >= 0 ? `En ${y} has ahorrado` : `En ${y} has gastado de más`}</p><p class="big${net < 0 ? ' over' : ''}">${eur(Math.abs(net))}</p>
    <p class="sub">${rate !== null && net >= 0 ? `El ${rate} % de lo que has ingresado` : I > 0 ? 'Ha salido más de lo que ha entrado' : 'Aún sin ingresos apuntados'}${A > 0 ? `. De eso, ${eur(A)} están apartados en huchas, metas y retos` : ''}.</p>
    <div class="stats" style="margin-top:16px"><div><span><i class="dot" style="background:var(--in)"></i>Ingresos</span><b>${eur(I)}</b></div><div><span><i class="dot" style="background:var(--sp)"></i>Gastos</span><b>${eur(O)}</b></div>
    <div><span>Ingreso medio al mes</span><b>${eur(sum(act.map(v => v.i)) / nm)}</b></div><div><span>Gasto medio al mes</span><b>${eur(sum(act.map(v => v.o)) / nm)}</b></div></div></section>`;
  h += `<h2 class="sh">Mes a mes</h2><div class="card"><div class="legend2"><span><i class="dot" style="background:var(--in)"></i>Ingresos</span><span><i class="dot" style="background:var(--sp)"></i>Gastos</span></div>
    <svg class="chart" id="ych" height="190" role="img" aria-label="Ingresos y gastos de cada mes de ${y}"></svg><div class="ydet" id="ydet"></div></div>`;
  h += `<h2 class="sh">Ahorro acumulado</h2><div class="card"><svg class="chart" id="ycum" height="150" role="img" aria-label="Ahorro acumulado a lo largo de ${y}"></svg></div><p class="hint">Lo que has ido sumando (ingresos menos gastos) mes tras mes.</p>`;
  if (act.length) {
    const best = act.reduce((a, b) => b.i - b.o > a.i - a.o ? b : a), worst = act.reduce((a, b) => b.o > a.o ? b : a);
    const bud = sum(Object.values(S.budgets)), inB = bud > 0 ? act.filter(v => v.o <= bud).length : null;
    h += `<h2 class="sh">Lo más destacado</h2><div class="hl">
      <div><span>Tu mejor mes</span><b>${esc(monthName(best.k))}</b><small>ahorraste ${eur(best.i - best.o)}</small></div>
      <div><span>El mes que más gastaste</span><b>${esc(monthName(worst.k))}</b><small>${eur(worst.o)}</small></div>
      ${inB !== null ? `<div><span>Sin pasarte del presupuesto</span><b>${inB} de ${act.length} meses</b><small>con tus límites actuales</small></div>` : ''}
      <div><span>Apartado</span><b>${eur(A)}</b><small>huchas, metas y retos</small></div></div>`;
  }
  const byCat = type => { const g = {}; Object.keys(M).filter(k => k.startsWith(y + '-')).forEach(k => tx(k).forEach(x => { if (x.type === type) g[x.cat] = (g[x.cat] || 0) + x.amt; })); return Object.entries(g).sort((a, b) => b[1] - a[1]); };
  const ce = byCat('out');
  if (ce.length) h += `<h2 class="sh">En qué se fue <span>${eur(O)}</span></h2><div class="list">${ce.map(([id, v]) => `<div class="row"><span class="grow"><span class="line"><span>${esc(catName('out', id))}</span><span class="v">${eur(v)} · ${Math.round(v / O * 100)} %</span></span><span class="bar"><i style="width:${v / ce[0][1] * 100}%"></i></span><small class="mut" style="font-size:13px">unos ${eur(v / nm)} al mes</small></span></div>`).join('')}</div>`;
  const ci = byCat('in');
  if (ci.length) h += `<h2 class="sh">De dónde vino <span>${eur(I)}</span></h2><div class="list">${ci.map(([id, v]) => `<div class="row"><span class="grow"><span class="line"><span>${esc(catName('in', id))}</span><span class="v">${eur(v)} · ${Math.round(v / I * 100)} %</span></span><span class="bar"><i class="n" style="width:${v / ci[0][1] * 100}%"></i></span></span></div>`).join('')}</div>`;
  const py = String(+y - 1), pd = yearData(py);
  if (pd.some(v => v.n)) {
    const pI = sum(pd.map(v => v.i)), pO = sum(pd.map(v => v.o));
    const dl = (a, b, goodUp) => { if (!b) return ''; const pc = Math.round((a - b) / b * 100); return `<span class="delta ${(goodUp ? pc >= 0 : pc <= 0) ? 'up' : 'dn'}">${pc > 0 ? '+' : ''}${pc} %</span>`; };
    h += `<h2 class="sh">Comparado con ${py}</h2><div class="hl"><div><span>Ingresos</span><b>${eur(I)}</b><small>${eur(pI)} en ${py} ${dl(I, pI, true)}</small></div><div><span>Gastos</span><b>${eur(O)}</b><small>${eur(pO)} en ${py} ${dl(O, pO, false)}</small></div></div>${y === ty ? `<p class="hint">${y} aún no ha terminado.</p>` : ''}`;
  }
  h += `<details class="tbl"><summary>Ver los datos en una tabla</summary><table><thead><tr><th>Mes</th><th>Ingresos</th><th>Gastos</th><th>Ahorro</th></tr></thead><tbody>${d.map(v => `<tr><td>${esc(monthName(v.k).slice(0, 3))}</td><td>${eur(v.i)}</td><td>${eur(v.o)}</td><td>${eur(v.i - v.o)}</td></tr>`).join('')}<tr><td><b>Total</b></td><td><b>${eur(I)}</b></td><td><b>${eur(O)}</b></td><td><b>${eur(net)}</b></td></tr></tbody></table></details>`;
  return h;
}
const niceMax = v => { if (v <= 0) return 100; const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
const short = v => { const a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 1000 ? (a / 1000).toLocaleString('es-ES', {maximumFractionDigits: 1}) + ' k' : String(Math.round(a))); };
function drawYear(anim) {
  const svg = $('#ych'); if (!svg || !YD) return;
  const cm = $('#ycum');
  if (anim && !reduced()) { svg.classList.add('anim'); if (cm) cm.classList.add('anim'); setTimeout(() => { svg.classList.remove('anim'); if (cm) cm.classList.remove('anim'); }, 1200); }
  if (!yro && 'ResizeObserver' in window) yro = new ResizeObserver(() => { if (view === 'year') paintYear(); });
  if (yro) { yro.disconnect(); yro.observe(svg); }
  paintYear();
}
function paintYear() {
  const svg = $('#ych'), cum = $('#ycum'); if (!svg || !YD) return;
  const W = svg.clientWidth || 320, H = 190, pl = 36, pb = 24, pt = 8, ph = H - pb - pt;
  const mx = niceMax(Math.max(...YD.map(v => Math.max(v.i, v.o))));
  const gw = (W - pl) / 12, bw = Math.max(3, Math.min(11, (gw - 8) / 2));
  const Y = v => pt + ph - (v / mx) * ph;
  const bar = (x, v, cls) => { if (v <= 0) return ''; const top = Y(v), hh = pt + ph - top, r = Math.min(3, hh, bw / 2); return `<path class="${cls}" d="M${x} ${pt + ph}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + bw - r}Q${x + bw} ${top} ${x + bw} ${top + r}V${pt + ph}Z"/>`; };
  let g = '';
  [0, .5, 1].forEach(t => { const yy = Y(mx * t); g += `<line class="gl" x1="${pl}" x2="${W}" y1="${yy}" y2="${yy}"/><text x="${pl - 6}" y="${yy + 4}" text-anchor="end">${short(mx * t)}</text>`; });
  YD.forEach((v, i) => {
    const x0 = pl + i * gw, cx = x0 + gw / 2;
    if (ySel === i) g += `<rect class="sel" x="${x0 + 1}" y="${pt}" width="${gw - 2}" height="${ph}" rx="6"/>`;
    g += bar(cx - bw - 1, v.i, 'bi') + bar(cx + 1, v.o, 'bo');
    g += `<text x="${cx}" y="${H - 6}" text-anchor="middle"${ySel === i ? ' style="fill:var(--ink);font-weight:700"' : ''}>${monthName(v.k).charAt(0)}</text>`;
    g += `<rect x="${x0}" y="0" width="${gw}" height="${H}" fill="transparent" data-act="ysel" data-v="${i}" style="cursor:pointer"><title>${esc(mName(v.k))}: ingresos ${eur(v.i)}, gastos ${eur(v.o)}</title></rect>`;
  });
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = g;
  const det = $('#ydet');
  if (det) {
    if (ySel === null) det.innerHTML = '<span>Toca un mes para ver sus cifras</span>';
    else { const v = YD[ySel]; det.innerHTML = `<span><b>${esc(mName(v.k))}</b></span><span>Entró <b>${eur(v.i)}</b></span><span>Salió <b>${eur(v.o)}</b></span><span>Ahorro <b>${eur(v.i - v.o)}</b></span><button data-act="goto-home" data-k="${v.k}">Ver mes</button>`; }
  }
  if (cum) {
    const CW = cum.clientWidth || 320, CH2 = 150, cl = 36, cb = 24, ct = 18, chh = CH2 - cb - ct;
    const ty = TM.slice(0, 4), y = YD[0].k.slice(0, 4), last = y === ty ? +TM.slice(5) - 1 : y < ty ? 11 : -1;
    let acc = 0; const pts = YD.slice(0, last + 1).map(v => (acc += v.i - v.o));
    const lo = Math.min(0, ...pts), hi = Math.max(0, ...pts);
    const top = hi > 0 ? niceMax(hi) : 0, bot = lo < 0 ? -niceMax(-lo) : 0, span = (top - bot) || 100;
    const yy = v => ct + chh - (v - bot) / span * chh, xx = i => cl + (i + .5) * (CW - cl) / 12;
    let c = '';
    [...new Set([bot, 0, top])].forEach(v => { c += `<line class="${v === 0 && bot < 0 ? 'zero' : 'gl'}" x1="${cl}" x2="${CW}" y1="${yy(v)}" y2="${yy(v)}"/><text x="${cl - 6}" y="${yy(v) + 4}" text-anchor="end">${short(v)}</text>`; });
    if (pts.length) {
      const dd = pts.map((v, i) => `${i ? 'L' : 'M'}${xx(i)} ${yy(v)}`).join('');
      c += `<path class="ar" d="${dd}L${xx(pts.length - 1)} ${yy(0)}L${xx(0)} ${yy(0)}Z"/><path class="ln" pathLength="1" d="${dd}"/>`;
      const li = pts.length - 1;
      c += `<circle class="pt" cx="${xx(li)}" cy="${yy(pts[li])}" r="5"/><text x="${xx(li) + (li > 8 ? 6 : 0)}" y="${yy(pts[li]) - 10}" text-anchor="${li > 8 ? 'end' : li < 1 ? 'start' : 'middle'}" style="fill:var(--ink);font-weight:600">${eur(pts[li])}</text>`;
    }
    YD.forEach((v, i) => { c += `<text x="${xx(i)}" y="${CH2 - 6}" text-anchor="middle">${monthName(v.k).charAt(0)}</text>`; });
    cum.setAttribute('viewBox', `0 0 ${CW} ${CH2}`); cum.innerHTML = c;
  }
}

/* ---------- hojas: metas, retos, importe genérico ---------- */
let moneyFn = null;
function moneySheet(title, lead, fn, withSign, defVal) {
  moneyFn = fn;
  openSheet(sheetHead(title, 'Guardar', 'moneyok') + `<p class="lead">${lead}</p><div class="amtw"><input id="s-amt" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0" aria-label="Importe"><span>€</span></div>
    ${withSign ? '<div class="seg" style="margin:0 auto 8px;max-width:260px"><button data-act="fsign" data-v="1" aria-pressed="true">Aportar</button><button data-act="fsign" data-v="-1" aria-pressed="false">Retirar</button></div>' : ''}<p class="err" id="s-err" role="alert"></p>`, '#s-amt');
  sheetState = {kind: 'money', sign: 1};
  if (defVal) { $('#s-amt').value = dec(defVal); fitAmt(); }
}
function goalSheet(id) {
  const g = id ? S.goals.find(x => x.id === id) : null;
  openSheet(sheetHead(g ? g.name : 'Nueva meta', g ? 'Guardar' : 'Crear', 'gsave') + `<div class="list form">
    <div class="row"><label for="s-gn">Nombre</label><input id="s-gn" maxlength="40" placeholder="p. ej. Viaje a Italia" enterkeyhint="next" value="${esc(g ? g.name : '')}"></div>
    <div class="row"><label for="s-gt">Objetivo</label><input id="s-gt" inputmode="decimal" placeholder="0 €" enterkeyhint="next" value="${g ? dec(g.target) : ''}"></div>
    <div class="row"><label for="s-gd">Fecha (opcional)</label><input id="s-gd" type="date" value="${esc(g && g.date || '')}"></div>
    <div class="row"><label for="s-gs">Ya ahorrado</label><input id="s-gs" inputmode="decimal" placeholder="0 €" enterkeyhint="done" value="${g ? dec(savedOf(g)) : ''}"></div></div>
    <p class="hint" style="margin:10px 4px 0">Si pones fecha, la app te dice cuánto apartar cada mes para llegar a tiempo.</p>
    <p class="err" id="s-err" role="alert"></p>${g ? `<button class="btn danger" data-act="gdel" data-id="${esc(g.id)}">Borrar meta</button>` : ''}`, g ? null : '#s-gn');
  sheetState = {kind: 'goal', id: g ? g.id : null};
}
function saveGoal() {
  const st = sheetState, name = $('#s-gn').value.trim(), target = num($('#s-gt').value), date = $('#s-gd').value, sv = $('#s-gs').value.trim() ? num($('#s-gs').value) : 0;
  const err = m => { $('#s-err').textContent = m; };
  if (!name) return err('Ponle un nombre.');
  if (!(target > 0)) return err('Escribe cuánto quieres ahorrar.');
  if (!(sv >= 0)) return err('Lo ya ahorrado debe ser 0 o más.');
  let g;
  if (st.id) { g = S.goals.find(x => x.id === st.id); if (g) { Object.assign(g, {name, target, date}); g.base = sv - sum(g.log.map(l => l.amt)); } }
  else { g = {id: uid(), name, target, date, base: sv, log: [], created: TM, done: false}; S.goals.push(g); }
  const wasDone = g && g.done;
  if (g) g.done = savedOf(g) >= target - .004;
  save(); closeSheet(); render();
  if (g && g.done && !wasDone) { celebrate(); toast(`¡Meta cumplida: ${g.name}!`); } else toast(st.id ? 'Meta actualizada' : 'Meta creada');
}
function chNewSheet() {
  const advY = adventYear();
  openSheet(sheetHead('Nuevo reto') + `<div class="opts">
    <button class="opt hot" data-act="chtype" data-v="advent"><b>🎄 Calendario de adviento ${advY}</b><span>24 casillas sorpresa hasta Nochebuena: unos céntimos, un par de euros o un pequeño reto, como un día sin gastar.</span></button>
    <button class="opt" data-act="chtype" data-v="wheel"><b>🎡 Ruleta semanal</b><span>Cada semana giras la ruleta y te toca ahorrar algo pequeño, desde 0,50 €. Nunca sabes cuánto.</span></button>
    <button class="opt" data-act="chtype" data-v="52w"><b>52 semanas</b><span>Cada semana guardas un poco más: 1 €, 2 €, 3 €… En un año juntas 1.378 €.</span></button>
    <button class="opt" data-act="chtype" data-v="grid"><b>Casillas</b><span>Un tablero de números. Tacha una casilla cuando ahorres ese importe, o deja que la app elija al azar.</span></button>
    <button class="opt" data-act="chtype" data-v="nospend"><b>Sin gastar</b><span>Unos días sin gastar en algo (comida fuera, ropa…). Se comprueba solo con tus movimientos.</span></button></div>`);
  sheetState = {kind: 'chpick'};
}
const CHNAMES = {'52w': '52 semanas', grid: 'Casillas', nospend: 'Sin gastar', wheel: 'Ruleta semanal', advent: 'Calendario de adviento'};
const adventYear = () => { const y = +TM.slice(0, 4); return TM.slice(5) === '12' && +TODAY.slice(8) > 24 ? y + 1 : y; };
function chConfig(type) {
  const seg = (act, opts) => `<div class="seg" data-g="1">${opts.map(([v, l]) => `<button data-act="${act}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const lab = t => `<p class="hint" style="margin:0 4px 8px">${t}</p>`;
  let body = '';
  if (type === '52w') body = lab('Importe de la semana 1') + seg('chmult', [[0.5, '0,50 €'], [1, '1 €'], [2, '2 €']]) + lab('Orden') + seg('chmode', [['up', 'De menos a más'], ['down', 'De más a menos']]) + '<p class="lead" id="chinfo"></p>';
  if (type === 'grid') body = lab('Número de casillas') + seg('chn', [[20, '20'], [30, '30'], [50, '50']]) + lab('Valor de cada número') + seg('chmult', [[1, '1 €'], [2, '2 €']]) + '<p class="lead" id="chinfo"></p>';
  if (type === 'wheel') body = lab('Importes de la ruleta') + seg('chtier', [['mini', '0,50 € – 3 €'], ['peq', '1 € – 5 €']]) + lab('Duración') + seg('chweeks', [[12, '12 semanas'], [26, '26'], [52, '52']]) + '<p class="lead" id="chinfo"></p>';
  if (type === 'advent') body = lab('Importes') + seg('chtier', [['mini', 'Mini · hasta 2 €'], ['peq', 'Pequeños · hasta 3 €']]) + '<p class="lead" id="chinfo"></p>';
  if (type === 'nospend') body = lab('¿En qué no vas a gastar?') + '<div class="catgrid" id="chcats"></div>' + lab('Durante') + seg('chdays', [[7, '7 días'], [14, '14 días'], [30, '30 días']]) + '<p class="lead" id="chinfo">Empieza hoy. Si apuntas un gasto en esa categoría, el reto se rompe.</p>';
  openSheet(sheetHead(CHNAMES[type], 'Empezar', 'chcreate') + body);
  const fo = S.cats.out.find(c => c.id === 'o3') || S.cats.out[0] || {};
  sheetState = {kind: 'newch', type, mult: 1, mode: 'up', n: 30, days: 14, cat: fo.id, tier: 'mini', weeks: 12};
  paintCh();
}
function paintCh() {
  const st = sheetState; if (!st || st.kind !== 'newch') return;
  const map = {chmult: 'mult', chmode: 'mode', chn: 'n', chdays: 'days', chtier: 'tier', chweeks: 'weeks'};
  sheet.querySelectorAll('[data-g] button').forEach(b => b.setAttribute('aria-pressed', String(st[map[b.dataset.act]]) === b.dataset.v));
  if (st.type === 'nospend') $('#chcats').innerHTML = S.cats.out.map(c => `<button data-act="chcat" data-id="${esc(c.id)}" aria-pressed="${st.cat === c.id}">${esc(c.name)}</button>`).join('');
  else if (st.type === 'wheel') { const v = WHEEL[st.tier]; $('#chinfo').textContent = `De media, unos ${eur(Math.round(sum(v) / v.length * st.weeks))} en total: depende de la suerte (entre ${eur(Math.min(...v) * st.weeks)} y ${eur(Math.max(...v) * st.weeks)}).`; }
  else if (st.type === 'advent') $('#chinfo').textContent = `${eur(adventTotal(st.tier))} en total repartidos en 15 casillas, y 9 días con pequeños retos sin dinero.${adventYear() === +TM.slice(0, 4) && TM.slice(5) === '12' ? ' Como ya estamos en diciembre, podrás abrir de golpe las casillas que ya han pasado.' : ''}`;
  else $('#chinfo').textContent = `En total ahorrarás ${eur(chTotal({type: st.type, mult: st.mult, mode: st.mode, n: st.n, marks: {}}))}.`;
}
function markCell(c, k) {
  const was = chDone(c);
  c.marks[k] = cur; gridPick = null;
  save(); render();
  if (!was && chDone(c)) { celebrate(); toast('¡Reto completado!'); }
  else toast(`${eur(CH[c.type].amt(c, k))} ahorrados`);
}

/* ---------- deudas ---------- */
function debtSheet(id) {
  const d = id ? S.debts.find(x => x.id === id) : null;
  openSheet(sheetHead(d ? d.who : 'Nueva deuda', 'Guardar', 'debtsave') + `
    <div class="seg sm" role="group" aria-label="Tipo"><button data-act="ddir" data-v="in">Me debe</button><button data-act="ddir" data-v="out">Le debo</button></div>
    <div class="amtw sm"><input id="s-amt" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="0" aria-label="Importe" value="${d ? dec(d.amt) : ''}"><span>€</span></div>
    <div class="list form compact"><div class="row"><label for="s-who">Persona</label><input id="s-who" list="dl-people2" maxlength="30" placeholder="Nombre" autocomplete="off" value="${esc(d ? d.who : '')}"></div>
      <div class="row"><label for="s-dn">Concepto</label><input id="s-dn" maxlength="60" placeholder="p. ej. cena del viernes" value="${esc(d ? d.note || '' : '')}"></div>
      <div class="row"><label for="s-dd">Fecha</label><input id="s-dd" type="date" value="${esc(d ? d.date : TODAY)}"></div></div>
    <datalist id="dl-people2">${people().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div id="s-dexp"></div>
    <p class="err" id="s-err" role="alert"></p>
    ${d ? `${d.dir === 'in' && debtOpen(d) ? `<button class="btn sm" data-act="debtforgive" data-id="${esc(d.id)}">No me lo va a devolver</button><div class="gap" style="height:8px"></div>` : ''}<button class="btn danger sm" data-act="debtdel" data-id="${esc(d.id)}">Borrar deuda</button>` : ''}`, d ? null : '#s-amt');
  sheetState = {kind: 'debt', id: d ? d.id : null, dir: d ? d.dir : 'in', exp: true, cat: (S.cats.out.find(c => c.id === 'o3') || S.cats.out[0] || {}).id};
  paintDebt();
}
function paintDebt() {
  const st = sheetState; if (!st || st.kind !== 'debt') return;
  sheet.querySelectorAll('[data-act=ddir]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.dir));
  const el = $('#s-dexp');
  if (st.id || st.dir !== 'out') { el.innerHTML = st.dir === 'in' && !st.id ? '<p class="hint" style="margin:8px 4px 0">Para dinero que prestas. Si pagaste algo a medias, mejor apúntalo con + y «Lo pagué por alguien más».</p>' : ''; return; }
  el.innerHTML = `<button class="linkish" data-act="dexp" aria-pressed="${st.exp}">${st.exp ? '☑︎' : '☐'} Contarlo también como gasto mío</button>${st.exp ? `<div class="list form compact" style="margin-top:6px"><div class="row"><label for="s-dc">Categoría</label><select id="s-dc">${S.cats.out.map(c => `<option value="${esc(c.id)}"${c.id === st.cat ? ' selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('')}</select></div></div>` : ''}`;
}
function saveDebt() {
  const st = sheetState, amt = num($('#s-amt').value), who = $('#s-who').value.trim().slice(0, 30), note = $('#s-dn').value.trim().slice(0, 60), date = $('#s-dd').value || TODAY;
  const err = m => { $('#s-err').textContent = m; };
  if (!(amt > 0)) return err('Escribe el importe.');
  if (!who) return err('¿Con quién es la deuda?');
  if (st.id) {
    const d = S.debts.find(x => x.id === st.id); if (!d) return closeSheet();
    const paid = sum(d.pays.map(p => p.amt)); if (amt < paid - .004) return err(`Ya te han devuelto ${eur(paid)}: el importe no puede ser menor.`);
    Object.assign(d, {amt, who, note, date, dir: st.dir}); d.done = debtLeft(d) <= .004;
  } else {
    const d = {id: uid(), who, amt, note, date, dir: st.dir, pays: []};
    if (st.dir === 'out' && st.exp) { const cat = ($('#s-dc') || {}).value || st.cat; const k = date.slice(0, 7); const tid = uid(); (M[k] = M[k] || []).push({id: tid, type: 'out', amt, cat, date, note: `${note || 'Gasto'} (pagó ${who})`, tags: []}); d.txId = tid; d.cat = cat; }
    S.debts.push(d);
  }
  save(); closeSheet(); render(); toast(st.dir === 'in' ? `${who} te debe ${eur(amt)}` : `Le debes ${eur(amt)} a ${who}`);
}

/* ---------- tema ---------- */
const THEMES = {rosa: {name: 'Rosa', c: ['#d6487f', '#ffe1ec']}, azul: {name: 'Azul', c: ['#3b82c4', '#dcecfc']}, verde: {name: 'Verde', c: ['#3d9a66', '#dcf2e3']}};
let theme = 'rosa', mode = 'auto';
try { theme = localStorage.getItem('mc-theme') || 'rosa'; mode = localStorage.getItem('mc-mode') || 'auto'; } catch (e) {}
if (!THEMES[theme]) theme = 'rosa';
function applyTheme() {
  const r = document.documentElement;
  if (theme === 'rosa') delete r.dataset.theme; else r.dataset.theme = theme;
  if (mode === 'auto') delete r.dataset.mode; else r.dataset.mode = mode;
  try { localStorage.setItem('mc-theme', theme); localStorage.setItem('mc-mode', mode); } catch (e) {}
  const bg = getComputedStyle(r).getPropertyValue('--bg').trim();
  document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.setAttribute('content', bg); m.removeAttribute('media'); });
}
matchMedia('(prefers-color-scheme: dark)').addEventListener && matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ---------- resumen del mes sorpresa ---------- */
function wrapBanner() {
  const pk = addM(TM, -1);
  if (cur < TM && tx(cur).length >= 3) return `<button class="wrapban" data-act="wrap" data-k="${cur}"><span class="wb-e">🎁</span><span><b>Tu historia de ${esc(monthName(cur).toLowerCase())}</b><small>Un resumen sorpresa del mes</small></span>${CHEV}</button>`;
  if (cur === TM && tx(pk).length >= 3 && R.meta.wrapSeen !== pk) return `<button class="wrapban new" data-act="wrap" data-k="${pk}"><span class="wb-e">🎁</span><span><b>¡Tu resumen de ${esc(monthName(pk).toLowerCase())} está listo!</b><small>Toca para abrir tu sorpresa</small></span>${CHEV}</button>`;
  return '';
}
const TITLES = [
  [d => d.I > 0 && d.net / d.I >= .3, '👑', 'Ahorradora legendaria', 'Guardaste un buen pellizco de todo lo que entró.'],
  [d => d.noSpend >= 10, '🧘‍♀️', 'Maestra del día sin gastar', 'Tu cartera ha descansado un montón de días.'],
  [d => d.top && /super|compra|mercad/i.test(d.top.name), '🛒', 'Reina del súper', 'Nadie conoce los pasillos como tú.'],
  [d => d.top && /comida|restaur|cena|caf/i.test(d.top.name), '🍝', 'Foodie oficial', 'Comer bien es una prioridad, y se nota.'],
  [d => d.top && /ocio|fiesta|cine|salir/i.test(d.top.name), '🎉', 'Alma de la fiesta', 'Este mes tocaba disfrutar.'],
  [d => d.top && /ropa|zapat|moda/i.test(d.top.name), '👗', 'Icono de estilo', 'Tu armario te da las gracias.'],
  [d => d.I > 0 && d.net >= 0, '🌱', 'Constante y en verde', 'Terminaste el mes ahorrando. ¡Así se hace!'],
  [() => true, '💪', 'Luchadora', 'Mes difícil, pero aquí sigues apuntándolo todo.']
];
function wrapData(k) {
  const t = tx(k), outs = t.filter(x => x.type === 'out'), I = sum(t.filter(x => x.type === 'in').map(x => x.amt)), O = sum(outs.map(x => x.amt));
  const byCat = {}; outs.forEach(x => byCat[x.cat] = (byCat[x.cat] || 0) + x.amt);
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([id, v]) => ({...catOf('out', id), v}));
  const byDay = {}; outs.forEach(x => byDay[x.date] = (byDay[x.date] || 0) + x.amt);
  const days = Object.entries(byDay).sort((a, b) => b[1] - a[1]);
  const [y, m] = k.split('-').map(Number), nd = k === TM ? NOW.getDate() : new Date(y, m, 0).getDate();
  const noSpend = nd - Object.keys(byDay).filter(d => +d.slice(8) <= nd).length;
  const big = outs.slice().sort((a, b) => b.amt - a.amt)[0];
  const pO = sum(tx(addM(k, -1)).filter(x => x.type === 'out').map(x => x.amt));
  const lim = S.cats.out.filter(c => S.budgets[c.id]);
  const ok = lim.filter(c => spentCat(k, c.id) <= S.budgets[c.id] + .004);
  return {k, n: t.length, I, O, A: apartado(k), net: I - O, cats, top: cats[0], days, nd, noSpend, big, pO, lim, ok};
}
let story = null;
function storyCards(d) {
  const mn = monthName(d.k), cards = [];
  const num = (v, cls = '') => `<span class="st-big ${cls}" data-count="${r2(Math.abs(v))}">${eur(Math.abs(v))}</span>`;
  cards.push(`<p class="st-k">Tu resumen de</p><h2 class="st-h">${esc(mn)}</h2><p class="st-p">${d.n} movimientos apuntados.<br>¿Lista para verlo?</p><div class="st-deco">✨🎁✨</div><p class="st-hint">Toca a la derecha para seguir</p>`);
  cards.push(`<p class="st-k">Este mes</p><div class="st-two"><div><small>Entró</small>${num(d.I, 'in')}</div><div><small>Salió</small>${num(d.O)}</div></div>
    ${d.I > 0 ? (d.net >= 0 ? `<p class="st-p">Te quedaron <b>${eur(d.net)}</b>, el <b>${Math.round(d.net / d.I * 100)} %</b> de lo que entró. 🎉</p>` : `<p class="st-p">Saliste <b>${eur(-d.net)}</b> en negativo. El mes que viene, a por ello. 💪</p>`) : '<p class="st-p">No apuntaste ingresos este mes.</p>'}`);
  if (d.top) cards.push(`<p class="st-k">Donde más gastaste</p><div class="st-emoji">${esc(d.top.icon)}</div><h2 class="st-h sm">${esc(d.top.name)}</h2>${num(d.top.v)}<p class="st-p">El ${Math.round(d.top.v / d.O * 100)} % de todos tus gastos.</p>
    <div class="st-bars2">${d.cats.slice(0, 4).map(c => `<div><span>${esc(c.icon)} ${esc(c.name)}</span><i style="--w:${(c.v / d.top.v * 100).toFixed(1)}%"></i><b>${eur(c.v)}</b></div>`).join('')}</div>`);
  if (d.days.length) { const [dd, v] = d.days[0]; cards.push(`<p class="st-k">Tu día más caro</p><h2 class="st-h sm">${esc(cap(parseD(dd).toLocaleDateString('es-ES', {weekday: 'long', day: 'numeric'})))}</h2>${num(v)}
    ${d.big ? `<p class="st-p">Tu gasto más grande: <b>${eur(d.big.amt)}</b> en ${esc(catOf('out', d.big.cat).icon)} ${esc(catName('out', d.big.cat))}${d.big.note ? ` (${esc(d.big.note)})` : ''}.</p>` : ''}`); }
  cards.push(`<p class="st-k">Días sin gastar nada</p><div class="st-huge"><span data-count-n="${d.noSpend}">${d.noSpend}</span><small>/ ${d.nd}</small></div><p class="st-p">${d.noSpend >= 10 ? '¡Increíble! Tu cartera te lo agradece. 🧘‍♀️' : d.noSpend >= 5 ? '¡Muy bien! Unos cuantos días de descanso. 🌸' : 'El mes que viene, prueba un reto «Sin gastar». 😉'}</p>`);
  if (d.lim.length) cards.push(`<p class="st-k">Presupuesto</p><div class="st-huge">${d.ok.length}<small>/ ${d.lim.length}</small></div><p class="st-p">categorías dentro del límite.${d.ok.length === d.lim.length ? ' ¡Pleno! 🏆' : ''}</p>
    ${d.lim.length > d.ok.length ? `<p class="st-p small">Te pasaste en ${d.lim.filter(c => !d.ok.includes(c)).map(c => `${esc(c.icon)} ${esc(c.name)}`).join(', ')}.</p>` : ''}`);
  if (d.pO > 0 && d.O > 0) { const pc = Math.round((d.O - d.pO) / d.pO * 100); cards.push(`<p class="st-k">Comparado con ${esc(monthName(addM(d.k, -1)).toLowerCase())}</p><div class="st-huge ${pc <= 0 ? 'in' : ''}">${pc > 0 ? '+' : ''}${pc} %</div><p class="st-p">${pc <= 0 ? `Gastaste ${-pc} % menos. ¡Bravo! 👏` : `Gastaste un ${pc} % más. Nada grave: lo importante es verlo.`}</p>`); }
  if (d.A > 0) cards.push(`<p class="st-k">Guardado para tus planes</p>${num(d.A, 'in')}<p class="st-p">apartados en huchas, metas y retos. 🐷</p>`);
  const tt = TITLES.find(t => t[0](d));
  story.title = tt[2];
  cards.push(`<p class="st-k">Tu título de ${esc(mn.toLowerCase())}</p><div class="st-emoji big">${tt[1]}</div><h2 class="st-h sm">${tt[2]}</h2><p class="st-p">${tt[3]}</p><div class="st-acts"><button class="pill main" data-act="stshare">Compartir</button><button class="pill" data-act="stclose">Cerrar</button></div>`);
  return cards;
}
function openStory(k) {
  story = {k, i: 0, data: wrapData(k)};
  story.cards = storyCards(story.data);
  if (k === addM(TM, -1) && !demo) { R.meta.wrapSeen = k; save(); }
  let el = $('#story');
  if (!el) { el = document.createElement('div'); el.id = 'story'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Resumen del mes'); document.body.appendChild(el); }
  el.innerHTML = `<div class="st-bg"></div><div class="st-bars">${story.cards.map(() => '<i><b></b></i>').join('')}</div><button class="st-x" data-act="stclose" aria-label="Cerrar">×</button>
    <button class="st-tap l" data-act="stprev" aria-label="Anterior"></button><button class="st-tap r" data-act="stnext" aria-label="Siguiente"></button><div class="st-card" id="stc" aria-live="polite"></div>`;
  el.hidden = false; document.documentElement.style.overflow = 'hidden';
  requestAnimationFrame(() => el.classList.add('on'));
  storyShow();
}
function storyShow() {
  const el = $('#story'), c = $('#stc'); if (!el || !story) return;
  c.innerHTML = story.cards[story.i];
  c.className = 'st-card v' + (story.i % 3);
  void c.offsetWidth; c.classList.add('in');
  el.querySelectorAll('.st-bars i').forEach((b, j) => b.className = j < story.i ? 'done' : j === story.i ? 'cur' : '');
  el.dataset.v = story.i % 3;
  if (!reduced()) c.querySelectorAll('[data-count]').forEach(countUp);
}
function storyGo(dir) {
  if (!story) return;
  const n = story.i + dir;
  if (n < 0) return;
  if (n >= story.cards.length) { closeStory(); return; }
  story.i = n; storyShow();
}
function closeStory() {
  const el = $('#story'); if (!el) return;
  el.classList.remove('on'); document.documentElement.style.overflow = '';
  setTimeout(() => { el.hidden = true; el.innerHTML = ''; }, 300);
  story = null; render();
}
function storyShareText() {
  const d = story && story.data; if (!d) return '';
  return `Mi ${monthName(d.k).toLowerCase()} en Mis cuentas ✨\n${d.net >= 0 && d.I > 0 ? `Ahorré el ${Math.round(d.net / d.I * 100)} % de lo que entró` : 'Mes de aprender'} · ${d.noSpend} días sin gastar\nMi título: ${story.title}`;
}
document.addEventListener('keydown', e => { if (!story) return; if (e.key === 'ArrowRight') storyGo(1); else if (e.key === 'ArrowLeft') storyGo(-1); else if (e.key === 'Escape') closeStory(); });
(() => { let y0 = null; document.addEventListener('touchstart', e => { y0 = e.target.closest('#story') ? e.touches[0].clientY : null; }, {passive: true}); document.addEventListener('touchend', e => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 120) closeStory(); y0 = null; }, {passive: true}); })();

function catSheet(t, id) {
  const c = S.cats[t].find(x => x.id === id); if (!c) return;
  openSheet(sheetHead(t === 'out' ? 'Categoría de gasto' : 'Fuente de ingreso', 'Guardar', 'catsave') + `<div class="catprev">${bubble(t, id, ' xl')}</div>
    <div class="list form"><div class="row"><label for="s-cn">Nombre</label><input id="s-cn" maxlength="30" enterkeyhint="done" value="${esc(c.name)}"></div></div>
    <p class="hint" style="margin:16px 4px 8px">Icono</p><div class="icongrid" role="group" aria-label="Icono">${ICON_SET.map(e => `<button data-act="cicon" data-v="${esc(e)}" aria-pressed="${e === c.icon}">${esc(e)}</button>`).join('')}</div>
    <p class="err" id="s-err" role="alert"></p><button class="btn danger" data-act="catdel">Borrar ${t === 'out' ? 'categoría' : 'fuente'}</button>`);
  sheetState = {kind: 'cat', t, id, icon: c.icon};
}
function extraAct(a, id, v, b) {
  const G = () => S.goals.find(g => g.id === id), C = () => S.challenges.find(c => c.id === id);
  switch (a) {
    case 'catedit': catSheet(b.dataset.t, id); return true;
    case 'theme': theme = v; applyTheme(); render(); return true;
    case 'mode': mode = v; applyTheme(); render(); return true;
    case 'txseg': txSeg = v; render(true); return true;
    case 'godebts': scrollPos[view] = window.scrollY; view = 'tx'; txSeg = 'debts'; render(true); window.scrollTo(0, 0); return true;
    case 'tagsel': tagSel = tagSel === v ? null : v; render(); return true;
    case 'tagadd': addTag(v); return true;
    case 'tagrm': sheetState.tags = sheetState.tags.filter(t => t !== v); paintTags(); return true;
    case 'splitopen': sheetState.split = true; paintTxSheet(); { const w = $('#s-who'); if (w) w.focus({preventScroll: true}); } return true;
    case 'splitclose': sheetState.split = false; paintTxSheet(); return true;
    case 'debtnew': debtSheet(null); return true;
    case 'debtedit': debtSheet(id); return true;
    case 'ddir': sheetState.dir = v; paintDebt(); return true;
    case 'dexp': sheetState.exp = !sheetState.exp; paintDebt(); return true;
    case 'debtsave': saveDebt(); return true;
    case 'debtpay': {
      const d = S.debts.find(x => x.id === id); if (!d) return true; const left = debtLeft(d);
      moneySheet(d.who, d.dir === 'in' ? `De «${esc(d.note || 'Sin concepto')}» quedan ${eur(left)}. ¿Cuánto te ha devuelto?` : `De «${esc(d.note || 'Sin concepto')}» le debes ${eur(left)}. ¿Cuánto le has devuelto?`, n => {
        if (n <= 0) return 'Escribe un importe.';
        if (n > left + .004) return `Es más de lo que queda (${eur(left)}).`;
        d.pays.push({amt: n, date: TODAY}); if (debtLeft(d) <= .004) d.done = true;
        save(); closeSheet(); render();
        if (d.done) { celebrate(); toast(d.dir === 'in' ? `¡${d.who} ya te lo ha devuelto todo!` : `Deuda con ${d.who} saldada`); } else toast(`Quedan ${eur(debtLeft(d))}`);
      }, false, left);
      return true;
    }
    case 'debtforgive': {
      const d = S.debts.find(x => x.id === id); if (!d) return true; const left = debtLeft(d);
      confirmSheet('Dar por perdido', `Los ${eur(left)} que te debe ${esc(d.who)} contarán como gasto tuyo de hoy.`, 'Contar como gasto', () => {
        const k = TODAY.slice(0, 7); (M[k] = M[k] || []).push({id: uid(), type: 'out', amt: left, cat: d.cat || (S.cats.out[S.cats.out.length - 1] || {}).id || '', date: TODAY, note: `${d.note || 'Deuda'} · no lo devolvió ${d.who}`, tags: []});
        d.done = true; d.forgiven = true; save(); render(); toast('Contado como gasto');
      });
      return true;
    }
    case 'debtdel': { const d = S.debts.find(x => x.id === id); if (!d) return true; confirmSheet('Borrar deuda', `Se borrará la deuda con ${esc(d.who)} (${esc(d.note || 'Sin concepto')}).`, 'Borrar', () => { S.debts.splice(S.debts.indexOf(d), 1); for (const k in M) M[k].forEach(x => { if (x.debt === d.id) { delete x.debt; delete x.lent; delete x.total; } }); save(); render(); toast('Deuda borrada'); }); return true; }
    case 'debtremind': {
      const ds = S.debts.filter(d => d.who === v && debtOpen(d) && d.dir === 'in'), tot = sum(ds.map(debtLeft));
      const text = `¡Hola, ${v}! Te recuerdo ${ds.length > 1 ? 'lo que tenemos pendiente' : `lo de ${ds[0] ? ds[0].note : ''}`}: ${eur(tot)}${ds.length > 1 ? ` (${ds.map(d => `${d.note} ${eur(debtLeft(d))}`).join(', ')})` : ''}. ¡Gracias! 😊`;
      if (navigator.share) navigator.share({text}).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Mensaje copiado. Pégalo en WhatsApp'), () => toast(text));
      return true;
    }
    case 'wrap': openStory(b.dataset.k); return true;
    case 'stnext': storyGo(1); return true;
    case 'stprev': storyGo(-1); return true;
    case 'stclose': closeStory(); return true;
    case 'stshare': { const t = storyShareText(); if (navigator.share) navigator.share({text: t}).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('Copiado')); return true; }
    case 'cicon': sheetState.icon = v; sheet.querySelectorAll('[data-act=cicon]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); { const pv = sheet.querySelector('.catprev .ico'); if (pv) { pv.textContent = v; pv.classList.remove('pop'); void pv.offsetWidth; pv.classList.add('pop'); } } return true;
    case 'catsave': {
      const st = sheetState, c = S.cats[st.t].find(x => x.id === st.id); if (!c) { closeSheet(); return true; }
      const n = $('#s-cn').value.trim(); if (!n) { $('#s-err').textContent = 'Ponle un nombre.'; return true; }
      if (S.cats[st.t].some(x => x !== c && x.name.toLowerCase() === n.toLowerCase())) { $('#s-err').textContent = 'Ya hay otra con ese nombre.'; return true; }
      c.name = n; c.icon = st.icon || c.icon; save(); closeSheet(); render(); toast('Categoría guardada'); return true;
    }
    case 'catdel': {
      const st = sheetState, used = Object.keys(M).reduce((n, k) => n + tx(k).filter(x => x.cat === st.id && x.type === st.t).length, 0);
      if (used) { $('#s-err').textContent = `No se puede borrar: la usan ${used} movimiento${used > 1 ? 's' : ''}.`; return true; }
      S.cats[st.t] = S.cats[st.t].filter(c => c.id !== st.id); delete S.budgets[st.id]; save(); closeSheet(); render(); toast('Borrada'); return true;
    }
    case 'savtab': savTab = v; gridPick = null; try { localStorage.setItem('mc-savtab', v); } catch (e) {} render(); return true;
    case 'ysel': ySel = ySel === +v ? null : +v; paintYear(); return true;
    case 'goto-home': cur = b.dataset.k; scrollPos[view] = window.scrollY; view = 'home'; ySel = null; render(true); window.scrollTo(0, 0); return true;
    case 'moneyok': {
      let n = num($('#s-amt').value);
      if (!n) { $('#s-err').textContent = 'Escribe un importe.'; return true; }
      n = Math.abs(n) * ((sheetState && sheetState.sign) || 1);
      const e = moneyFn && moneyFn(n); if (e) $('#s-err').textContent = e;
      return true;
    }
    case 'gnew': goalSheet(null); return true;
    case 'gedit': goalSheet(id); return true;
    case 'gsave': saveGoal(); return true;
    case 'gadd': {
      const g = G(); if (!g) return true;
      moneySheet(g.name, `Llevas ${eur(savedOf(g))} de ${eur(g.target)}.`, n => {
        if (n < 0 && -n > savedOf(g) + .001) return 'No puedes retirar más de lo ahorrado.';
        g.log.push({id: uid(), m: cur, amt: n});
        const was = g.done; g.done = savedOf(g) >= g.target - .004;
        save(); closeSheet(); render();
        if (g.done && !was) { celebrate(); toast(`¡Meta cumplida: ${g.name}!`); } else toast(n > 0 ? `${eur(n)} más para ${g.name}` : `${eur(-n)} retirados de ${g.name}`);
      }, true);
      return true;
    }
    case 'gundo': { const g = G(); if (!g) return true; for (let j = g.log.length - 1; j >= 0; j--) if (g.log[j].m === cur) { g.log.splice(j, 1); break; } g.done = false; save(); render(); toast('Último aporte deshecho'); return true; }
    case 'gdel': { const g = G(); if (!g) return true; confirmSheet('Borrar meta', `Se borrará «${esc(g.name)}» y lo que has apuntado en ella.`, 'Borrar meta', () => { S.goals.splice(S.goals.indexOf(g), 1); save(); render(); toast('Meta borrada'); }); return true; }
    case 'chnew': chNewSheet(); return true;
    case 'chtype': chConfig(v); return true;
    case 'chmult': sheetState.mult = +v; paintCh(); return true;
    case 'chtier': sheetState.tier = v; paintCh(); return true;
    case 'chweeks': sheetState.weeks = +v; paintCh(); return true;
    case 'spin': { const c = C(); if (c) spin(c, +v); return true; }
    case 'wcell': {
      const c = C(); if (!c || spinning) return true; const k = +v, wk = weekOf(c);
      if (k > wk) { toast(`La semana ${k} aún no ha llegado`); return true; }
      if (!c.spins[k]) { const w = document.getElementById('wh-' + c.id); if (w) w.scrollIntoView({block: 'center', behavior: 'smooth'}); setTimeout(() => spin(c, k), 350); return true; }
      if (c.marks[k]) { const m = c.marks[k]; delete c.marks[k]; save(); render(); toast('Semana desmarcada', () => { c.marks[k] = m; save(); render(); }); }
      else markCell(c, k);
      return true;
    }
    case 'adv': {
      const c = C(); if (!c) return true; const d = +v;
      if (TODAY < `${c.year}-12-${pad(d)}`) { toast(`Paciencia: se abre el ${d} de diciembre`); return true; }
      if (!c.opened[d]) {
        c.opened[d] = true; save(); render();
        const bx = document.querySelector(`.abox[data-id="${CSS.escape(c.id)}"][data-v="${d}"]`); if (bx) bx.classList.add('justopen');
        setTimeout(() => advSheet(c, d), reduced() ? 0 : 480);
      } else advSheet(c, d);
      return true;
    }
    case 'advdone': {
      const c = C(); if (!c) return true; const d = +v, was = chDone(c);
      c.marks[d] = cur; save(); closeSheet(); render();
      const it = c.items[d - 1] || {};
      if (!was && chDone(c)) { celebrate(); toast('¡Calendario completo! Feliz Navidad'); }
      else { celebrate(); toast(it.amt ? `${eur(it.amt)} más ahorrados` : '¡Reto del día cumplido!'); }
      return true;
    }
    case 'advundo': { const c = C(); if (!c) return true; delete c.marks[+v]; save(); closeSheet(); render(); return true; }
    case 'chmode': sheetState.mode = v; paintCh(); return true;
    case 'chn': sheetState.n = +v; paintCh(); return true;
    case 'chdays': sheetState.days = +v; paintCh(); return true;
    case 'chcat': sheetState.cat = id; paintCh(); return true;
    case 'chcreate': {
      const st = sheetState, base = {id: uid(), type: st.type, created: TM, marks: {}};
      if (st.type === '52w') Object.assign(base, {mult: st.mult, mode: st.mode, start: TODAY});
      if (st.type === 'grid') Object.assign(base, {n: st.n, mult: st.mult});
      if (st.type === 'wheel') Object.assign(base, {weeks: st.weeks, tier: st.tier, start: TODAY, spins: {}, rot: 0});
      if (st.type === 'advent') Object.assign(base, {year: adventYear(), tier: st.tier, items: adventItems(st.tier), opened: {}});
      if (st.type === 'nospend') { if (!st.cat) return true; Object.assign(base, {cat: st.cat, days: st.days, start: TODAY}); }
      S.challenges.push(base); savTab = 'ch'; save(); closeSheet(); render(); toast('¡Reto empezado! Mucha suerte');
      return true;
    }
    case 'chmenu': { const c = C(); if (!c) return true; confirmSheet('Borrar reto', 'Se borrará este reto y todo lo que has marcado en él.', 'Borrar reto', () => { S.challenges.splice(S.challenges.indexOf(c), 1); save(); render(); toast('Reto borrado'); }); return true; }
    case 'chcell': {
      const c = C(); if (!c) return true; const k = +v;
      if (c.marks[k]) { const m = c.marks[k]; delete c.marks[k]; save(); render(); toast('Casilla desmarcada', () => { c.marks[k] = m; save(); render(); }); }
      else markCell(c, k);
      return true;
    }
    case 'chmark': { const c = C(); if (c) markCell(c, +v); return true; }
    case 'chpick': {
      const c = C(); if (!c) return true;
      const free = Array.from({length: CH[c.type].n(c)}, (_, i) => i + 1).filter(k => !c.marks[k]);
      if (!free.length) return true;
      gridPick = {id: c.id, n: free[Math.floor(Math.random() * free.length)]}; render();
      const el = document.querySelector(`.cell.pick`); if (el) el.scrollIntoView({block: 'nearest', behavior: 'smooth'});
      return true;
    }
    case 'nsretry': { const c = C(); if (!c) return true; c.start = TODAY; save(); render(); toast('¡A por ello otra vez!'); return true; }
  }
  return false;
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
    openSheet(sheetHead('Pago con hucha') + `<p class="lead">${eur(x.amt)} de «${esc(x.note)}» el ${esc(fDY(x.date))}.</p><p class="lead">Los pagos con hucha no se editan. Si lo borras, el dinero vuelve a la hucha y la fecha del próximo pago se restaura.</p><button class="btn danger" data-act="del">Deshacer este pago</button>`);
    sheetState = {kind: 'fundtx', id};
    return;
  }
  const debt = x && x.debt ? S.debts.find(d => d.id === x.debt) : null;
  openSheet(sheetHead(x ? 'Editar' : 'Nuevo', x ? 'Guardar' : 'Añadir', 'txsave') + `
    <div class="seg type sm" role="group" aria-label="Tipo"><button data-act="ttype" data-v="out">Gasto</button><button data-act="ttype" data-v="in">Ingreso</button></div>
    <div class="amtw sm"><input id="s-amt" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0" aria-label="Importe en euros" value="${x ? dec(x.amt) : ''}"><span>€</span></div>
    <div class="hscroll catrow" id="s-cats" role="group" aria-label="Categoría"></div>
    <div class="list form compact"><div class="row" id="s-ncrow" hidden><label for="s-nc">Nueva categoría</label><input id="s-nc" maxlength="30" placeholder="Nombre" enterkeyhint="done"></div>
      <div class="row two"><input id="s-date" type="date" aria-label="Fecha" value="${esc(x ? x.date : defDate())}"><input id="s-note" maxlength="80" placeholder="Nota (opcional)" aria-label="Nota" enterkeyhint="done" value="${esc(x ? x.note || '' : '')}"></div></div>
    <div class="tagrow" id="s-tags"></div>
    <div id="s-split"></div>
    ${debt ? `<p class="hint" style="margin:8px 4px 0">Pagaste ${eur(x.total || x.amt + (x.lent || 0))}: ${esc(debt.who)} te debe ${eur(x.lent || debt.amt)}. Lo ves en Movimientos → Deudas.</p>` : ''}
    <p class="err" id="s-err" role="alert"></p>
    ${x ? '<button class="btn danger sm" data-act="del">Eliminar movimiento</button>' : ''}`, x ? null : '#s-amt');
  sheetState = {kind: 'tx', id: x ? x.id : null, m: k, type: x ? x.type : (type || 'out'), cat: x ? x.cat : null, newCat: false, tags: x ? (x.tags || []).slice() : [], split: false, isNew: !x};
  paintTxSheet();
}
function paintTxSheet() {
  const st = sheetState; if (!st || st.kind !== 'tx') return;
  sheet.querySelectorAll('.seg.type button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.type));
  const list = S.cats[st.type];
  if (!st.newCat && !list.some(c => c.id === st.cat)) st.cat = list.length ? list[0].id : null;
  $('#s-cats').innerHTML = list.map(c => `<button data-act="tcat" data-id="${esc(c.id)}" aria-pressed="${!st.newCat && st.cat === c.id}"><span class="ci">${esc(c.icon || '🏷️')}</span>${esc(c.name)}</button>`).join('') + `<button class="newc" data-act="tnewcat" aria-pressed="${st.newCat}">+ Nueva</button>`;
  $('#s-ncrow').hidden = !st.newCat;
  paintTags();
  const sp = $('#s-split');
  if (st.type !== 'out' || !st.isNew) { sp.innerHTML = ''; st.split = false; return; }
  if (!st.split) { sp.innerHTML = '<button class="linkish" data-act="splitopen">👥 Lo pagué por alguien más</button>'; return; }
  if (!$('#s-who')) sp.innerHTML = `<div class="list form compact splitbox"><div class="row two"><input id="s-who" list="dl-people" maxlength="30" placeholder="¿Quién te debe?" aria-label="Quién te debe" autocomplete="off"><input id="s-share" inputmode="decimal" placeholder="Su parte (la mitad)" aria-label="Su parte en euros" autocomplete="off"></div></div>
    <datalist id="dl-people">${people().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <p class="hint" style="margin:6px 4px 0">Escribe el total que pagaste arriba. Tu gasto será solo tu parte; lo que te deben irá a Deudas. <button class="linkish" data-act="splitclose">Quitar</button></p>`;
}
function paintTags() {
  const st = sheetState, el = $('#s-tags'); if (!el) return;
  const sug = allTags().filter(t => !st.tags.includes(t)).slice(0, 5);
  el.innerHTML = st.tags.map(t => `<button class="tchip on" data-act="tagrm" data-v="${esc(t)}" aria-label="Quitar etiqueta ${esc(t)}">#${esc(t)} ×</button>`).join('')
    + `<input id="s-tag" class="taginput" maxlength="24" placeholder="+ etiqueta" aria-label="Añadir etiqueta" enterkeyhint="done" autocomplete="off" autocapitalize="off">`
    + sug.map(t => `<button class="tchip" data-act="tagadd" data-v="${esc(t)}">#${esc(t)}</button>`).join('');
}
function addTag(raw) {
  const t = normTag(raw); if (!t || !sheetState || sheetState.kind !== 'tx') return;
  if (!sheetState.tags.includes(t)) sheetState.tags.push(t);
  paintTags(); const i = $('#s-tag'); if (i) i.focus({preventScroll: true});
}
function saveTx() {
  const st = sheetState;
  const amt = num($('#s-amt').value);
  const err = m => { $('#s-err').textContent = m; };
  if (!(amt > 0)) { err('Escribe un importe mayor que 0.'); $('#s-amt').focus(); return; }
  const pend = $('#s-tag') && $('#s-tag').value.trim(); if (pend) { const t = normTag(pend); if (t && !st.tags.includes(t)) st.tags.push(t); }
  let cat = st.cat;
  if (st.newCat) {
    const n = $('#s-nc').value.trim();
    if (!n) { err('Ponle nombre a la nueva categoría.'); $('#s-nc').focus(); return; }
    const ex = S.cats[st.type].find(c => c.name.toLowerCase() === n.toLowerCase());
    if (ex) cat = ex.id; else { const c = {id: uid(), name: n, icon: guessIcon(n)}; S.cats[st.type].push(c); cat = c.id; }
  }
  if (!cat) { err('Elige una categoría.'); return; }
  const date = $('#s-date').value || defDate(), k = date.slice(0, 7), note = $('#s-note').value.trim().slice(0, 80);
  let mine = amt, share = 0, who = '';
  if (st.split) {
    who = ($('#s-who').value || '').trim().slice(0, 30);
    if (!who) { err('¿Quién te lo tiene que devolver?'); $('#s-who').focus(); return; }
    const raw = $('#s-share').value.trim();
    share = raw ? num(raw) : r2(amt / 2);
    if (!(share > 0) || share > amt + .004) { err('Su parte tiene que ser mayor que 0 y no más que el total.'); return; }
    mine = r2(amt - share);
  }
  const prevSpent = st.type === 'out' ? spentCat(k, cat) - (st.id ? sum(tx(st.m).filter(x => x.id === st.id && x.cat === cat && st.m === k).map(x => x.amt)) : 0) : 0;
  let old = null;
  if (st.id) { old = tx(st.m).find(x => x.id === st.id); M[st.m] = tx(st.m).filter(x => x.id !== st.id); }
  const id = st.id || uid(), tags = st.tags.slice(0, 8);
  const rec = {id, type: st.type, amt: mine, cat, date, note, tags};
  if (old && old.debt) Object.assign(rec, {debt: old.debt, lent: old.lent, total: r2(mine + (old.lent || 0))});
  if (st.split) {
    const d = {id: uid(), who, amt: share, note: note || catName('out', cat), date, dir: 'in', pays: [], cat, txId: mine > 0 ? id : null};
    S.debts.push(d);
    Object.assign(rec, {debt: d.id, lent: share, total: amt});
  }
  if (rec.amt > 0) (M[k] = M[k] || []).push(rec);
  const wasEdit = !!st.id;
  save(); closeSheet(); render();
  let msg = wasEdit ? 'Movimiento actualizado' : k === cur ? (st.type === 'out' ? `Gasto de ${eur(mine)} añadido` : `Ingreso de ${eur(amt)} añadido`) : 'Añadido a ' + mName(k).toLowerCase();
  if (st.split) msg = `${mine > 0 ? `Tu parte: ${eur(mine)}. ` : ''}${who} te debe ${eur(share)}`;
  if (st.type === 'out' && rec.amt > 0) {
    const lim = S.budgets[cat] || 0, after = prevSpent + rec.amt, c = catOf('out', cat);
    if (lim && after > lim + .004) msg = `${c.icon} Te has pasado ${eur(after - lim)} en ${c.name}`;
    else if (lim) { const w = warnOf(after, lim), wb = warnOf(prevSpent, lim); if (w && (!wb || w[1] !== wb[1])) msg = `${c.icon} ${c.name}: ${w[1]} · quedan ${eur(lim - after)}`; }
  }
  toast(msg);
}
function delTx(id) {
  const r = findTx(id); if (!r) return;
  M[r.k] = tx(r.k).filter(x => x.id !== id);
  if (r.x.debt) { const d = S.debts.find(d => d.id === r.x.debt); if (d && !d.pays.length) S.debts.splice(S.debts.indexOf(d), 1); }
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
  const cp = compOf(cur, id);
  openSheet(sheetHead(c.name, 'Guardar', 'bsave') + `<div class="catprev">${bubble('out', id, ' xl')}</div><p class="lead">Límite mensual · llevas ${eur(sp)} en ${esc(monthName(cur).toLowerCase())}${cp ? `<br>El mes pasado te pasaste ${eur(cp)}: este mes intenta no pasar de ${eur(Math.max(0, lim - cp))}.` : ''}</p>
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
  if (tab === 'settings') prevView = view;
  ySel = null; view = tab; render(true);
  window.scrollTo(0, scrollPos[tab] || 0);
}
function setMonth(k) { const d = k > cur ? 'l' : k < cur ? 'r' : true; cur = k; render(d); }
document.addEventListener('click', e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { go(tab.dataset.tab); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id, v = b.dataset.v;
  const F = () => S.funds.find(f => f.id === id);
  switch (a) {
    case 'prev': ySel = null; setMonth(addM(cur, view === 'year' ? -12 : -1)); break;
    case 'next': ySel = null; setMonth(addM(cur, view === 'year' ? 12 : 1)); break;
    case 'today': if (view === 'year' ? cur.slice(0, 4) !== TM.slice(0, 4) : cur !== TM) setMonth(TM); else window.scrollTo({top: 0, behavior: 'smooth'}); break;
    case 'settings': go('settings'); break;
    case 'back': go(prevView || 'home'); break;
    default: if (extraAct(a, id, v, b)) return; break;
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
      const nc = {id: uid(), name: n, icon: guessIcon(n)}; S.cats[t].push(nc); save(); render(); catSheet(t, nc.id); break;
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
  if (t.id === 's-tag') { e.preventDefault(); addTag(t.value); t.value = ''; return; }
  if (!sheet.hidden && sheet.contains(t) && t.tagName === 'INPUT') {
    e.preventDefault();
    const act = {tx: 'txsave', budget: 'bsave', fund: 'fsave', famt: 'famtok', fpay: 'fpayok', money: 'moneyok', goal: 'gsave', newch: 'chcreate', cat: 'catsave', debt: 'debtsave'}[sheetState && sheetState.kind];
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
    if (i % 2) add('out', 'o5', 35 + (i*9) % 40, 17); if (i === 1) { add('out', 'o4', 48, 19, 'Concierto'); add('out', 'o3', 31, 26, 'Cumple de Lucía'); } if (i === 0) add('out', 'o7', 24.5, 9, 'Apuntes y fotocopias');
    m[k] = t;
  }
  const lg = (q, n) => Array.from({length: n}, (_, j) => ({id: uid(), m: addM(TM, -n + 1 + j), amt: q}));
  s.funds = [
    {id: 'd1', name: 'Matrícula universidad', amount: 780, freq: 12, due: addM(TM, 8) + '-10', cat: 'o7', base: 200, log: lg(65, 5), created: addM(TM, -5)},
    {id: 'd2', name: 'Viaje de verano', amount: 600, freq: 0, due: addM(TM, 7) + '-01', cat: 'o4', base: 0, log: lg(70, 3), created: addM(TM, -3)},
    {id: 'd3', name: 'Seguro del coche', amount: 340, freq: 12, due: addM(TM, 2) + '-20', cat: 'o2', base: 120, log: lg(50, 3).slice(0, 2), created: addM(TM, -3)},
    {id: 'd4', name: 'Libros y material', amount: 120, freq: 6, due: addM(TM, 1) + '-15', cat: 'o7', base: 40, log: lg(20, 4).slice(0, 3), created: addM(TM, -4)}
  ];
  s.goals = [
    {id: 'g1', name: 'Ordenador nuevo', target: 900, date: addM(TM, 10) + '-01', base: 150, log: lg(40, 4), created: addM(TM, -4)},
    {id: 'g2', name: 'Colchón para imprevistos', target: 1500, date: '', base: 300, log: lg(60, 6), created: addM(TM, -6)}
  ];
  const wk = {}; for (let n = 1; n <= 14; n++) if (n !== 9) wk[n] = addM(TM, n > 10 ? 0 : -1);
  const st = new Date(NOW); st.setDate(st.getDate() - 7 * 14 + 2);
  s.challenges = [
    {id: 'c1', type: '52w', mult: 1, mode: 'up', start: ymd(st), marks: wk, created: addM(TM, -3)},
    {id: 'c2', type: 'grid', n: 30, mult: 1, marks: {3: TM, 7: TM, 12: addM(TM, -1), 20: TM, 25: addM(TM, -1)}, created: addM(TM, -1)},
    {id: 'c3', type: 'nospend', cat: 'o3', days: 14, start: ymd(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - 5)), created: TM}
  ];
  const ws = new Date(NOW); ws.setDate(ws.getDate() - 7 * 4 - 1);
  s.challenges.unshift({id: 'c5', type: 'wheel', weeks: 12, tier: 'mini', start: ymd(ws), spins: {1: {amt: 1}, 2: {amt: 0.5}, 3: {amt: 2}, 4: {amt: 1.5}}, marks: {1: addM(TM, -1), 2: TM, 3: TM}, rot: 0, created: TM});
  const ay = adventYear(), adv = {id: 'c4', type: 'advent', year: ay, tier: 'mini', items: adventItems('mini'), opened: {}, marks: {}, created: TM};
  for (let d = 1; d <= 24; d++) if (TODAY >= `${ay}-12-${pad(d + 1)}`) { adv.opened[d] = true; if (d % 4) adv.marks[d] = TM; }
  s.challenges.unshift(adv);
  s.debts = [
    {id: 'db1', who: 'Lucía', amt: 18, note: 'Cena del viernes', date: addDays(TODAY, -3), dir: 'in', pays: [], cat: 'o3'},
    {id: 'db2', who: 'Lucía', amt: 12, note: 'Entradas del cine', date: addDays(TODAY, -9) , dir: 'in', pays: [{amt: 4, date: TODAY}], cat: 'o4'},
    {id: 'db3', who: 'Marcos', amt: 7.5, note: 'Regalo compartido', date: addDays(TODAY, -1), dir: 'out', pays: []},
    {id: 'db4', who: 'Ana', amt: 10, note: 'Gasolina', date: addDays(TODAY, -20), dir: 'in', pays: [{amt: 10, date: addDays(TODAY, -12)}], done: true}
  ];
  (m[TM] || []).forEach((x, j) => { if (x.cat === 'o3' || x.cat === 'o4') x.tags = j % 2 ? ['navidad'] : ['amigas']; });
  return {S: s, M: m};
}

/* ================= arranque ================= */
applyTheme();
net();
load().then(() => render(true));
})();

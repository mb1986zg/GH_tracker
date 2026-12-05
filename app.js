'use strict';
/* ---------- podaci ---------- */
const K = 'gh-tracker-v1', $ = id => document.getElementById(id);
const DEF = {
  name: '', bd: { d: 1, m: 1, y: 2015 }, start: '', doses: [],
  time: '18:00', alarm: 20,
  sites: [['LR', 'Lijeva ruka', 'L ruka'], ['DR', 'Desna ruka', 'D ruka'], ['LN', 'Lijeva noga', 'L noga'], ['DN', 'Desna noga', 'D noga'],
    ['LT', 'Lijevi trbuh', 'L trbuh'], ['DT', 'Desni trbuh', 'D trbuh'], ['LG', 'Lijevi guz', 'L guz'], ['DG', 'Desni guz', 'D guz']]
    .map(a => ({ id: a[0], n: a[1], a: a[2], on: true })),
  log: {}, needles: { 4: 0, 5: 0, 6: 0, 8: 0 }, nsize: 4, penMg: 0, penDate: '', meas: [], rf: '', rt: ''
};

let S;
try { S = Object.assign(structuredClone(DEF), JSON.parse(localStorage[K])); } catch (e) { S = structuredClone(DEF); }
const save = () => localStorage[K] = JSON.stringify(S);

if (!S.pens) {
  S.pens = [];
  if (S.penMg > 0) S.pens.push({ id: Date.now(), mg: S.penMg, left: S.penMg });
  delete S.penMg;
  save();
}

/* ---------- pomocne ---------- */
const p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const P = s => { const [a, b, c] = s.split('-'); return new Date(+a, b - 1, +c); };
const today = () => iso(new Date());
const MON = ['Siječanj', 'Veljača', 'Ožujak', 'Travanj', 'Svibanj', 'Lipanj', 'Srpanj', 'Kolovoz', 'Rujan', 'Listopad', 'Studeni', 'Prosinac'];
const fmt = s => { const [a, b, c] = s.split('-'); return (+c) + '.' + (+b) + '.' + a + '.'; };
const mg = x => String(+(+x).toFixed(3)).replace('.', ',');
const num = v => parseFloat(String(v).replace(',', '.'));
const esc = s => String(s).replace(/"/g, '&quot;').replace(/</g, '&lt;');

/* padajuci izbornici za datum (dan, mjesec, godina) */
function dsel(id, v, y0, y1) {
  const [y, m, d] = v.split('-').map(Number);
  const o = (a, b, s, f) => { let h = ''; for (let i = a; i <= b; i++) h += `<option value="${i}"${i == s ? ' selected' : ''}>${f ? f(i) : i}</option>`; return h; };
  return `<div class="row"><select id="${id}d">${o(1, 31, d)}</select><select id="${id}m">${o(1, 12, m, i => MON[i - 1])}</select><select id="${id}y">${o(y0, y1, y)}</select></div>`;
}
const gd = id => {
  const y = +$(id + 'y').value, m = +$(id + 'm').value;
  const d = Math.min(+$(id + 'd').value, new Date(y, m, 0).getDate());
  return y + '-' + p2(m) + '-' + p2(d);
};

/* ---------- planiranje mjesta i doze ---------- */
/* mjesta idu slijedno po redoslijedu (svako se vraca nakon 8 dana); rucna promjena nastavlja rotaciju od tog dana */
function plan(end) {
  const m = {};
  if (!S.start || !S.sites.some(s => s.on)) return m;
  const n = S.sites.length;
  let pi = -1, d = P(S.start); const e = P(end);
  while (d <= e) {
    const k = iso(d), L = S.log[k]; let i;
    if (L && L.site) i = S.sites.findIndex(s => s.id == L.site);
    else { i = pi; do { i = (i + 1) % n; } while (!S.sites[i].on); }
    if (i < 0) i = 0;
    m[k] = S.sites[i]; pi = i; d.setDate(d.getDate() + 1);
  }
  return m;
}

function doseOf(k) {
  const a = [...S.doses].sort((x, y) => x.until < y.until ? -1 : 1);
  const f = a.find(x => x.until >= k) || a[a.length - 1];
  return f ? f.mg : 0;
}

function age() {
  const b = S.bd, n = new Date();
  let y = n.getFullYear() - b.y, m = n.getMonth() + 1 - b.m, d = n.getDate() - b.d;
  if (d < 0) { d += new Date(n.getFullYear(), n.getMonth(), 0).getDate(); m--; }
  if (m < 0) { m += 12; y--; }
  return y + ' god, ' + m + ' mj, ' + d + ' dana';
}

/* ---------- navigacija ---------- */
let tab = 0;
let V = (() => { let t = new Date(); if (S.start && iso(t) < S.start) t = P(S.start); return { y: t.getFullYear(), m: t.getMonth() }; })();

function show(i) { tab = i; render(); }

function render() {
  $('hdr').innerHTML = `<h1>${esc(S.name || 'Ime djeteta')}</h1><div>${age()}</div>`;
  for (let i = 0; i < 4; i++) { $('n' + i).className = i == tab ? 'on' : ''; $('t' + i).className = i == tab ? 'on' : ''; }
  [cal, stock, growth, settings][tab]();
}

/* ---------- kalendar ---------- */
function nav(dl) {
  const i = V.y * 12 + V.m + dl, mn = S.start ? +S.start.slice(0, 4) * 12 + (+S.start.slice(5, 7) - 1) : 2020 * 12;
  if (i >= mn && i <= 2040 * 12 + 11) { V = { y: Math.floor(i / 12), m: i % 12 }; cal(); }
}

function cal() {
  const n = new Date(V.y, V.m + 1, 0).getDate(), off = (new Date(V.y, V.m, 1).getDay() + 6) % 7, T = today();
  const pl = plan(V.y + '-' + p2(V.m + 1) + '-' + p2(n));
  const y0 = S.start ? +S.start.slice(0, 4) : 2024; let ys = '';
  for (let y = y0; y <= 2040; y++) ys += `<option${y == V.y ? ' selected' : ''}>${y}</option>`;
  let h = '';
  if (!S.start) h += '<div class="card">Postavi datum početka terapije u Postavkama.</div>';
  else if (T >= S.start) {
    const s = plan(T)[T], L = S.log[T] || {};
    h += `<button class="big${L.done ? ' done' : ''}" onclick="toggleDay('${T}')">${L.done ? '✓ Danas dano — poništi' : 'Označi: injekcija dana'}<br><small>Danas: ${s.n}, ${mg(doseOf(T))} mg u ${S.time}</small></button>`;
  }
  h += `<div class="row"><button onclick="nav(-1)">‹</button><b class="grow">${MON[V.m]}</b><select onchange="V.y=+this.value;cal()">${ys}</select><button onclick="nav(1)">›</button></div>`;
  let g = ['Po', 'Ut', 'Sr', 'Če', 'Pe', 'Su', 'Ne'].map(x => `<div class="wd">${x}</div>`).join('') + '<div></div>'.repeat(off);
  for (let d = 1; d <= n; d++) {
    const k = V.y + '-' + p2(V.m + 1) + '-' + p2(d), s = pl[k], L = S.log[k] || {}, q = doseOf(k);
    g += s ? `<div class="c${k == T ? ' t' : ''}${L.done ? ' ok' : ''}" onclick="openDay('${k}')"><b>${d}</b><span>${s.a}</span><i>${q ? mg(q) + 'mg' : ''}</i><u>${L.done ? '✓' : ''}</u></div>` : '<div></div>';
  }
  $('t0').innerHTML = h + `<div class="grid">${g}</div>`;
}

function toggleDay(k) { setDone(k, !(S.log[k] || {}).done, k === today()); }

function setDone(k, v, stk) {
  const L = S.log[k] = S.log[k] || {};
  if (!!L.done == v) return;
  L.done = v;
  if (v) {
    if (stk) {
      const q = doseOf(k);
      L.used = takePen(q);
      L.mg = q; L.ns = S.nsize;
      S.needles[S.nsize] = Math.max(0, (S.needles[S.nsize] || 0) - 1);
    }
  } else if (L.mg != null) {
    giveBack(L.used || []);
    S.needles[L.ns] = (S.needles[L.ns] || 0) + 1;
    delete L.mg; delete L.ns; delete L.used;
  }
    save(); render();
  if (v && stk) {
    alerts();
    if (confirm('Želite li sada napraviti sigurnosnu kopiju podataka?')) exp();
  }
}

function totalMg() { return S.pens.reduce((s, p) => s + p.left, 0); }

function takePen(q) {
  let need = q; const used = [];
  for (const p of S.pens) {
    if (need <= 0) break;
    if (p.left <= 0) continue;
    const t = Math.min(p.left, need);
    p.left = +(p.left - t).toFixed(3);
    need = +(need - t).toFixed(3);
    used.push({ id: p.id, mg: t });
  }
  return used;
}

function giveBack(used) {
  used.forEach(u => { const p = S.pens.find(x => x.id == u.id); if (p) p.left = +(p.left + u.mg).toFixed(3); });
}

function incN(x, d) { S.needles[x] = Math.max(0, (S.needles[x] || 0) + d); save(); stock(); }

function clearN(x) {
  if (!confirm('Obrisati zalihu igli ' + x + ' mm (' + (S.needles[x] || 0) + ' kom)?')) return;
  S.needles[x] = 0; save(); stock();
}

function setN(x) {
  const v = parseInt($('ni' + x).value, 10);
  if (isNaN(v) || v < 0) return toast('Unesi broj 0 ili više');
  S.needles[x] = v; save(); stock();
}

function delPen(id) {
  const p = S.pens.find(x => x.id == id);
  if (!p) return;
  if (!confirm('Baciti pen od ' + mg(p.mg) + ' mg (preostalo ' + mg(p.left) + ' mg)? Ukupna zaliha će se smanjiti za preostalu količinu.')) return;
  S.pens = S.pens.filter(x => x.id != id);
  save(); stock();
}

function clearPens() { S.pens = []; save(); stock(); }

function openDay(k) {
  const s = plan(k)[k], L = S.log[k] || {}, t = k === today();
  $('mod').innerHTML = `<div class="card"><h3>${fmt(k)} — ${mg(doseOf(k))} mg</h3>Mjesto injekcije<select id="ds">${S.sites.map(x => `<option value="${x.id}"${x.id == s.id ? ' selected' : ''}>${x.n}</option>`).join('')}</select>
  <label><input type="checkbox" id="dd"${L.done ? ' checked' : ''}>Injekcija dana</label>
  <label><input type="checkbox" id="dk"${t ? ' checked' : ''}>Oduzmi iz zaliha (pen i iglica)</label>
  <button onclick="saveDay('${k}')">Spremi</button>
  <button class="sec" onclick="resetSite('${k}')">Vrati predloženo mjesto</button>
  <button class="sec" onclick="closeMod()">Zatvori</button></div>`;
  $('mod').className = 'show';
}

function closeMod() { $('mod').className = ''; }

function saveDay(k) {
  const L = S.log[k] = S.log[k] || {};
  delete L.site;
  const sug = plan(k)[k].id, v = $('ds').value;
  if (v != sug) L.site = v;
  const dn = $('dd').checked, st = $('dk').checked;
  closeMod();
  if (dn != !!L.done) setDone(k, dn, st); else { save(); render(); }
}

function resetSite(k) { if (S.log[k]) delete S.log[k].site; save(); closeMod(); render(); }

/* ---------- zalihe ---------- */
function stock() {
  const q = doseOf(today()), tot = totalMg();
  const nd = q ? Math.floor(tot / q) : 0;
  const pens = S.pens.map((p, i) => {
    const low = q && p.left < q;
    return `<div class="li"><span><b>Pen ${i + 1}</b>: ${mg(p.left)} / ${mg(p.mg)} mg${low ? ' <i>(ispod doze, baci)</i>' : ''}</span><button class="sec" onclick="delPen(${p.id})">Obriši</button></div>`;
  }).join('') || '<small>Nema penova.</small>';
  const sz = [5, 10, 15].map(x => `<option>${x}</option>`).join('');
  const nl = [4, 5, 6, 8].map(x => `<div class="li"><span>${x} mm: <b>${S.needles[x] || 0}</b> kom</span><span><button class="sec" onclick="incN(${x},-1)">−</button> <button class="sec" onclick="incN(${x},1)">+</button> <button class="sec" onclick="clearN(${x})">Obriši</button></span></div>`).join('');
const nsz = [4, 5, 6, 8].map(x => `<option${x == S.nsize ? ' selected' : ''}>${x}</option>`).join('');$('t1').innerHTML = `
  <div class="card"><h3>Penovi</h3><b>Ukupno: ${mg(tot)} mg</b>${q ? ` (≈ ${nd} doza)` : ''}
    ${pens}
    <button class="sec" onclick="clearPens()">Obriši sve penove</button>
    Veličina pena (mg)<select id="ps">${sz}</select>
    Broj penova<input id="pc" type="number" min="0" value="0">
    <button onclick="addPen()">Dodaj u zalihe</button>
    Alarm za narudžbu pena (datum)${dsel('pa', S.penDate || today(), 2024, 2040)}
    <div class="row"><button style="flex:1" onclick="S.penDate=gd('pa');save();toast('Alarm spremljen')">Spremi alarm</button><button class="sec" style="flex:1" onclick="S.penDate='';save();toast('Alarm uklonjen')">Ukloni</button></div>
  </div>
    <div class="card"><h3>Iglice</h3>
    ${nl}
    Dodaj igle (broj)<input id="nc" type="number" min="0" placeholder="npr. 100">
    Veličina<select id="ns">${nsz}</select>
    <button onclick="addN()">Dodaj u zalihe</button>
    Trenutno koristimo<select id="na" onchange="S.nsize=+this.value;save();stock()">${nsz}</select>
    <small>Obavijest kad padne ispod 10 kom.</small>
  </div>
  <div class="card"><h3>Doza</h3>${S.doses.slice().sort((a, b) => a.until < b.until ? -1 : 1).map((d, i) => `<div class="li"><span>do ${fmt(d.until)}: <b>${mg(d.mg)} mg</b></span><span><button class="sec" onclick="editDose(${i})">Uredi</button> <button class="sec" onclick="delDose('${d.until}',${d.mg})">✕</button></span></div>`).join('') || '<small>Nema unesenih doza.</small>'}
    Doza vrijedi do datuma${dsel('du', today(), 2024, 2040)}
    Doza (mg)<input id="dm" inputmode="decimal" placeholder="npr. 0,425">
    <button onclick="addDose()">Dodaj dozu</button></div>`;
}

function addPen() {
  const sz = +$('ps').value, c = +$('pc').value || 0;
  for (let i = 0; i < c; i++) S.pens.push({ id: Date.now() + i, mg: sz, left: sz });
  save(); stock();
}

function addN() {
  const s = +$('ns').value, c = parseInt($('nc').value, 10);
  if (isNaN(c) || c < 0) return toast('Unesi broj 0 ili više');
  S.needles[s] = (S.needles[s] || 0) + c;
  $('nc').value = '';
  save(); stock();
}

function addDose() { const v = num($('dm').value); if (!(v > 0)) return toast('Unesi dozu'); S.doses.push({ until: gd('du'), mg: v }); save(); stock(); }

function delDose(u, m) { const i = S.doses.findIndex(d => d.until == u && d.mg == m); if (i >= 0) S.doses.splice(i, 1); save(); stock(); }

function editDose(i) {
  const list = S.doses.slice().sort((a, b) => a.until < b.until ? -1 : 1);
  const d = list[i];
  if (!d) return;
  $('mod').innerHTML = `<div class="card"><h3>Uredi dozu</h3>
    Doza vrijedi do datuma${dsel('ed', d.until, 2024, 2040)}
    Doza (mg)<input id="edm" inputmode="decimal" value="${mg(d.mg)}">
    <button onclick="saveDose('${d.until}',${d.mg})">Spremi</button>
    <button class="sec" onclick="closeMod()">Odustani</button></div>`;
  $('mod').className = 'show';
}

function saveDose(oldUntil, oldMg) {
  const v = num($('edm').value);
  if (!(v > 0)) return toast('Unesi dozu');
  const i = S.doses.findIndex(d => d.until == oldUntil && d.mg == oldMg);
  if (i >= 0) S.doses[i] = { until: gd('ed'), mg: v };
  save(); closeMod(); stock();
}

function alerts() {
  const q = doseOf(today());
  if (q && totalMg() < q * 10) alert('Zalihe penova su niske (' + mg(totalMg()) + ' mg, manje od 10 doza). Naruči nove penove!');
  const n = S.needles[S.nsize] || 0;
  if (n < 10) alert('Iglica ' + S.nsize + ' mm ima ' + n + ' kom (ispod 10). Naruči nove!');
}

/* ---------- rast ---------- */
function growth() {
  const t0 = new Date(), f = S.rf || iso(new Date(t0.getFullYear() - 1, t0.getMonth(), t0.getDate())), t = S.rt || today();
  const lst = S.meas.slice().sort((a, b) => a.date < b.date ? 1 : -1).map(m => `<div class="li"><span>${fmt(m.date)} ${m.h ? m.h + ' cm ' : ''}${m.w ? m.w + ' kg' : ''}</span><button class="sec" onclick="delM(${m.id})">✕</button></div>`).join('');
  $('t2').innerHTML = `<div class="card"><h3>Novo mjerenje</h3>Datum mjerenja${dsel('md', today(), 2000, 2040)}
    <input id="mh" inputmode="decimal" placeholder="Visina (cm)"><input id="mw" inputmode="decimal" placeholder="Težina (kg)">
    <button onclick="addM()">Spremi</button></div>
    <div class="card"><h3>Razdoblje grafova</h3>Od${dsel('rf', f, 2000, 2040)}Do${dsel('rt', t, 2000, 2040)}<button onclick="setR()">Prikaži</button></div>
    <div class="card"><h3>Visina (cm)</h3><canvas id="c1"></canvas></div>
    <div class="card"><h3>Težina (kg)</h3><canvas id="c2"></canvas></div>
    <div class="card"><h3>Mjerenja</h3>${lst || '<small>Nema mjerenja.</small>'}</div>`;
  draw('c1', 'h', f, t); draw('c2', 'w', f, t);
}

function addM() {
  const h = num($('mh').value), w = num($('mw').value);
  if (!(h > 0) && !(w > 0)) return toast('Unesi visinu ili težinu');
  S.meas.push({ id: Date.now(), date: gd('md'), h: h > 0 ? h : null, w: w > 0 ? w : null }); save(); growth();
}

function delM(id) { S.meas = S.meas.filter(m => m.id != id); save(); growth(); }

function setR() { S.rf = gd('rf'); S.rt = gd('rt'); save(); growth(); }

function draw(id, key, f, t) {
  const c = $(id), W = c.width = c.clientWidth * 2, H = c.height = 320, x = c.getContext('2d');
  const a = S.meas.filter(m => m[key] && m.date >= f && m.date <= t).sort((p, q) => p.date < q.date ? -1 : 1);
  x.font = '22px sans-serif'; x.fillStyle = '#555';
  if (!a.length) { x.fillText('Nema podataka u razdoblju', 20, 60); return; }
  const ts = a.map(m => P(m.date).getTime()), vs = a.map(m => m[key]);
  let t0 = Math.min(...ts), t1 = Math.max(...ts), v0 = Math.min(...vs), v1 = Math.max(...vs);
  if (t1 == t0) t1 = t0 + 864e5; if (v1 == v0) { v0 -= 1; v1 += 1; }
  const L = 80, R = W - 30, T = 30, B = H - 60, X = v => L + (v - t0) / (t1 - t0) * (R - L), Y = v => B - (v - v0) / (v1 - v0) * (B - T);
  x.strokeStyle = '#ccc'; x.beginPath(); x.moveTo(L, T); x.lineTo(L, B); x.lineTo(R, B); x.stroke();
  x.fillText(v1, 4, T + 8); x.fillText(v0, 4, B);
  x.fillText(fmt(a[0].date), L, H - 20); x.textAlign = 'right'; x.fillText(fmt(a[a.length - 1].date), R, H - 20); x.textAlign = 'left';
  x.strokeStyle = '#2a7f62'; x.lineWidth = 3; x.beginPath();
  ts.forEach((q, i) => i ? x.lineTo(X(q), Y(vs[i])) : x.moveTo(X(q), Y(vs[i]))); x.stroke();
  ts.forEach((q, i) => { x.fillStyle = '#2a7f62'; x.beginPath(); x.arc(X(q), Y(vs[i]), 6, 0, 7); x.fill(); if (a.length <= 12) { x.fillStyle = '#222'; x.fillText(vs[i], X(q) - 14, Y(vs[i]) - 12); } });
}

/* ---------- postavke ---------- */
function settings() {
  const b = S.bd, bi = b.y + '-' + p2(b.m) + '-' + p2(b.d);
  $('t3').innerHTML = `<div class="card"><h3>Dijete i terapija</h3>
    <input id="nm" value="${esc(S.name)}" placeholder="Ime djeteta">
    Datum rođenja${dsel('bd', bi, 2000, 2040)}
    Početak terapije${dsel('st', S.start || today(), 2020, 2040)}
    <label>Vrijeme injekcije<input type="time" id="tm" value="${S.time}"></label>
    <label>Alarm (minuta prije)<input type="number" id="al" min="0" value="${S.alarm}"></label>
    <button onclick="saveSet()">Spremi</button>
    <button class="sec" onclick="notif()">Uključi obavijesti</button></div>
  <div class="card"><h3>Mjesta injekcije (redoslijed)</h3>${S.sites.map((s, i) => `<div class="li"><label style="margin:0"><input type="checkbox"${s.on ? ' checked' : ''} onchange="S.sites[${i}].on=this.checked;save()">${s.n}</label><span><button class="sec" onclick="mv(${i},-1)">↑</button> <button class="sec" onclick="mv(${i},1)">↓</button></span></div>`).join('')}
    <small>Mjesta se rotiraju ovim redoslijedom; isključena se preskaču.</small></div>
  <div class="card"><h3>Sigurnosna kopija</h3>
    <button onclick="exp()">Izvezi podatke (JSON)</button>
    <button class="sec" onclick="$('imp').click()">Uvezi podatke (JSON)</button>
    <input id="imp" type="file" accept=".json,application/json" style="display:none" onchange="imp(event)"></div>`;
}

function saveSet() {
  S.name = $('nm').value.trim();
  const [y, m, d] = gd('bd').split('-').map(Number); S.bd = { d, m, y };
  S.start = gd('st'); S.time = $('tm').value || '18:00'; S.alarm = +$('al').value || 0;
  let t = new Date(); if (iso(t) < S.start) t = P(S.start); V = { y: t.getFullYear(), m: t.getMonth() };
  save(); render(); toast('Spremljeno');
}

function mv(i, d) { const j = i + d; if (j < 0 || j >= S.sites.length) return; [S.sites[i], S.sites[j]] = [S.sites[j], S.sites[i]]; save(); settings(); }

function exp() {
  const n = new Date();
  const stamp = today() + '_' + p2(n.getHours()) + '-' + p2(n.getMinutes());
  const name = 'gh-tracker-' + stamp + '.json';
  const url = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 2000);
  toast('Preuzimanje: ' + name);
}

function imp(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { try { S = Object.assign(structuredClone(DEF), JSON.parse(r.result)); save(); location.reload(); } catch (x) { alert('Neispravna datoteka'); } };
  r.readAsText(f);
}

/* ---------- obavijesti i alarm ---------- */
function toast(t) { const e = $('toast'); e.textContent = t; e.style.display = 'block'; setTimeout(() => e.style.display = 'none', 6000); }

function ping(t) {
  toast(t);
  if (window.Notification && Notification.permission === 'granted') {
    if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(r => r.showNotification('Injekcija', { body: t }));
    else new Notification('Injekcija', { body: t });
  }
}

function notif() { if (!window.Notification) return toast('Obavijesti nisu podržane'); Notification.requestPermission().then(p => toast(p == 'granted' ? 'Obavijesti uključene' : 'Obavijesti nisu dopuštene')); }

function tick() {
  const n = new Date(), k = today();
  if (!S.start || k < S.start || (S.log[k] || {}).done) return;
  const [h, m] = S.time.split(':').map(Number), tm = h * 60 + m, c = n.getHours() * 60 + n.getMinutes();
  if (c >= tm - S.alarm && c < tm + 60 && S.al !== k) { S.al = k; save(); const s = plan(k)[k]; ping('Injekcija u ' + S.time + ' — ' + s.n + ', ' + mg(doseOf(k)) + ' mg'); }
}

function startup() {
  const k = today();
  if (S.penDate && S.penDate <= k && S.penAl !== k) { S.penAl = k; save(); alert('Vrijeme je za narudžbu penova!'); }
  if (S.chk !== k) { S.chk = k; save(); alerts(); }
}
render(); startup(); tick(); setInterval(tick, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');

let tx0 = 0, ty0 = 0;
const main = document.querySelector('main');
main.addEventListener('touchstart', e => {
  tx0 = e.changedTouches[0].clientX;
  ty0 = e.changedTouches[0].clientY;
}, { passive: true });
main.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - tx0;
  const dy = e.changedTouches[0].clientY - ty0;
  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  if (dx < 0 && tab < 3) show(tab + 1);
  else if (dx > 0 && tab > 0) show(tab - 1);
}, { passive: true });

let exiting = false;
history.pushState({ guard: 1 }, '');
window.addEventListener('popstate', () => {
  if (exiting) return;
  history.pushState({ guard: 1 }, '');
  if (confirm('Želite li izaći iz aplikacije?')) {
    exiting = true;
    history.go(-2);
  }})
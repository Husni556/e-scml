'use strict';
/* ============================================================
   E_SCML — app.js (SPA vanilla, Bahasa Indonesia)
   Komunikasi: POST text/plain ke GAS_URL (hindari preflight CORS).
   ============================================================ */

// ---------- Konstanta (cermin aturan server; server tetap penentu) ----------
const WRITE = {
  admin: ['*'],
  tim_penilai: ['Periode', 'Wawancara', 'Observasi', 'FGD_Skor', 'Tinjauan_Dokumen', 'Pengujian', 'Analisis'],
  observer: ['Observasi'],
  pewawancara: ['Wawancara'],
  fasilitator: ['FGD_Skor'],
  approver: []
};
const ADMIN_ONLY = ['Unit', 'Item_Pengukuran', 'Responden', 'Pengguna'];
const PERAN_OPTS = ['admin', 'tim_penilai', 'observer', 'pewawancara', 'fasilitator', 'approver'];
const KELOMPOK = ['Employee', 'SPV', 'Middle', 'Top', 'Mitra'];
const STATUS_OPTS = ['draft', 'review', 'disetujui'];
const METHODS = [
  { sheet: 'Wawancara', label: 'Wawancara' },
  { sheet: 'Observasi', label: 'Observasi' },
  { sheet: 'FGD_Skor', label: 'FGD' },
  { sheet: 'Tinjauan_Dokumen', label: 'Tinjauan Dokumen' },
  { sheet: 'Pengujian', label: 'Pengujian' },
  { sheet: 'Analisis', label: 'Analisis' }
];
const NAV = [
  { id: 'dashboard', label: 'Dashboard Utama', icon: '▦' },
  { id: 'Periode', label: 'Periode', icon: '▤' },
  { id: 'Unit', label: 'Unit', icon: '▣', adminOnly: true },
  { id: 'Item_Pengukuran', label: 'Item Pengukuran', icon: '▥', adminOnly: true },
  { id: 'Responden', label: 'Responden', icon: '◉', adminOnly: true },
  { id: 'Pengguna', label: 'Pengguna', icon: '◎', adminOnly: true },
  { id: 'Wawancara', label: 'Wawancara', icon: '◌' },
  { id: 'Observasi', label: 'Observasi', icon: '◍' },
  { id: 'FGD_Skor', label: 'FGD', icon: '◌' },
  { id: 'Tinjauan_Dokumen', label: 'Tinjauan Dokumen', icon: '▭' },
  { id: 'Pengujian', label: 'Pengujian', icon: '◇' },
  { id: 'Analisis', label: 'Analisis', icon: '△' },
  { id: 'pengaturan', label: 'Pengaturan', icon: '⚙', adminOnly: true }
];

// Skema form & tabel per sheet
const PERIODE_F = { k: 'periode_id', l: 'Periode', t: 'periode', req: true };
const ITEM_F = { k: 'kode_item', l: 'Item pengukuran', t: 'item', req: true };
const SKOR_F = { k: 'skor', l: 'Skor (1–5)', t: 'number', req: true, min: 1, max: 5, step: '0.0001' };
const CATATAN_F = { k: 'catatan', l: 'Catatan', t: 'textarea' };
const SCHEMA = {
  Periode: { title: 'Periode', pk: 'periode_id', cols: [
    { k: 'nama', l: 'Nama', req: true },
    { k: 'tahun', l: 'Tahun', t: 'number', req: true, min: 2000, max: 2100, step: '1' },
    { k: 'status', l: 'Status', t: 'select', opts: STATUS_OPTS, req: true }
  ] },
  Unit: { title: 'Unit', pk: 'unit_id', cols: [
    { k: 'nama', l: 'Nama unit', req: true },
    { k: 'jenis', l: 'Jenis', t: 'select', opts: ['KPC', 'Mitra'], req: true },
    { k: 'aktif', l: 'Aktif', t: 'bool' }
  ] },
  Item_Pengukuran: { title: 'Item Pengukuran', pk: 'kode', cols: [
    { k: 'kode', l: 'Kode', req: true },
    { k: 'indikator', l: 'Indikator', req: true },
    { k: 'sub_parameter', l: 'Sub-parameter', req: true },
    { k: 'bobot_sub', l: 'Bobot', t: 'number', req: true, min: 0, max: 1, step: '0.001' },
    { k: 'item', l: 'Item pengukuran', t: 'textarea', req: true },
    { k: 'metode', l: 'Metode (TD, KS, WWC, FGD, ANL, OBS, PJ)' }
  ] },
  Responden: { title: 'Responden', pk: 'responden_id', cols: [
    { k: 'nama', l: 'Nama', req: true },
    { k: 'kelompok', l: 'Kelompok', t: 'select', opts: KELOMPOK, req: true },
    { k: 'unit_id', l: 'Unit', t: 'unit' }
  ] },
  Pengguna: { title: 'Pengguna', pk: 'email', cols: [
    { k: 'email', l: 'Email', t: 'email', req: true },
    { k: 'nama', l: 'Nama' },
    { k: 'peran', l: 'Peran', t: 'select', opts: PERAN_OPTS, req: true },
    { k: 'unit_id', l: 'Unit', t: 'unit' },
    { k: 'aktif', l: 'Aktif', t: 'bool' }
  ] },
  Wawancara: { title: 'Wawancara', pk: 'id', cols: [PERIODE_F, ITEM_F, { k: 'responden_id', l: 'Responden', t: 'responden' }, SKOR_F, CATATAN_F] },
  Observasi: { title: 'Observasi', pk: 'id', cols: [PERIODE_F, ITEM_F, { k: 'area', l: 'Area' }, SKOR_F, CATATAN_F, { k: 'bukti_link', l: 'Link bukti' }] },
  FGD_Skor: { title: 'FGD', pk: 'id', cols: [PERIODE_F, { k: 'sesi', l: 'Sesi' }, ITEM_F, { k: 'kelompok', l: 'Kelompok', t: 'select', opts: KELOMPOK, req: true }, SKOR_F, CATATAN_F] },
  Tinjauan_Dokumen: { title: 'Tinjauan Dokumen', pk: 'id', cols: [PERIODE_F, ITEM_F, { k: 'judul_dokumen', l: 'Judul dokumen', req: true }, SKOR_F, { k: 'link', l: 'Link' }, CATATAN_F] },
  Pengujian: { title: 'Pengujian', pk: 'id', cols: [PERIODE_F, ITEM_F, { k: 'hasil', l: 'Hasil' }, SKOR_F, CATATAN_F] },
  Analisis: { title: 'Analisis', pk: 'id', cols: [PERIODE_F, ITEM_F, SKOR_F, CATATAN_F] }
};
const PERIODE_SHEETS = METHODS.map(m => m.sheet);

// ---------- State ----------
const S = {
  idToken: null,
  user: null,
  boot: null,
  config: {},
  view: 'dashboard',
  periodeId: '',
  cache: {},     // sheet -> rows (stale-while-revalidate)
  inflight: {}  // deduplikasi request baca
};

const $ = (sel) => document.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isTrue = (v) => v === true || String(v).toUpperCase() === 'TRUE';

// ---------- Jaringan ----------
async function api(action, data = {}) {
  const readOnly = /^(boot|list|dashboard)$/.test(action);
  const key = action + JSON.stringify(data);
  if (readOnly && S.inflight[key]) return S.inflight[key];

  const p = (async () => {
    let res;
    try {
      const r = await fetch(GAS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, data, idToken: S.idToken })
      });
      res = await r.json();
    } catch (e) {
      res = { success: false, message: 'Tidak bisa terhubung ke server. Periksa koneksi.' };
    }
    if (!res.success && /login|Sesi/i.test(res.message || '')) logout(true);
    return res;
  })();

  if (readOnly) {
    S.inflight[key] = p;
    p.finally(() => { delete S.inflight[key]; });
  }
  return p;
}

async function call(action, data) {
  const r = await api(action, data);
  if (!r.success) throw new Error(r.message || 'Terjadi kesalahan.');
  return r.data;
}

// ---------- Tema, toast, utilitas UI ----------
function applyTheme(mode) {
  const root = document.documentElement;
  if (mode === 'light' || mode === 'dark') root.setAttribute('data-theme', mode);
  else root.removeAttribute('data-theme');
}

function cycleTheme() {
  const order = ['system', 'light', 'dark'];
  const cur = localStorage.getItem('theme') || 'system';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  try { localStorage.setItem('theme', next); } catch (e) { /* private mode */ }
  applyTheme(next);
  toast('Tema: ' + ({ system: 'Ikuti sistem', light: 'Terang', dark: 'Gelap' })[next]);
}

let toastTimer = null;
function toast(msg, type = '') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast ' + type;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}

function setBusy(on) {
  document.body.style.cursor = on ? 'progress' : '';
}

// ---------- Autentikasi ----------
async function init() {
  try {
    const r = await fetch(GAS_URL + '?action=config');
    const j = await r.json();
    if (!j.success) throw new Error(j.message);
    S.config = j.data;
  } catch (e) {
    $('#login-msg').textContent = 'Server belum siap: ' + e.message;
    return;
  }
  $('#login-title').textContent = S.config.appName || 'E_SCML';
  if (S.config.logoUrl) { const img = $('#login-logo'); img.src = S.config.logoUrl; img.hidden = false; }
  if (!S.config.clientId) {
    $('#login-msg').textContent = 'GOOGLE_CLIENT_ID belum diatur di Script Properties.';
    return;
  }
  waitForGis(0);
}

function waitForGis(tries) {
  if (window.google && google.accounts && google.accounts.id) {
    google.accounts.id.initialize({ client_id: S.config.clientId, callback: onCredential, auto_select: false });
    google.accounts.id.renderButton($('#gsi-btn'), { theme: 'outline', size: 'large', text: 'signin_with', width: 280, locale: 'id' });
    return;
  }
  if (tries > 50) { $('#login-msg').textContent = 'Gagal memuat layanan login Google. Muat ulang halaman.'; return; }
  setTimeout(() => waitForGis(tries + 1), 200);
}

async function onCredential(resp) {
  S.idToken = resp.credential;
  $('#login-msg').textContent = 'Memeriksa akun…';
  await enterApp();
}

async function enterApp() {
  setBusy(true);
  try {
    const b = await call('boot');
    S.boot = b;
    S.user = b.user;
    applyConfig(b.config);
    $('#login').hidden = true;
    $('#app').hidden = false;
    $('#user-chip').textContent = (S.user.nama || S.user.email) + ' · ' + S.user.peran;
    buildNav();
    if (!S.periodeId && b.periode.length) S.periodeId = String(b.periode[0].periode_id);
    navigate(S.view || 'dashboard');
  } catch (e) {
    S.idToken = null;
    $('#login-msg').textContent = e.message;
  } finally {
    setBusy(false);
  }
}

function logout(silent) {
  S.idToken = null;
  S.user = null;
  S.boot = null;
  S.cache = {};
  if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect();
  $('#app').hidden = true;
  $('#login').hidden = false;
  $('#login-msg').textContent = silent ? 'Sesi berakhir. Silakan masuk kembali.' : '';
  if (!silent) toast('Anda sudah keluar.');
}

function applyConfig(cfg) {
  S.config = Object.assign({}, S.config, cfg || {});
  const name = cfg.app_name || S.config.appName || 'E_SCML';
  const org = cfg.org_name || S.config.orgName || '';
  $('#brand-name').textContent = name;
  $('#brand-org').textContent = org;
  $('#login-title').textContent = name;
  const logo = cfg.logo_url || S.config.logoUrl || '';
  [['#brand-logo'], ['#login-logo']].forEach(([sel]) => {
    const img = $(sel);
    if (logo) { img.src = logo; img.hidden = false; } else { img.hidden = true; }
  });
}

// ---------- Navigasi ----------
function canWrite(sheet) {
  const list = WRITE[S.user.peran] || [];
  return list.includes('*') || list.includes(sheet);
}

function buildNav() {
  const nav = $('#nav');
  nav.innerHTML = '';
  NAV.forEach(item => {
    if (item.adminOnly && S.user.peran !== 'admin') return;
    const b = document.createElement('button');
    b.className = 'nav-btn';
    b.dataset.view = item.id;
    b.innerHTML = `<span aria-hidden="true">${item.icon}</span><span>${esc(item.label)}</span>`;
    b.addEventListener('click', () => { navigate(item.id); $('#sidebar').classList.remove('open'); });
    nav.appendChild(b);
  });
}

function navigate(id) {
  S.view = id;
  document.querySelectorAll('.nav-btn').forEach(b => {
    if (b.dataset.view === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  const item = NAV.find(n => n.id === id);
  $('#view-title').textContent = item ? item.label : 'E_SCML';
  if (id === 'dashboard') return renderDashboard();
  if (id === 'pengaturan') return renderPengaturan();
  if (SCHEMA[id]) return renderList(id);
}

// ---------- Referensi (tampilkan nama, bukan kode mentah) ----------
function refName(type, v) {
  if (v === undefined || v === null || v === '') return '';
  if (type === 'periode') { const p = S.boot.periode.find(x => String(x.periode_id) === String(v)); return p ? `${p.nama} (${p.tahun})` : v; }
  if (type === 'item') { const i = S.boot.item.find(x => String(x.kode) === String(v)); return i ? `${i.kode} ${i.sub_parameter || ''}`.trim() : v; }
  if (type === 'responden') { const r = S.boot.responden.find(x => String(x.responden_id) === String(v)); return r ? r.nama : v; }
  if (type === 'unit') { const u = S.boot.unit.find(x => String(x.unit_id) === String(v)); return u ? u.nama : v; }
  return v;
}

function fmtCell(col, v) {
  if (col.t === 'bool') return isTrue(v) ? 'Ya' : 'Tidak';
  if (['periode', 'item', 'responden', 'unit'].includes(col.t)) return esc(refName(col.t, v));
  return esc(v);
}

// ---------- Dashboard ----------
async function renderDashboard() {
  const v = $('#view');
  const periodes = S.boot.periode;
  const opts = periodes.map(p => `<option value="${esc(p.periode_id)}" ${String(p.periode_id) === S.periodeId ? 'selected' : ''}>${esc(p.nama)} (${esc(p.tahun)}) · ${esc(p.status)}</option>`).join('');
  v.innerHTML = `
    <div class="toolbar">
      <label style="flex:1 1 260px">Periode
        <select id="dash-periode">${opts || '<option value="">(belum ada periode)</option>'}</select>
      </label>
    </div>
    <div id="dash-body"><p class="muted">Memuat…</p></div>`;
  $('#dash-periode').addEventListener('change', (e) => { S.periodeId = e.target.value; renderDashboard(); });

  if (!S.periodeId) {
    $('#dash-body').innerHTML = '<div class="card empty">Belum ada periode. Admin atau tim penilai perlu membuat periode lebih dulu.</div>';
    return;
  }
  try {
    const d = await call('dashboard', { periode_id: S.periodeId });
    const pct = d.total_item ? Math.round((d.item_terisi / d.total_item) * 100) : 0;
    const max = Math.max(1, ...d.per_metode.map(m => m.item));
    $('#dash-body').innerHTML = `
      <div class="kpi-grid">
        <div class="card kpi"><div class="muted small">Total item pengukuran</div><div class="val">${d.total_item}</div></div>
        <div class="card kpi"><div class="muted small">Item sudah terisi</div><div class="val">${d.item_terisi}</div></div>
        <div class="card kpi"><div class="muted small">Progres</div><div class="val">${pct}%</div></div>
      </div>
      <div class="card" style="margin-top:16px">
        <h3>Progres per metode</h3>
        <div class="bars">
          ${d.per_metode.map(m => {
            const label = (METHODS.find(x => x.sheet === m.sheet) || {}).label || m.sheet;
            const w = Math.round((m.item / max) * 100);
            return `<div class="bar-row"><span>${esc(label)}</span>
              <div class="bar-track"><div class="bar-fill" style="width:${w}%"></div></div>
              <span class="muted small">${m.item} item · ${m.entri} data</span></div>`;
          }).join('')}
        </div>
      </div>
      <div class="card" style="margin-top:16px">
        <h3>Skor & kategori</h3>
        <p class="muted small">Perhitungan skor dan kategori Kepdirjen akan aktif di Fase 2.</p>
        <div class="legend">
          <span><i class="dot" style="background:var(--cat-dasar)"></i>Dasar</span>
          <span><i class="dot" style="background:var(--cat-reaktif)"></i>Reaktif</span>
          <span><i class="dot" style="background:var(--cat-terencana)"></i>Terencana</span>
          <span><i class="dot" style="background:var(--cat-proaktif)"></i>Proaktif</span>
          <span><i class="dot" style="background:var(--cat-resilient)"></i>Resilient</span>
        </div>
      </div>`;
  } catch (e) {
    $('#dash-body').innerHTML = `<div class="card empty">${esc(e.message)}</div>`;
    toast(e.message, 'error');
  }
}

// ---------- Tabel daftar ----------
async function renderList(sheet) {
  const def = SCHEMA[sheet];
  const v = $('#view');
  const hasPeriode = def.cols.some(c => c.k === 'periode_id');
  const writable = canWrite(sheet);
  const periodeOpts = S.boot.periode.map(p => `<option value="${esc(p.periode_id)}" ${String(p.periode_id) === S.periodeId ? 'selected' : ''}>${esc(p.nama)} (${esc(p.tahun)})</option>`).join('');

  v.innerHTML = `
    <div class="toolbar">
      ${hasPeriode ? `<select id="f-periode" aria-label="Filter periode">${periodeOpts}</select>` : ''}
      <input id="f-cari" type="search" placeholder="Cari…" aria-label="Cari">
      ${writable ? '<button class="btn" id="btn-tambah">+ Tambah</button>' : ''}
    </div>
    <div class="card table-wrap" id="tbl"><p class="empty">Memuat…</p></div>`;

  if (hasPeriode) $('#f-periode').addEventListener('change', (e) => { S.periodeId = e.target.value; draw(); });
  $('#f-cari').addEventListener('input', () => draw());
  if (writable) $('#btn-tambah').addEventListener('click', () => openForm(sheet, null));

  const draw = () => {
    const rows = S.cache[sheet] || [];
    const q = ($('#f-cari').value || '').toLowerCase();
    const pid = hasPeriode ? String($('#f-periode').value) : '';
    const filtered = rows.filter(r =>
      (!pid || String(r.periode_id) === pid) &&
      (!q || def.cols.some(c => String(refName(c.t, r[c.k]) ?? r[c.k] ?? '').toLowerCase().includes(q))));
    if (!filtered.length) { $('#tbl').innerHTML = '<p class="empty">Belum ada data.</p>'; return; }
    const head = def.cols.map(c => `<th>${esc(c.l)}</th>`).join('') + '<th></th>';
    const body = filtered.map(r => {
      const cells = def.cols.map(c => `<td>${fmtCell(c, r[c.k])}</td>`).join('');
      const acts = [];
      if (writable) acts.push(`<button class="btn ghost" data-act="edit" data-key="${esc(r[def.pk])}">Ubah</button>`);
      if (S.user.peran === 'admin') acts.push(`<button class="btn ghost danger" data-act="del" data-key="${esc(r[def.pk])}">Hapus</button>`);
      return `<tr>${cells}<td class="actions">${acts.join(' ')}</td></tr>`;
    }).join('');
    $('#tbl').innerHTML = `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
    $('#tbl').querySelectorAll('[data-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = rows.find(x => String(x[def.pk]) === btn.dataset.key);
        if (btn.dataset.act === 'edit') openForm(sheet, row);
        else removeRow(sheet, row);
      });
    });
  };

  // Tampilkan cache dulu (cepat), lalu perbarui di latar belakang
  if (S.cache[sheet]) draw();
  try {
    const rows = await call('list', { sheet });
    S.cache[sheet] = rows;
    if (S.view === sheet) draw();
  } catch (e) {
    $('#tbl').innerHTML = `<p class="empty">${esc(e.message)}</p>`;
    toast(e.message, 'error');
  }
}

// ---------- Form (modal) ----------
function fieldHtml(f, val, readonly) {
  const id = 'fld-' + f.k;
  const req = f.req ? ' required' : '';
  const label = `<span class="${f.req ? 'req' : ''}">${esc(f.l)}</span>`;
  const v = val === undefined || val === null ? '' : val;
  let input;
  if (f.t === 'select') {
    input = `<select id="${id}" name="${f.k}"${req}${readonly ? ' disabled' : ''}>${f.opts.map(o => `<option value="${esc(o)}" ${String(v) === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  } else if (f.t === 'bool') {
    const on = v === '' ? true : isTrue(v);
    input = `<select id="${id}" name="${f.k}"><option value="TRUE" ${on ? 'selected' : ''}>Ya</option><option value="FALSE" ${!on ? 'selected' : ''}>Tidak</option></select>`;
  } else if (['periode', 'item', 'responden', 'unit'].includes(f.t)) {
    const list = { periode: S.boot.periode.map(p => [p.periode_id, `${p.nama} (${p.tahun})`]),
      item: S.boot.item.map(i => [i.kode, `${i.kode} ${i.sub_parameter || ''}`]),
      responden: S.boot.responden.map(r => [r.responden_id, r.nama]),
      unit: S.boot.unit.map(u => [u.unit_id, u.nama]) }[f.t];
    input = `<select id="${id}" name="${f.k}"${req}>
      <option value="">— pilih —</option>
      ${list.map(([k, l]) => `<option value="${esc(k)}" ${String(v) === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  } else if (f.t === 'textarea') {
    input = `<textarea id="${id}" name="${f.k}"${req}>${esc(v)}</textarea>`;
  } else {
    const type = f.t === 'number' ? 'number' : f.t === 'email' ? 'email' : 'text';
    const attrs = [f.min !== undefined ? `min="${f.min}"` : '', f.max !== undefined ? `max="${f.max}"` : '', f.step ? `step="${f.step}"` : ''].join(' ');
    input = `<input id="${id}" name="${f.k}" type="${type}" value="${esc(v)}" ${attrs}${req}${readonly ? ' readonly' : ''}>`;
  }
  return `<label>${label}${input}</label>`;
}

function openForm(sheet, row) {
  const def = SCHEMA[sheet];
  const isEdit = !!row;
  const form = $('#modal-form');
  $('#modal-title').textContent = (isEdit ? 'Ubah ' : 'Tambah ') + def.title;
  // Kunci utama yang dibuat manual (kode, email) tidak bisa diubah saat edit
  const pkReadonly = isEdit && ['kode', 'email'].includes(def.pk);
  form.innerHTML = def.cols.map(f => fieldHtml(f, row ? row[f.k] : undefined, pkReadonly && f.k === def.pk)).join('') +
    `<div class="form-actions"><button type="button" class="btn ghost" id="fm-batal">Batal</button><button type="submit" class="btn">Simpan</button></div>`;
  $('#modal').hidden = false;
  $('#fm-batal').addEventListener('click', closeForm);
  $('#modal-close').onclick = closeForm;
  form.onsubmit = (e) => { e.preventDefault(); submitForm(sheet, isEdit); };
  const first = form.querySelector('input,select,textarea');
  if (first && !first.readOnly) first.focus();
}

function closeForm() { $('#modal').hidden = true; }

function collectForm(sheet) {
  const def = SCHEMA[sheet];
  const out = {};
  def.cols.forEach(f => {
    const el = document.getElementById('fld-' + f.k);
    if (!el) return;
    let v = el.value;
    if (f.t === 'number' && v !== '') v = Number(v);
    out[f.k] = v;
  });
  return out;
}

async function submitForm(sheet, isEdit) {
  const def = SCHEMA[sheet];
  const data = collectForm(sheet);
  for (const f of def.cols) {
    if (f.req && (data[f.k] === '' || data[f.k] === undefined)) { toast(`"${f.l}" wajib diisi.`, 'error'); return; }
    if (f.t === 'number' && data[f.k] !== '' && (isNaN(data[f.k]) || (f.min !== undefined && data[f.k] < f.min) || (f.max !== undefined && data[f.k] > f.max))) {
      toast(`"${f.l}" harus di antara ${f.min} dan ${f.max}.`, 'error'); return;
    }
  }
  const btn = $('#modal-form button[type=submit]');
  btn.disabled = true;
  try {
    await call('save', { sheet, row: data });
    closeForm();
    toast('Data tersimpan.', 'ok');
    delete S.cache[sheet];
    if (!isEdit && def.pk === 'id') { /* data baru akan muncul setelah refresh */ }
    if (ADMIN_ONLY.includes(sheet) || sheet === 'Periode') await refreshBoot();
    if (S.view === sheet) renderList(sheet);
  } catch (e) {
    toast(e.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

async function removeRow(sheet, row) {
  const def = SCHEMA[sheet];
  if (!confirm(`Hapus data ini dari ${def.title}?`)) return;
  try {
    await call('delete', { sheet, key: row[def.pk] });
    toast('Data dihapus.', 'ok');
    delete S.cache[sheet];
    if (ADMIN_ONLY.includes(sheet) || sheet === 'Periode') await refreshBoot();
    renderList(sheet);
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function refreshBoot() {
  const b = await call('boot');
  S.boot = b;
  applyConfig(b.config);
}

// ---------- Pengaturan ----------
const CONFIG_FIELDS = [
  ['app_name', 'Nama aplikasi'], ['org_name', 'Nama perusahaan'], ['site_name', 'Nama site'],
  ['alamat', 'Alamat kantor'], ['logo_url', 'Link logo (PNG transparan/SVG, tinggi maks 200 px)'],
  ['ttd1_nama', 'Penanda tangan 1 (Dibuat): nama'], ['ttd1_jabatan', 'Penanda tangan 1: jabatan'],
  ['ttd2_nama', 'Penanda tangan 2 (Diketahui): nama'], ['ttd2_jabatan', 'Penanda tangan 2: jabatan'],
  ['ttd3_nama', 'Penanda tangan 3 (Disetujui): nama'], ['ttd3_jabatan', 'Penanda tangan 3: jabatan']
];

function renderPengaturan() {
  const cfg = S.boot.config || {};
  $('#view').innerHTML = `
    <form id="cfg-form" class="card form-grid" style="max-width:720px">
      <p class="muted small">Identitas ini dipakai di header aplikasi dan di sampul PDF laporan. Kosongkan untuk memakai nilai bawaan.</p>
      ${CONFIG_FIELDS.map(([k, l]) => `<label><span>${esc(l)}</span><input name="${k}" value="${esc(cfg[k] || '')}"></label>`).join('')}
      <div class="form-actions"><button class="btn" type="submit">Simpan pengaturan</button></div>
    </form>`;
  $('#cfg-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = {};
    new FormData(e.target).forEach((v, k) => { values[k] = String(v).trim(); });
    try {
      await call('configSave', { values });
      await refreshBoot();
      toast('Pengaturan tersimpan.', 'ok');
      renderPengaturan();
    } catch (err) { toast(err.message, 'error'); }
  });
}

// ---------- Event global ----------
function bindGlobal() {
  $('#btn-logout').addEventListener('click', () => logout(false));
  $('#btn-theme').addEventListener('click', cycleTheme);
  $('#btn-menu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeForm(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeForm(); });
}

// ---------- Mulai ----------
(function start() {
  let mode = 'system';
  try { mode = localStorage.getItem('theme') || 'system'; } catch (e) { /* abaikan */ }
  applyTheme(mode);
  bindGlobal();
  init();
})();

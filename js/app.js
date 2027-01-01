'use strict';
/* ============================================================
   E_SCML — app.js (SPA vanilla, Bahasa Indonesia)
   Komunikasi: POST text/plain ke GAS_URL (hindari preflight CORS).
   ============================================================ */

// ---------- Konstanta (cermin aturan server; server tetap penentu) ----------
const WRITE = {
  admin: ['*'],
  tim_penilai: ['Periode', 'Wawancara', 'Observasi', 'FGD_Skor', 'Tinjauan_Dokumen', 'Pengujian', 'Analisis', 'Kuesioner', 'Catatan', 'Program', 'Panduan_Ubah'],
  observer: ['Observasi', 'Catatan'],
  pewawancara: ['Wawancara', 'Catatan'],
  fasilitator: ['FGD_Skor', 'Catatan'],
  approver: []
};
const ADMIN_ONLY = ['Unit', 'Item_Pengukuran', 'Responden', 'Pengguna'];
const PERAN_OPTS = ['admin', 'tim_penilai', 'observer', 'pewawancara', 'fasilitator', 'approver'];
const KELOMPOK = ['Top', 'Middle', 'Pengawas', 'Non Pengawas'];
const STATUS_OPTS = ['draft', 'review', 'disetujui'];
const METHODS = [
  { sheet: 'Wawancara', label: 'Wawancara' },
  { sheet: 'Observasi', label: 'Observasi' },
  { sheet: 'FGD_Skor', label: 'FGD' },
  { sheet: 'Tinjauan_Dokumen', label: 'Tinjauan Dokumen' },
  { sheet: 'Pengujian', label: 'Pengujian' },
  { sheet: 'Analisis', label: 'Analisis' },
  { sheet: 'Kuesioner', label: 'Kuesioner' }
];
const NAV = [
  { id: 'dashboard', label: 'Dashboard Utama', icon: '▦' },
  { id: 'skoring', label: 'Detail Skoring & Validasi', icon: '▨', scoreOnly: true },
  { id: 'laporan', label: 'Laporan', icon: '▧', scoreOnly: true },
  { id: 'Program', label: 'Program Peningkatan', icon: '✓', scoreOnly: true },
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
  { id: 'Kuesioner', label: 'Kuesioner', icon: '☰' },
  { id: 'sampel', label: 'Target Sampel', icon: '◎' },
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
    { k: 'jenis', l: 'Jenis', t: 'select', opts: ['Perusahaan', 'Mitra'], req: true },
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
  Wawancara: { title: 'Wawancara', pk: 'id', cols: [PERIODE_F, ITEM_F, { k: 'responden_id', l: 'Responden', t: 'responden', h: 'Isian untuk narasumber yang sama dirata-rata; nilai wawancara item = narasumber TERENDAH. Tanpa responden, tiap isian dihitung sebagai narasumber sendiri.' }, SKOR_F, CATATAN_F] },
  Observasi: { title: 'Observasi', pk: 'id', cols: [PERIODE_F, ITEM_F, { k: 'area', l: 'Area', h: 'Tulis nama area dengan cara yang sama setiap kali (mis. selalu "Pit A"). Isian di area yang sama dirata-rata; nilai observasi item = area TERENDAH.' }, SKOR_F, CATATAN_F, { k: 'bukti_link', l: 'Bukti (foto, dokumen, tautan)', t: 'lampiran' }] },
  FGD_Skor: { title: 'FGD', pk: 'id', cols: [PERIODE_F, { k: 'sesi', l: 'Grup / sesi FGD', h: 'Beri nama berbeda untuk tiap grup, misal "Pengawas grup 1", "Grup 2". Tiap grup dinilai sendiri; nilai FGD item = grup TERENDAH.' }, ITEM_F, { k: 'kelompok', l: 'Kelompok', t: 'select', opts: KELOMPOK, req: true }, SKOR_F, CATATAN_F] },
  Tinjauan_Dokumen: { title: 'Tinjauan Dokumen', pk: 'id', cols: [PERIODE_F, ITEM_F, { k: 'judul_dokumen', l: 'Judul dokumen', req: true }, SKOR_F, { k: 'link', l: 'Berkas / tautan', t: 'lampiran' }, CATATAN_F] },
  Pengujian: { title: 'Pengujian', pk: 'id', cols: [PERIODE_F, ITEM_F, { k: 'hasil', l: 'Hasil' }, SKOR_F, CATATAN_F] },
  Analisis: { title: 'Analisis', pk: 'id', cols: [PERIODE_F, ITEM_F, SKOR_F, CATATAN_F] },
  Kuesioner: { title: 'Kuesioner', pk: 'id', cols: [PERIODE_F, ITEM_F, SKOR_F, CATATAN_F] },
  Program: { title: 'Program Peningkatan', pk: 'id', cols: [
    Object.assign({}, PERIODE_F, { hideList: true }), Object.assign({}, ITEM_F, { lk: 'Item' }),
    { k: 'temuan', l: 'Catatan / temuan item', t: 'textarea', hideList: true, h: 'Masuk kolom "Catatan per item pengukuran" di laporan, mis. "Temuan saat observasi masih ditemukan pekerja yang belum memahami bahaya pekerjaannya."' },
    { k: 'reff', l: 'Reff metode', hideList: true, h: 'Mis. "Tinjauan Dokumen & Wawancara". Kosongkan agar diisi otomatis dari metode yang menilai item ini.' },
    { k: 'nilai_awal', l: 'Nilai item saat program dibuat', lk: 'Nilai awal', t: 'number', min: 0, max: 5, step: '0.01', h: 'Terisi otomatis dari nilai item sekarang (MIN antar metode) begitu item dipilih.' },
    { k: 'opsi_program', l: 'Opsi program peningkatan', t: 'textarea', req: true, lk: 'Program' },
    { k: 'durasi', l: 'Durasi', h: 'Mis. 6 bulan, Jan–Jun 2027.', hideList: true },
    { k: 'sasaran', l: 'Sasaran', t: 'textarea', hideList: true },
    { k: 'target_nilai', l: 'Target nilai (1–5)', lk: 'Target', t: 'number', min: 1, max: 5, step: '0.01', h: 'Otomatis naik satu tingkat dari nilai sekarang (maks 5). Boleh diubah.' },
    { k: 'pic', l: 'PIC' },
    { k: 'due_date', l: 'Tenggat', t: 'date' },
    { k: 'status', l: 'Status', t: 'select', opts: ['Rencana', 'Berjalan', 'Selesai', 'Tertunda'] },
    { k: 'evidence', l: 'Bukti penyelesaian (foto, dokumen, tautan)', t: 'lampiran', lk: 'Bukti' },
    { k: 'keterangan', l: 'Keterangan', t: 'textarea', hideList: true }
  ] }
};
const PERIODE_SHEETS = METHODS.map(m => m.sheet);
// Kode metode di master item untuk tiap sheet metode
const SHEET_METODE = { Wawancara: 'WWC', Observasi: 'OBS', FGD_Skor: 'FGD', Tinjauan_Dokumen: 'TD', Pengujian: 'PJ', Analisis: 'ANL', Kuesioner: 'KS' };
const SAMPLE_LABEL = { TD: 'Bukti / dokumen yang ditinjau', KS: 'Responden', WWC: 'Narasumber', FGD: 'Peserta', OBS: 'Lokasi / sample observasi', ANL: 'Sample', PJ: 'Sample' };
const ACUAN_LABEL = { WWC: 'Pertanyaan wawancara', OBS: 'Pertanyaan dan cara observasi' };

// ---------- State ----------
const S = {
  idToken: null,
  sesi: null,    // token sesi 12 jam dari server (tahan muat ulang dan offline)
  offline: false, // true bila aplikasi dibuka dari data tersimpan di HP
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
  const readOnly = /^(boot|list|dashboard|ksSheets|ksRingkasan)$/.test(action);
  const key = action + JSON.stringify(data);
  if (readOnly && S.inflight[key]) return S.inflight[key];

  const p = (async () => {
    let res;
    try {
      const r = await fetch(GAS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, data, idToken: S.sesi ? undefined : S.idToken, sesi: S.sesi || undefined })
      });
      res = await r.json();
    } catch (e) {
      res = { success: false, net: true, message: 'Tidak bisa terhubung ke server. Periksa koneksi.' };
    }
    if (!res.success && !res.net && /login|Sesi/i.test(res.message || '')) logout(true);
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
  if (!r.success) { const err = new Error(r.message || 'Terjadi kesalahan.'); err.net = !!r.net; throw err; }
  if (action === 'list' && Array.isArray(r.data)) r.data.forEach(x => { if (x && typeof x.kode_item === 'string') x.kode_item = kodeRapikan(x.kode_item); });
  return r.data;
}
// Kode yang terlanjur jadi teks tanggal di Sheets: "2.2.1931" -> "2.2.31", "1.1.2001" -> "1.1.1" (cadangan bila backend lama).
function kodeRapikan(t) {
  const m = /^(\d{1,2})\.(\d{1,2})\.((?:19|20)\d\d)$/.exec(String(t).trim());
  return m ? parseInt(m[1], 10) + '.' + parseInt(m[2], 10) + '.' + (parseInt(m[3], 10) % 100) : t;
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
  // Sesi 12 jam masih berlaku: langsung masuk, tanpa Google dan tanpa sinyal.
  const tersimpan = sesiBaca();
  if (tersimpan) {
    S.sesi = tersimpan.sesi;
    S.config = lsBaca('escml_cfg') || {};
    if (await enterApp(true)) return;
    S.sesi = null;
  }
  try {
    const r = await fetch(GAS_URL + '?action=config');
    const j = await r.json();
    if (!j.success) throw new Error(j.message);
    S.config = j.data;
    lsTulis('escml_cfg', j.data);
  } catch (e) {
    $('#login-msg').textContent = 'Server belum siap: ' + e.message;
    $('#login-hc').textContent = hakCipta().kalimat;
    return;
  }
  $('#login-title').textContent = S.config.appName || 'E_SCML';
  $('#login-hc').textContent = hakCipta().kalimat;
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
  // Tukar token Google (±1 jam) dengan sesi 12 jam. Server lama tanpa aksi ini tetap jalan, hanya tanpa mode offline.
  const m = await api('masuk');
  if (m.success) { S.sesi = m.data.sesi; sesiTulis({ sesi: m.data.sesi, exp: m.data.exp, email: m.data.user.email }); }
  else if (!/tidak dikenal/i.test(m.message || '')) { S.idToken = null; $('#login-msg').textContent = m.message || 'Gagal masuk.'; return; }
  await enterApp();
}

async function enterApp(diam) {
  setBusy(true);
  try {
    let b;
    const r = await api('boot');
    if (r.success) { b = r.data; S.offline = false; snapTulis(b); }
    else if (r.net && S.sesi) {
      const sn = snapBaca();
      if (!sn) throw new Error('Belum ada data tersimpan di HP. Hubungkan ke internet untuk masuk pertama kali.');
      b = sn.boot; S.offline = true;
    } else throw new Error(r.message || 'Gagal memuat data.');
    S.boot = b;
    S.user = b.user;
    applyConfig(b.config);
    $('#login').hidden = true;
    $('#app').hidden = false;
    $('#user-chip').textContent = (S.user.nama || S.user.email) + ' · ' + S.user.peran;
    buildNav();
    if (!S.periodeId && b.periode.length) S.periodeId = String(b.periode[0].periode_id);
    offlineMulai();
    // Dibuka tanpa sinyal oleh petugas lapangan: langsung ke form isian miliknya, bukan dashboard yang butuh server.
    const awalOffline = S.offline && !canSeeScore() ? ANTRE_SHEET.find(sh => sh !== 'Catatan' && canWrite(sh)) : null;
    navigate(awalOffline || S.view || 'dashboard');
    return true;
  } catch (e) {
    S.idToken = null;
    if (diam) { sesiHapus(); S.sesi = null; return false; }
    $('#login-msg').textContent = e.message;
    return false;
  } finally {
    setBusy(false);
  }
}

function logout(silent) {
  sesiHapus(); snapHapus();
  S.sesi = null;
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

const APP_VER = typeof APP_VERSION === 'string' ? APP_VERSION : '1.21.0';
const HC_DEFAULT = { pembuat: 'Husni Syahuri', tahun: '2026', kontak: 'husni.mpenk@gmail.com' };

function hakCipta() {
  const c = S.config || {};
  const pembuat = c.hc_pembuat || c.hcPembuat || HC_DEFAULT.pembuat;
  const tahun = c.hc_tahun || c.hcTahun || HC_DEFAULT.tahun;
  const kontak = c.hc_kontak || c.hcKontak || HC_DEFAULT.kontak;
  const nama = c.app_name || c.appName || 'E_SCML';
  return { pembuat, tahun, kontak, nama,
    kalimat: `${nama} © ${tahun} ${pembuat}. Dikembangkan sebagai alat bantu penilaian budaya keselamatan. Dilarang menyalin atau menyebarluaskan tanpa izin pembuat.` };
}

function bukaTentang() {
  const h = hakCipta();
  $('#modal-title').textContent = 'Tentang aplikasi';
  $('#modal-form').innerHTML = `<div class="pg-card">
    <p class="pg-judul">${esc(h.nama)} · versi ${APP_VER}</p>
    <div class="pg-blok"><strong>Fungsi</strong><div>Penilaian Safety Culture Maturity Level (budaya keselamatan) dengan skor otomatis, dashboard, dan laporan.</div></div>
    <div class="pg-blok"><strong>Dasar acuan</strong><div>Kepdirjen 10.K/MB.01/DJB.T/2023</div></div>
    <div class="pg-blok"><strong>Pembuat</strong><div>${esc(h.pembuat)}<br><a href="mailto:${esc(h.kontak)}">${esc(h.kontak)}</a></div></div>
    <p class="muted small">${esc(h.kalimat)}</p></div>
    <div class="form-actions"><button type="button" class="btn" id="fm-tutup">Tutup</button></div>`;
  $('#modal-form').onsubmit = (e) => e.preventDefault();
  $('#modal').hidden = false;
  $('#fm-tutup').addEventListener('click', closeForm);
  $('#modal-close').onclick = closeForm;
}

function applyConfig(cfg) {
  S.config = Object.assign({}, S.config, cfg || {});
  const name = cfg.app_name || S.config.appName || 'E_SCML';
  const org = cfg.org_name || S.config.orgName || '';
  $('#brand-name').textContent = name;
  $('#brand-org').textContent = org;
  $('#login-title').textContent = name;
  const h = hakCipta();
  $('#login-hc').textContent = h.kalimat;
  $('#btn-tentang').innerHTML = `© ${esc(h.tahun)} ${esc(h.pembuat)}<br>${esc(h.nama)} v${APP_VER}`;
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
    if (item.scoreOnly && !canSeeScore()) return;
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
  if (id === 'skoring') return renderSkoring();
  if (id === 'laporan') return renderLaporan();
  if (id === 'pengaturan') return renderPengaturan();
  if (id === 'Kuesioner') return renderKuesioner();
  if (id === 'sampel') return renderSampel();
  if (id === 'Program') return renderProgram();
  if (SCHEMA[id]) return renderList(id);
}

// ---------- Referensi (tampilkan nama, bukan kode mentah) ----------
function refName(type, v) {
  if (v === undefined || v === null || v === '') return '';
  if (type === 'periode') { const p = S.boot.periode.find(x => String(x.periode_id) === String(v)); return p ? `${p.nama} (${p.tahun})` : v; }
  if (type === 'item') { const i = S.boot.item.find(x => String(x.kode) === String(v)); return i ? `${i.kode} ${i.item || i.sub_parameter || ''}`.trim() : v; }   // nama ITEM (bukan sub-parameter)
  if (type === 'responden') { const r = S.boot.responden.find(x => String(x.responden_id) === String(v)); return r ? r.nama : v; }
  if (type === 'unit') { const u = S.boot.unit.find(x => String(x.unit_id) === String(v)); return u ? u.nama : v; }
  return v;
}

function fmtCell(col, v) {
  if (col.t === 'bool') return isTrue(v) ? 'Ya' : 'Tidak';
  if (col.t === 'lampiran') return lampiranCell(v);
  if (['periode', 'item', 'responden', 'unit'].includes(col.t)) return esc(refName(col.t, v));
  return esc(v);
}

// ---------- Format & komponen kecil ----------
const SCORE_ROLES = ['admin', 'tim_penilai', 'approver'];
const STATUS_LABEL = { draft: 'Draft', review: 'Review (Tim Penilai)', disetujui: 'Disetujui' };
// Nama indikator (sama dengan backend INDIKATOR) dan konteks item: indikator + sub-parameter (parameter).
const IND_NAMA = { A: 'Partisipasi Pekerja Tambang', B: 'Tanggung Jawab Pimpinan Unit Kerja', C: 'Analisis dan Statistik Kecelakaan, Penyakit Akibat Kerja, Kejadian Akibat Penyakit Tenaga Kerja dan Kejadian Berbahaya', D: 'Upaya-Upaya Pengendalian yang Dilakukan' };
function indKode(v) { const m = String(v == null ? '' : v).trim().toUpperCase().match(/^([A-D1-4])(?![A-Z])/); return m ? (/\d/.test(m[1]) ? 'ABCD'[Number(m[1]) - 1] : m[1]) : ''; }
function itemKonteks(kode) {
  const it = S.boot.item.find(i => String(i.kode) === String(kode)); if (!it) return null;
  const ik = indKode(it.indikator), p = String(kode).split('.');
  return { ik, ind: ik ? (ik === 'A' ? 1 : ik === 'B' ? 2 : ik === 'C' ? 3 : 4) + '. ' + IND_NAMA[ik] : String(it.indikator || ''), subKode: p.length >= 2 ? p[0] + '.' + p[1] : '', sub: String(it.sub_parameter || '') };
}
const IND_COLOR = { A: 'var(--ind-a)', B: 'var(--ind-b)', C: 'var(--ind-c)', D: 'var(--ind-d)' };
const METODE_URUT = ['TD', 'KS', 'WWC', 'FGD', 'OBS', 'ANL', 'PJ'];
const METODE_LABEL = { TD: 'Dokumen', KS: 'Kuesioner', WWC: 'Wawancara', FGD: 'FGD (MIN)', OBS: 'Observasi', ANL: 'Analisa', PJ: 'Pengujian' };
const KATEGORI = ['Dasar', 'Reaktif', 'Terencana', 'Proaktif', 'Resilient'];

const canSeeScore = () => SCORE_ROLES.includes(S.user.peran);
const fmt = (v, d = 4) => (v === null || v === undefined || isNaN(v)) ? '–' : Number(v).toFixed(d).replace('.', ',');
const catChip = (k) => k ? `<span class="cat cat-${esc(k)}">${esc(k)}</span>` : '<span class="cat cat-none">Belum ada data</span>';

function periodeOptions() {
  return S.boot.periode.map(p => `<option value="${esc(p.periode_id)}" ${String(p.periode_id) === S.periodeId ? 'selected' : ''}>${esc(p.nama)} (${esc(p.tahun)}) · ${esc(p.status)}</option>`).join('')
    || '<option value="">(belum ada periode)</option>';
}

function pageHead(eyebrow, title, extra) {
  return `<div class="page-head"><div><p class="eyebrow">${eyebrow}</p><h2 class="page-title">${esc(title)}</h2></div>${extra || ''}</div>`;
}

function periodePicker(id) {
  return `<label class="periode-pick">Periode<select id="${id}">${periodeOptions()}</select></label>`;
}

function bindPeriode(id, rerender) {
  $('#' + id).addEventListener('change', (e) => { S.periodeId = e.target.value; rerender(); });
}

function donut(sk) {
  const C = 2 * Math.PI * 40;
  const tot = sk.indikator.reduce((a, i) => a + i.skor, 0) || 1;
  let off = 0;
  const segs = sk.indikator.map(i => {
    const len = (i.skor / tot) * C;
    const s = `<circle r="40" cx="60" cy="60" fill="none" stroke="${IND_COLOR[i.kode]}" stroke-width="18" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`;
    off += len;
    return s;
  }).join('');
  return `<svg viewBox="0 0 120 120" class="donut" role="img" aria-label="Kontribusi skor per indikator">
    <circle r="40" cx="60" cy="60" fill="none" stroke="var(--border)" stroke-width="18"/>${segs}
    <text x="60" y="56" text-anchor="middle" class="d-lab">Total</text>
    <text x="60" y="74" text-anchor="middle" class="d-val">${fmt(sk.total, 2)}</text></svg>`;
}

// ---------- Dashboard ----------
async function renderDashboard() {
  const v = $('#view');
  const p = S.boot.periode.find(x => String(x.periode_id) === S.periodeId);
  v.innerHTML = pageHead('Ringkasan eksekutif' + (p ? ' • ' + esc(p.nama) : ''), 'Evaluasi Safety Culture Maturity Level', periodePicker('dash-periode')) +
    '<div id="dash-body"><p class="muted">Memuat…</p></div>';
  bindPeriode('dash-periode', renderDashboard);

  if (!S.periodeId) {
    $('#dash-body').innerHTML = '<div class="card empty">Belum ada periode. Admin atau tim penilai perlu membuat periode lebih dulu.</div>';
    return;
  }
  try {
    const d = await call('dashboard', { periode_id: S.periodeId });
    if (S.view !== 'dashboard') return;
    const sk = d.skor;
    const pct = d.total_item ? Math.round((d.item_terisi / d.total_item) * 100) : 0;
    const maxM = Math.max(1, ...d.per_metode.map(m => m.item));

    const progres = `<div class="card kpi"><div class="kpi-top"><span class="muted small">Progres pengisian</span><span class="pill">${d.item_terisi} / ${d.total_item} item</span></div>
      <div class="val num">${pct}%</div><div class="mini-track"><div class="mini-fill" style="width:${pct}%"></div></div></div>`;
    const metode = `<div class="card"><h3>Progres per metode</h3><div class="bars">${d.per_metode.map(m => {
      const label = (METHODS.find(x => x.sheet === m.sheet) || {}).label || m.sheet;
      return `<div class="bar-row"><span>${esc(label)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round((m.item / maxM) * 100)}%"></div></div>
        <span class="muted small">${m.item} item · ${m.entri} data</span></div>`;
    }).join('')}</div></div>`;

    if (!sk) {
      $('#dash-body').innerHTML = `<div class="kpi-grid">${progres}</div><div style="margin-top:16px">${metode}</div>`;
      return;
    }

    const kartuSkor = `<div class="card kpi"><div class="kpi-top"><span class="muted small">Skor total kematangan</span>${catChip(sk.kategori)}</div>
      <div class="val num">${sk.ada_data ? fmt(sk.total, 2) : '–'}<span class="of"> / 1,00</span></div>
      <div class="muted small num">${sk.ada_data ? fmt(sk.total, 4) : 'Belum ada data skor'}</div></div>`;
    const kartuStatus = `<div class="card kpi"><div class="kpi-top"><span class="muted small">Status persetujuan</span></div>
      <div class="val sm">${esc(STATUS_LABEL[p && p.status] || (p && p.status) || '–')}</div></div>`;
    const kartuUlang = sk.wajib_ulang
      ? `<div class="card kpi alert"><div class="kpi-top"><span class="pill danger">Tindakan diperlukan</span></div>
          <div class="val sm">Wajib penilaian ulang</div><ul class="alasan">${sk.alasan.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>`
      : `<div class="card kpi"><div class="kpi-top"><span class="muted small">Penilaian ulang</span></div>
          <div class="val sm">${sk.ada_data ? 'Tidak ada pemicu' : 'Menunggu data'}</div></div>`;

    const legenda = sk.indikator.map(i => `<div class="ind-row"><span class="dot" style="background:${IND_COLOR[i.kode]}"></span>
      <span class="ind-name">${esc(i.kode)}. ${esc(i.pendek)}</span><strong class="num">${fmt(i.skor, 2)}</strong>${catChip(i.kategori)}</div>`).join('');
    const distribusi = `<div class="card"><div class="card-head"><div><h3>Distribusi capaian 4 indikator</h3>
        <p class="muted small">Kontribusi skor terhadap total ${sk.ada_data ? fmt(sk.total, 2) : '–'}</p></div><span class="pill">Bobot total 1,00</span></div>
      <div class="donut-wrap">${donut(sk)}<div class="ind-list">${legenda}</div></div>
      <div class="ambang"><span class="muted small">Kategori:</span>${KATEGORI.map(k => catChip(k)).join('')}</div></div>`;

    const peringatan = sk.peringatan.length
      ? `<div class="card warn" style="margin-top:16px"><h3>Perlu diperiksa di master data</h3><ul class="alasan">${sk.peringatan.slice(0, 6).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';

    $('#dash-body').innerHTML = `<div class="kpi-grid">${kartuSkor}${progres}${kartuStatus}${kartuUlang}</div>
      <div class="two-col" style="margin-top:16px">${distribusi}${metode}</div>${peringatan}`;
  } catch (e) {
    $('#dash-body').innerHTML = `<div class="card empty">${e.net ? 'Dashboard perlu sinyal. Catatan dan isian skor tetap bisa dibuat dari menu di samping, lalu terkirim saat sinyal kembali.' : esc(e.message)}</div>`;
    if (!e.net) toast(e.message, 'error');
  }
}

// ---------- Asal nilai terendah (backend 1.9.0 action 'asal') ----------
const METODE_NAMA = { TD: 'Tinjauan Dokumen', KS: 'Kuesioner', WWC: 'Wawancara', FGD: 'FGD', OBS: 'Observasi', ANL: 'Analisa', PJ: 'Pengujian' };
S.asal = {};
async function muatAsal(pid, segar) {
  if (!segar && S.asal[pid]) return S.asal[pid];
  try { const d = await call('asal', { periode_id: pid }); S.asal[pid] = d.asal || {}; return S.asal[pid]; }
  catch (e) { if (/tidak dikenal|unknown action|Action/i.test(e.message)) throw new Error('Fitur asal nilai butuh backend 1.9.0. Perbarui Kode.gs lalu deploy versi baru.'); throw e; }
}
function gabungNama(a) { return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' & ' + a[a.length - 1]; }
// Catatan temuan + Reff dari sumber nilai terendah. Catatan sama tidak diulang; kuesioner tanpa catatan diberi ringkasan angka.
function asalTeks(a) {
  if (!a) return { temuan: '', reff: '' };
  const cat = [], lihat = new Set();
  a.sumber.forEach(z => {
    let t = z.catatan;
    if (!t && z.m === 'KS') t = 'Rata-rata kuesioner ' + fmt(a.nilai.KS, 2);
    if (!t) return;
    const k = t.toLowerCase(); if (lihat.has(k)) return; lihat.add(k); cat.push(t);
  });
  return { temuan: cat.join('\n'), reff: gabungNama(a.metode.map(m => METODE_NAMA[m] || m)) };
}
function asalHtml(a, kode) {
  if (!a) return '<p class="muted small">Item ini belum punya nilai.</p>';
  const baris = a.sumber.map(z => `<tr><td>${esc(METODE_NAMA[z.m] || z.m)}</td><td>${esc(z.unit || '-')}</td><td class="num">${fmt(z.skor, 2)}</td><td>${z.catatan ? esc(z.catatan) : '<span class="muted">(tanpa catatan)</span>'}</td></tr>`).join('');
  const lain = METODE_URUT.filter(m => a.nilai[m] !== undefined).map(m => `<span class="gchip${a.metode.includes(m) ? ' is-min' : ''}">${esc(METODE_NAMA[m])} ${fmt(a.nilai[m], 2)}</span>`).join(' ');
  return `<p class="small">Nilai item <strong>${fmt(a.x, 2)}</strong> (MIN antar metode, sama dengan kolom Nilai di Excel). Nilai tiap metode: ${lain}</p>
    <div class="table-wrap"><table class="rb-table asal-tab"><thead><tr><th>Metode</th><th>Narasumber / grup / area / dokumen</th><th>Skor</th><th>Catatan</th></tr></thead><tbody>${baris || '<tr><td colspan="4" class="muted">Tidak ada isian.</td></tr>'}</tbody></table></div>
    <p class="muted small">Hanya isian yang menentukan nilai terendah. Wawancara, FGD, Observasi: narasumber/grup/area yang nilainya terendah; Tinjauan Dokumen, Kuesioner, Analisa, Pengujian: semua isian (nilainya rata-rata).</p>`;
}
async function bukaAsal(kode) {
  const pid = SK.data && SK.data.periode_id; if (!pid) return;
  const it = S.boot.item.find(i => String(i.kode) === String(kode)) || {};
  $('#modal-title').textContent = 'Asal nilai · ' + kode + ' ' + (it.item || '');
  const isi = (h) => { $('#modal-form').innerHTML = `<div id="asal-isi">${h}</div><div class="form-actions"><button type="button" class="btn" id="fm-tutup">Tutup</button></div>`; $('#fm-tutup').addEventListener('click', closeForm); };
  $('#modal-form').onsubmit = (e) => e.preventDefault(); isi('<p class="muted">Memuat…</p>');
  $('#modal').hidden = false; $('#modal-close').onclick = closeForm;
  try { const A = await muatAsal(pid); isi(asalHtml(A[kode], kode)); }
  catch (e) { isi(`<p class="telat">${esc(e.message)}</p>`); }
}

// ---------- Detail Skoring & Validasi ----------
const SK = { data: null, open: new Set(), f: { ind: '', met: '', st: '' } };

async function renderSkoring() {
  const v = $('#view');
  const p = S.boot.periode.find(x => String(x.periode_id) === S.periodeId);
  v.innerHTML = pageHead('Evaluasi SCML' + (p ? ' • ' + esc(p.nama) : ''), 'Detail Skoring & Validasi Maturitas', periodePicker('sk-periode')) +
    '<div id="sk-body"><p class="muted">Memuat…</p></div>';
  bindPeriode('sk-periode', renderSkoring);
  if (!S.periodeId) { $('#sk-body').innerHTML = '<div class="card empty">Belum ada periode.</div>'; return; }
  try {
    SK.data = await call('skor', { periode_id: S.periodeId });
    if (S.view !== 'skoring') return;
    SK.open = new Set(SK.data.indikator.map(i => i.kode));
    SK.f = { ind: '', met: '', st: '' };
    drawSkoring();
  } catch (e) {
    $('#sk-body').innerHTML = `<div class="card empty">${e.net ? 'Detail skoring perlu sinyal.' : esc(e.message)}</div>`;
    if (!e.net) toast(e.message, 'error');
  }
}

function skItems() {
  const out = [];
  SK.data.indikator.forEach(i => i.sub.forEach(s => s.items.forEach(it => out.push(it))));
  return out;
}

function drawSkoring() {
  const d = SK.data;
  const all = skItems();
  const cnt = {
    valid: all.filter(i => i.status === 'valid').length,
    kurang: all.filter(i => i.status === 'kosong' || i.status === 'sebagian').length,
    luar: all.filter(i => i.status === 'luar_rentang').length
  };
  const pctValid = all.length ? Math.round((cnt.valid / all.length) * 100) : 0;
  const alert = d.wajib_ulang
    ? `<div class="card alert-wide"><div><strong>Penilaian ulang wajib dilakukan</strong>
        <p class="small">Pemicu yang terdeteksi dari skor (aturan C.8–C.11 Kepdirjen): </p><ul class="alasan">${d.alasan.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
        <p class="muted small">Pemicu lain (pergantian pimpinan, turnover di atas 30%, perubahan proses besar, kecelakaan fatal) belum dideteksi otomatis.</p></div></div>` : '';
  const warn = d.peringatan.length
    ? `<div class="card warn"><strong>Perlu diperiksa di master data</strong><ul class="alasan">${d.peringatan.slice(0, 8).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';

  $('#sk-body').innerHTML = `
    <div class="kpi-grid">
      <div class="card kpi"><div class="muted small">Total item pengukuran</div><div class="val num">${all.length}</div><div class="muted small">4 indikator · ${d.indikator.reduce((a, i) => a + i.sub.length, 0)} sub-parameter</div></div>
      <div class="card kpi"><div class="muted small">Data valid</div><div class="val num">${cnt.valid}</div><div class="muted small num">${pctValid}% terverifikasi</div></div>
      <div class="card kpi"><div class="muted small">Belum lengkap</div><div class="val num">${cnt.kurang}</div><div class="muted small">Menunggu metode/penilaian</div></div>
      <div class="card kpi"><div class="muted small">Di luar rentang</div><div class="val num ${cnt.luar ? 'neg' : ''}">${cnt.luar}</div><div class="muted small">Skor di luar 1–5</div></div>
    </div>
    ${alert}${warn}
    <div class="card"><div class="toolbar">
      <label>Indikator<select id="sk-ind"><option value="">Semua indikator (A–D)</option>${d.indikator.map(i => `<option value="${i.kode}">${i.kode}. ${esc(i.pendek)}</option>`).join('')}</select></label>
      <label>Metode<select id="sk-met"><option value="">Semua metode</option>${METODE_URUT.map(m => `<option value="${m}">${METODE_LABEL[m]}</option>`).join('')}</select></label>
      <label>Status<select id="sk-st"><option value="">Semua status</option><option value="valid">Valid</option><option value="kurang">Belum lengkap</option><option value="luar_rentang">Di luar rentang</option></select></label>
      <button class="btn ghost" id="sk-reset">Reset</button>
      <button class="btn ghost" id="sk-buka">Buka semua</button>
      <button class="btn ghost" id="sk-tutup">Tutup semua</button>
    </div></div>
    <div class="card table-wrap"><table class="sk-table"><thead><tr>
      <th>Hierarki (indikator / sub-parameter / item)</th><th>Bobot</th>${METODE_URUT.map(m => `<th>${METODE_LABEL[m]}</th>`).join('')}<th>Skor</th><th>Status</th>
    </tr></thead><tbody id="sk-rows"></tbody></table></div>
    <p class="muted small">Nilai item = nilai terkecil (MIN) antar metode. FGD = rata-rata per kelompok, lalu diambil yang terkecil. Item yang belum punya nilai dihitung 0 sampai diisi.</p>`;

  $('#sk-ind').value = SK.f.ind; $('#sk-met').value = SK.f.met; $('#sk-st').value = SK.f.st;
  $('#sk-ind').addEventListener('change', e => { SK.f.ind = e.target.value; drawSkRows(); });
  $('#sk-met').addEventListener('change', e => { SK.f.met = e.target.value; drawSkRows(); });
  $('#sk-st').addEventListener('change', e => { SK.f.st = e.target.value; drawSkRows(); });
  $('#sk-reset').addEventListener('click', () => { SK.f = { ind: '', met: '', st: '' }; drawSkoring(); });
  $('#sk-buka').addEventListener('click', () => {
    SK.data.indikator.forEach(i => { SK.open.add(i.kode); i.sub.forEach(s => SK.open.add(i.kode + '|' + s.nama)); });
    drawSkRows();
  });
  $('#sk-tutup').addEventListener('click', () => { SK.open = new Set(); drawSkRows(); });
  $('#sk-rows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-toggle]');
    if (!b) return;
    const k = b.dataset.toggle;
    if (SK.open.has(k)) SK.open.delete(k); else SK.open.add(k);
    drawSkRows();
  });
  drawSkRows();
}

function itemLolos(it) {
  const f = SK.f;
  if (f.st === 'kurang' && !(it.status === 'kosong' || it.status === 'sebagian')) return false;
  if (f.st && f.st !== 'kurang' && it.status !== f.st) return false;
  if (f.met && it.nilai[f.met] === undefined && !it.metode.includes(f.met)) return false;
  return true;
}

function statusChip(it) {
  if (it.status === 'valid') return '<span class="st st-valid">Valid</span>';
  if (it.status === 'luar_rentang') return '<span class="st st-luar">Di luar rentang</span>';
  const t = it.kurang.length ? ' title="Belum ada: ' + esc(it.kurang.map(m => METODE_LABEL[m]).join(', ')) + '"' : '';
  return `<span class="st st-kurang"${t}>Belum lengkap</span>`;
}

function drawSkRows() {
  const filtering = !!(SK.f.met || SK.f.st);
  const rows = [];
  SK.data.indikator.forEach(ind => {
    if (SK.f.ind && SK.f.ind !== ind.kode) return;
    const subs = ind.sub.map(s => ({ s, items: s.items.filter(itemLolos) })).filter(x => !filtering || x.items.length);
    if (filtering && !subs.length) return;
    const openI = filtering || SK.open.has(ind.kode);
    rows.push(`<tr class="r-ind"><td class="hier"><button class="tg" data-toggle="${esc(ind.kode)}" aria-expanded="${openI}" aria-label="Buka atau tutup indikator ${esc(ind.kode)}">${openI ? '▾' : '▸'}</button>
      <strong>${esc(ind.kode)}. ${esc(ind.pendek)}</strong></td><td class="num">${fmt(ind.bobot, 2)}</td><td colspan="7" class="muted small">${ind.item_terisi}/${ind.item_total} item terisi · ${fmt(ind.persen * 100, 1)}% dari maksimum</td>
      <td class="num strong">${fmt(ind.skor, 4)}</td><td>${catChip(ind.kategori)}</td></tr>`);
    if (!openI) return;
    subs.forEach(({ s, items }) => {
      const key = ind.kode + '|' + s.nama;
      const openS = filtering || SK.open.has(key);
      rows.push(`<tr class="r-sub"><td class="hier l2"><button class="tg" data-toggle="${esc(key)}" aria-expanded="${openS}" aria-label="Buka atau tutup sub-parameter">${openS ? '▾' : '▸'}</button>${esc(s.nama)}</td>
        <td class="num">${fmt(s.bobot, 2)}</td><td colspan="7" class="muted small">${s.terisi}/${s.n} item terisi</td><td class="num">${fmt(s.skor, 4)}</td><td></td></tr>`);
      if (!openS) return;
      items.forEach(it => {
        const ada = METODE_URUT.filter(m => it.nilai[m] !== undefined).length;
        const cells = METODE_URUT.map(m => {
          const val = it.nilai[m];
          if (val !== undefined) return `<td class="num">${ada > 1 && val === it.x ? `<span class="is-min">${fmt(val, 2)}</span>` : fmt(val, 2)}</td>`;
          if (it.kurang.includes(m)) return '<td class="num miss" title="Belum diisi">belum</td>';
          return '<td class="num muted">–</td>';
        }).join('');
        rows.push(`<tr class="r-item"><td class="hier l3"><span class="kode">${esc(it.kode)}</span> ${esc(it.item)}${it.x != null ? ` <button class="btn ghost asal-btn" data-asal="${esc(it.kode)}" title="Lihat isian dan catatan yang menentukan nilai terendah">Asal nilai</button>` : ''}</td><td></td>${cells}
          <td class="num strong">${fmt(it.x, 2)}</td><td>${statusChip(it)}</td></tr>`);
      });
    });
  });
  $('#sk-rows').innerHTML = rows.join('') || '<tr><td colspan="11" class="empty">Tidak ada item yang cocok dengan filter.</td></tr>';
  $('#sk-rows').querySelectorAll('[data-asal]').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); bukaAsal(b.dataset.asal); }));
}

// ---------- FGD: nilai tiap grup dan nilai yang dipakai ----------
// Aturan (sama dengan backend agregatMetode_): grup = kelompok + sesi; per grup dirata-rata per item; nilai FGD item = grup TERENDAH.
// ---------- Progres per unit penilaian (semua metode kecuali Kuesioner) ----------
// Wawancara: per narasumber · FGD: per grup (kelompok + nama grup) · Observasi: per area · TD/Pengujian/Analisis: satu periode.
const skorAda = (r) => r.skor !== '' && r.skor != null;
const normT = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
function targetKel(metode, sheet, kel) {
  return itemUntukSheet(sheet).filter(i => { const g = kelompokItem(metode, i.kode); return !kel || !g || g.includes(kel); }).map(i => String(i.kode));
}
function wwTarget(kel) { return targetKel('WWC', 'Wawancara', kel); }
const PROG = {
  Wawancara: { judul: 'Progres per narasumber', unit: 'narasumber', tagCol: 'responden_id', pindah: true,
    kunci: r => String(r.responden_id || '').trim(),
    units: () => S.boot.responden.slice().sort((a, b) => String(a.nama).localeCompare(String(b.nama), undefined, { numeric: true }))
      .map(r => ({ v: String(r.responden_id), nama: r.nama, sub: r.kelompok || '-', kel: r.kelompok, target: wwTarget(r.kelompok), pre: { responden_id: r.responden_id }, set: { responden_id: r.responden_id } })),
    kelRow: r => { const p = S.boot.responden.find(x => String(x.responden_id) === String(r.responden_id)); return p && p.kelompok; },
    kosong: 'Belum ada narasumber. Tambahkan dulu di menu Responden (satu baris per orang yang diwawancarai).',
    tanpa: 'isian tanpa narasumber', ket: 'Target = item wawancara untuk kelompok narasumber itu.' },
  FGD_Skor: { judul: 'Progres per grup FGD', unit: 'grup', tagCol: 'sesi', pindah: true, metode: 'FGD',
    kunci: r => unitKunci('FGD_Skor', r),
    unitsDariRows: true, unitDari: r => ({ nama: String(r.sesi).trim(), sub: r.kelompok || '-', kel: r.kelompok, target: targetKel('FGD', 'FGD_Skor', r.kelompok), pre: { kelompok: r.kelompok, sesi: String(r.sesi).trim() }, set: { kelompok: r.kelompok, sesi: String(r.sesi).trim() } }),
    kelRow: r => r.kelompok,
    kosong: 'Belum ada grup FGD di periode ini. Grup muncul di sini setelah isian pertama (isi Kelompok dan Grup / sesi).',
    tanpa: 'isian tanpa nama grup / sesi', ket: 'Target = item FGD untuk kelompok grup itu.' },
  Observasi: { judul: 'Progres per area', unit: 'area', tagCol: 'area', pindah: true,
    kunci: r => unitKunci('Observasi', r),
    unitsDariRows: true, unitDari: r => ({ nama: String(r.area).trim(), sub: '', target: itemUntukSheet('Observasi').map(i => String(i.kode)), pre: { area: String(r.area).trim() }, set: { area: String(r.area).trim() } }),
    kosong: 'Belum ada area di periode ini. Area muncul di sini setelah isian pertama.',
    tanpa: 'isian tanpa area', ket: 'Target = semua item observasi. Tidak semua item harus diamati di tiap area; nilai item diambil dari area terendah yang menilainya.' },
  Tinjauan_Dokumen: { judul: 'Progres tinjauan dokumen', unit: 'periode', single: true, tagCol: 'kode_item', gandaEkstra: r => normT(r.judul_dokumen),
    ket: 'Target = semua item tinjauan dokumen. Beberapa dokumen untuk satu item boleh (dirata-rata); dokumen yang sama tercatat dua kali ditandai ganda.' },
  Pengujian: { judul: 'Progres pengujian', unit: 'periode', single: true, tagCol: 'kode_item', gandaEkstra: r => normT(r.hasil),
    ket: 'Target = semua item pengujian. Isian dengan item dan hasil yang sama ditandai ganda.' },
  Analisis: { judul: 'Progres analisis', unit: 'periode', single: true, tagCol: 'kode_item',
    ket: 'Target = semua item analisis. Satu item cukup satu isian; lebih dari satu ditandai ganda (dirata-rata).' }
};
PROG.Tinjauan_Dokumen.kunci = PROG.Pengujian.kunci = PROG.Analisis.kunci = () => '_';
function progUnits(sheet, rows, pid) {
  const P = PROG[sheet];
  if (P.single) return [{ v: '_', nama: 'Periode ini', sub: '', target: itemUntukSheet(sheet).map(i => String(i.kode)), pre: {} }];
  if (!P.unitsDariRows) return P.units();
  const m = {}; rows.forEach(r => { if (String(r.periode_id) !== pid) return; const k = P.kunci(r); if (k && !m[k]) m[k] = Object.assign({ v: k }, P.unitDari(r)); });
  return Object.values(m).sort((a, b) => (a.sub + a.nama).localeCompare(b.sub + b.nama, undefined, { numeric: true }));
}
function progSalah(sheet, r) {
  const P = PROG[sheet]; if (!P || !P.kelRow) return '';
  const kel = P.kelRow(r); if (!kel) return '';
  const g = kelompokItem(SHEET_METODE[sheet], r.kode_item); return g && !g.includes(kel) ? kel : '';
}
function wwSalah(r) { return progSalah('Wawancara', r); }
// Isian ganda: unit + periode + item (+ judul dokumen / hasil) yang terisi lebih dari sekali. Hasil: Set id baris.
function progGandaSet(sheet, rows) {
  const P = PROG[sheet]; const g = {};
  rows.forEach(r => { const u = P.kunci(r); if (!u || !skorAda(r)) return; const k = r.periode_id + '|' + normT(u) + '|' + r.kode_item + '|' + (P.gandaEkstra ? P.gandaEkstra(r) : ''); (g[k] = g[k] || []).push(String(r.id)); });
  const out = new Set(); Object.values(g).forEach(a => { if (a.length > 1) a.forEach(id => out.add(id)); }); return out;
}
function wwGandaSet(rows) { return progGandaSet('Wawancara', rows); }
function progBisaPindah(sheet) { return !!(PROG[sheet] && PROG[sheet].pindah) && canWrite(sheet) && ['admin', 'tim_penilai'].includes(S.user.peran); }
function wwBisaPindah() { return progBisaPindah('Wawancara'); }
const progSt = (sheet) => { S.prog = S.prog || {}; return (S.prog[sheet] = S.prog[sheet] || { nara: '', mode: '', tutup: false }); };
function progCocok(sheet, r, v) { return PROG[sheet].unitsDariRows ? PROG[sheet].kunci(r) === v : String(PROG[sheet].kunci(r)) === v; }

function progRender(sheet, rows, pid, writable, redraw) {
  const box = $('#ww-prog'); const P = PROG[sheet]; if (!box || !P) return;
  if (!S.panduan) { box.innerHTML = '<p class="muted small">Memuat progres…</p>'; loadPanduan().then(() => { if (S.view === sheet) redraw(); }); return; }
  const st = progSt(sheet), units = progUnits(sheet, rows, pid);
  // pilihan saringan unit (FGD/Observasi dibangun dari isian periode ini)
  const fn = $('#f-nara');
  if (fn && P.unitsDariRows) { const cur = st.nara; fn.innerHTML = `<option value="">Semua ${P.unit}</option>` + units.map(u => `<option value="${esc(u.v)}">${esc(u.nama)}${u.sub ? ' — ' + esc(u.sub) : ''}</option>`).join(''); fn.value = units.some(u => u.v === cur) ? cur : ''; st.nara = fn.value; }
  if (!units.length) { box.innerHTML = `<h3>${P.judul}</h3><p class="muted small">${P.kosong}</p>`; return; }
  const ganda = progGandaSet(sheet, rows), rp = rows.filter(r => String(r.periode_id) === pid);
  let nSelesai = 0, nJalan = 0, nBelum = 0, nSalahTot = 0, nGandaTot = 0;
  const tanpa = P.single ? 0 : rp.filter(r => !P.kunci(r)).length;
  const baris = units.map(u => {
    const ru = rp.filter(r => P.kunci(r) && progCocok(sheet, r, u.v));
    const sudah = new Set(ru.filter(skorAda).map(r => String(r.kode_item)));
    const n = u.target.filter(k => sudah.has(k)).length, t = u.target.length, belum = u.target.filter(k => !sudah.has(k));
    const sx = !sudah.size ? 'belum' : n >= t ? 'selesai' : 'jalan';
    const salah = ru.filter(x => progSalah(sheet, x)).length; nSalahTot += salah;
    const gid = new Set(ru.filter(x => ganda.has(String(x.id))).map(x => x.kode_item)).size; nGandaTot += gid;
    if (sx === 'selesai') nSelesai++; else if (sx === 'jalan') nJalan++; else nBelum++;
    const pct = t ? Math.round(n / t * 100) : 0;
    const label = sx === 'selesai' ? '<span class="ww-st ok">Selesai</span>' : sx === 'jalan' ? '<span class="ww-st jalan">Berjalan</span>' : '<span class="ww-st">Belum mulai</span>';
    const sisa = belum.length ? `<details><summary>${belum.length} item belum</summary><div class="ww-sisa">${belum.map(k => `<span class="gchip" title="${esc(refName('item', k))}">${esc(k)}</span>`).join(' ')}</div></details>` : '—';
    const w1 = salah ? `<br><button class="ww-warn" data-ww-salah="${esc(u.v)}" title="Item ini bukan untuk kelompok ${esc(u.kel || '')}. Kemungkinan salah pilih ${P.unit}.">⚠ ${salah} isian bukan untuk ${esc(u.kel || '')}</button>` : '';
    const w2 = gid ? `<br><button class="ww-warn" data-ww-salah="${esc(u.v)}" data-ww-mode="ganda" title="Item yang sama terisi lebih dari sekali; nilainya dirata-rata.">⚠ ${gid} item terisi ganda</button>` : '';
    return `<tr class="${u.v === st.nara ? 'ww-on' : ''}"><td><strong>${esc(u.nama)}</strong>${u.sub ? `<br><span class="muted small">${esc(u.sub)}</span>` : ''}</td>
      <td>${label}${w1}${w2}</td><td class="ww-bar-td"><div class="ww-bar"><i style="width:${pct}%"></i></div><span class="small">${n} / ${t}</span></td><td>${sisa}</td>
      <td class="actions">${P.single ? '' : `<button class="btn ghost" data-ww-lihat="${esc(u.v)}">Lihat isian</button>`}${writable && belum.length ? ` <button class="btn secondary" data-ww-isi="${esc(u.v)}">Lanjut isi</button>` : ''}</td></tr>`;
  }).join('');
  const ringkas = P.single ? '' : `${nSelesai} selesai · ${nJalan} berjalan · ${nBelum} belum mulai. `;
  box.innerHTML = `<div class="card-head"><div><h3>${P.judul}</h3>
    <p class="muted small">${ringkas}${P.ket} <strong>Lanjut isi</strong> membuka form${P.single ? '' : ` dengan ${P.unit} sudah terisi`}, hanya item yang belum.${nGandaTot ? ` <strong class="telat">⚠ ${nGandaTot} item terisi ganda</strong> (klik tanda ⚠ untuk melihat dan menghapus yang tidak dipakai).` : ''}${nSalahTot ? ` <strong class="telat">⚠ ${nSalahTot} isian tercatat pada ${P.unit} yang kelompoknya tidak cocok dengan item</strong> (klik tanda ⚠ di barisnya, lalu pindahkan ke ${P.unit} yang benar).` : ''}${tanpa ? ` <strong class="telat">${tanpa} ${P.tanpa}</strong> (tidak masuk progres; pakai Ubah untuk melengkapinya).` : ''}</p></div></div>
    <details class="ww-det"${st.tutup ? '' : ' open'}><summary>Tampilkan / sembunyikan daftar</summary><div class="table-wrap"><table class="rb-table ww-tab"><thead><tr><th>${P.single ? 'Periode' : P.unit[0].toUpperCase() + P.unit.slice(1)}</th><th>Status</th><th>Progres</th><th>Item belum dinilai</th><th></th></tr></thead><tbody>${baris}</tbody></table></div></details>`;
  box.querySelector('.ww-det').addEventListener('toggle', (e) => { st.tutup = !e.target.open; });
  box.querySelectorAll('[data-ww-lihat]').forEach(b => b.addEventListener('click', () => {
    const f = $('#f-nara'); const v = f.value === b.dataset.wwLihat && !st.mode ? '' : b.dataset.wwLihat; f.value = v; st.nara = v; st.mode = ''; redraw();
    if (v) $('#tbl').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  box.querySelectorAll('[data-ww-salah]').forEach(b => b.addEventListener('click', () => {
    const f = $('#f-nara'); if (f) { f.value = b.dataset.wwSalah; st.nara = f.value; } st.mode = b.dataset.wwMode || 'salah'; redraw();
    $('#tbl').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  box.querySelectorAll('[data-ww-isi]').forEach(b => b.addEventListener('click', () => {
    const u = units.find(x => x.v === b.dataset.wwIsi) || {};
    openForm(sheet, null, Object.assign({ periode_id: pid }, u.pre || {}));
  }));
}

function progPindahPasang(sheet, rows, def, units) {
  const P = PROG[sheet];
  const pilih = () => Array.from(document.querySelectorAll('.ww-pilih:checked')).map(x => x.value);
  const segar = () => { const n = pilih().length; $('#ww-n').textContent = n; $('#ww-pindah').disabled = !n || !$('#ww-tujuan').value; };
  document.querySelectorAll('.ww-pilih').forEach(c => c.addEventListener('change', segar));
  $('#ww-pilih-semua').addEventListener('change', (e) => { document.querySelectorAll('.ww-pilih').forEach(c => { c.checked = e.target.checked; }); segar(); });
  $('#ww-tujuan').addEventListener('change', segar);
  $('#ww-pindah').addEventListener('click', async () => {
    const ids = pilih(), tuj = $('#ww-tujuan').value; if (!ids.length || !tuj) return;
    const u = units.find(x => x.v === tuj); if (!u) return;
    const dipilih = rows.filter(r => ids.includes(String(r[def.pk])) && !progCocok(sheet, r, tuj));
    if (!dipilih.length) { toast(`Isian terpilih sudah di ${P.unit} itu.`); return; }
    const ada = new Set(rows.filter(r => P.kunci(r) && progCocok(sheet, r, tuj) && !ids.includes(String(r[def.pk]))).map(r => r.periode_id + '|' + r.kode_item));
    const ganda = dipilih.filter(r => ada.has(r.periode_id + '|' + r.kode_item)).length;
    const bukan = u.kel ? dipilih.filter(r => { const g = kelompokItem(SHEET_METODE[sheet], r.kode_item); return g && !g.includes(u.kel); }).length : 0;
    let msg = `Pindahkan ${dipilih.length} isian ke ${u.nama}${u.sub ? ' (' + u.sub + ')' : ''}? Skor dan catatan tidak berubah.`;
    if (ganda) msg += `\n\nPerhatian: ${ganda} item sudah punya isian di ${P.unit} tujuan. Isian untuk ${P.unit} yang sama akan DIRATA-RATA.`;
    if (bukan) msg += `\n\nPerhatian: ${bukan} item juga bukan untuk kelompok ${u.kel}.`;
    if (!confirm(msg)) return;
    const btn = $('#ww-pindah'); btn.disabled = true; btn.textContent = 'Memindahkan…';
    try {
      let ok = 0, gagal = 0;
      for (let i = 0; i < dipilih.length; i += 50) {
        const items = dipilih.slice(i, i + 50).map(r => { const row = { [def.pk]: r[def.pk] }; def.cols.forEach(c => { row[c.k] = r[c.k] == null ? '' : r[c.k]; }); Object.assign(row, u.set); return { sheet, row }; });
        const res = await api('saveBatch', { items });
        if (!res.success) throw new Error(res.net ? 'Butuh sinyal untuk memindahkan isian.' : res.message);
        res.data.hasil.forEach(z => { if (z.ok) ok++; else gagal++; });
      }
      toast(`${ok} isian dipindahkan` + (gagal ? `, ${gagal} gagal` : '') + '.', gagal ? 'error' : 'ok');
      progSt(sheet).mode = ''; delete S.cache[sheet]; muatUlangDaftar(sheet);
    } catch (e) { toast(e.message, 'error'); btn.disabled = false; btn.textContent = 'Pindahkan isian'; }
  });
}

function fgdRingkas(rows) {
  const box = $('#fgd-ring'); if (!box) return;
  const info = '<p class="muted small">Tiap grup (kelompok + nama grup/sesi) dinilai sendiri. Bila satu kelompok punya beberapa grup, atau ada banyak kelompok, nilai FGD item yang dipakai adalah <strong>grup terendah</strong>. Beri nama grup yang berbeda di kolom "Grup / sesi FGD".</p>';
  const per = {};
  rows.forEach(r => {
    const sk = Number(String(r.skor).replace(',', '.')); if (r.skor === '' || r.skor == null || !(sk >= 1)) return;
    const g = (r.kelompok || '-') + (String(r.sesi || '').trim() ? ' · ' + String(r.sesi).trim() : '');
    const gk = (r.kelompok || '-') + '|' + String(r.sesi || '').trim().toLowerCase();
    const o = per[r.kode_item] = per[r.kode_item] || {}; const x = o[gk] = o[gk] || { g, s: 0, n: 0 }; x.s += sk; x.n++;
  });
  const kodes = Object.keys(per).sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
  if (!kodes.length) { box.innerHTML = '<h3>Nilai per grup</h3>' + info; return; }
  box.innerHTML = '<h3>Nilai per grup dan nilai yang dipakai</h3>' + info + '<div class="table-wrap"><table class="rb-table sp-tab"><thead><tr><th>Item</th><th>Rata-rata tiap grup</th><th class="num">Dipakai (terendah)</th></tr></thead><tbody>' +
    kodes.map(k => {
      const gs = Object.values(per[k]).map(x => ({ g: x.g, v: x.s / x.n })), min = Math.min.apply(null, gs.map(x => x.v));
      return `<tr><td><strong>${esc(k)}</strong></td><td>${gs.map(x => `<span class="gchip${x.v === min && gs.length > 1 ? ' min' : ''}">${esc(x.g)}: ${fmt(x.v, 2)}</span>`).join(' ')}</td><td class="num"><strong>${fmt(min, 2)}</strong></td></tr>`;
    }).join('') + '</tbody></table></div>';
}


// ---------- Program peningkatan ----------
// Baris program per item; terhubung ke Lampiran 3 laporan. Tombol isi otomatis membuat baris untuk item bernilai < 4 (di bawah Proaktif).
function programItemLemah(h) {
  const out = [];
  (h.indikator || []).forEach(i => (i.sub || []).forEach(s => (s.items || []).forEach(it => { if (it.x != null && it.x < 4) out.push({ kode: it.kode, x: it.x, ind: i.kode, sub: s.nama }); })));
  return out;
}
function programRingkas(rows) {
  const c = { Rencana: 0, Berjalan: 0, Selesai: 0, Tertunda: 0 };
  const hari = new Date().toISOString().slice(0, 10); let telat = 0;
  rows.forEach(r => { const st = r.status || 'Rencana'; c[st] = (c[st] || 0) + 1; if (r.due_date && String(r.due_date) < hari && st !== 'Selesai') telat++; });
  return `${rows.length} program · Rencana ${c.Rencana} · Berjalan ${c.Berjalan} · Selesai ${c.Selesai} · Tertunda ${c.Tertunda}` + (telat ? ` · <strong class="telat">${telat} lewat tenggat</strong>` : '');
}
function renderProgram() {
  const bisa = canWrite('Program');
  return renderList('Program', {
    html: `<div class="card"><div class="card-head"><div><h3>Program peningkatan</h3>
      <p class="muted small">Dasar: Kepdirjen bagian G. Program untuk item di bawah Proaktif (nilai &lt; 4) yang disahkan Komite Keselamatan Pertambangan dimuat di RKAB K3 tahun berikutnya. Catatan temuan dan opsi program di sini otomatis masuk bab 3 (catatan per item) dan Lampiran 3 laporan. Pantau status dan bukti penyelesaian sepanjang tahun.</p></div></div>
      <p class="small" id="pr-ring">–</p>
      ${bisa ? '<div class="toolbar"><button class="btn secondary" id="pr-auto">Buat dari item di bawah Proaktif</button><span class="muted small" id="pr-info"></span></div>' : ''}
      <div class="pr-tabs" role="tablist"><button type="button" class="pr-tab${S.prTab === 'param' ? '' : ' on'}" data-prtab="item" role="tab">Per item (isian)</button><button type="button" class="pr-tab${S.prTab === 'param' ? ' on' : ''}" data-prtab="param" role="tab">Per parameter (format laporan)</button></div></div>
      <div class="card" id="pr-param" hidden></div>`,
    bind: () => {
      const tab = (t) => {
        S.prTab = t; document.querySelectorAll('.pr-tab').forEach(b => b.classList.toggle('on', b.dataset.prtab === t));
        const tbl = $('#tbl'); if (tbl) tbl.hidden = t === 'param'; $('#pr-param').hidden = t !== 'param';
        if (t === 'param') prParamRender();
      };
      document.querySelectorAll('.pr-tab').forEach(b => b.addEventListener('click', () => tab(b.dataset.prtab)));
      setTimeout(() => { const fp = $('#f-periode'); if (fp) fp.addEventListener('change', () => { if (S.prTab === 'param') prParamRender(); }); if (S.prTab === 'param') tab('param'); }, 0);
      const ring = () => { const pid = ($('#f-periode') || {}).value; const rows = (S.cache.Program || []).filter(r => !pid || String(r.periode_id) === String(pid)); const el = $('#pr-ring'); if (el) el.innerHTML = rows.length ? programRingkas(rows) : 'Belum ada program di periode ini.'; };
      setTimeout(() => { const fp = $('#f-periode'); if (fp) fp.addEventListener('change', ring); ring(); }, 0);
      S.programRing = ring;
      if (!bisa) return;
      $('#pr-auto').addEventListener('click', async () => {
        const pid = ($('#f-periode') || {}).value; if (!pid) { toast('Pilih periode dulu.', 'error'); return; }
        const btn = $('#pr-auto'), info = $('#pr-info'); btn.disabled = true; info.textContent = 'Menghitung skor…';
        try {
          const h = await call('skor', { periode_id: pid });
          const ada = new Set((S.cache.Program || []).filter(r => String(r.periode_id) === String(pid)).map(r => String(r.kode_item)));
          const baru = programItemLemah(h).filter(x => !ada.has(String(x.kode)));
          let A = {}; try { A = await muatAsal(pid, true); } catch (e) { A = {}; }
          // Baris lama yang nilai item / target-nya kosong dilengkapi otomatis (kolom lain tidak diubah).
          const nilaiX = {}; h.indikator.forEach(i => i.sub.forEach(s => s.items.forEach(it => { if (it.x != null) nilaiX[String(it.kode)] = it.x; })));
          const kosong = (v) => v == null || String(v).trim() === '';
          const lengkapi = (S.cache.Program || []).filter(r => String(r.periode_id) === String(pid) && nilaiX[String(r.kode_item)] != null && (kosong(r.nilai_awal) || kosong(r.target_nilai)));
          if (lengkapi.length) {
            const items = lengkapi.map(r => { const row = {}; SCHEMA.Program.cols.forEach(c => { row[c.k] = r[c.k] == null ? '' : r[c.k]; }); row.id = r.id; const x = nilaiX[String(r.kode_item)];
              if (kosong(row.nilai_awal)) row.nilai_awal = Math.round(x * 100) / 100; if (kosong(row.target_nilai)) row.target_nilai = Math.min(5, Math.floor(x) + 1); return { sheet: 'Program', row }; });
            for (let i = 0; i < items.length; i += 50) { const r = await api('saveBatch', { items: items.slice(i, i + 50) }); if (!r.success) throw new Error(r.net ? 'Butuh sinyal.' : r.message); }
            if (!baru.length) { info.textContent = `${lengkapi.length} baris lama dilengkapi nilai item & target.`; toast(info.textContent); navigate('Program'); return; }
          }
          if (!baru.length) { info.textContent = 'Tidak ada item baru di bawah Proaktif (semua sudah punya program, atau belum ada nilai).'; return; }
          if (!confirm(`Buat ${baru.length} baris program untuk item di bawah Proaktif? Kolom opsi program diisi "(belum diisi)" dan bisa diubah.`)) { info.textContent = ''; return; }
          let ok = 0, gagal = 0;
          for (let i = 0; i < baru.length; i += 50) {
            const r = await api('saveBatch', { items: baru.slice(i, i + 50).map(x => ({ sheet: 'Program', row: { id: uid(), periode_id: pid, kode_item: x.kode, nilai_awal: Math.round(x.x * 100) / 100, opsi_program: '(belum diisi)', target_nilai: Math.min(5, Math.floor(x.x) + 1), status: 'Rencana', temuan: asalTeks(A[String(x.kode)]).temuan, reff: asalTeks(A[String(x.kode)]).reff } })) });
            if (!r.success) throw new Error(r.net ? 'Butuh sinyal untuk membuat baris program.' : r.message);
            r.data.hasil.forEach(z => { if (z.ok) ok++; else gagal++; });
          }
          info.textContent = `${ok} baris dibuat` + (gagal ? `, ${gagal} gagal` : '') + '.';
          toast(info.textContent); navigate('Program');
        } catch (e) { info.textContent = e.message; toast(e.message, 'error'); }
        finally { btn.disabled = false; }
      });
    }
  });
}

// ---------- Program per parameter (format laporan) + tulis ulang ringkasan ----------
async function prParamRender() {
  const box = $('#pr-param'); if (!box) return;
  const pid = ($('#f-periode') || {}).value; if (!pid) { box.innerHTML = '<p class="muted">Pilih periode dulu.</p>'; return; }
  box.innerHTML = '<p class="muted">Menyusun ringkasan per parameter…</p>';
  try {
    const [h, rk] = await Promise.all([call('skor', { periode_id: pid }), call('list', { sheet: 'Program_Ringkas' }).catch(() => [])]);
    const prog = (S.cache.Program || []).filter(r => String(r.periode_id) === String(pid));
    S.prRingkas = (rk || []).filter(r => String(r.periode_id) === String(pid));
    const d = opsiSusun(h, prog, S.prRingkas, pid), per = S.boot.periode.find(p => String(p.periode_id) === String(pid)) || {};
    const bisa = canWrite('Program');
    box.innerHTML = `<div class="card-head"><div><h3>Opsi Program Peningkatan Tahun ${esc(per.tahun ? Number(per.tahun) + 1 : '')}</h3>
      <p class="muted small">Pratinjau tabel laporan dan Excel. Opsi, durasi, dan sasaran digabung otomatis dari isian per item di parameter itu (yang kembar tidak diulang, "(belum diisi)" dilewati). Nilai target = item ber-program memakai Target nilai, item lain tetap di nilai sekarang. ${bisa ? '<strong>Tulis ulang ringkasan</strong> bila gabungan otomatis kurang enak dibaca; isian per item tidak berubah.' : ''}</p></div></div>
      <div class="table-wrap">${opsiTabelHtml(d, per.tahun, bisa)}</div>`;
    box.querySelectorAll('[data-opsi-ubah]').forEach(b => b.addEventListener('click', () => {
      let s0 = null; d.ind.forEach(i => i.subs.forEach(s => { if (s.kode === b.dataset.opsiUbah) s0 = s; }));
      if (s0) prRingkasForm(pid, s0);
    }));
  } catch (e) { box.innerHTML = `<p class="telat">${esc(e.net ? 'Ringkasan butuh sinyal untuk menghitung skor.' : e.message)}</p>`; }
}
function prRingkasForm(pid, s) {
  const r = s.ubah || {}, gab = (a) => a.map(x => '- ' + x).join('\n');
  $('#modal-title').textContent = 'Tulis ulang ringkasan · Parameter ' + s.kode + ' ' + s.nama;
  const ta = (k, l, v, n) => `<label><span>${l}</span><textarea id="rk-${k}" rows="${n}">${esc(v)}</textarea></label>`;
  $('#modal-form').innerHTML = `<p class="muted small">Teks ini dipakai di tabel laporan dan Excel untuk parameter ${esc(s.kode)}. Kosongkan kolom untuk memakai gabungan otomatis kolom itu. Satu butir per baris (awali "-" boleh).</p>
    ${ta('opsi_program', 'Opsi program', r.opsi_program || gab(s.auto.opsi), 9)}${ta('durasi', 'Rencana durasi pelaksanaan', r.durasi || gab(s.auto.durasi), 2)}${ta('sasaran', 'Sasaran program', r.sasaran || gab(s.auto.sasaran), 3)}
    <details class="small"><summary>Gabungan otomatis dari isian per item (${s.nProgram} baris program)</summary><pre class="rk-auto">${esc(gab(s.auto.opsi) || '(kosong)')}</pre></details>
    <div class="form-actions">${s.ubah ? '<button type="button" class="btn ghost" id="rk-reset">Kembalikan ke otomatis</button>' : ''}<button type="button" class="btn ghost" id="rk-batal">Batal</button><button type="submit" class="btn">Simpan</button></div>`;
  $('#modal').hidden = false; $('#modal-close').onclick = closeForm; $('#rk-batal').onclick = closeForm;
  $('#modal-form').onsubmit = async (e) => {
    e.preventDefault();
    const row = { id: pid + '|' + s.kode, periode_id: pid, parameter: s.kode };
    ['opsi_program', 'durasi', 'sasaran'].forEach(k => { const v = $('#rk-' + k).value.trim(); row[k] = v === gab(s.auto[k === 'opsi_program' ? 'opsi' : k]).trim() ? '' : v; });
    try { const res = await api('save', { sheet: 'Program_Ringkas', row }); if (!res.success) throw new Error(res.net ? 'Butuh sinyal untuk menyimpan ringkasan.' : res.message); closeForm(); toast('Ringkasan parameter ' + s.kode + ' tersimpan.', 'ok'); prParamRender(); }
    catch (err) { toast(err.message, 'error'); }
  };
  if ($('#rk-reset')) $('#rk-reset').onclick = async () => {
    if (!confirm('Hapus ringkasan tulis ulang parameter ' + s.kode + ' dan kembali ke gabungan otomatis?')) return;
    try { await call('delete', { sheet: 'Program_Ringkas', key: pid + '|' + s.kode }); closeForm(); toast('Kembali ke gabungan otomatis.'); prParamRender(); } catch (err) { toast(err.message, 'error'); }
  };
}

// Muat ulang daftar dengan kartu atasnya (Program, Kuesioner) agar tidak hilang setelah simpan/hapus.
function muatUlangDaftar(sheet) {
  if (sheet === 'Program') return renderProgram();
  if (sheet === 'Kuesioner') return renderKuesioner();
  return renderList(sheet);
}

// ---------- Tabel daftar ----------
async function renderList(sheet, extra) {
  const def = SCHEMA[sheet];
  const v = $('#view');
  const hasPeriode = def.cols.some(c => c.k === 'periode_id');
  const writable = canWrite(sheet);
  const periodeOpts = S.boot.periode.map(p => `<option value="${esc(p.periode_id)}" ${String(p.periode_id) === S.periodeId ? 'selected' : ''}>${esc(p.nama)} (${esc(p.tahun)})</option>`).join('');

  const metode = SHEET_METODE[sheet];
  v.innerHTML = `${extra ? extra.html : ''}
    <div class="toolbar">
      ${hasPeriode ? `<select id="f-periode" aria-label="Filter periode">${periodeOpts}</select>` : ''}
      ${sheet === 'Wawancara' ? `<select id="f-nara" aria-label="Filter narasumber"><option value="">Semua narasumber</option>${S.boot.responden.map(r => `<option value="${esc(r.responden_id)}">${esc(r.nama)}${r.kelompok ? ' — ' + esc(r.kelompok) : ''}</option>`).join('')}</select>` : PROG[sheet] && !PROG[sheet].single ? `<select id="f-nara" aria-label="Filter ${PROG[sheet].unit}"><option value="">Semua ${PROG[sheet].unit}</option></select>` : ''}
      <input id="f-cari" type="search" placeholder="Cari…" aria-label="Cari">
      ${metode ? '<button class="btn ghost" id="btn-panduan">Panduan &amp; rubrik</button>' : ''}
      ${writable ? '<button class="btn" id="btn-tambah">+ Tambah</button>' : ''}
    </div>
    ${PROG[sheet] ? '<div class="card" id="ww-prog"></div>' : ''}
    <div class="card table-wrap" id="tbl"><p class="empty">Memuat…</p></div>
    ${sheet === 'FGD_Skor' ? '<div class="card" id="fgd-ring"></div>' : ''}`;
  if (extra && extra.bind) extra.bind();
  if (metode) $('#btn-panduan').addEventListener('click', () => openPanduan(sheet));

  if (hasPeriode) $('#f-periode').addEventListener('change', (e) => { S.periodeId = e.target.value; draw(); });
  $('#f-cari').addEventListener('input', () => draw());
  if ($('#f-nara')) { const st = progSt(sheet); if (st.nara) $('#f-nara').value = st.nara; $('#f-nara').addEventListener('change', (e) => { st.nara = e.target.value; st.mode = ''; draw(); }); }
  if (writable) $('#btn-tambah').addEventListener('click', () => openForm(sheet, null));

  const draw = () => {
    const rows = S.cache[sheet] || [];
    const q = ($('#f-cari').value || '').toLowerCase();
    const pid = hasPeriode ? String($('#f-periode').value) : '';
    const P = PROG[sheet], st = P ? progSt(sheet) : {};
    if (P) progRender(sheet, rows, pid, writable, draw);
    const nara = $('#f-nara') ? $('#f-nara').value : '';
    const gandaT = P ? progGandaSet(sheet, rows) : new Set();
    const filtered = rows.filter(r =>
      (!pid || String(r.periode_id) === pid) && (!nara || progCocok(sheet, r, nara)) && (!P || !st.mode || (st.mode === 'salah' ? progSalah(sheet, r) : gandaT.has(String(r.id)))) &&
      (!q || def.cols.some(c => String(refName(c.t, r[c.k]) ?? r[c.k] ?? '').toLowerCase().includes(q))));
    if (sheet === 'FGD_Skor') fgdRingkas(filtered);
    const namaUnit = (r) => sheet === 'Wawancara' ? String(refName('responden', r.responden_id) || '') : P && !P.single ? normT(P.kunci(r)) : '';
    if (P) filtered.sort((a, b) => namaUnit(a).localeCompare(namaUnit(b), undefined, { numeric: true }) || String(a.kode_item).localeCompare(String(b.kode_item), undefined, { numeric: true }));
    const ww = !!P, pindah = progBisaPindah(sheet);
    const units = pindah ? progUnits(sheet, rows, pid) : [];
    const atas = ww && st.mode ? `<p class="small ww-salah-info">${st.mode === 'salah' ? `Menampilkan hanya isian yang itemnya bukan untuk kelompok ${P.unit}.` : `Menampilkan isian ganda: item yang terisi lebih dari sekali${P.single ? '' : ` untuk ${P.unit} yang sama`}. Nilainya dirata-rata; hapus yang tidak dipakai, atau biarkan.`} <button class="btn ghost" id="ww-semua">Tampilkan semua isian</button></p>` : '';
    if (!filtered.length) { $('#tbl').innerHTML = atas + '<p class="empty">Belum ada data.</p>'; if ($('#ww-semua')) $('#ww-semua').onclick = () => { st.mode = ''; draw(); }; return; }
    const lc = def.cols.filter(c => !c.hideList);
    const head = (pindah ? '<th><input type="checkbox" id="ww-pilih-semua" aria-label="Pilih semua"></th>' : '') + lc.map(c => `<th>${esc(c.lk || c.l)}</th>`).join('') + '<th></th>';
    if (sheet === 'Program') filtered.sort((a, b) => String(a.kode_item).localeCompare(String(b.kode_item), undefined, { numeric: true }));
    let grpInd = null, grpSub = null; const nKol = lc.length + 1 + (pindah ? 1 : 0);
    const body = filtered.map(r => {
      let hdr = '';
      if (sheet === 'Program') {
        const kx = itemKonteks(r.kode_item) || { ind: 'Indikator tidak diketahui', subKode: '', sub: '' };
        if (kx.ind !== grpInd) { grpInd = kx.ind; grpSub = null; hdr += `<tr class="pg-grp-ind"><td colspan="${nKol}">Indikator ${esc(kx.ind)}</td></tr>`; }
        if (kx.subKode + kx.sub !== grpSub) { grpSub = kx.subKode + kx.sub; hdr += `<tr class="pg-grp-sub"><td colspan="${nKol}">Parameter ${esc(kx.subKode)} ${esc(kx.sub)}</td></tr>`; }
      }
      const sk = ww ? progSalah(sheet, r) : '', gd = ww && gandaT.has(String(r.id)), tc = ww ? P.tagCol : '';
      const cells = (pindah ? `<td><input type="checkbox" class="ww-pilih" value="${esc(r[def.pk])}" aria-label="Pilih isian"></td>` : '') + lc.map(c => `<td>${fmtCell(c, r[c.k])}${sk && c.k === tc ? `<br><span class="ww-warn-txt">⚠ item bukan untuk ${esc(sk)}</span>` : ''}${gd && c.k === tc ? '<br><span class="ww-warn-txt">⚠ terisi ganda</span>' : ''}</td>`).join('');
      const acts = [];
      if (r.__pend) acts.push('<span class="chip pend">menunggu kirim</span>');
      if (writable) acts.push(`<button class="btn ghost" data-act="edit" data-key="${esc(r[def.pk])}">Ubah</button>`);
      if (S.user.peran === 'admin') acts.push(`<button class="btn ghost danger" data-act="del" data-key="${esc(r[def.pk])}">Hapus</button>`);
      return `${hdr}<tr>${cells}<td class="actions">${acts.join(' ')}</td></tr>`;
    }).join('');
    const bar = pindah ? `<div class="toolbar ww-pindah"><span class="small"><strong id="ww-n">0</strong> isian dipilih → pindahkan ke</span>
      <select id="ww-tujuan"><option value="">— pilih ${P.unit} tujuan —</option>${units.map(x => `<option value="${esc(x.v)}">${esc(x.nama)}${x.sub ? ' — ' + esc(x.sub) : ''}</option>`).join('')}</select>
      <button class="btn secondary" id="ww-pindah" disabled>Pindahkan isian</button></div>` : '';
    $('#tbl').innerHTML = atas + bar + `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
    if ($('#ww-semua')) $('#ww-semua').onclick = () => { st.mode = ''; draw(); };
    if (pindah) progPindahPasang(sheet, rows, def, units);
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
    lsTulis('escml_ls_' + sheet, rows);
    S.cache[sheet] = gabungAntre(sheet, rows);
    if (S.view === sheet) { draw(); if (sheet === 'Program' && S.programRing) S.programRing(); }
  } catch (e) {
    const lokal = e.net ? lsBaca('escml_ls_' + sheet) : null;
    if (lokal) {
      S.cache[sheet] = gabungAntre(sheet, lokal);
      if (S.view === sheet) draw();
      toast('Offline: menampilkan data terakhir yang tersimpan di HP.');
      return;
    }
    $('#tbl').innerHTML = `<p class="empty">${esc(e.message)}</p>`;
    toast(e.message, 'error');
  }
}

// ---------- Form (modal) ----------
function fieldHtml(f, val, readonly, sheet) {
  if (f.t === 'lampiran') return lampiranFieldHtml(f, val);
  const id = 'fld-' + f.k;
  const req = f.req && !(f.k === 'skor' && S.editRow) ? ' required' : '';   // skor boleh dikosongkan saat Ubah
  const label = `<span class="${f.req ? 'req' : ''}">${esc(f.l)}</span>`;
  const v = val === undefined || val === null ? '' : val;
  let input;
  if (f.t === 'select') {
    const opts = f.opts.includes(String(v)) || v === '' ? f.opts : f.opts.concat([String(v)]);
    input = `<select id="${id}" name="${f.k}"${req}${readonly ? ' disabled' : ''}>${opts.map(o => `<option value="${esc(o)}" ${String(v) === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  } else if (f.t === 'bool') {
    const on = v === '' ? true : isTrue(v);
    input = `<select id="${id}" name="${f.k}"><option value="TRUE" ${on ? 'selected' : ''}>Ya</option><option value="FALSE" ${!on ? 'selected' : ''}>Tidak</option></select>`;
  } else if (['periode', 'item', 'responden', 'unit'].includes(f.t)) {
    const list = { periode: S.boot.periode.map(p => [p.periode_id, `${p.nama} (${p.tahun})`]),
      item: itemUntukSheet(sheet, v).map(i => [i.kode, `${i.kode} ${i.item || i.sub_parameter || ''}`.slice(0, 110)]),
      responden: S.boot.responden.map(r => [r.responden_id, r.nama + (r.kelompok ? ' — ' + r.kelompok : '')]),
      unit: S.boot.unit.map(u => [u.unit_id, u.nama]) }[f.t];
    input = `<select id="${id}" name="${f.k}"${req}>
      <option value="">— pilih —</option>
      ${list.map(([k, l]) => `<option value="${esc(k)}" ${String(v) === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  } else if (f.t === 'textarea') {
    input = `<textarea id="${id}" name="${f.k}"${req}>${esc(v)}</textarea>`;
  } else {
    const type = f.t === 'number' ? 'number' : f.t === 'email' ? 'email' : f.t === 'date' ? 'date' : 'text';
    const attrs = [f.min !== undefined ? `min="${f.min}"` : '', f.max !== undefined ? `max="${f.max}"` : '', f.step ? `step="${f.step}"` : ''].join(' ');
    input = `<input id="${id}" name="${f.k}" type="${type}" value="${esc(v)}" ${attrs}${req}${readonly ? ' readonly' : ''}>`;
  }
  const slot = f.t === 'item' ? '<div class="pg-slot" id="pg-slot"></div>' : '';
  const hint = f.h ? `<small class="muted fld-h">${esc(f.h)}</small>` : '';
  const kosong = (f.k === 'skor' && SHEET_METODE[sheet]) ? '<div class="skor-aksi"><button type="button" class="btn ghost sm" id="skor-kosong">Kosongkan skor</button><span class="muted small">Atau ketuk baris rubrik di atas untuk memilih skor.</span></div>' : '';
  return `<label>${label}${input}${hint}</label>${kosong}${slot}`;
}

function openForm(sheet, row, pre) {
  const def = SCHEMA[sheet];
  const isEdit = !!row;
  S.editRow = row || null;
  const form = $('#modal-form');
  form.onclick = null;
  $('#modal-title').textContent = (isEdit ? 'Ubah ' : 'Tambah ') + def.title;
  // Kunci utama yang dibuat manual (kode, email) tidak bisa diubah saat edit
  const pkReadonly = isEdit && ['kode', 'email'].includes(def.pk);
  form.innerHTML = def.cols.map(f => fieldHtml(f, row ? row[f.k] : (pre ? pre[f.k] : undefined), pkReadonly && f.k === def.pk, sheet)).join('') +
    `<div class="form-actions"><button type="button" class="btn ghost" id="fm-batal">Batal</button><button type="submit" class="btn">Simpan</button></div>`;
  $('#modal').hidden = false;
  $('#fm-batal').addEventListener('click', closeForm);
  $('#modal-close').onclick = closeForm;
  form.onsubmit = (e) => { e.preventDefault(); submitForm(sheet, isEdit); };
  const first = form.querySelector('input,select,textarea');
  if (first && !first.readOnly) first.focus();
  kelFilterPasang(sheet);
  if (!isEdit && (SKOR_LANGSUNG.includes(sheet) || UNIT_SHEET[sheet])) belumDinilaiPasang(sheet);
  if (sheet === 'Program') {
    const ki = document.getElementById('fld-kode_item');
    if (ki) {
      const info = document.createElement('p'); info.className = 'small pg-konteks'; ki.insertAdjacentElement('afterend', info);
      const isi = () => { const kx = itemKonteks(ki.value); info.innerHTML = kx ? `<strong>Indikator</strong> ${esc(kx.ind)}<br><strong>Parameter</strong> ${esc(kx.subKode)} ${esc(kx.sub)}<br><span class="muted">Di laporan, catatan dan opsi program item ini masuk tabel catatan indikator tersebut, dikelompokkan per parameter.</span>` : ''; };
      ki.addEventListener('change', isi); isi();
      const box = document.createElement('div'); box.className = 'asal-box'; info.insertAdjacentElement('afterend', box);
      const muat = async () => {
        const pid = (document.getElementById('fld-periode_id') || {}).value, kode = ki.value;
        if (!pid || !kode) { box.innerHTML = ''; return; }
        box.innerHTML = '<p class="muted small">Memuat catatan dari nilai terendah…</p>';
        try {
          const A = await muatAsal(pid), a = A[kode], t = asalTeks(a);
          // Nilai item & target otomatis: nilai = nilai item sekarang (MIN antar metode); target = naik satu tingkat (maks 5). Hanya mengisi kolom yang kosong.
          const nf = document.getElementById('fld-nilai_awal'), tf = document.getElementById('fld-target_nilai');
          if (a && nf && String(nf.value).trim() === '') { nf.value = Math.round(a.x * 100) / 100; nf.dispatchEvent(new Event('input', { bubbles: true })); }
          if (a && tf && String(tf.value).trim() === '') { tf.value = Math.min(5, Math.floor(a.x) + 1); tf.dispatchEvent(new Event('input', { bubbles: true })); }
          if (a && tf && !document.getElementById('tg-info')) {
            const hi = document.createElement('p'); hi.id = 'tg-info'; hi.className = 'small muted'; tf.insertAdjacentElement('afterend', hi);
            const cek = () => { const v = Number(String(tf.value).replace(',', '.')); hi.innerHTML = tf.value === '' ? '' : v <= a.x ? `<span class="telat">Target (${esc(tf.value)}) tidak lebih tinggi dari nilai sekarang ${fmt(a.x, 2)}. Usulan otomatis: ${Math.min(5, Math.floor(a.x) + 1)}.</span>` : `Nilai sekarang ${fmt(a.x, 2)} → target ${esc(tf.value)} (${esc(['Dasar', 'Reaktif', 'Terencana', 'Proaktif', 'Resilient'][Math.max(0, Math.min(4, Math.floor(v) - 1))])}).`; };
            tf.addEventListener('input', cek); cek();
          }
          box.innerHTML = `<div class="asal-head"><strong>Catatan dari nilai terendah</strong>${a ? ` · nilai ${fmt(a.x, 2)} dari ${esc(t.reff)}` : ''}</div>
            ${a ? (t.temuan ? `<p class="asal-teks">${esc(t.temuan).replace(/\n/g, '<br>')}</p>` : '<p class="muted small">Isian sumber nilai terendah belum punya catatan.</p>') : '<p class="muted small">Item ini belum punya nilai di periode ini.</p>'}
            ${a && canWrite('Program') ? '<button type="button" class="btn secondary" id="asal-salin">Salin ke Catatan temuan &amp; Reff</button>' : ''}`;
          const b = document.getElementById('asal-salin');
          if (b) b.addEventListener('click', () => {
            const ft = document.getElementById('fld-temuan'), fr = document.getElementById('fld-reff');
            if (ft && ft.value.trim() && ft.value.trim() !== t.temuan && !confirm('Catatan temuan sudah terisi. Timpa dengan catatan dari nilai terendah?')) return;
            if (ft) { ft.value = t.temuan; ft.dispatchEvent(new Event('input', { bubbles: true })); }
            if (fr) { fr.value = t.reff; fr.dispatchEvent(new Event('input', { bubbles: true })); }
            toast('Catatan temuan dan Reff terisi. Klik Simpan.', 'ok');
          });
        } catch (e) { box.innerHTML = `<p class="small telat">${esc(e.message)}</p>`; }
      };
      ki.addEventListener('change', muat); const fp = document.getElementById('fld-periode_id'); if (fp) fp.addEventListener('change', muat); muat();
    }
  }
  // Rubrik dan acuan pertanyaan tampil begitu item dipilih
  const itemEl = document.getElementById('fld-kode_item');
  if (itemEl && SHEET_METODE[sheet]) {
    const skorEl = document.getElementById('fld-skor');
    const tampil = () => { $('#pg-slot').innerHTML = itemEl.value ? panduanHtml(SHEET_METODE[sheet], itemEl.value, { klik: true, skor: skorEl ? skorEl.value : '' }) : ''; };
    const tandai = () => rubrikTandai($('#pg-slot'), skorEl ? skorEl.value : '');
    itemEl.addEventListener('change', tampil);
    loadPanduan().then(tampil);
    if (skorEl) {
      skorEl.addEventListener('input', tandai);
      $('#pg-slot').addEventListener('click', (e) => {
        const tr = e.target.closest('tr[data-skor]'); if (!tr) return;
        skorEl.value = skorEl.value === tr.dataset.skor ? '' : tr.dataset.skor; tandai();
      });
      const kb = document.getElementById('skor-kosong');
      if (kb) kb.addEventListener('click', () => { skorEl.value = ''; tandai(); });
    }
  }
  lampiranBind(sheet);
  if (typeof dikteLekatkan === 'function') dikteLekatkan();
}

function closeForm() { try { ctStopMic(); } catch (e) { /* abaikan */ } try { dikteHentikan(); } catch (e) { /* abaikan */ } $('#modal').hidden = true; $('.modal-box').classList.remove('wide'); S.catPending = null; }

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
    if (f.req && !(f.k === 'skor' && isEdit) && (data[f.k] === '' || data[f.k] === undefined)) { toast(`"${f.l}" wajib diisi.`, 'error'); return; }
    if (f.t === 'number' && data[f.k] !== '' && (isNaN(data[f.k]) || (f.min !== undefined && data[f.k] < f.min) || (f.max !== undefined && data[f.k] > f.max))) {
      toast(`"${f.l}" harus di antara ${f.min} dan ${f.max}.`, 'error'); return;
    }
  }
  // Kunci baris harus ikut terkirim: tanpa ini, "Ubah" malah membuat baris baru.
  if (isEdit && S.editRow) data[def.pk] = S.editRow[def.pk];
  else if (!isEdit && def.pk === 'id') data.id = uid();   // id dibuat di HP supaya kirim ulang tidak menggandakan baris
  const btn = $('#modal-form button[type=submit]');
  btn.disabled = true;
  try {
    const pend = S.catPending;
    const r = await api('save', { sheet, row: data });
    if (!r.success) {
      if (r.net && antreBisa(sheet)) {
        antre(sheet, data);
        if (pend && pend.sheet === sheet) antre('Catatan', { id: pend.id, periode_id: pend.periode_id, teks: pend.teks, status: 'diskor' });
        closeForm();
        toast('Tersimpan di HP. Dikirim otomatis saat sinyal kembali.', 'ok');
        if (S.view === sheet) muatUlangDaftar(sheet);
        return;
      }
      throw new Error(r.message || 'Terjadi kesalahan.');
    }
    if (pend && pend.sheet === sheet) { antre('Catatan', { id: pend.id, periode_id: pend.periode_id, teks: pend.teks, status: 'diskor' }); }
    closeForm();
    toast('Data tersimpan.', 'ok');
    delete S.cache[sheet];
    if (!isEdit && def.pk === 'id') { /* data baru akan muncul setelah refresh */ }
    if (ADMIN_ONLY.includes(sheet) || sheet === 'Periode') await refreshBoot();
    if (S.view === sheet) muatUlangDaftar(sheet);
  } catch (e) {
    toast(e.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

async function removeRow(sheet, row) {
  const def = SCHEMA[sheet];
  // Responden yang masih punya isian wawancara tidak boleh dihapus (isiannya jadi yatim tapi tetap dihitung)
  if (sheet === 'Responden') {
    let ww = S.cache.Wawancara;
    if (!ww) { try { ww = await call('list', { sheet: 'Wawancara' }); S.cache.Wawancara = gabungAntre('Wawancara', ww); ww = S.cache.Wawancara; } catch (e) { toast('Butuh sinyal untuk memeriksa isian wawancara responden ini.', 'error'); return; } }
    const n = ww.filter(r => String(r.responden_id).trim() === String(row.responden_id).trim()).length;
    if (n) { alert(`${row.nama} masih punya ${n} isian wawancara, jadi belum bisa dihapus.\n\nBuka menu Wawancara → kartu Progres → Lihat isian di ${row.nama}, lalu pindahkan isiannya ke narasumber lain (Pindahkan isian) atau hapus isiannya. Setelah kosong, responden ini bisa dihapus.`); return; }
  }
  if (!confirm(`Hapus data ini dari ${def.title}?`)) return;
  try {
    await call('delete', { sheet, key: row[def.pk] });
    toast('Data dihapus.', 'ok');
    delete S.cache[sheet];
    if (ADMIN_ONLY.includes(sheet) || sheet === 'Periode') await refreshBoot();
    muatUlangDaftar(sheet);
  } catch (e) {
    toast(e.message, 'error');
  }
}

async function refreshBoot() {
  const b = await call('boot');
  S.boot = b;
  applyConfig(b.config);
}

// ---------- Panduan metode: rubrik 5 tingkat, sample, dan pertanyaan acuan ----------
function itemMetode(i) { return String(i.metode || '').replace(/\s/g, '').split(',').filter(Boolean); }

// Item yang relevan untuk sheet metode; item lama di baris yang diubah tetap ikut agar tidak hilang.
function itemUntukSheet(sheet, nilaiSaatIni) {
  const m = SHEET_METODE[sheet];
  if (!m) return S.boot.item;
  return S.boot.item.filter(i => !itemMetode(i).length || itemMetode(i).includes(m) || String(i.kode) === String(nilaiSaatIni));
}


// ---------- Filter item menurut kelompok responden (Wawancara, FGD) ----------
// Satu item boleh ditujukan ke beberapa kelompok. Item yang kelompoknya tidak jelas tampil di semua kelompok.
function kelompokItem(metode, kode) {
  const P = S.panduan && S.panduan.metode && S.panduan.metode[metode]; const d = P && P[kode];
  if (!d) return null;
  let hasil = [];
  if (metode === 'FGD') hasil = (d.kelompok || []).map(x => String(x).trim()).filter(x => KELOMPOK.includes(x));
  else if (metode === 'WWC') {
    const t = String(d.sample || '').toLowerCase();
    if (/top management|\bktt\b|\bpjo\b/.test(t)) hasil.push('Top');
    if (/middle|section head|superintendent|koordinator/.test(t)) hasil.push('Middle');
    // Employee di lembar wawancara = Pengawas + Non Pengawas
    if (/non pengawas|employee/.test(t)) hasil.push('Pengawas', 'Non Pengawas');
    else if (/pengawas/.test(t)) hasil.push('Pengawas');
  }
  return hasil.length ? hasil : null;
}

function kelFilterPasang(sheet) {
  const metode = SHEET_METODE[sheet];
  if (metode !== 'WWC' && metode !== 'FGD') return;
  const itemEl = document.getElementById('fld-kode_item'); if (!itemEl) return;
  const label = itemEl.closest('label') || itemEl.parentElement;
  const box = document.createElement('label'); box.className = 'kel-filter';
  box.innerHTML = '<span>Kelompok responden (mempersempit pilihan item)</span><select id="kel-filter"><option value="">Semua kelompok</option>' +
    KELOMPOK.map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join('') + '</select><small class="muted fld-h" id="kel-info"></small>';
  label.parentElement.insertBefore(box, label);
  const sel = box.querySelector('select'), info = box.querySelector('#kel-info');
  itemSaringInit(itemEl);
  const lolos = (v) => { const k = sel.value; if (!k) return true; const g = kelompokItem(metode, v); return !g || g.includes(k); };
  itemEl._pred.kel = lolos;
  const terapkan = () => {
    const k = sel.value;
    info.textContent = k ? `${itemEl._semua.filter(o => o.v && lolos(o.v)).length} item untuk ${k}.` : '';
    const kg = document.getElementById('fld-kelompok'); if (kg && k && metode === 'FGD' && !kg.value) { kg.value = k; kg.dispatchEvent(new Event('change')); }
    itemSaringTerapkan(itemEl);
  };
  sel.addEventListener('change', () => { S.kelFilter = sel.value; terapkan(); });
  // Wawancara: kelompok mengikuti narasumber yang dipilih
  // FGD: kelompok mengikuti kolom Kelompok di form
  const respEl = document.getElementById(metode === 'WWC' ? 'fld-responden_id' : 'fld-kelompok');
  const ikutResp = () => { if (!respEl) return false; const kel = metode === 'WWC' ? ((S.boot.responden.find(x => String(x.responden_id) === String(respEl.value)) || {}).kelompok) : respEl.value; if (kel && KELOMPOK.includes(kel)) { if (sel.value !== kel) { sel.value = kel; terapkan(); } return true; } return false; };
  if (respEl) respEl.addEventListener('change', ikutResp);
  loadPanduan().then(() => { if (S.editRow) return; if (ikutResp()) return; if (S.kelFilter) { sel.value = S.kelFilter; terapkan(); } });
}

function loadPanduan() {
  if (S.panduan) return Promise.resolve(S.panduan);
  if (!S.panduanP) {
    S.panduanP = fetch('data/panduan.json').then(r => r.json()).then(async j => {
      // Gabungkan ubahan dari sheet Panduan_Ubah (dibuat dari tombol Ubah di blok panduan). Gagal memuat = pakai bawaan.
      j._asli = {};
      try { (await call('list', { sheet: 'Panduan_Ubah' }) || []).forEach(r => panduanTimpa(j, r.metode, r.kode_item, r.bagian, r.nilai)); } catch (e) { /* tanpa sinyal: bawaan */ }
      S.panduan = j; return j;
    })
      .catch(() => { S.panduanP = null; return null; });
  }
  return S.panduanP;
}

const nl2br = (t) => esc(t).replace(/\n/g, '<br>');

// ---------- Ubah teks panduan langsung dari aplikasi ----------
function panduanTimpa(P, metode, kode, bagian, nilai) {
  if (!P || !P.metode) return;
  const m = P.metode[metode] = P.metode[metode] || {}, d = m[kode] = m[kode] || {}, key = metode + '|' + kode + '|' + bagian;
  if (!(key in P._asli)) P._asli[key] = d[bagian] || '';
  d[bagian] = String(nilai || '').trim() ? String(nilai) : P._asli[key];
}
const pgBisaUbah = () => typeof canWrite === 'function' && canWrite('Panduan_Ubah');
function pgBlok(metode, kode, bagian, label, teks) {
  const ubah = pgBisaUbah(), P = S.panduan || {}, key = metode + '|' + kode + '|' + bagian;
  const diubah = P._asli && key in P._asli && P._asli[key] !== teks;
  if (!teks && !ubah) return '';
  return `<div class="pg-blok" data-pgx-m="${esc(metode)}" data-pgx-k="${esc(kode)}" data-pgx-b="${bagian}"><div class="pgx-head"><strong>${esc(label)}</strong>${diubah ? '<span class="muted small">diubah</span>' : ''}${ubah ? `<button type="button" class="btn ghost sm pgx-ubah">${teks ? 'Ubah' : 'Tambah'}</button>` : ''}</div><div class="pgx-isi">${teks ? nl2br(teks) : '<span class="muted small">Belum ada.</span>'}</div></div>`;
}
document.addEventListener('click', async (e) => {
  const blok = e.target.closest('.pg-blok[data-pgx-m]'); if (!blok) return;
  const m = blok.dataset.pgxM, k = blok.dataset.pgxK, b = blok.dataset.pgxB, P = S.panduan;
  const isi = blok.querySelector('.pgx-isi'), cur = ((P.metode[m] || {})[k] || {})[b] || '';
  if (e.target.closest('.pgx-ubah')) {
    e.preventDefault(); e.stopPropagation();
    const key = m + '|' + k + '|' + b, asli = P._asli && key in P._asli ? P._asli[key] : cur;
    isi.innerHTML = `<textarea class="pgx-ta" rows="${Math.min(10, Math.max(3, cur.split('\n').length + 1))}" maxlength="3000">${esc(cur)}</textarea>
      <div class="toolbar"><button type="button" class="btn sm pgx-simpan">Simpan</button><button type="button" class="btn ghost sm pgx-batal">Batal</button>${asli !== cur ? '<button type="button" class="btn ghost sm pgx-asli">Kembalikan teks bawaan</button>' : ''}<span class="muted small">Berlaku untuk semua pengguna. Satu baris per poin.</span></div>`;
    blok.querySelector('.pgx-ubah').hidden = true; isi.querySelector('textarea').focus(); return;
  }
  const simpan = e.target.closest('.pgx-simpan'), asli = e.target.closest('.pgx-asli');
  if (e.target.closest('.pgx-batal')) { e.preventDefault(); e.stopPropagation(); blok.outerHTML = pgBlok(m, k, b, blok.querySelector('strong').textContent, cur); return; }
  if (!simpan && !asli) return;
  e.preventDefault(); e.stopPropagation();
  const nilai = asli ? '' : blok.querySelector('.pgx-ta').value.replace(/\s+$/, '');
  (simpan || asli).disabled = true;
  const r = await api('save', { sheet: 'Panduan_Ubah', row: { id: m + '_' + k + '_' + b, metode: m, kode_item: k, bagian: b, nilai } });
  if (!r.success) { toast(r.net ? 'Mengubah panduan butuh sinyal.' : r.message, 'error'); (simpan || asli).disabled = false; return; }
  panduanTimpa(P, m, k, b, nilai);
  const baru = ((P.metode[m] || {})[k] || {})[b] || '';
  document.querySelectorAll(`.pg-blok[data-pgx-m="${CSS.escape(m)}"][data-pgx-k="${CSS.escape(k)}"][data-pgx-b="${b}"]`).forEach(x => { x.outerHTML = pgBlok(m, k, b, x.querySelector('strong').textContent, baru); });
  toast(asli ? 'Teks bawaan dipakai lagi.' : 'Panduan disimpan.');
}, true);

function panduanHtml(metode, kode, opts) {
  opts = opts || {};
  const P = S.panduan;
  if (!P) return '<p class="muted small">Panduan belum termuat. Muat ulang halaman bila tidak muncul.</p>';
  const rub = P.rubrik[kode];
  const m = (P.metode[metode] || {})[kode];
  const it = S.boot.item.find(x => String(x.kode) === String(kode));
  let h = `<div class="pg-card"><p class="pg-judul">${esc(kode)} · ${esc(it ? it.item : '')}</p>`;
  if (!m) h += '<p class="muted small">Item ini tidak punya panduan khusus untuk metode ini. Rubrik di bawah tetap berlaku.</p>';
  h += pgBlok(metode, kode, 'sample', SAMPLE_LABEL[metode] || 'Sample', m && m.sample ? m.sample : '');
  if (m && m.kelompok && m.kelompok.length) h += `<div class="pg-blok"><strong>Kelompok FGD yang menilai item ini</strong><div>${m.kelompok.map(k => `<span class="chip">${esc(k)}</span>`).join(' ')}</div></div>`;
  if ((m && m.acuan) || ACUAN_LABEL[metode]) h += pgBlok(metode, kode, 'acuan', ACUAN_LABEL[metode] || 'Acuan', m && m.acuan ? m.acuan : '');
  if (rub) {
    const klik = !!opts.klik;
    if (klik) h += '<p class="muted small rb-petunjuk">Ketuk satu baris untuk memilih skornya. Ketuk lagi untuk mengosongkan.</p>';
    h += `<table class="rb-table${klik ? ' rb-klik' : ''}"><tbody>` + rub.map((t, i) =>
      `<tr${klik ? ` data-skor="${i + 1}" tabindex="0" role="button" aria-pressed="${String(opts.skor) === String(i + 1)}"` : ''}${String(opts.skor) === String(i + 1) ? ' class="pilih"' : ''}><th scope="row">${i + 1}<br><span class="cat cat-${P.tingkat[i]}">${esc(P.tingkat[i])}</span></th><td>${esc(t)}</td></tr>`).join('') + '</tbody></table>';
  }
  return h + '</div>';
}

// Tandai baris rubrik sesuai skor terpilih (hanya bilangan bulat 1–5 yang cocok dengan baris)
function rubrikTandai(root, skor) {
  if (!root) return;
  root.querySelectorAll('tr[data-skor]').forEach(tr => {
    const on = String(skor) === tr.dataset.skor;
    tr.classList.toggle('pilih', on); tr.setAttribute('aria-pressed', on);
  });
}

// Sheet yang satu barisnya = satu skor per periode dan item: skor bisa langsung disimpan dari rubrik
const SKOR_LANGSUNG = ['Tinjauan_Dokumen', 'Analisis'];

// Jendela referensi: semua item satu metode beserta rubrik dan acuannya (dibuka dari tombol "Panduan & rubrik")
async function openPanduan(sheet) {
  const metode = SHEET_METODE[sheet];
  await loadPanduan();
  const items = S.boot.item.filter(i => itemMetode(i).includes(metode));
  const form = $('#modal-form');
  $('#modal-title').textContent = 'Panduan & rubrik — ' + SCHEMA[sheet].title;
  $('.modal-box').classList.add('wide');
  const bisa = canWrite(sheet), langsung = bisa && SKOR_LANGSUNG.includes(sheet);
  form.innerHTML = `<input id="pg-cari" type="search" placeholder="Cari kode atau nama item…" aria-label="Cari item">
    ${bisa ? `<div class="toolbar"><select id="pg-per" aria-label="Periode penilaian">${periodeOptions()}</select>${langsung ? '<select id="pg-saring" aria-label="Saring item"><option value="belum">Belum dinilai</option><option value="sudah">Sudah dinilai</option><option value="">Semua item</option></select>' : ''}</div>
    <p class="muted small">${langsung ? 'Ketuk baris rubrik untuk langsung menyimpan skor item pada periode di atas. Ketuk skor yang sama untuk mengosongkannya.' : 'Buka item untuk melihat isian yang sudah ada (bisa diubah). Ketuk baris rubrik untuk menambah isian baru dengan skor itu.'}</p>` : ''}
    <p class="muted small" id="pg-jml">${items.length} item untuk metode ini. Ketuk item untuk melihat rubrik dan acuan.</p>
    <div id="pg-list">${items.map(i => `<details class="pg-item" data-q="${esc((i.kode + ' ' + i.item).toLowerCase())}"><summary><strong>${esc(i.kode)}</strong> ${esc(i.item)}</summary><div class="pg-isi" data-kode="${esc(i.kode)}"></div></details>`).join('')}</div>`;
  form.onsubmit = (e) => e.preventDefault();
  $('#modal').hidden = false;
  $('#modal-close').onclick = closeForm;
  form.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => {
    const box = d.querySelector('.pg-isi');
    if (d.open && !box.innerHTML) { box.innerHTML = panduanHtml(metode, box.dataset.kode, { klik: bisa }); if (langsung) pgSkorSaatIni(sheet, box); else if (bisa) pgIsianAda(sheet, box); }
  }));
  if (bisa) {
    $('#pg-per').value = S.periodeId || $('#pg-per').value;
    $('#pg-per').addEventListener('change', (e) => { S.periodeId = e.target.value; form.querySelectorAll('.pg-isi').forEach(b => { if (!b.innerHTML) return; if (langsung) pgSkorSaatIni(sheet, b); else pgIsianAda(sheet, b); }); });
    form.onclick = (e) => {
      const ub = e.target.closest('[data-pg-ubah]');
      if (ub) { const row = (S.cache[sheet] || []).find(r => String(r.id) === ub.dataset.pgUbah); if (row) { closeForm(); openForm(sheet, row); } return; }
      const tr = e.target.closest('tr[data-skor]'); if (!tr || !$('#pg-per')) return;
      const box = tr.closest('.pg-isi'); const per = $('#pg-per').value;
      if (!per) { toast('Pilih periode dulu.', 'error'); return; }
      if (langsung) pgSimpanSkor(sheet, box, per, Number(tr.dataset.skor));
      else { closeForm(); openForm(sheet, null, { periode_id: per, kode_item: box.dataset.kode, skor: tr.dataset.skor }); }
    };
  }
  // Saringan: pencarian + (TD/Analisis) belum/sudah dinilai. Dihitung ulang hanya saat saringan, periode, atau pencarian berubah,
  // jadi item yang baru dinilai tidak langsung hilang dari layar.
  const saring = async () => {
    const q = ($('#pg-cari').value || '').toLowerCase(), mode = langsung && $('#pg-saring') ? $('#pg-saring').value : '';
    let sudah = new Set();
    if (mode) {
      if (!S.cache[sheet]) { try { S.cache[sheet] = gabungAntre(sheet, await call('list', { sheet })); } catch (e) { /* tanpa sinyal: tampil semua */ } }
      sudah = kodeDinilai(sheet, $('#pg-per').value);
    }
    let n = 0;
    form.querySelectorAll('details.pg-item').forEach(d => {
      const kode = d.querySelector('.pg-isi').dataset.kode, cocokMode = !mode || (mode === 'sudah' ? sudah.has(kode) : !sudah.has(kode));
      d.hidden = !(cocokMode && (!q || d.dataset.q.includes(q))); if (!d.hidden) n++;
    });
    $('#pg-jml').textContent = mode ? `${n} item ${mode === 'sudah' ? 'sudah' : 'belum'} dinilai pada periode ini (dari ${items.length}). Ketuk item untuk melihat rubrik dan acuan.` : `${n} dari ${items.length} item untuk metode ini. Ketuk item untuk melihat rubrik dan acuan.`;
  };
  $('#pg-cari').addEventListener('input', saring);
  if (langsung && $('#pg-saring')) { $('#pg-saring').addEventListener('change', saring); $('#pg-per').addEventListener('change', saring); saring(); }
}



// Saringan bersama untuk daftar item di form: beberapa saringan (kelompok responden, belum dinilai) digabung,
// semuanya dihitung dari daftar item asli agar tidak saling menimpa.
function itemSaringInit(itemEl) {
  if (itemEl._semua) return;
  itemEl._semua = Array.from(itemEl.options).map(o => ({ v: o.value, t: o.textContent }));
  itemEl._pred = {}; itemEl._tanda = new Set(); itemEl._kosong = '';
}
function itemSaringTerapkan(itemEl) {
  const cur = itemEl.value, pred = Object.values(itemEl._pred);
  const ok = itemEl._semua.filter(o => !o.v || o.v === cur || pred.every(p => p(o.v)));
  itemEl.innerHTML = ok.map(o => `<option value="${esc(o.v)}"${o.v === cur ? ' selected' : ''}>${esc(o.t)}${o.v && itemEl._tanda.has(o.v) ? ' · sudah dinilai' : ''}</option>`).join('');
  if (itemEl._kosong && !ok.some(o => o.v)) itemEl.innerHTML = `<option value="">${esc(itemEl._kosong)}</option>`;
  if (itemEl.value !== cur) itemEl.dispatchEvent(new Event('change'));
}

// "Sudah dinilai": TD dan Analisis per periode; Wawancara per narasumber, FGD per grup (kelompok + sesi), Observasi per area.
const UNIT_SHEET = { Wawancara: { f: ['responden_id'], nama: 'narasumber' }, FGD_Skor: { f: ['kelompok', 'sesi'], nama: 'grup' }, Observasi: { f: ['area'], nama: 'area' } };
function unitKunci(sheet, r) {
  if (sheet === 'Wawancara') return String(r.responden_id || '').trim().toLowerCase();
  if (sheet === 'FGD_Skor') return String(r.sesi || '').trim() ? String(r.kelompok || '-') + '|' + String(r.sesi).trim().toLowerCase() : '';
  if (sheet === 'Observasi') return String(r.area || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return '_';
}
function kodeDinilai(sheet, per, unit) {
  return new Set((S.cache[sheet] || []).filter(r => String(r.periode_id) === String(per) && r.skor !== '' && r.skor != null && (unit === undefined || unitKunci(sheet, r) === unit)).map(r => String(r.kode_item)));
}
async function belumDinilaiPasang(sheet) {
  const itemEl = document.getElementById('fld-kode_item'), perEl = document.getElementById('fld-periode_id'); if (!itemEl || !perEl) return;
  itemSaringInit(itemEl);
  const U = UNIT_SHEET[sheet];
  const box = document.createElement('label'); box.className = 'tick-kecil';
  box.innerHTML = `<input type="checkbox" id="bd-semua"> <span>Tampilkan juga item yang sudah dinilai${U ? ' untuk ' + U.nama + ' ini' : ''}</span> <small class="muted" id="bd-info"></small>`;
  (itemEl.closest('label') || itemEl.parentElement).insertAdjacentElement('afterend', box);
  if (!S.cache[sheet]) { try { S.cache[sheet] = gabungAntre(sheet, await call('list', { sheet })); } catch (e) { $('#bd-info').textContent = '(daftar isian belum bisa dimuat)'; return; } }
  const unitForm = () => { if (!U) return undefined; const r = {}; U.f.forEach(k => { const el = document.getElementById('fld-' + k); r[k] = el ? el.value : ''; }); return unitKunci(sheet, r); };
  let sudah = new Set();
  itemEl._pred.bd = (v) => $('#bd-semua') && $('#bd-semua').checked ? true : !sudah.has(v);
  const terapkan = () => {
    const per = perEl.value, unit = unitForm();
    sudah = per && (!U || unit) ? kodeDinilai(sheet, per, unit) : new Set();
    itemEl._tanda = sudah;
    itemEl._kosong = per && (!U || unit) && !$('#bd-semua').checked ? `— semua item sudah dinilai${U ? ' untuk ' + U.nama + ' ini' : ''} (centang di bawah, atau pakai Ubah di tabel) —` : '';
    const total = itemEl._semua.filter(o => o.v && Object.entries(itemEl._pred).every(([k, p]) => k === 'bd' || p(o.v))).length;
    const nSudah = itemEl._semua.filter(o => o.v && sudah.has(o.v) && Object.entries(itemEl._pred).every(([k, p]) => k === 'bd' || p(o.v))).length;
    $('#bd-info').textContent = !per ? '(pilih periode dulu)' : U && !unit ? `(pilih ${U.nama} dulu agar item yang sudah dinilai untuknya tersembunyi)` : `(${total - nSudah} belum dinilai, ${nSudah} sudah${U ? ' untuk ' + U.nama + ' ini' : ''})`;
    itemSaringTerapkan(itemEl);
  };
  perEl.addEventListener('change', terapkan); $('#bd-semua').addEventListener('change', terapkan);
  if (U) U.f.forEach(k => { const el = document.getElementById('fld-' + k); if (!el) return; el.addEventListener('change', terapkan); let t; el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(terapkan, 300); }); });
  terapkan();
}

// Isian yang sudah ada untuk item ini pada periode terpilih (metode dengan banyak isian per item: FGD, Wawancara, Observasi, dst.)
async function pgIsianAda(sheet, box) {
  const per = ($('#pg-per') || {}).value, kode = box.dataset.kode;
  let el = box.querySelector('.pg-ada');
  if (!el) { el = document.createElement('div'); el.className = 'pg-ada'; box.prepend(el); }
  if (!per) { el.innerHTML = '<p class="muted small">Pilih periode untuk melihat isian yang sudah ada.</p>'; return; }
  el.innerHTML = '<p class="muted small">Memuat isian…</p>';
  if (!S.cache[sheet]) { try { S.cache[sheet] = gabungAntre(sheet, await call('list', { sheet })); } catch (e) { el.innerHTML = '<p class="muted small">Isian belum bisa dimuat (butuh sinyal).</p>'; return; } }
  const rows = (S.cache[sheet] || []).filter(r => String(r.periode_id) === String(per) && String(r.kode_item) === String(kode));
  const def = SCHEMA[sheet], extra = def.cols.filter(c => !['periode_id', 'kode_item', 'skor', 'catatan'].includes(c.k) && c.t !== 'lampiran');
  if (!rows.length) { el.innerHTML = '<p class="small"><strong>Isian periode ini:</strong> <span class="muted">belum ada. Ketuk baris rubrik di bawah untuk mengisi.</span></p>'; return; }
  const ket = (r) => extra.map(c => r[c.k] !== '' && r[c.k] != null ? `${esc(c.lk || c.l)}: ${fmtCell(c, r[c.k])}` : '').filter(Boolean).join(' · ');
  // Nilai yang dipakai untuk metode ini, sama dengan mesin skor: FGD per grup, Wawancara per narasumber, Observasi per area (rata per unit, lalu TERENDAH); metode lain rata-rata.
  const unitKey = (r) => sheet === 'FGD_Skor' ? String(r.kelompok || '-') + '|' + String(r.sesi || '').trim().toLowerCase()
    : sheet === 'Wawancara' ? (String(r.responden_id || '').trim().toLowerCase() || 'b:' + r.id) : sheet === 'Observasi' ? (String(r.area || '').trim().toLowerCase().replace(/\s+/g, ' ') || 'b:' + r.id) : '_';
  const nilai = (() => {
    const g = {}; rows.forEach(r => { const x = Number(String(r.skor).replace(',', '.')); if (x >= 1 && x <= 5) (g[unitKey(r)] = g[unitKey(r)] || []).push(x); });
    const rr = Object.values(g).map(v => v.reduce((s, x) => s + x, 0) / v.length); if (!rr.length) return '';
    const min = ['FGD_Skor', 'Wawancara', 'Observasi'].includes(sheet);
    return ` · nilai dipakai ${(min ? Math.min(...rr) : rr[0]).toFixed(2).replace('.', ',')}${min ? ` (terendah dari ${rr.length} ${sheet === 'FGD_Skor' ? 'grup' : sheet === 'Wawancara' ? 'narasumber' : 'area'})` : ' (rata-rata)'}`;
  })();
  el.innerHTML = `<p class="small"><strong>Isian periode ini (${rows.length})</strong>${nilai}</p><ul class="pg-ada-list">` + rows.map(r => {
    const bisaUbah = canWrite(sheet);   // sama dengan tombol Ubah di tabel daftar
    return `<li><span class="pg-ada-skor">${r.skor === '' || r.skor == null ? '–' : esc(String(r.skor).replace('.', ','))}</span><span class="small">${ket(r) || '<span class="muted">tanpa keterangan</span>'}${r.catatan ? `<br><span class="muted">${esc(String(r.catatan).slice(0, 120))}${String(r.catatan).length > 120 ? '…' : ''}</span>` : ''}</span>${bisaUbah ? `<button type="button" class="btn ghost sm" data-pg-ubah="${esc(String(r.id))}">Ubah</button>` : ''}</li>`;
  }).join('') + '</ul>';
}

// Baris milik saya untuk periode dan item ini (satu skor per item pada sheet SKOR_LANGSUNG)
async function pgBarisSaya(sheet, per, kode) {
  if (!S.cache[sheet]) { try { S.cache[sheet] = gabungAntre(sheet, await call('list', { sheet })); } catch (e) { return null; } }
  return (S.cache[sheet] || []).find(r => String(r.periode_id) === String(per) && String(r.kode_item) === String(kode) && String(r.dibuat_oleh || '').toLowerCase() === String(S.user.email || '').toLowerCase()) || null;
}
async function pgSkorSaatIni(sheet, box) {
  const r = await pgBarisSaya(sheet, $('#pg-per').value, box.dataset.kode);
  rubrikTandai(box, r ? String(r.skor) : '');
  let lb = box.querySelector('.pg-badge');
  if (!lb) { lb = document.createElement('p'); lb.className = 'pg-badge small'; box.prepend(lb); }
  lb.innerHTML = r && r.skor !== '' && r.skor !== undefined ? `Skor tersimpan periode ini: <strong>${esc(String(r.skor).replace('.', ','))}</strong>` : '<span class="muted">Belum ada skor untuk periode ini.</span>';
}
async function pgSimpanSkor(sheet, box, per, skor) {
  const kode = box.dataset.kode;
  const ada = await pgBarisSaya(sheet, per, kode);
  const sama = ada && Number(ada.skor) === skor && ada.skor !== '';
  const row = ada ? { id: ada.id, periode_id: per, kode_item: kode, skor: sama ? '' : skor } : { id: uid(), periode_id: per, kode_item: kode, skor };
  if (!ada && sheet === 'Tinjauan_Dokumen') row.judul_dokumen = '';
  const r = await api('save', { sheet, row });
  if (!r.success) {
    if (r.net && antreBisa(sheet)) { antre(sheet, row); toast('Tersimpan di HP. Dikirim otomatis saat sinyal kembali.', 'ok'); }
    else { toast(r.message || 'Gagal menyimpan skor.', 'error'); return; }
  } else toast(sama ? 'Skor dikosongkan.' : 'Skor ' + skor + ' tersimpan.', 'ok');
  delete S.cache[sheet];
  await pgSkorSaatIni(sheet, box);
}

// ---------- Kuesioner: sinkron dari respons Google Form ----------
S.ks = {};

function ksHasilHtml(r) {
  if (!r) return '<p class="muted small">Belum pernah disinkronkan untuk periode ini.</p>';
  const kel = r.responden.kelompok || {};
  const urut = KELOMPOK.concat(Object.keys(kel).filter(k => !KELOMPOK.includes(k)));
  const chips = urut.filter(k => kel[k]).map(k => `<span class="chip">${esc(k)}: <strong>${Number(kel[k]).toLocaleString('id-ID')}</strong></span>`).join(' ');
  const fn = (n) => Number(n).toLocaleString('id-ID');
  let h = `<div class="ks-stat">
      <div><span class="ks-val">${fn(r.responden.unik)}</span><span class="muted small">responden (1 badge = 1 suara)</span></div>
      <div><span class="ks-val">${fn(r.responden.baris)}</span><span class="muted small">baris respons di Form</span></div>
      <div><span class="ks-val">${fn(r.item_ditulis)}</span><span class="muted small">item KS terhitung</span></div>
    </div>
    <p>${chips}</p>
    <p class="muted small">Disinkronkan ${esc(new Date(r.waktu).toLocaleString('id-ID'))} oleh ${esc(r.oleh)} dari sheet “${esc(r.sheet)}”.
      ${r.responden.duplikat ? `${fn(r.responden.duplikat)} jawaban ganda dari badge yang sama diganti jawaban terbaru. ` : ''}
      ${r.responden.nol_diabaikan ? `${fn(r.responden.nol_diabaikan)} jawaban bernilai 0 (tidak berlaku) tidak dihitung.` : ''}</p>`;
  if (kel['Tidak dikenal']) h += `<p class="ks-warn">${fn(kel['Tidak dikenal'])} responden punya jabatan yang tidak dikenali. Skor tetap dihitung, tetapi mereka tidak masuk kelompok mana pun.</p>`;
  if (r.responden.tanpa_badge) h += `<p class="ks-warn">${fn(r.responden.tanpa_badge)} baris tanpa nomor badge dilewati.</p>`;
  if ((r.item_kosong || []).length) h += `<p class="ks-warn">Item KS tanpa jawaban sama sekali: ${r.item_kosong.map(esc).join(', ')}.</p>`;
  if ((r.diabaikan || []).length) h += `<p class="muted small">Pertanyaan Form yang tidak dipakai: ${r.diabaikan.map(esc).join(', ')}.</p>`;
  if ((r.responden.divisi || []).length) {
    h += `<details class="pg-item"><summary>Responden per divisi / kontraktor (${r.responden.divisi.length} teratas)</summary>
      <table class="rb-table"><tbody>${r.responden.divisi.map(d => `<tr><td>${esc(d.nama)}</td><td class="num">${fn(d.n)}</td></tr>`).join('')}</tbody></table></details>`;
  }
  return h;
}

function renderKuesioner() {
  const canSync = canWrite('Kuesioner');
  const pid = S.periodeId || (S.boot.periode[0] && S.boot.periode[0].periode_id) || '';
  S.periodeId = pid;
  const html = `<div class="card ks-panel">
    <div class="card-head"><div><h3>Sinkron dari Google Form</h3>
      <p class="muted small">Skor kuesioner tiap item = rata-rata semua responden. Jawaban 0 (tidak berlaku) tidak dihitung; satu badge dihitung sekali (jawaban terbaru).</p></div></div>
    ${canSync ? `<div class="toolbar">
      <select id="ks-periode" aria-label="Periode tujuan">${periodeOptions()}</select>
      <select id="ks-sheet" aria-label="Sheet respons Form"><option value="">Memuat sheet respons…</option></select>
      <button class="btn" id="ks-sync" disabled>Perbarui dari Form</button></div>
      <div id="ks-petunjuk"></div>` : '<div id="ks-periode-ro"></div>'}
    <div id="ks-hasil" aria-live="polite"><p class="muted small">Memuat…</p></div></div>`;

  const bind = () => {
    const tampil = async () => {
      const p = canSync ? $('#ks-periode').value : S.periodeId;
      if (!p) { $('#ks-hasil').innerHTML = '<p class="muted small">Buat periode dulu di menu Periode.</p>'; return; }
      if (S.ks[p] === undefined) {
        try { S.ks[p] = await call('ksRingkasan', { periode_id: p }); } catch (e) { $('#ks-hasil').innerHTML = `<p class="ks-warn">${esc(e.message)}</p>`; return; }
      }
      if (S.view === 'Kuesioner') $('#ks-hasil').innerHTML = ksHasilHtml(S.ks[p]);
    };
    if (!canSync) { tampil(); return; }
    $('#ks-periode').addEventListener('change', (e) => { S.periodeId = e.target.value; tampil(); });
    tampil();
    call('ksSheets').then(list => {
      const sel = $('#ks-sheet'); if (!sel) return;
      if (!list.length) {
        sel.innerHTML = '<option value="">(belum ada sheet respons)</option>';
        $('#ks-petunjuk').innerHTML = '<p class="ks-warn">Belum ada sheet respons Form di spreadsheet database. Di Google Form buka tab Respons, klik “Tautkan ke Spreadsheet”, lalu pilih spreadsheet “E_SCML — Database”.</p>';
        return;
      }
      sel.innerHTML = list.map(x => `<option value="${esc(x.nama)}">${esc(x.nama)} (${Number(x.baris).toLocaleString('id-ID')} baris)</option>`).join('');
      $('#ks-sync').disabled = false;
    }).catch(e => { const sel = $('#ks-sheet'); if (sel) sel.innerHTML = `<option value="">${esc(e.message)}</option>`; });

    $('#ks-sync').addEventListener('click', async () => {
      const p = $('#ks-periode').value, sheet = $('#ks-sheet').value;
      if (!p || !sheet) { toast('Pilih periode dan sheet respons dulu.', 'error'); return; }
      if (!confirm('Skor kuesioner periode ini akan diganti dengan hasil terbaru dari Form. Entri kuesioner yang Anda isi manual tidak terhapus. Lanjutkan?')) return;
      const btn = $('#ks-sync'); btn.disabled = true; btn.textContent = 'Menghitung…';
      try {
        S.ks[p] = await call('ksSinkron', { periode_id: p, sheet });
        delete S.cache.Kuesioner;
        toast('Kuesioner diperbarui.', 'ok');
        renderKuesioner();
      } catch (e) { toast(e.message, 'error'); btn.disabled = false; btn.textContent = 'Perbarui dari Form'; }
    });
  };
  renderList('Kuesioner', { html, bind });
}


// ---------- Target Sampel (rujukan: Kepdirjen 10.K/MB.01/DJB.T/2023, Lampiran F "Metode Pengumpulan Data") ----------
// Hanya Kuesioner yang punya rumus angka di Kepdirjen. Metode lain tidak menetapkan jumlah; tidak ada angka karangan di sini.
const KETENTUAN_SAMPEL = [
  { m: 'Kuesioner (KS)', a: 'Swa-penilaian pekerja yang ditetapkan sebagai sampel responden. Jumlah sampel dihitung dengan rumus Slovin, n = N / (1 + N·e²), batas galat (e) maksimal 5%. Indikator A (Partisipasi Pekerja Tambang) direkomendasikan memakai Proportionate Stratified Random Sampling, nh = Nh × n / N. Responden dianjurkan anonim (hanya jabatan).', k: 'Ada rumus angka' },
  { m: 'Wawancara (WWC)', a: 'Wawancara terstruktur untuk data kuantitatif, dan wawancara mendalam kepada informan kunci untuk data kualitatif. Kepdirjen tidak menetapkan jumlah narasumber.', k: 'Tanpa angka. Pilih informan yang relevan dengan item' },
  { m: 'FGD', a: 'Dipimpin moderator dari Tim Penilai. Peserta adalah informan kunci yang dipilih menurut relevansi (kompetensi, pengalaman praktis, keterlibatan dalam topik). Kepdirjen tidak menetapkan jumlah peserta.', k: 'Tanpa angka. Informan kunci sesuai topik' },
  { m: 'Observasi (OBS)', a: 'Pengamatan disertai pencatatan terhadap keadaan atau perilaku objek sesuai item, bisa partisipatoris atau non-partisipatoris. Kepdirjen tidak menetapkan jumlah titik atau kejadian.', k: 'Tanpa angka. Cakup area dan kegiatan yang mewakili item' },
  { m: 'Pengujian (PJ)', a: 'Lisan dan/atau tertulis untuk menggali pengetahuan, keterampilan, sikap kerja, atau kondisi dari target sampel (pekerja tambang) sesuai item. Kepdirjen tidak menetapkan jumlah.', k: 'Tanpa angka' },
  { m: 'Tinjauan Dokumen (TD)', a: 'Meninjau tata cara baku dan rekaman bukti kerja yang relevan. Wajib menyiapkan hasil audit internal SMKP 2 tahun terakhir untuk perusahaan dengan izin aktif lebih dari 2 tahun.', k: 'Tanpa angka. Wajib: audit internal SMKP 2 tahun' },
  { m: 'Analisis (ANL)', a: 'Analisis induktif: reduksi data, penyajian data, penarikan kesimpulan atau verifikasi.', k: 'Tanpa angka' }
];
const STRATA_CONTOH = 'Manajemen Puncak, Kepala Teknik Tambang/Penanggung Jawab Operasional, Pimpinan Departemen/Manager, Superintendent, Supervisor, Foreman, Operator/Mekanik, Helper, Non-Staf';

// Rumus Slovin (dibulatkan ke bilangan terdekat, sama dengan lembar Monitoring). e dalam pecahan (0,05).
function slovin(N, e) { N = Math.floor(Number(N)); if (!(N > 0) || !(e > 0)) return 0; return Math.min(N, Math.round(N / (1 + N * e * e))); }
// Alokasi proporsional nh = Nh*n/N, dibulatkan dengan sisa terbesar agar jumlahnya tepat n.
function alokasiStrata(strata, n) {
  const N = strata.reduce((a, x) => a + x.N, 0); if (!(N > 0)) return strata.map(x => Object.assign({}, x, { n: 0 }));
  const r = strata.map(x => { const v = x.N * n / N; return Object.assign({}, x, { n: Math.floor(v), sisa: v - Math.floor(v) }); });
  let kurang = n - r.reduce((a, x) => a + x.n, 0);
  r.slice().sort((a, b) => b.sisa - a.sisa).slice(0, Math.max(0, kurang)).forEach(x => { x.n++; });
  return r;
}

const LEVEL_SAMPEL = ['Top Management', 'Middle Management', 'Pengawas', 'Specialist', 'Field Crew + Non Field Crew'];

function renderSampel() {
  const fn = (n) => Number(n).toLocaleString('id-ID');
  let simpan = {};
  try { simpan = JSON.parse(localStorage.getItem('escml_sampel3') || 'null') || JSON.parse(localStorage.getItem('escml_sampel2') || '{}'); } catch (e) { /* abaikan */ }
  const standar = () => LEVEL_SAMPEL.map(k => ({ nama: k, N: '' }));
  const rows0 = (simpan.strata && simpan.strata.length ? simpan.strata : standar());
  $('#view').innerHTML = `
    <div class="card"><div class="card-head"><div><h3>Target sampel kuesioner</h3>
      <p class="muted small">Rujukan: Kepdirjen 10.K/MB.01/DJB.T/2023, Lampiran F huruf B. Cukup isi jumlah seluruh pekerja, target sampel langsung muncul (rumus Slovin, n = N / (1 + N·e²), galat maksimal 5%).</p></div></div>
      <div class="form-grid" style="max-width:640px">
        <label><span>Jumlah seluruh pekerja (N)</span><input id="sp-Ntot" type="number" min="0" step="1" inputmode="numeric" value="${esc(simpan.Ntot || '')}" placeholder="mis. 7609"></label>
        <label><span>Batas galat (e), persen. Maksimal 5</span><input id="sp-e" type="number" min="1" max="5" step="0.5" value="${esc(simpan.e || 5)}"></label>
      </div>
      <div class="sp-hasil" aria-live="polite"><span class="muted">Target sampel</span><strong id="sp-big">–</strong><span class="muted" id="sp-ket"></span></div>
      <details class="pg-item" id="sp-rinci" ${simpan.buka ? 'open' : ''}><summary>Rincian per level jabatan (opsional)</summary>
        <p class="muted small">Isi populasi tiap level bila ingin target per level dan ingin membandingkan dengan responden Form. Bila terisi, jumlah di sini menggantikan isian di atas. Tombol ✕ menghapus level yang tidak diperlukan.</p>
        <div class="form-grid" style="max-width:640px"><label><span>Cara menghitung target</span><select id="sp-mode">
          <option value="level">Slovin per level, lalu dijumlah (pola lembar Monitoring)</option>
          <option value="prop">Slovin total, dibagi proporsional (nh = Nh × n / N)</option></select></label></div>
        <div class="table-wrap"><table class="rb-table sp-tab"><thead><tr><th>Level</th><th class="num">Populasi</th><th class="num">Target sampel</th><th class="num sp-r">Responden</th><th class="num sp-r">Capaian</th><th></th></tr></thead>
          <tbody id="sp-body"></tbody>
          <tfoot><tr><th>Total</th><th class="num" id="sp-N">0</th><th class="num" id="sp-n">0</th><th class="num sp-r" id="sp-rt"></th><th class="num sp-r" id="sp-pt"></th><th></th></tr></tfoot></table></div>
        <div class="toolbar"><button class="btn secondary" id="sp-add">+ Tambah level</button><button class="btn ghost" id="sp-reset">Pulihkan level standar</button></div>
        <div class="toolbar"><select id="sp-periode" aria-label="Periode pembanding">${periodeOptions()}</select>
          <button class="btn secondary" id="sp-bandingkan">Bandingkan dengan responden Form</button></div>
        <p class="muted small">Level standar: ${esc(LEVEL_SAMPEL.join(', '))}. Agar bisa dibandingkan dengan responden Form, nama level harus sama dengan salah satu level standar. Capaian di atas 100% berarti responden melebihi target.</p>
        <div id="sp-divisi"></div></details>
      <p class="muted small" id="sp-info"></p>
      <p class="muted small">Kepdirjen memberi contoh strata: ${esc(STRATA_CONTOH)}.</p>
    </div>

    <div class="card" id="us-card"><div class="card-head"><div><h3>Usulan target metode lain</h3>
      <p class="muted small"><strong>Bukan ketentuan Kepdirjen.</strong> Kepdirjen tidak menetapkan angka untuk metode selain kuesioner. Angka di bawah adalah usulan praktik dari riset kualitatif dan sampling audit, agar tim penilai punya gambaran yang konsisten antar periode. Tim penilai tetap boleh menyesuaikan.</p></div></div>
      <div class="form-grid us-grid">
        ${KEL_USUL.map(k => `<label><span>Populasi ${esc(k)}</span><input class="us-in" data-k="pop.${esc(k)}" type="number" min="0" step="1" inputmode="numeric"></label>`).join('')}
        <label><span>Jumlah area / lokasi kerja</span><input class="us-in" data-k="area" type="number" min="0" step="1" inputmode="numeric"></label>
        <label><span>Jumlah kontraktor</span><input class="us-in" data-k="kontraktor" type="number" min="0" step="1" inputmode="numeric"></label>
        <label><span>Rekaman per jenis dokumen (2 tahun)</span><input class="us-in" data-k="rekaman" type="number" min="0" step="1" inputmode="numeric" placeholder="mis. 24 laporan bulanan"></label>
      </div>
      <div class="toolbar"><button type="button" class="btn ghost" id="us-ambil">Ambil populasi dari rincian level di atas</button></div>
      <div id="us-hasil" aria-live="polite"></div>
      <details class="pg-item"><summary>Dasar angka dan catatan</summary><ul class="small us-ref">
        <li><strong>Wawancara:</strong> Guest, Bunce &amp; Johnson (2006), <em>Field Methods</em> 18(1): sekitar 70% tema muncul pada 6 wawancara pertama dan 92% pada 12, untuk kelompok yang sejenis.</li>
        <li><strong>FGD:</strong> Guest, Namey &amp; McKenna (2016/2017), <em>Field Methods</em> 29(1): 2–3 grup menangkap sekitar 80% tema, 3–6 grup sekitar 90%. Isi 6–10 orang per grup adalah praktik umum FGD (Krueger &amp; Casey). Satu grup sebaiknya satu kelompok jabatan.</li>
        <li><strong>Observasi:</strong> akar kuadrat jumlah lokasi, dipinjam dari sampling sertifikasi multi-lokasi (panduan IAF), ditambah area berisiko tinggi yang dipilih atas pertimbangan (sampling berbasis risiko, ISO 19011).</li>
        <li><strong>Tinjauan dokumen:</strong> analogi sampling audit (akar kuadrat, minimal 3) atas rekaman 2 tahun terakhir, sejalan dengan kewajiban audit internal SMKP 2 tahun. Dasar paling lemah; anggap panduan kasar.</li>
        <li><strong>Penting:</strong> nilai FGD, Wawancara, dan Observasi diambil dari grup, narasumber, atau area terendah, jadi jumlah grup, narasumber, dan area sebaiknya tetap dari periode ke periode. Bila satu kelompok tersebar di unit atau kontraktor yang sangat berbeda, tambahkan orang dari unit yang belum terwakili.</li>
      </ul></details>
    </div>
    <div class="card"><div class="card-head"><div><h3>Ketentuan sampel per metode</h3>
      <p class="muted small">Isi ringkas Kepdirjen. Hanya Kuesioner yang punya rumus jumlah. Metode lain tidak menetapkan angka; lihat kartu Usulan target metode lain untuk gambaran praktik.</p></div></div>
      <table class="rb-table"><thead><tr><th>Metode</th><th>Ketentuan menurut Kepdirjen</th><th>Target</th></tr></thead>
      <tbody>${KETENTUAN_SAMPEL.map(x => `<tr><td><strong>${esc(x.m)}</strong></td><td>${esc(x.a)}</td><td>${esc(x.k)}</td></tr>`).join('')}</tbody></table></div>`;
  $('#sp-mode').value = simpan.mode || 'level';
  let real = null;
  const baris = () => Array.from(document.querySelectorAll('#sp-body tr')).filter(tr => tr.querySelector('.sp-nama')).map(tr => ({ nama: tr.querySelector('.sp-nama').value.trim(), N: Math.max(0, Math.floor(Number(tr.querySelector('.sp-N').value) || 0)) }));
  const gambar = (rows) => {
    $('#sp-body').innerHTML = rows.map((r, i) => `<tr><td><input class="sp-nama" value="${esc(r.nama)}" aria-label="Nama level"></td>
      <td class="num"><input class="sp-N" type="number" min="0" step="1" value="${esc(r.N)}" aria-label="Populasi level" style="width:7rem"></td>
      <td class="num sp-nh">0</td><td class="num sp-r sp-real"></td><td class="num sp-r sp-pct"></td>
      <td><button type="button" class="btn ghost danger sm sp-del" data-i="${i}" aria-label="Hapus level ${esc(r.nama)}">✕</button></td></tr>`).join('')
      || '<tr><td colspan="6" class="empty">Tidak ada level. Tambah level, atau pulihkan level standar.</td></tr>';
    document.querySelectorAll('#sp-body input').forEach(i => i.addEventListener('input', hitung));
    document.querySelectorAll('.sp-del').forEach(b => b.addEventListener('click', () => { const r = baris(); r.splice(Number(b.dataset.i), 1); gambar(r); hitung(); }));
  };
  const hitung = () => {
    const rows = baris(), sumN = rows.reduce((a, x) => a + x.N, 0), mode = $('#sp-mode').value, rinci = sumN > 0;
    const Ntot = Math.max(0, Math.floor(Number($('#sp-Ntot').value) || 0));
    const N = rinci ? sumN : Ntot;
    let e = Number($('#sp-e').value) / 100; if (!(e > 0)) e = 0.05;
    const batas = e > 0.05; if (batas) e = 0.05;
    let target = rows.map(() => 0), total;
    if (rinci && mode === 'level') { target = rows.map(x => slovin(x.N, e)); total = target.reduce((a, x) => a + x, 0); }
    else { total = slovin(N, e); if (rinci) target = alokasiStrata(rows, total).map(x => x.n); }
    $('#sp-Ntot').disabled = rinci;
    document.querySelectorAll('#sp-body tr').forEach((tr, i) => {
      const nh = tr.querySelector('.sp-nh'); if (!nh) return;
      nh.textContent = fn(target[i] || 0);
      const v = real ? Number(real[rows[i].nama] || 0) + (rows[i].nama === LEVEL_SAMPEL[4] ? Number(real['Non Pengawas'] || 0) : 0) : null, c = tr.querySelector('.sp-real'), pc = tr.querySelector('.sp-pct');
      c.textContent = v === null ? '' : fn(v);
      pc.textContent = v === null || !target[i] ? '' : Math.round(v / target[i] * 1000) / 10 + '% ' + (v >= target[i] ? '✓' : '');
    });
    $('#sp-N').textContent = fn(sumN); $('#sp-n').textContent = fn(rinci ? total : 0);
    $('#sp-rt').textContent = real ? fn(real.__unik) : '';
    $('#sp-pt').textContent = real && total ? Math.round(real.__unik / total * 1000) / 10 + '%' : '';
    document.querySelectorAll('.sp-r').forEach(el => { el.style.display = real ? '' : 'none'; });
    $('#sp-big').textContent = N > 0 ? fn(total) : '–';
    $('#sp-ket').textContent = N > 0 ? `responden dari ${fn(N)} pekerja (galat ${Math.round(e * 1000) / 10}%)` + (real && total ? `. Responden Form: ${fn(real.__unik)} (${Math.round(real.__unik / total * 1000) / 10}%)` : '') : 'Isi jumlah pekerja di atas.';
    $('#sp-info').textContent = (batas ? 'Batas galat dibatasi 5% sesuai Kepdirjen. ' : '') + (rinci ? `Memakai rincian level (${mode === 'level' ? 'Slovin per level, dijumlah' : 'Slovin total, proporsional'}).` : '');
    try { localStorage.setItem('escml_sampel3', JSON.stringify({ e: $('#sp-e').value, mode, Ntot: $('#sp-Ntot').value, strata: rows, buka: $('#sp-rinci').open })); } catch (x) { /* abaikan */ }
  };
  gambar(rows0);
  $('#sp-Ntot').addEventListener('input', hitung); $('#sp-e').addEventListener('input', hitung); $('#sp-mode').addEventListener('change', hitung);
  $('#sp-rinci').addEventListener('toggle', hitung);
  $('#sp-add').addEventListener('click', () => { const r = baris(); r.push({ nama: '', N: '' }); gambar(r); hitung(); const n = document.querySelectorAll('.sp-nama'); n[n.length - 1].focus(); });
  $('#sp-reset').addEventListener('click', () => { gambar(standar()); hitung(); });
  $('#sp-bandingkan').addEventListener('click', async () => {
    const p = $('#sp-periode').value; if (!p) { toast('Pilih periode dulu.', 'error'); return; }
    try {
      const r = await call('ksRingkasan', { periode_id: p });
      if (!r) { toast('Periode ini belum disinkronkan dari Form.', 'error'); return; }
      if (!r.responden.level) { toast('Sinkron ulang dari Form di menu Kuesioner dulu (versi backend baru mencatat level jabatan).', 'error'); return; }
      real = Object.assign({}, r.responden.level, { __unik: r.responden.unik });
      const realDivisi = r.responden.divisi || [];
      $('#sp-divisi').innerHTML = realDivisi.length ? `<details class="pg-item" open><summary>Responden aktual per divisi / kontraktor (${realDivisi.length} teratas)</summary>
        <table class="rb-table"><thead><tr><th>Divisi / kontraktor</th><th class="num">Responden</th></tr></thead><tbody>${realDivisi.map(d => `<tr><td>${esc(d.nama)}</td><td class="num">${fn(d.n)}</td></tr>`).join('')}</tbody></table></details>` : '';
      hitung();
    } catch (e) { toast(e.message, 'error'); }
  });
  hitung();

  // Usulan target metode lain
  let us = {}; try { us = JSON.parse(localStorage.getItem('escml_sampel_lain') || '{}') || {}; } catch (e) { us = {}; }
  const usGet = (k) => k.indexOf('pop.') === 0 ? ((us.pop || {})[k.slice(4)]) : us[k];
  document.querySelectorAll('.us-in').forEach(i => { const v = usGet(i.dataset.k); if (v !== undefined && v !== '') i.value = v; });
  const usHitung = () => {
    us = { pop: {} };
    document.querySelectorAll('.us-in').forEach(i => { const k = i.dataset.k; if (k.indexOf('pop.') === 0) us.pop[k.slice(4)] = i.value; else us[k] = i.value; });
    try { localStorage.setItem('escml_sampel_lain', JSON.stringify(us)); } catch (x) { /* abaikan */ }
    const r = usulanSampel(us), d = (v) => v ? fn(v) : '–';
    const wTxt = (w, N) => !N ? '–' : w.semua ? `${fn(N)} (semua)` : `${fn(w.min)}–${fn(w.cukup)}`;
    const fTxt = (f, N) => !N ? '–' : (f.gMin === f.gMax ? fn(f.gMin) : `${fn(f.gMin)}–${fn(f.gMax)}`) + ' grup × ' + f.peserta + ' orang';
    $('#us-hasil').innerHTML = `<div class="table-wrap"><table class="rb-table"><thead><tr><th>Kelompok</th><th class="num">Populasi</th><th>Wawancara (orang)</th><th>FGD</th></tr></thead><tbody>
      ${KEL_USUL.map(k => { const x = r.kel[k]; return `<tr><td>${esc(k)}</td><td class="num">${d(x.N)}</td><td>${wTxt(x.wawancara, x.N)}</td><td>${fTxt(x.fgd, x.N)}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="table-wrap"><table class="rb-table"><thead><tr><th>Metode</th><th>Usulan</th></tr></thead><tbody>
      <tr><td>Wawancara</td><td>Per kelompok sasaran item: minimal 6, memadai 12 orang; bila kurang dari 6, semua. Pakai filter kelompok di form Wawancara.</td></tr>
      <tr><td>Observasi</td><td>${r.observasi.area ? fn(r.observasi.area) + ' area' : 'Isi jumlah area'} + semua area berisiko tinggi${r.observasi.kontraktor ? '; ' + fn(r.observasi.kontraktor) + ' kontraktor' : ''}; minimal 2 shift (siang dan malam).</td></tr>
      <tr><td>Tinjauan Dokumen</td><td>${r.dokumen.per_jenis ? fn(r.dokumen.per_jenis) + ' rekaman per jenis dokumen' : 'Isi jumlah rekaman per jenis'}, dari 2 tahun terakhir; ditambah hasil audit internal SMKP 2 tahun (wajib).</td></tr>
      <tr><td>Pengujian</td><td>Tertulis: ${r.pengujian.tertulis ? fn(r.pengujian.tertulis) + ' orang (Slovin 5% dari total populasi di atas)' : 'Slovin 5% dari total populasi'}. Lisan: seperti wawancara.</td></tr>
      <tr><td>Analisis</td><td>Tanpa sampel sendiri; memakai data metode lain.</td></tr></tbody></table></div>`;
  };
  document.querySelectorAll('.us-in').forEach(i => i.addEventListener('input', usHitung));
  $('#us-ambil').addEventListener('click', () => {
    const rows = baris(), get = (nm) => { const x = rows.find(r => r.nama === nm); return x ? x.N : 0; };
    if (!rows.some(r => r.N > 0)) { toast('Isi dulu populasi di rincian per level jabatan.', 'error'); return; }
    const isi = { Top: get(LEVEL_SAMPEL[0]), Middle: get(LEVEL_SAMPEL[1]), Pengawas: get(LEVEL_SAMPEL[2]), 'Non Pengawas': get(LEVEL_SAMPEL[3]) + get(LEVEL_SAMPEL[4]) };
    document.querySelectorAll('.us-in').forEach(i => { const k = i.dataset.k; if (k.indexOf('pop.') === 0) i.value = isi[k.slice(4)] || ''; });
    usHitung(); toast('Populasi diambil. Specialist dan Field Crew digabung ke Non Pengawas.');
  });
  usHitung();
}


// ---------- Usulan target metode selain kuesioner (BUKAN ketentuan Kepdirjen) ----------
// Rujukan: Guest dkk. 2006 (wawancara: ~70% tema pada 6, 92% pada 12); Guest, Namey & McKenna 2016 (FGD: 2-3 grup ~80% tema,
// 3-6 grup ~90%); praktik FGD 6-10 peserta/grup; sampling multi-lokasi IAF (akar kuadrat); sampling berbasis risiko ISO 19011.
const KEL_USUL = ['Top', 'Middle', 'Pengawas', 'Non Pengawas'];
function usulanSampel(p) {
  const n0 = (v) => Math.max(0, Math.floor(Number(v) || 0));
  const akar = (v) => { v = n0(v); return v ? Math.ceil(Math.sqrt(v)) : 0; };
  const kel = {};
  KEL_USUL.forEach(k => {
    const N = n0(p.pop && p.pop[k]);
    const w = { min: Math.min(6, N), cukup: Math.min(12, N), semua: N > 0 && N <= 6 };
    let gMin = 0, gMax = 0;
    if (N > 0) { const kap = Math.max(1, Math.floor(N / 6)); gMin = Math.min(3, kap); gMax = Math.max(gMin, Math.min(6, kap)); }
    kel[k] = { N, wawancara: w, fgd: { gMin, gMax, peserta: N > 0 && N < 6 ? N + ' (semua)' : '6–10' } };
  });
  const Ntot = KEL_USUL.reduce((s, k) => s + kel[k].N, 0);
  const R = n0(p.rekaman);
  return {
    kel, Ntot,
    observasi: { area: akar(p.area), kontraktor: akar(p.kontraktor), shift: 2 },
    dokumen: { per_jenis: R ? Math.min(R, Math.max(3, akar(R))) : 0, tahun: 2 },
    pengujian: { tertulis: slovin(Ntot, 0.05) }
  };
}

// ---------- Pengaturan ----------
const CONFIG_FIELDS = [
  ['app_name', 'Nama aplikasi'], ['org_name', 'Nama perusahaan'], ['org_singkat', 'Singkatan perusahaan (dipakai di kalimat laporan, mis. "ABC")'], ['site_name', 'Nama site'],
  ['alamat', 'Alamat kantor'], ['logo_url', 'Link logo (PNG transparan/SVG, tinggi maks 200 px)'],
  ['ttd1_nama', 'Penanda tangan 1 (Dibuat): nama'], ['ttd1_jabatan', 'Penanda tangan 1: jabatan'],
  ['ttd2_nama', 'Penanda tangan 2 (Diketahui): nama'], ['ttd2_jabatan', 'Penanda tangan 2: jabatan'],
  ['ttd3_nama', 'Penanda tangan 3 (Disetujui): nama'], ['ttd3_jabatan', 'Penanda tangan 3: jabatan'],
  ['hc_pembuat', 'Hak cipta: nama pembuat (kosong = Husni Syahuri)'], ['hc_tahun', 'Hak cipta: tahun'], ['hc_kontak', 'Hak cipta: email kontak']
];

function renderPengaturan() {
  const cfg = S.boot.config || {};
  $('#view').innerHTML = `
    <form id="cfg-form" class="card form-grid" style="max-width:720px">
      <p class="muted small">Identitas ini dipakai di header aplikasi dan di sampul PDF laporan. Kosongkan untuk memakai nilai bawaan.</p>
      ${CONFIG_FIELDS.map(([k, l]) => k === 'logo_url' ? `<div class="logo-set"><span class="logo-lbl">Logo perusahaan</span>
        <div class="logo-row"><div class="logo-prev" id="logo-prev">${cfg.logo_url ? `<img src="${esc(cfg.logo_url)}" alt="Logo">` : '<span class="muted small">Belum ada logo</span>'}</div>
        <div class="logo-acts"><label class="btn secondary logo-up">Unggah logo<input type="file" id="logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label>
        <button type="button" class="btn ghost" id="logo-hapus"${cfg.logo_url ? '' : ' hidden'}>Hapus logo</button></div></div>
        <input type="hidden" name="logo_url" id="logo-val" value="${esc(cfg.logo_url || '')}">
        <p class="muted small">PNG transparan / JPG / SVG. Gambar otomatis diperkecil (tinggi maks 200 px) dan disimpan di pengaturan, tanpa perlu link atau Drive. Klik <strong>Simpan pengaturan</strong> setelah mengunggah.
        <a href="#" id="logo-link-tog">Pakai link gambar</a></p>
        <label id="logo-link-box" hidden><span>Link logo (https://…)</span><input id="logo-link" value="${esc(/^data:/.test(cfg.logo_url || '') ? '' : (cfg.logo_url || ''))}" placeholder="https://…"></label></div>`
        : `<label><span>${esc(l)}</span><input name="${k}" value="${esc(cfg[k] || '')}"></label>`).join('')}
      <div class="form-actions"><button class="btn" type="submit">Simpan pengaturan</button></div>
    </form>`;
  logoPasang();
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

// Logo diunggah: diperkecil di browser lalu disimpan sebagai data URL di AppConfig (sel Sheets maks 50.000 karakter).
const LOGO_MAKS = 45000;
function logoTampil(v) {
  $('#logo-val').value = v;
  $('#logo-prev').innerHTML = v ? `<img src="${esc(v)}" alt="Logo">` : '<span class="muted small">Belum ada logo</span>';
  $('#logo-hapus').hidden = !v;
}
function logoGambar(src) { return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('Gambar tidak bisa dibaca.')); im.src = src; }); }
async function logoKecilkan(file) {
  const asli = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('Berkas tidak bisa dibaca.')); r.readAsDataURL(file); });
  if (file.type === 'image/svg+xml' && asli.length <= LOGO_MAKS) return asli;
  const im = await logoGambar(asli);
  for (let h = 200; h >= 60; h -= 20) {
    let w = Math.round(im.naturalWidth * h / im.naturalHeight); let hh = h;
    if (im.naturalHeight < h) { w = im.naturalWidth; hh = im.naturalHeight; }
    if (w > 600) { hh = Math.round(hh * 600 / w); w = 600; }
    const c = document.createElement('canvas'); c.width = w; c.height = hh; c.getContext('2d').drawImage(im, 0, 0, w, hh);
    const kandidat = [c.toDataURL('image/png'), c.toDataURL('image/webp', 0.92), c.toDataURL('image/webp', 0.8)].filter(d => /^data:image\/(png|webp)/.test(d));
    const pas = kandidat.sort((a, b) => a.length - b.length)[0];
    if (pas && pas.length <= LOGO_MAKS) return pas;
  }
  throw new Error('Logo terlalu rumit untuk disimpan. Coba gambar yang lebih sederhana atau pakai link gambar.');
}
function logoPasang() {
  $('#logo-file').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!/^image\//.test(f.type)) { toast('Pilih berkas gambar (PNG, JPG, SVG).', 'error'); return; }
    try { logoTampil(await logoKecilkan(f)); toast('Logo siap. Klik Simpan pengaturan.', 'ok'); } catch (err) { toast(err.message, 'error'); }
  });
  $('#logo-hapus').addEventListener('click', () => { logoTampil(''); if ($('#logo-link')) $('#logo-link').value = ''; toast('Logo dihapus. Klik Simpan pengaturan.'); });
  $('#logo-link-tog').addEventListener('click', (e) => { e.preventDefault(); $('#logo-link-box').hidden = !$('#logo-link-box').hidden; });
  $('#logo-link').addEventListener('input', (e) => { const v = e.target.value.trim(); if (!v || /^https:\/\//.test(v)) logoTampil(v); });
}

// ---------- Event global ----------
function bindGlobal() {
  $('#btn-logout').addEventListener('click', () => logout(false));
  $('#btn-theme').addEventListener('click', cycleTheme);
  $('#btn-tentang').addEventListener('click', bukaTentang);
  $('#btn-menu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  offlineBind();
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

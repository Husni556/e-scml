'use strict';
/* ============================================================
   E_SCML — offline.js
   Sesi tersimpan, antrean kirim saat sinyal pulih, data cadangan di HP,
   tombol "Siapkan offline" dan "Pasang". Dipakai app.js dan catatan.js.
   ============================================================ */

// ---------- Penyimpanan lokal aman (tidak melempar galat) ----------
function lsBaca(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function lsTulis(k, v) {
  try {
    const t = JSON.stringify(v);
    if (t.length > 1500000) return false;          // jangan menghabiskan jatah penyimpanan HP
    localStorage.setItem(k, t); return true;
  } catch (e) { return false; }
}
function lsHapus(k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
function uid() {
  try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* lanjut */ }
  return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// ---------- Sesi 12 jam dan salinan data awal ----------
const SESI_KEY = 'escml_sesi', SNAP_KEY = 'escml_snap';
function sesiBaca() { const s = lsBaca(SESI_KEY); return s && s.sesi && s.exp > Date.now() ? s : null; }
function sesiTulis(s) { lsTulis(SESI_KEY, s); }
function sesiHapus() { lsHapus(SESI_KEY); }
function snapBaca() {
  const s = lsBaca(SNAP_KEY), se = lsBaca(SESI_KEY);
  return s && s.boot && s.boot.user && se && s.boot.user.email === se.email ? s : null;
}
function snapTulis(boot) { lsTulis(SNAP_KEY, { boot, t: Date.now() }); }
function snapHapus() {
  lsHapus(SNAP_KEY); lsHapus('escml_offready');
  Object.keys(localStorage).forEach(k => { if (/^escml_(ls_|cat_)/.test(k)) lsHapus(k); });
}

// ---------- Antrean kirim ----------
// Hanya form pengisian lapangan yang boleh masuk antrean (bukan master data atau periode).
const ANTRE_SHEET = ['Wawancara', 'Observasi', 'FGD_Skor', 'Tinjauan_Dokumen', 'Pengujian', 'Analisis', 'Catatan'];
const antreBisa = (sheet) => ANTRE_SHEET.includes(sheet);
const OQ = { items: [], busy: false, timer: null };
const OQ_KEY = 'escml_q', OQ_GAGAL = 'escml_q_gagal';

function oqMuat() { const v = lsBaca(OQ_KEY); OQ.items = Array.isArray(v) ? v : []; }
function oqSimpan() {
  if (!lsTulis(OQ_KEY, OQ.items)) { try { toast('Penyimpanan HP penuh. Kirim data saat ada sinyal.', 'error'); } catch (e) { /* abaikan */ } }
}
const oqSaya = () => OQ.items.filter(i => S.user && i.email === S.user.email);

/** Simpan perubahan ke antrean. Perubahan berulang pada baris yang sama digabung jadi satu. */
function antre(sheet, row) {
  const email = S.user ? S.user.email : '';
  const pk = SCHEMA[sheet] ? SCHEMA[sheet].pk : 'id';
  const ada = OQ.items.find(i => i.sheet === sheet && i.email === email && row[pk] && i.row[pk] === row[pk]);
  if (ada) Object.assign(ada.row, row); else OQ.items.push({ sheet, row: Object.assign({}, row), email, ts: Date.now() });
  oqSimpan(); tampilSync(); jadwalKirim(700);
  // tampil langsung di daftar yang sedang dibuka
  if (S.cache[sheet]) S.cache[sheet] = gabungAntre(sheet, S.cache[sheet].filter(r => !r.__pend));
  if (sheet === 'Catatan' && typeof ctSegarkan === 'function') ctSegarkan();
}

/** Tempelkan baris yang belum terkirim ke hasil baca server, supaya tidak "hilang" sementara. */
function gabungAntre(sheet, rows) {
  const pk = SCHEMA[sheet] ? SCHEMA[sheet].pk : 'id';
  const out = rows.map(r => Object.assign({}, r)); delete out.__pend;
  oqSaya().filter(i => i.sheet === sheet).forEach(i => {
    const idx = out.findIndex(r => String(r[pk]) === String(i.row[pk]));
    if (idx > -1) out[idx] = Object.assign(out[idx], i.row, { __pend: true });
    else out.push(Object.assign({ dibuat_oleh: S.user.email, nama_pembuat: S.user.nama || S.user.email, dibuat_pada: new Date(i.ts).toISOString() }, i.row, { __pend: true }));
  });
  return out;
}

function jadwalKirim(ms) { clearTimeout(OQ.timer); OQ.timer = setTimeout(oqKirim, ms); }

async function oqKirim() {
  if (OQ.busy || !S.user || (!S.sesi && !S.idToken)) return;
  const punya = oqSaya();
  if (!punya.length) { tampilSync(); return; }
  if (navigator.onLine === false) { tampilSync(); return; }
  OQ.busy = true; tampilSync('kirim');
  const batch = punya.slice(0, 40);
  const r = await api('saveBatch', { items: batch.map(i => ({ sheet: i.sheet, row: i.row })) });
  OQ.busy = false;
  if (!r.success) {
    tampilSync();
    if (r.net) { jadwalKirim(10000); return; }          // sinyal belum pulih: coba lagi
    if (/tidak dikenal/i.test(r.message || '')) { toast('Server belum diperbarui ke versi terbaru. Perubahan tetap aman di HP.', 'error'); return; }
    return;                                              // sesi habis dll.: antrean tetap, kirim setelah masuk lagi
  }
  const gagal = [];
  batch.forEach((it, i) => {
    const h = r.data.hasil[i] || { ok: false, pesan: 'Tidak ada jawaban server.' };
    OQ.items = OQ.items.filter(x => x !== it);
    if (!h.ok) gagal.push({ sheet: it.sheet, row: it.row, pesan: h.pesan, ts: Date.now() });
  });
  oqSimpan();
  if (gagal.length) {
    const lama = lsBaca(OQ_GAGAL) || [];
    lsTulis(OQ_GAGAL, lama.concat(gagal).slice(-50));
    toast(`${gagal.length} perubahan ditolak server: ${gagal[0].pesan}`, 'error');
  }
  const sheets = Array.from(new Set(batch.map(b => b.sheet)));
  sheets.forEach(sh => { delete S.cache[sh]; });
  if (SCHEMA[S.view] && sheets.includes(S.view)) renderList(S.view);
  if (sheets.includes('Catatan') && typeof ctSegarkan === 'function') ctSegarkan(true);
  tampilSync();
  if (oqSaya().length) jadwalKirim(300);
  else if (!gagal.length) toast('Perubahan di HP sudah terkirim.', 'ok');
}

// ---------- Label sinkron di bilah atas ----------
function tampilSync(paksa) {
  const el = $('#sync'), t = $('#syncT'); if (!el || !t) return;
  const n = oqSaya().length, off = navigator.onLine === false || S.offline;
  const st = paksa === 'kirim' ? 'kirim' : off ? 'offline' : n ? 'tunggu' : 'ok';
  el.className = 'sync ' + st;
  const kecil = window.innerWidth <= 700;
  t.textContent = st === 'kirim' ? 'Mengirim…'
    : st === 'offline' ? 'Offline' + (n ? ' · ' + n : '')
    : st === 'tunggu' ? n + (kecil ? ' menunggu' : ' menunggu kirim')
    : (kecil ? 'Tersimpan' : 'Tersimpan otomatis');
  el.title = st === 'offline' ? 'Tidak ada sinyal. Data disimpan di HP dan dikirim saat sinyal kembali.' : '';
}

// ---------- Mulai (dipanggil setelah masuk) ----------
function offlineMulai() {
  oqMuat();
  const bc = $('#btn-catatan'); if (bc) bc.hidden = !(S.user && canWrite('Catatan'));
  const bo = $('#btn-offline'); if (bo) bo.hidden = false;
  tampilSync(); paintOffBtn();
  if (!S.offline) oqKirim();
}

let _installEv = null;
function offlineBind() {
  window.addEventListener('online', () => {
    if (S.offline && S.sesi) refreshBoot().then(() => { S.offline = false; tampilSync(); }).catch(() => { });
    oqKirim(); tampilSync();
  });
  window.addEventListener('offline', () => { tampilSync(); toast('Tidak ada sinyal. Data disimpan di HP dan dikirim otomatis saat sinyal kembali.'); });
  setInterval(() => { if (S.user && navigator.onLine !== false && document.visibilityState === 'visible' && oqSaya().length) oqKirim(); }, 20000);
  window.addEventListener('resize', () => tampilSync());

  const bo = $('#btn-offline'); if (bo) bo.addEventListener('click', siapkanOffline);
  const bc = $('#btn-catatan'); if (bc) bc.addEventListener('click', () => catatanModal());
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => { }));
  }
  const btn = $('#btn-install');
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); _installEv = e; if (btn) btn.hidden = false; });
  window.addEventListener('appinstalled', () => { if (btn) btn.hidden = true; toast('Aplikasi terpasang di layar utama.', 'ok'); });
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone;
  if (btn) {
    if (ios) btn.hidden = false;
    btn.addEventListener('click', async () => {
      if (_installEv) { _installEv.prompt(); await _installEv.userChoice.catch(() => { }); _installEv = null; btn.hidden = true; }
      else infoModal('Pasang di HP', '<p>iPhone/iPad (Safari): ketuk <b>Bagikan</b>, lalu <b>Tambah ke Layar Utama</b>.</p><p class="muted small">Android (Chrome): menu ⋮, lalu <b>Instal aplikasi</b>.</p>');
    });
  }
}

// ---------- Jendela info sederhana (memakai #modal yang sudah ada) ----------
function infoModal(judul, html) {
  $('#modal-title').textContent = judul;
  const f = $('#modal-form');
  f.innerHTML = html + '<div class="form-actions"><button type="button" class="btn" id="im-ok">Mengerti</button></div>';
  f.onsubmit = (e) => e.preventDefault();
  $('#modal').hidden = false;
  $('#modal-close').onclick = closeForm;
  $('#im-ok').addEventListener('click', closeForm);
}

// ---------- Tombol "Siapkan offline" ----------
function paintOffBtn(st) {
  const b = $('#btn-offline'); if (!b) return;
  const r = lsBaca('escml_offready');
  const hh = r && r.ts ? new Date(r.ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':') : '';
  const usang = r && r.ts && Date.now() - r.ts > 12 * 3600e3;
  st = st || (!r ? 'idle' : !r.ok ? 'warn' : usang ? 'stale' : 'ok');
  const M = { idle: ['Siapkan offline', ''], busy: ['Menyiapkan…', ''], ok: ['Siap offline' + (hh ? ' · ' + hh : ''), 'ok'],
    stale: ['Perbarui offline' + (hh ? ' · ' + hh : ''), 'warn'], warn: ['Belum siap offline', 'warn'] }[st];
  b.disabled = st === 'busy';
  b.className = 'btn ghost sm off-btn ' + M[1];
  b.querySelector('.lbl').textContent = M[0];
}

async function siapkanOffline() {
  if (navigator.onLine === false) { toast('Perlu sinyal untuk menyiapkan data offline.', 'error'); return; }
  paintOffBtn('busy');
  const rinci = [];
  try {
    await oqKirim();
    await refreshBoot(); snapTulis(S.boot);
    const snapOk = !!lsBaca(SNAP_KEY);
    // daftar isian lapangan yang boleh ditulis pengguna ini, supaya tetap terbaca tanpa sinyal
    const sheets = ANTRE_SHEET.filter(sh => canWrite(sh) && sh !== 'Catatan');
    let nBaris = 0;
    for (const sh of sheets) {
      try { const rows = await call('list', { sheet: sh }); if (lsTulis('escml_ls_' + sh, rows)) nBaris += rows.length; } catch (e) { /* lanjut */ }
    }
    let nCat = 0;
    if (canWrite('Catatan')) { try { const c = await ctMuat(S.periodeId, true); nCat = c.length; } catch (e) { /* lanjut */ } }
    await loadPanduan();
    let persist = null; try { if (navigator.storage && navigator.storage.persist) persist = await navigator.storage.persist(); } catch (e) { /* abaikan */ }
    let sw = false; try { sw = !!(navigator.serviceWorker && await navigator.serviceWorker.getRegistration()); } catch (e) { /* abaikan */ }
    const sesiOk = !!sesiBaca(), ok = snapOk && sw && sesiOk;
    const info = `${S.boot.item.length} item, ${nBaris} isian, ${nCat} catatan`;
    lsTulis('escml_offready', { ts: Date.now(), ok, info: ok ? info : (sw ? 'data belum tersimpan' : 'aplikasi belum tersimpan, buka ulang dengan sinyal') });
    paintOffBtn();
    const baris = (v, t) => `<div class="off-row"><span class="off-ic ${v ? 'ok' : 'no'}">${v ? '✓' : '!'}</span><div>${t}</div></div>`;
    rinci.push(
      baris(snapOk, 'Data master dan isian tersimpan di HP<br><span class="muted small">' + esc(info) + '</span>'),
      baris(sw, 'Aplikasi tersimpan (bisa dibuka tanpa sinyal)' + (sw ? '' : '<br><span class="muted small">Buka ulang aplikasi dengan sinyal sekali lagi.</span>')),
      baris(sesiOk, 'Sesi masuk 12 jam tersimpan' + (sesiOk ? '' : '<br><span class="muted small">Server belum diperbarui. Perbarui Kode.gs di Apps Script.</span>')),
      baris(persist === true, 'Penyimpanan permanen' + (persist === true ? '' : '<br><span class="muted small">' + (persist === null ? 'Tidak didukung peramban ini.' : 'Belum diberikan peramban. Pasang aplikasi ke layar utama agar lebih awet.') + '</span>')),
      '<p class="muted small">Tanpa sinyal, tanda di atas berubah menjadi <b>Offline</b>. Catatan dan isian skor tetap bisa dibuat, lalu terkirim otomatis saat sinyal kembali. Sesi masuk berlaku 12 jam sejak login terakhir. Setelah itu masuk lagi dengan Google saat ada sinyal.</p>');
    infoModal(ok ? 'Siap dipakai offline' : 'Belum sepenuhnya siap', rinci.join(''));
  } catch (e) {
    lsTulis('escml_offready', { ts: Date.now(), ok: false, info: e && e.message || 'galat' });
    paintOffBtn(); toast(e.message || 'Gagal menyiapkan data offline.', 'error');
  }
}

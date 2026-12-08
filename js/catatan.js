'use strict';
/* ============================================================
   E_SCML — catatan.js
   Catatan lapangan: tulis atau dikte suara, tersimpan di HP dulu lalu dikirim ke sheet Catatan.
   Dibagikan ke tim penilai pada periode yang sama. Catatan bisa dijadikan skor di form metode.
   Dikte memakai pengenalan suara bawaan Chrome (id-ID); tanpa layanan AI berbayar.
   ============================================================ */

const CT_FORMAT = 'E-SCML-CATATAN';
let CT_BUTIR = null;       // kode item yang dipilih untuk catatan baru
let CT_EDIT = null;        // id catatan yang sedang diubah
const CT = { pid: '', rows: [] };

const ctWaktu = (iso) => {
  const d = new Date(iso); if (isNaN(d)) return '-';
  return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const ctItem = (kode) => (S.boot.item || []).find(i => String(i.kode) === String(kode));
const ctNamaItem = (kode) => { const i = ctItem(kode); return i ? `${i.kode} ${i.sub_parameter || ''}`.trim() : kode; };
const ctMilikSaya = (n) => String(n.dibuat_oleh || '').toLowerCase() === S.user.email;
const ctOwnOnly = () => ['observer', 'pewawancara', 'fasilitator'].includes(S.user.peran);

/** Muat catatan satu periode: server bila ada sinyal, salinan HP bila tidak. Catatan yang belum terkirim ikut tampil. */
async function ctMuat(pid, segar) {
  CT.pid = pid;
  let rows = null;
  if (navigator.onLine !== false || segar) {
    try { rows = await call('list', { sheet: 'Catatan', periode_id: pid }); lsTulis('escml_cat_' + pid, rows); }
    catch (e) { if (!e.net) throw e; }
  }
  if (!rows) rows = lsBaca('escml_cat_' + pid) || [];
  CT.rows = gabungAntre('Catatan', rows).filter(n => String(n.periode_id) === String(pid));
  return CT.rows;
}
const ctTampil = () => CT.rows.filter(n => n.status !== 'diskor').sort((a, b) => String(b.dibuat_pada || '').localeCompare(String(a.dibuat_pada || '')));

/** Dipanggil setelah data berubah (kirim selesai, simpan baru). */
function ctSegarkan(dariServer) {
  if (!document.getElementById('ct-daftar')) return;
  if (dariServer) { ctMuat(CT.pid, true).then(ctGambarDaftar).catch(() => ctGambarDaftar()); return; }
  CT.rows = gabungAntre('Catatan', CT.rows.filter(n => !n.__pend)).filter(n => String(n.periode_id) === String(CT.pid));
  ctGambarDaftar();
}

// ---------- Dikte suara (Web Speech API bawaan browser) ----------
const ctDikteDidukung = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

/* Gabungkan potongan transkrip tanpa pengulangan. Chrome (terutama Android) sering mengirim potongan kumulatif,
   hasil yang sama dua kali, atau memulai ulang sesi dengan kalimat yang sama. */
function ctRapikan(teks) {
  const w = String(teks || '').split(/\s+/).filter(Boolean);
  const k = x => x.toLowerCase().replace(/[.,!?;:]+$/g, '');
  let ubah = true;
  while (ubah) {
    ubah = false;
    for (let n = 1; n <= Math.floor(w.length / 2) && !ubah; n++) {
      for (let i = 0; i + 2 * n <= w.length; i++) {
        let sama = true;
        for (let j = 0; j < n; j++) if (k(w[i + j]) !== k(w[i + n + j])) { sama = false; break; }
        if (sama) { w.splice(i + n, n); ubah = true; break; }
      }
    }
  }
  return w.join(' ');
}
function ctGabungSeg(daftar) {
  let hasil = '';
  daftar.forEach(x => {
    const t = String(x || '').trim(); if (!t) return;
    if (!hasil) { hasil = t; return; }
    const a = hasil.toLowerCase(), b = t.toLowerCase();
    if (a.indexOf(b) >= 0) return;               // sudah tercakup
    if (b.indexOf(a) >= 0) { hasil = t; return; } // potongan baru memuat yang lama
    const A = hasil.split(/\s+/), B = t.split(/\s+/);
    let m = Math.min(A.length, B.length);          // tumpang tindih akhir lama = awal baru
    for (; m > 0; m--) if (A.slice(-m).join(' ').toLowerCase() === B.slice(0, m).join(' ').toLowerCase()) break;
    hasil = hasil + ' ' + B.slice(m).join(' ');
  });
  return ctRapikan(hasil);
}

/* Dikte menyala terus sampai dihentikan. Browser (terutama Chrome Android) mengakhiri sesi sendiri saat hening;
   sesi dinyalakan ulang otomatis dan teks sebelumnya dipertahankan. Mengembalikan { stop() } atau null. */
function ctMulaiDikte(onUpdate, onStop) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { onStop('Dikte suara tidak didukung browser ini. Gunakan Chrome, atau tombol mikrofon di keyboard HP.'); return null; }
  const PESAN = { 'not-allowed': 'Izin mikrofon ditolak. Aktifkan izin mikrofon untuk situs ini.', 'service-not-allowed': 'Layanan dikte tidak diizinkan di browser ini.', 'network': 'Dikte butuh koneksi internet. Tanpa sinyal, ketik atau pakai mikrofon keyboard HP.', 'audio-capture': 'Mikrofon tidak terbaca.' };
  let rec = null, ingin = true, akum = '', kini = '', adaHasil = false, kosong = 0, timer = null;
  const gabung = () => ctGabungSeg([akum, kini]);
  const buat = () => {
    rec = new SR();
    rec.lang = 'id-ID'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = e => {
      // Chrome Android mengirim hasil kumulatif (tiap potongan memuat potongan sebelumnya): gabungkan tanpa dobel
      const segs = [];
      for (let i = 0; i < e.results.length; i++) { const t = String(e.results[i][0].transcript || '').trim(); if (t) segs.push(t); }
      kini = ctGabungSeg(segs); adaHasil = true; kosong = 0;
      onUpdate(gabung());
    };
    rec.onerror = e => {
      if (!ingin) return;
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      ingin = false; clearTimeout(timer);
      onStop(PESAN[e.error] || ('Dikte berhenti: ' + e.error));
    };
    rec.onend = () => {
      if (!ingin) return;
      akum = gabung(); kini = '';
      if (!adaHasil) kosong++; adaHasil = false;
      if (kosong >= 4) { ingin = false; onStop('Tidak ada suara terdeteksi. Tekan Dikte suara untuk mulai lagi.'); return; }
      timer = setTimeout(jalan, 250);
    };
  };
  const jalan = () => {
    if (!ingin) return;
    try { buat(); rec.start(); } catch (e) { ingin = false; onStop('Dikte tidak bisa dimulai: ' + e.message); }
  };
  try { buat(); rec.start(); } catch (e) { onStop('Dikte tidak bisa dimulai: ' + e.message); return null; }
  return { stop() { ingin = false; clearTimeout(timer); try { rec && rec.stop(); } catch (e) { /* abaikan */ } } };
}


// ---------- Dikte di textarea form metode (kolom Catatan dan sejenisnya) ----------
let DK_AKTIF = null; // { rec, btn }
function dikteHentikan() {
  if (!DK_AKTIF) return;
  try { DK_AKTIF.rec && DK_AKTIF.rec.stop(); } catch (e) { /* abaikan */ }
  DK_AKTIF.btn.classList.remove('on'); DK_AKTIF.btn.querySelector('span').textContent = 'Dikte suara';
  DK_AKTIF = null;
}
/** Beri tombol Dikte suara pada setiap textarea di #modal-form (kecuali kolom catatan lapangan yang sudah punya tombol sendiri). */
function dikteLekatkan() {
  const form = document.getElementById('modal-form'); if (!form) return;
  form.querySelectorAll('textarea').forEach(ta => {
    if (ta.id === 'ct-teks' || ta.dataset.dikte) return;
    ta.dataset.dikte = '1';
    const wrap = document.createElement('div'); wrap.className = 'dk-aksi';
    wrap.innerHTML = '<button type="button" class="btn ghost sm dk-btn"' + (ctDikteDidukung() ? '' : ' disabled') + '><span>Dikte suara</span></button><span class="small muted dk-status" aria-live="polite"></span>';
    ta.insertAdjacentElement('afterend', wrap);
    const btn = wrap.querySelector('.dk-btn'), st = wrap.querySelector('.dk-status');
    btn.addEventListener('click', () => {
      if (DK_AKTIF && DK_AKTIF.btn === btn) { dikteHentikan(); st.textContent = 'Dikte dihentikan.'; return; }
      dikteHentikan();
      let base = ta.value; if (base && !/\s$/.test(base)) base += ' ';
      btn.classList.add('on'); btn.querySelector('span').textContent = 'Berhenti'; st.textContent = 'Mendengarkan… bicara dalam Bahasa Indonesia.';
      const rec = ctMulaiDikte(txt => { ta.value = (base + txt).slice(0, ta.maxLength > 0 ? ta.maxLength : 3000); ta.dispatchEvent(new Event('input', { bubbles: true })); },
        pesan => { if (DK_AKTIF && DK_AKTIF.btn === btn) dikteHentikan(); st.textContent = pesan; });
      if (!rec) { btn.classList.remove('on'); btn.querySelector('span').textContent = 'Dikte suara'; return; }
      DK_AKTIF = { rec, btn };
    });
  });
}

// ---------- Jendela catatan ----------
let CT_REC = null;

function rubrikRingkas(kode) {
  const P = S.panduan; const r = P && P.rubrik && P.rubrik[kode];
  if (!r) return '';
  const tg = P.tingkat || ['Dasar', 'Reaktif', 'Terencana', 'Proaktif', 'Resilient'];
  return `<details class="ct-rub" open><summary>Rubrik penilaian 1–5</summary><div class="ct-rub-list">${r.map((t, i) => `<div><b>${i + 1} ${esc(tg[i] || '')}</b><span>${esc(t)}</span></div>`).join('')}</div></details>`;
}

async function catatanModal(opt) {
  opt = opt || {};
  if (!S.user || !canWrite('Catatan')) { toast('Peran Anda tidak memakai catatan lapangan.', 'error'); return; }
  const pid = S.periodeId;
  if (!pid) { toast('Buat atau pilih periode dulu.', 'error'); return; }
  CT_BUTIR = opt.kode || null; CT_EDIT = null;
  loadPanduan();

  $('#modal-title').textContent = 'Catatan lapangan';
  $('.modal-box').classList.add('wide');
  const f = $('#modal-form');
  f.onsubmit = (e) => { e.preventDefault(); };
  f.innerHTML = `
    <div class="ct-info"><strong>Dibagikan ke tim penilai periode ini</strong>
      <span class="small">Catatan tersimpan di HP lebih dulu dan terkirim otomatis saat ada sinyal. Catatan yang sudah dijadikan skor hilang dari daftar.</span></div>
    <label><span>Periode</span><select id="ct-periode">${periodeOptions()}</select></label>
    <label><span>Lokasi / area</span><input id="ct-lokasi" list="ct-dl" placeholder="Contoh: Workshop alat berat" maxlength="200"><datalist id="ct-dl"></datalist></label>
    <div class="ct-butir"><label><span>Item terkait (opsional)</span><input id="ct-cari" placeholder="Ketik kode atau kata: 1.1.1, APAR, pelatihan…" autocomplete="off"></label>
      <div id="ct-hasil" class="ct-hasil"></div><div id="ct-pilih" class="small muted">Belum ada item dipilih</div></div>
    <label><span class="req">Catatan</span><textarea id="ct-teks" rows="5" maxlength="3000" placeholder="Tulis atau tekan Dikte suara lalu bicara…"></textarea></label>
    <div class="ct-aksi"><button type="button" class="btn ghost" id="ct-mic"${ctDikteDidukung() ? '' : ' disabled'}><span id="ct-mic-t">Dikte suara</span></button><span class="small muted" id="ct-status"></span></div>
    <div class="form-actions"><button type="button" class="btn ghost" id="ct-pdf">Unduh PDF notulen</button><button type="button" class="btn" id="ct-simpan">Simpan catatan</button></div>
    <div class="ct-daftar-head"><strong>Catatan tersimpan di periode ini</strong>
      <span><button type="button" class="btn ghost" id="ct-eks">Ekspor cadangan</button> <button type="button" class="btn ghost" id="ct-imp">Impor catatan</button></span></div>
    <div id="ct-daftar"><p class="muted small">Memuat…</p></div>`;
  $('#modal').hidden = false;
  $('#modal-close').onclick = ctTutup;
  $('#ct-periode').value = pid;

  ctPilihButir(CT_BUTIR);
  $('#ct-cari').addEventListener('input', ctCari);
  $('#ct-periode').addEventListener('change', async (e) => { S.periodeId = e.target.value; $('#ct-daftar').innerHTML = '<p class="muted small">Memuat…</p>'; try { await ctMuat(S.periodeId); } catch (x) { toast(x.message, 'error'); } ctGambarDaftar(); });

  // dikte
  let base = '';
  const setStatus = (m) => { $('#ct-status').textContent = m || ''; };
  const stopMic = () => {
    if (CT_REC) { try { CT_REC.stop(); } catch (e) { /* abaikan */ } CT_REC = null; }
    const t = $('#ct-mic-t'); if (t) { t.textContent = 'Dikte suara'; $('#ct-mic').classList.remove('on'); }
  };
  ctStopMic = stopMic;
  $('#ct-mic').addEventListener('click', () => {
    if (CT_REC) { stopMic(); setStatus('Dikte dihentikan.'); return; }
    const ta = $('#ct-teks'); base = ta.value; if (base && !/\s$/.test(base)) base += ' ';
    setStatus('Mendengarkan… bicara dalam Bahasa Indonesia.');
    $('#ct-mic-t').textContent = 'Berhenti'; $('#ct-mic').classList.add('on');
    CT_REC = ctMulaiDikte(txt => { ta.value = base + txt; }, pesan => { stopMic(); setStatus(pesan); });
    if (!CT_REC) stopMic();
  });

  $('#ct-simpan').addEventListener('click', () => {
    stopMic();
    const teks = $('#ct-teks').value.trim();
    if (!teks) { toast('Catatan masih kosong.', 'error'); return; }
    const lokasi = $('#ct-lokasi').value.trim();
    const periode_id = $('#ct-periode').value;
    if (CT_EDIT) {
      const n = CT.rows.find(x => x.id === CT_EDIT);
      if (n) antre('Catatan', { id: n.id, periode_id: n.periode_id, lokasi, kode_item: CT_BUTIR || '', teks });
    } else {
      antre('Catatan', { id: uid(), periode_id, lokasi, kode_item: CT_BUTIR || '', teks, status: '' });
    }
    const ubah = !!CT_EDIT; CT_EDIT = null;
    $('#ct-simpan').textContent = 'Simpan catatan';
    ctPilihButir(null); $('#ct-teks').value = '';
    setStatus(ubah ? 'Perubahan tersimpan.' : (navigator.onLine === false ? 'Tersimpan di HP. Terkirim saat ada sinyal.' : 'Catatan tersimpan.'));
    ctSegarkan();
  });
  $('#ct-pdf').addEventListener('click', ctCetakPdf);
  $('#ct-eks').addEventListener('click', ctEkspor);
  $('#ct-imp').addEventListener('click', ctImporPilih);

  try { await ctMuat(S.periodeId); } catch (e) { toast(e.message, 'error'); }
  ctIsiLokasi();
  ctGambarDaftar();
}

let ctStopMic = () => { };
function ctTutup() { try { ctStopMic(); } catch (e) { /* abaikan */ } closeForm(); }

function ctIsiLokasi() {
  const dl = $('#ct-dl'); if (!dl) return;
  const set = new Set();
  CT.rows.forEach(n => { if (n.lokasi) set.add(n.lokasi); });
  (S.boot.unit || []).forEach(u => { if (u.nama) set.add(u.nama); });
  dl.innerHTML = Array.from(set).slice(0, 60).map(l => `<option value="${esc(l)}">`).join('');
}

function ctCari() {
  const q = $('#ct-cari').value.trim().toLowerCase();
  const el = $('#ct-hasil');
  if (!q) { el.innerHTML = ''; return; }
  const cocok = (S.boot.item || []).filter(i => `${i.kode} ${i.sub_parameter || ''} ${i.item || ''}`.toLowerCase().includes(q)).slice(0, 8);
  el.innerHTML = cocok.map(i => `<button type="button" class="ct-pil" data-kode="${esc(i.kode)}"><b>${esc(i.kode)}</b> ${esc(String(i.item || i.sub_parameter || '').slice(0, 110))}</button>`).join('') || '<span class="small muted">Tidak ada item yang cocok.</span>';
  el.querySelectorAll('.ct-pil').forEach(b => b.addEventListener('click', () => {
    ctPilihButir(b.dataset.kode); $('#ct-cari').value = ''; el.innerHTML = ''; $('#ct-teks').focus();
  }));
}

function ctPilihButir(kode) {
  CT_BUTIR = kode || null;
  const el = $('#ct-pilih'); if (!el) return;
  const i = CT_BUTIR ? ctItem(CT_BUTIR) : null;
  if (!i) { el.innerHTML = 'Belum ada item dipilih'; return; }
  el.innerHTML = `<div class="ct-dipilih"><div>Dipilih: <b>${esc(i.kode)}</b> ${esc(i.item || i.sub_parameter || '')}</div><button type="button" class="btn ghost" id="ct-lepas">Lepas</button></div>${rubrikRingkas(i.kode)}`;
  $('#ct-lepas').addEventListener('click', () => ctPilihButir(null));
  if (!S.panduan) loadPanduan().then(() => { if (CT_BUTIR === i.kode) ctPilihButir(i.kode); });
}

// ---------- Daftar catatan ----------
const SHEET_SKOR = { Observasi: 'Observasi', Wawancara: 'Wawancara', FGD_Skor: 'FGD', Tinjauan_Dokumen: 'Tinjauan Dokumen', Pengujian: 'Pengujian', Analisis: 'Analisis' };

function ctGambarDaftar() {
  const el = $('#ct-daftar'); if (!el) return;
  const list = ctTampil();
  if (!list.length) { el.innerHTML = '<p class="muted small">Belum ada catatan.</p>'; return; }
  const target = Object.keys(SHEET_SKOR).filter(sh => canWrite(sh));
  el.innerHTML = list.map(n => {
    const milik = ctMilikSaya(n);
    const bolehUbah = !ctOwnOnly() || milik;
    const bolehHapus = S.user.peran === 'admin' || S.user.peran === 'tim_penilai' || milik;
    return `<div class="ct-kartu">
      <div class="small muted">${esc(ctWaktu(n.dibuat_pada))}${n.nama_pembuat ? ' · ' + esc(n.nama_pembuat) : ''}${n.lokasi ? ' · ' + esc(n.lokasi) : ''}${n.kode_item ? ' · <b>' + esc(n.kode_item) + '</b>' : ''}${n.__pend ? ' · <span class="chip pend">menunggu kirim</span>' : ''}</div>
      <div class="ct-teks">${esc(n.teks)}</div>
      <div class="ct-kartu-aksi">
        ${bolehUbah && target.length ? `<select data-sh="${esc(n.id)}" aria-label="Jadikan skor di metode">${target.map(sh => `<option value="${sh}">${esc(SHEET_SKOR[sh])}</option>`).join('')}</select><button type="button" class="btn" data-skor="${esc(n.id)}">Jadikan skor</button>` : ''}
        ${bolehUbah ? `<button type="button" class="btn ghost" data-ubah="${esc(n.id)}">Ubah</button>` : ''}
        ${bolehHapus ? `<button type="button" class="btn ghost danger" data-hapus="${esc(n.id)}">Hapus</button>` : ''}
      </div></div>`;
  }).join('');
  el.querySelectorAll('[data-ubah]').forEach(b => b.addEventListener('click', () => ctUbah(b.dataset.ubah)));
  el.querySelectorAll('[data-hapus]').forEach(b => b.addEventListener('click', () => ctHapus(b.dataset.hapus)));
  el.querySelectorAll('[data-skor]').forEach(b => b.addEventListener('click', () => {
    const sel = el.querySelector(`select[data-sh="${b.dataset.skor}"]`);
    ctJadikanSkor(b.dataset.skor, sel ? sel.value : '');
  }));
}

function ctUbah(id) {
  const n = CT.rows.find(x => x.id === id); if (!n) return;
  try { ctStopMic(); } catch (e) { /* abaikan */ }
  CT_EDIT = id;
  $('#ct-lokasi').value = n.lokasi || ''; $('#ct-teks').value = n.teks || '';
  ctPilihButir(n.kode_item || null);
  $('#ct-simpan').textContent = 'Simpan perubahan';
  $('#ct-status').textContent = 'Mengubah catatan. Tekan "Simpan perubahan".';
  $('#ct-teks').scrollIntoView({ block: 'center' }); $('#ct-teks').focus();
}

async function ctHapus(id) {
  const n = CT.rows.find(x => x.id === id); if (!n) return;
  if (n.__pend) { OQ.items = OQ.items.filter(i => !(i.sheet === 'Catatan' && i.row.id === id)); oqSimpan(); CT.rows = CT.rows.filter(x => x.id !== id); tampilSync(); ctGambarDaftar(); return; }
  if (!confirm('Hapus catatan ini untuk seluruh tim?')) return;
  if (navigator.onLine === false) { toast('Hapus catatan butuh sinyal.', 'error'); return; }
  try {
    await call('delete', { sheet: 'Catatan', key: id });
    CT.rows = CT.rows.filter(x => x.id !== id); lsTulis('escml_cat_' + CT.pid, CT.rows.filter(x => !x.__pend));
    ctGambarDaftar(); toast('Catatan dihapus.', 'ok');
  } catch (e) { toast(e.message, 'error'); }
}

/** Buka form metode dengan isian dari catatan. Setelah skor tersimpan, catatan ditandai sudah dijadikan skor. */
function ctJadikanSkor(id, sheet) {
  const n = CT.rows.find(x => x.id === id); if (!n || !SCHEMA[sheet]) return;
  try { ctStopMic(); } catch (e) { /* abaikan */ }
  closeForm();
  openForm(sheet, null);
  S.catPending = { id: n.id, sheet, periode_id: n.periode_id, teks: n.teks };
  const set = (k, v) => { const el = document.getElementById('fld-' + k); if (el && v !== undefined && v !== '') el.value = v; return el; };
  set('periode_id', n.periode_id);
  const it = set('kode_item', n.kode_item);
  if (it && n.kode_item && it.value !== String(n.kode_item)) toast(`Item ${n.kode_item} tidak termasuk metode ini. Pilih item yang sesuai.`);
  if (it && it.value) it.dispatchEvent(new Event('change'));
  set('catatan', n.teks);
  if (sheet === 'Observasi') set('area', n.lokasi);
  toast('Isi skor 1–5 lalu simpan. Catatan akan hilang dari daftar setelah skor tersimpan.');
}

// ---------- Ekspor / impor cadangan (berkas JSON) ----------
function ctUnduh(nama, teks, mime) {
  const url = URL.createObjectURL(new Blob([teks], { type: mime || 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = nama; document.body.appendChild(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
}
const ctSlug = (t) => String(t || 'periode').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'periode';
const ctPeriodeNama = () => { const p = (S.boot.periode || []).find(x => String(x.periode_id) === String(CT.pid)); return p ? p.nama : ''; };

function ctEkspor() {
  const list = ctTampil();
  if (!list.length) { toast('Belum ada catatan untuk diekspor.', 'error'); return; }
  const ts = new Date().toISOString();
  const berkas = { format: CT_FORMAT, versi: 1, diekspor: ts, periode: { id: CT.pid, nama: ctPeriodeNama() },
    catatan: list.map(n => ({ id: n.id, periode_id: n.periode_id, dibuat_pada: n.dibuat_pada || '', lokasi: n.lokasi || '', kode_item: n.kode_item || '', teks: n.teks })) };
  ctUnduh('catatan-lapangan_' + ctSlug(ctPeriodeNama()) + '_' + ts.slice(0, 16).replace(/[-:T]/g, '') + '.json', JSON.stringify(berkas, null, 1));
  toast(list.length + ' catatan diekspor sebagai cadangan.', 'ok');
}
function ctImporPilih() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const fr = new FileReader(); fr.onerror = () => toast('Berkas tidak bisa dibaca.', 'error'); fr.onload = () => ctImporTeks(String(fr.result || '')); fr.readAsText(f); };
  inp.click();
}
/** Impor hanya MENAMBAH catatan yang id-nya belum ada. Tidak ada yang dihapus atau ditimpa. */
function ctImporTeks(teks) {
  let b; try { b = JSON.parse(teks); } catch (e) { toast('Berkas bukan JSON yang valid.', 'error'); return; }
  if (!b || b.format !== CT_FORMAT || !Array.isArray(b.catatan)) { toast('Berkas ini bukan ekspor catatan lapangan E_SCML.', 'error'); return; }
  const ada = {}; CT.rows.forEach(n => { ada[n.id] = 1; });
  let tambah = 0, lewat = 0, rusak = 0;
  b.catatan.forEach(c => {
    if (!c || typeof c.id !== 'string' || !c.id || typeof c.teks !== 'string' || !c.teks.trim()) { rusak++; return; }
    if (ada[c.id]) { lewat++; return; }
    ada[c.id] = 1;
    antre('Catatan', { id: c.id, periode_id: CT.pid, lokasi: String(c.lokasi || '').slice(0, 200), kode_item: ctItem(c.kode_item) ? String(c.kode_item) : '', teks: c.teks.slice(0, 3000), status: '' });
    tambah++;
  });
  toast(`Impor selesai: ${tambah} ditambah, ${lewat} sudah ada${rusak ? ', ' + rusak + ' tidak valid' : ''}.`, tambah ? 'ok' : '');
  ctSegarkan();
}

// ---------- Notulen PDF (cetak lewat dialog browser: Simpan sebagai PDF) ----------
function ctCetakPdf() {
  const list = ctTampil();
  if (!list.length) { toast('Belum ada catatan untuk dicetak.', 'error'); return; }
  const kel = {};
  list.slice().sort((x, y) => String(x.dibuat_pada || '').localeCompare(String(y.dibuat_pada || ''))).forEach(n => { const k = n.kode_item || '-'; (kel[k] = kel[k] || []).push(n); });
  const kunci = Object.keys(kel).sort((x, y) => x === '-' ? 1 : y === '-' ? -1 : x.localeCompare(y, undefined, { numeric: true }));
  const bagian = kunci.map(k => {
    const judul = k === '-' ? 'Tanpa item terkait' : esc(ctNamaItem(k));
    return '<h2>' + judul + '</h2>' + kel[k].map(n => '<div class="it"><div class="meta">' + esc(ctWaktu(n.dibuat_pada)) + (n.nama_pembuat ? ' · ' + esc(n.nama_pembuat) : '') + (n.lokasi ? ' · ' + esc(n.lokasi) : '') + '</div><div>' + esc(n.teks).replace(/\n/g, '<br>') + '</div></div>').join('');
  }).join('');
  const org = (S.config && (S.config.org_name || S.config.orgName)) || '';
  const html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Notulen Catatan Lapangan</title><style>' +
    'body{font-family:Arial,sans-serif;font-size:12pt;color:#000;margin:24px}h1{font-size:16pt;margin:0 0 4px}.sub{font-size:10pt;color:#444;margin-bottom:16px}' +
    'h2{font-size:12pt;margin:18px 0 6px;border-bottom:1px solid #999;padding-bottom:3px}.it{margin:0 0 10px;padding-left:8px;border-left:3px solid #bbb}.meta{font-size:9pt;color:#555;margin-bottom:2px}' +
    '@page{size:A4;margin:18mm}</style></head><body><h1>Notulen Catatan Lapangan</h1><div class="sub">' +
    esc(org) + (org ? ' · ' : '') + esc(ctPeriodeNama()) + ' · dicetak ' + esc(ctWaktu(new Date().toISOString())) + ' · ' + list.length + ' catatan</div>' + bagian + '</body></html>';
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(fr);
  fr.onload = () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('Cetak gagal: ' + e.message, 'error'); } setTimeout(() => fr.remove(), 4000); };
  fr.srcdoc = html;
}

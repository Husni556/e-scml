// Menu Laporan: menyusun laporan penilaian (format mengikuti laporan contoh yang disetujui) dari skor periode terpilih.
// Hasil dibuat sebagai halaman A4 lalu dicetak ke PDF dari browser. Angka dihitung server (aksi "skor"), bukan di sini.
'use strict';

const LAP_FIELDS = [
  ['mulai', 'Tanggal mulai pengukuran', 'text', 'mis. 18 Mei 2026'],
  ['selesai', 'Tanggal selesai pengukuran', 'text', 'mis. 3 Juli 2026'],
  ['site', 'Alamat site / lokasi tambang', 'text', ''],
  ['komoditas', 'Jenis perizinan dan komoditas', 'text', 'mis. IUPK / batubara'],
  ['pekerja', 'Jumlah pekerja (rincian perusahaan, mitra kerja)', 'text', 'mis. 28.213 (3.330 + 1.783 + 23.100)'],
  ['kota', 'Kota penandatanganan', 'text', ''],
  ['tgl', 'Tanggal laporan', 'text', 'mis. 10 Juli 2026'],
  ['dasar', 'Bab 1: dasar penilaian (teks bawaan, boleh diubah)', 'area', ''],
  ['latar', 'Latar belakang tambahan (alasan penilaian, mis. siklus 3 tahunan, pergantian direksi)', 'area', ''],
  ['tim', 'Tim penilai dan SME (satu orang per baris: nama, peran, no. registrasi KaIT)', 'area', ''],
  ['kegiatan', 'Kegiatan perusahaan (ringkas)', 'area', ''],
  ['metode', 'Bab 2.3: penjelasan metode (teks bawaan, boleh diubah)', 'area', ''],
  ['penutup', 'Bab 5: kalimat penutup (teks bawaan, boleh diubah)', 'area', ''],
  ['kesA', 'Kesimpulan indikator A (kosongkan = otomatis)', 'area', ''],
  ['kesB', 'Kesimpulan indikator B (kosongkan = otomatis)', 'area', ''],
  ['kesC', 'Kesimpulan indikator C (kosongkan = otomatis)', 'area', ''],
  ['kesD', 'Kesimpulan indikator D (kosongkan = otomatis)', 'area', '']
];

const LAP_DEF = {
  dasar: 'Penilaian ini dilaksanakan sesuai Keputusan Direktur Jenderal Mineral dan Batubara Nomor 10.K/MB.01/DJB.T/2023 tentang Petunjuk Teknis Penilaian Kinerja Keselamatan Pertambangan (sebelumnya Kepdirjen 185.K/30/DJB/2019) untuk mengukur tingkat kematangan budaya keselamatan pertambangan pada empat indikator: Partisipasi Pekerja Tambang, Tanggung Jawab Pimpinan Unit Kerja, Analisa dan Statistik Kecelakaan Kerja, serta Upaya Pengendalian yang Dilakukan.',
  metode: 'Penilaian memakai tujuh metode pengumpulan data: tinjauan dokumen, kuesioner, wawancara, FGD, observasi, analisis, dan pengujian. Untuk setiap item pengukuran, nilai yang dipakai adalah nilai terendah di antara metode yang tersedia. Nilai kuesioner adalah rata-rata responden (satu nomor badge satu suara). Nilai FGD adalah nilai grup terendah. Skor sub-parameter = jumlah nilai item / (jumlah item × 5) × bobot sub-parameter; skor indikator adalah jumlah sub-parameter, dan skor total adalah jumlah empat indikator.',
  penutup: 'Demikian laporan penilaian ini dibuat untuk dipakai sebagai bahan Rapat Tinjauan Manajemen SMKP dan penyusunan program tahun berikutnya.'
};
const lapKey = (pid) => 'escml_lap_' + pid;
function lapBaca(pid) { try { return JSON.parse(localStorage.getItem(lapKey(pid)) || '{}'); } catch (e) { return {}; } }
function lapTulis(pid, o) { try { localStorage.setItem(lapKey(pid), JSON.stringify(o)); } catch (e) { /* abaikan */ } }

function renderLaporan() {
  if (!canSeeScore()) { $('#view').innerHTML = '<div class="card"><p class="empty">Peran Anda tidak boleh membuat laporan.</p></div>'; return; }
  $('#view').innerHTML = `<div class="card"><div class="card-head"><div><h3>Laporan penilaian</h3>
    <p class="muted small">Struktur mengikuti laporan contoh: sampul, latar belakang, gambaran umum, ringkasan dan hasil per indikator, tingkat pencapaian total, lampiran (resume dan rekomendasi program), penutup dengan tiga tanda tangan. Skor dihitung otomatis dari data periode. Isian di bawah hanya untuk teks yang tidak ada di data.</p></div></div>
    <div class="toolbar"><select id="lp-per" aria-label="Periode laporan">${periodeOptions()}</select>
      <button class="btn" id="lp-buat">Pratinjau &amp; cetak PDF</button></div>
    <form id="lp-form" class="form-grid" style="max-width:760px"></form>
    <p class="muted small" id="lp-info"></p></div>`;
  const gambar = () => {
    const pid = $('#lp-per').value, v = lapBaca(pid), cfg = S.boot.config || {};
    const awal = { site: cfg.site_name || '', kota: '', tgl: '', dasar: LAP_DEF.dasar, metode: LAP_DEF.metode, penutup: LAP_DEF.penutup };
    $('#lp-form').innerHTML = LAP_FIELDS.map(([k, l, t, ph]) => {
      const val = v[k] !== undefined ? v[k] : (awal[k] || '');
      return t === 'area' ? `<label style="grid-column:1/-1"><span>${esc(l)}</span><textarea data-k="${k}" rows="3">${esc(val)}</textarea></label>`
        : `<label><span>${esc(l)}</span><input data-k="${k}" value="${esc(val)}" placeholder="${esc(ph)}"></label>`;
    }).join('');
    $('#lp-form').oninput = () => { const o = {}; $('#lp-form').querySelectorAll('[data-k]').forEach(e => { o[e.dataset.k] = e.value; }); lapTulis($('#lp-per').value, o); };
  };
  $('#lp-per').addEventListener('change', (e) => { S.periodeId = e.target.value; gambar(); });
  gambar();
  $('#lp-buat').addEventListener('click', lapBuat);
}

async function lapBuat() {
  const pid = $('#lp-per').value; if (!pid) { toast('Pilih periode dulu.', 'error'); return; }
  const btn = $('#lp-buat'); btn.disabled = true; $('#lp-info').textContent = 'Menghitung skor…';
  try {
    const [h, d, prog] = await Promise.all([call('skor', { periode_id: pid }), call('dashboard', { periode_id: pid }), call('list', { sheet: 'Program' }).catch(() => [])]);
    const per = S.boot.periode.find(p => String(p.periode_id) === String(pid)) || {};
    lapTampil(lapHtml(h, d, per, lapBaca(pid), (prog || []).filter(r => String(r.periode_id) === String(pid))), per);
    $('#lp-info').textContent = '';
  } catch (e) { $('#lp-info').textContent = e.net ? 'Laporan butuh sinyal untuk menghitung skor.' : e.message; toast($('#lp-info').textContent, 'error'); }
  finally { btn.disabled = false; }
}

function lapTampil(html, per) {
  const ov = document.createElement('div'); ov.className = 'lp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Pratinjau laporan');
  ov.innerHTML = `<div class="lp-ov-box" style="height:100%"><div class="lp-ov-bar"><strong>Pratinjau laporan · ${esc(per.nama || '')} <span class="muted small">(teks bisa diketik langsung)</span></strong>
    <button type="button" class="btn sm" id="lap-cetak">Cetak / simpan PDF</button><button type="button" class="btn ghost sm" id="lap-word">Unduh draf Word</button><button type="button" class="btn ghost sm" id="lap-tutup">Tutup</button></div>
    <iframe id="lap-fr" title="Pratinjau laporan" style="flex:1;border:0;width:100%;background:#fff"></iframe></div>`;
  document.body.appendChild(ov);
  const fr = ov.querySelector('#lap-fr'); fr.srcdoc = html;
  // Pratinjau bisa diketik langsung (koreksi menit terakhir); perubahan ikut tercetak/terunduh, tidak tersimpan ke data.
  fr.onload = () => { try { fr.contentDocument.body.contentEditable = 'true'; fr.contentDocument.body.style.outline = 'none'; } catch (e) { /* abaikan */ } };
  ov.querySelector('#lap-word').onclick = () => {
    const d = fr.contentDocument.documentElement.cloneNode(true); d.querySelector('body').removeAttribute('contenteditable'); d.querySelector('body').removeAttribute('style');
    const doc = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' + d.innerHTML.replace('<head>', '<head><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml>') + '</html>';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', doc], { type: 'application/msword' }));
    a.download = 'Laporan-' + String(per.nama || 'penilaian').replace(/[^\w.-]+/g, '_') + '.doc'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
  ov.querySelector('#lap-tutup').onclick = () => ov.remove();
  ov.querySelector('#lap-cetak').onclick = () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('Cetak gagal: ' + e.message, 'error'); } };
}

const lf = (v, d = 2) => (v === null || v === undefined || isNaN(v)) ? '–' : Number(v).toFixed(d).replace('.', ',');
const lpct = (v) => lf(v * 100, 2) + '%';
const lnl = (t) => esc(t).replace(/\n/g, '<br>');

function lapKesimpulan(ind) {
  const subs = ind.sub.filter(s => s.terisi).map(s => ({ n: s.nama, p: s.bobot ? s.skor / s.bobot : 0 })).sort((a, b) => a.p - b.p);
  if (!ind.item_terisi) return `Indikator ${ind.kode} belum memiliki data penilaian.`;
  let t = `Indikator ${ind.kode} (${ind.nama}) memperoleh nilai ${lf(ind.skor)} dari nilai maksimum ${lf(ind.bobot)} (${lpct(ind.persen)}), berada pada kategori ${ind.kategori}.`;
  if (subs.length > 1) t += ` Parameter dengan capaian terendah adalah ${subs[0].n} (${lpct(subs[0].p)}), sedangkan tertinggi ${subs[subs.length - 1].n} (${lpct(subs[subs.length - 1].p)}).`;
  if (ind.item_terisi < ind.item_total) t += ` Catatan: baru ${ind.item_terisi} dari ${ind.item_total} item pengukuran yang terisi.`;
  return t;
}

function lapHtml(h, d, per, v, prog) {
  prog = prog || [];
  const cfg = S.boot.config || {}, org = cfg.org_name || '', logo = cfg.logo_url || '';
  const hc = hakCipta();
  const METODE = { TD: 'Tinjauan dokumen', KS: 'Kuesioner', WWC: 'Wawancara', FGD: 'FGD', OBS: 'Observasi', ANL: 'Analisis', PJ: 'Pengujian' };
  const urut = ['TD', 'KS', 'WWC', 'FGD', 'OBS', 'ANL', 'PJ'];
  const periodeTeks = (v.mulai && v.selesai) ? `${v.mulai} – ${v.selesai}` : `${per.nama || ''} (${per.tahun || ''})`;
  const draft = !h.lengkap || String(per.status) !== 'disetujui';
  const entri = {}; (d.per_metode || []).forEach(m => { entri[m.sheet] = m; });
  const ent = (sheet) => entri[sheet] ? entri[sheet].entri : 0;

  const css = `@page{size:A4;margin:20mm 18mm 20mm 18mm}*{box-sizing:border-box}body{font-family:"Times New Roman",serif;font-size:11.5pt;color:#000;line-height:1.45;margin:0}
  h1{font-size:20pt;text-align:center;margin:0}h2{font-size:14pt;margin:22px 0 8px;border-bottom:2px solid #000;padding-bottom:3px;page-break-after:avoid}h3{font-size:12pt;margin:16px 0 6px;page-break-after:avoid}
  table{width:100%;border-collapse:collapse;margin:6px 0 10px;font-size:10pt}th,td{border:1px solid #444;padding:4px 6px;vertical-align:top;text-align:left}th{background:#e8e8e8}td.n,th.n{text-align:right}
  tr{page-break-inside:avoid}.cover{text-align:center;height:250mm;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:10px;page-break-after:always}
  .cover img{max-height:90px;max-width:260px}.lbl{border:2px solid #000;padding:3px 14px;font-weight:bold;margin-top:30px}.pb{page-break-before:always}
  .ttd{display:flex;gap:10px;margin-top:20px;page-break-inside:avoid}.ttd div{flex:1;text-align:center}.ttd .sp{height:70px}
  .draft{border:2px dashed #b00;color:#b00;padding:6px 10px;margin:8px 0;font-weight:bold}.kat{font-weight:bold}.kecil{font-size:9pt;color:#444}
  .foot{margin-top:24px;font-size:8.5pt;color:#555;border-top:1px solid #999;padding-top:4px}`;

  // ---- sampul
  let b = `<div class="cover">${logo ? `<img src="${esc(logo)}" alt="Logo">` : ''}
    <h1>LAPORAN PENILAIAN KINERJA<br>KESELAMATAN PERTAMBANGAN</h1><div style="font-size:14pt">Penilaian Tingkat Kematangan Budaya Keselamatan (SCML)</div>
    <div style="font-size:16pt;font-weight:bold;margin-top:20px">${esc(org)}</div>
    <div>${esc(cfg.alamat || '')}</div>${v.site ? `<div>Site: ${esc(v.site)}</div>` : ''}
    <div style="margin-top:20px">Periode pengukuran: <strong>${esc(periodeTeks)}</strong></div>
    <div class="lbl">INTERNAL USE</div></div>`;
  if (draft) b += `<div class="draft">${h.lengkap ? '' : 'DRAFT: data pengukuran belum lengkap atau ada nilai di luar rentang. '}${String(per.status) !== 'disetujui' ? 'Status periode belum "Disetujui".' : ''}</div>`;

  // ---- bab 1
  b += `<h2>1. Latar Belakang</h2>
  <p>${lnl(v.dasar !== undefined ? v.dasar : LAP_DEF.dasar)}</p>
  <p>Periode penilaian: ${esc(periodeTeks)}.</p>${v.latar ? `<p>${lnl(v.latar)}</p>` : ''}`;

  // ---- bab 2
  b += `<h2>2. Gambaran Umum</h2><h3>2.1 Domisili dan legalitas</h3><table><tbody>
    <tr><th style="width:32%">Nama perusahaan</th><td>${esc(org)}</td></tr><tr><th>Alamat kantor</th><td>${esc(cfg.alamat || '')}</td></tr>
    <tr><th>Site</th><td>${esc(v.site || cfg.site_name || '')}</td></tr><tr><th>Perizinan dan komoditas</th><td>${esc(v.komoditas || '')}</td></tr>
    <tr><th>Jumlah pekerja</th><td>${esc(v.pekerja || '')}</td></tr></tbody></table>`;
  if (v.kegiatan) b += `<h3>2.2 Kegiatan perusahaan</h3><p>${lnl(v.kegiatan)}</p>`;
  b += `<h3>2.3 Metode penilaian</h3><p>${lnl(v.metode !== undefined ? v.metode : LAP_DEF.metode)}</p>`;
  b += v.tim ? `<p><strong>Tim penilai dan SME:</strong></p><table><thead><tr><th style="width:6%">No</th><th>Nama, peran, no. registrasi KaIT</th></tr></thead><tbody>${v.tim.split('\n').filter(x => x.trim()).map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x)}</td></tr>`).join('')}</tbody></table>` : '';
  b += `<h3>2.4 Indikator penilaian</h3><table><thead><tr><th>Indikator</th><th class="n">Bobot</th></tr></thead><tbody>${h.indikator.map(i => `<tr><td>${esc(i.kode)}. ${esc(i.nama)}</td><td class="n">${lf(i.bobot)}</td></tr>`).join('')}</tbody></table>`;

  // ---- bab 3
  b += `<h2 class="pb">3. Ringkasan Laporan</h2><h3>Ringkasan pengumpulan data</h3><table><thead><tr><th>Metode</th><th class="n">Entri data</th><th class="n">Item tercakup</th></tr></thead><tbody>` +
    (d.per_metode || []).map(m => `<tr><td>${esc((METODE_LABEL_LAP[m.sheet]) || m.sheet)}</td><td class="n">${m.entri}</td><td class="n">${m.item}</td></tr>`).join('') +
    `</tbody></table><p class="kecil">Item terisi: ${h.item_terisi} dari ${h.item_total}.</p>`;
  b += '<h3>3.1 Hasil per indikator</h3>';
  h.indikator.forEach(ind => {
    b += `<h3>${esc(ind.kode)}. ${esc(ind.nama)}</h3><table><thead><tr><th>Parameter</th><th class="n">Nilai maks</th><th class="n">Nilai capaian</th><th class="n">%</th></tr></thead><tbody>` +
      ind.sub.map(s => `<tr><td>${esc(s.nama)}</td><td class="n">${lf(s.bobot)}</td><td class="n">${lf(s.skor)}</td><td class="n">${s.bobot ? lpct(s.skor / s.bobot) : '–'}</td></tr>`).join('') +
      `<tr><th>Indikator ${esc(ind.kode)}</th><th class="n">${lf(ind.bobot)}</th><th class="n">${lf(ind.skor)}</th><th class="n">${lpct(ind.persen)} · <span class="kat">${esc(ind.kategori || 'Belum ada data')}</span></th></tr></tbody></table>`;
    b += `<p><strong>Catatan per item pengukuran</strong> <span class="kecil">(nilai tiap metode; "Dipakai" = nilai terendah)</span></p><table><thead><tr><th style="width:55%">Item pengukuran</th>${urut.map(k => `<th class="n">${k}</th>`).join('')}<th class="n">Dipakai</th></tr></thead><tbody>` +
      ind.sub.map(s => `<tr><th colspan="9">${esc(s.nama)}</th></tr>` + s.items.map(it => `<tr><td><strong>${esc(it.kode)}</strong> ${esc(it.item)}</td>${urut.map(k => `<td class="n">${it.nilai[k] !== undefined ? lf(it.nilai[k]) : ''}</td>`).join('')}<td class="n"><strong>${it.x == null ? '–' : lf(it.x)}</strong></td></tr>`).join('')).join('') + '</tbody></table>';
    b += `<p><strong>Kesimpulan.</strong> ${lnl(v['kes' + ind.kode] || lapKesimpulan(ind))}</p>`;
  });
  b += `<h3 class="pb">3.2 Tingkat pencapaian total</h3><table><thead><tr><th>Indikator</th><th class="n">Nilai maks</th><th class="n">Nilai capaian</th><th class="n">%</th><th>Kategori</th></tr></thead><tbody>` +
    h.indikator.map(i => `<tr><td>${esc(i.kode)}. ${esc(i.pendek)}</td><td class="n">${lf(i.bobot)}</td><td class="n">${lf(i.skor)}</td><td class="n">${lpct(i.persen)}</td><td>${esc(i.kategori || '–')}</td></tr>`).join('') +
    `<tr><th>Total</th><th class="n">1,00</th><th class="n">${lf(h.total)}</th><th class="n">${lpct(h.total)}</th><th>${esc(h.kategori || 'Belum ada data')}</th></tr></tbody></table>
    <p>Skor total ${lf(h.total)} berada pada kategori <strong>${esc(h.kategori || '–')}</strong> (ambang total: Dasar &lt; 0,50; Reaktif 0,50–&lt;0,70; Terencana 0,70–&lt;0,80; Proaktif 0,80–&lt;0,90; Resilient ≥ 0,90).</p>` +
    (h.wajib_ulang ? `<p><strong>Penilaian ulang wajib dilakukan tahun berikutnya</strong> (Kepdirjen C.8–C.11) karena: ${esc(h.alasan.join('; '))}. Penilaian ulang untuk seluruh indikator paling lama 3 tahun sejak penilaian terakhir.</p>` : '');

  // ---- lampiran
  b += `<h2 class="pb">4. Lampiran</h2><p class="kecil">Resume nilai tiap item ada pada bagian 3.1 (Catatan per item pengukuran).</p>`;
  const progPer = {}; prog.forEach(p => { (progPer[String(p.kode_item)] = progPer[String(p.kode_item)] || []).push(p); });
  const nilaiItem = {}; h.indikator.forEach(i => i.sub.forEach(s => s.items.forEach(it => { nilaiItem[String(it.kode)] = it.x; })));
  const itx = (k) => `${esc(k)} (${nilaiItem[k] == null ? '–' : lf(nilaiItem[k], 1)})`;
  const ket = (p) => [p.pic ? 'PIC: ' + p.pic : '', p.due_date ? 'Tenggat: ' + p.due_date : '', p.status || '', p.keterangan || ''].filter(Boolean).map(esc).join('<br>');
  const opsi = (p) => String(p.opsi_program || '') === '(belum diisi)' ? '' : lnl(p.opsi_program || '');
  const barisA = [];
  h.indikator.forEach(i => i.sub.forEach(s => {
    const kodeSub = s.items.map(it => String(it.kode)), sk = s.bobot ? s.skor / s.bobot : 0;
    const progSub = []; kodeSub.forEach(k => (progPer[k] || []).forEach(p => progSub.push(p)));
    const tanpa = s.items.filter(it => (it.x == null || it.x < 4) && !progPer[String(it.kode)]);
    progSub.forEach(p => barisA.push(`<tr><td>${esc(i.kode)}</td><td>${esc(s.nama)}</td><td class="n">${lpct(sk)}</td><td>${itx(String(p.kode_item))}</td><td>${opsi(p)}</td><td>${esc(p.durasi || '')}</td><td>${lnl(p.sasaran || '')}</td><td>${p.target_nilai !== '' && p.target_nilai != null ? lf(Number(p.target_nilai), 1) : ''}</td><td class="kecil">${ket(p)}</td></tr>`));
    if (tanpa.length) barisA.push(`<tr><td>${esc(i.kode)}</td><td>${esc(s.nama)}</td><td class="n">${lpct(sk)}</td><td>${tanpa.map(it => itx(String(it.kode))).join(', ')}</td><td></td><td></td><td></td><td></td><td></td></tr>`);
  }));
  b += `<h3 class="pb">Lampiran A. Rekomendasi program untuk RKAB</h3><p class="kecil">Dasar: Kepdirjen bagian G. Program yang disahkan Komite Keselamatan Pertambangan wajib dimuat di RKAB K3 tahun berikutnya dengan target peningkatan nilai dalam 1 tahun. Baris program diambil dari menu Program Peningkatan; item dengan nilai di bawah 4 (Proaktif) yang belum punya program ditampilkan dengan kolom program kosong.</p>
  <table><thead><tr><th>Indikator</th><th>Parameter</th><th class="n">Nilai capaian</th><th>Item pengukuran terkait</th><th>Opsi program peningkatan</th><th>Durasi</th><th>Sasaran</th><th>Target nilai</th><th>Ket.</th></tr></thead><tbody>` +
    (barisA.join('') || '<tr><td colspan="9">Semua item bernilai 4 atau lebih dan belum ada program.</td></tr>') + '</tbody></table>';

  // ---- penutup
  const t = (n, judul) => `<div><div>${judul}</div><div class="sp"></div><div><strong><u>${esc(cfg['ttd' + n + '_nama'] || '................................')}</u></strong></div><div>${esc(cfg['ttd' + n + '_jabatan'] || '')}</div></div>`;
  b += `<h2 class="pb">5. Penutup</h2><p>${lnl(v.penutup !== undefined ? v.penutup : LAP_DEF.penutup)}</p>
    <p style="text-align:right">${esc(v.kota || '..........')}, ${esc(v.tgl || '..........')}</p>
    <div class="ttd">${t(1, 'Dibuat oleh,<br>Lead Assessor')}${t(2, 'Diketahui oleh,')}${t(3, 'Disetujui oleh,')}</div>
    <div class="foot">${esc(hc.kalimat)}</div>`;
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Laporan Penilaian ${esc(per.nama || '')}</title><style>${css}</style></head><body>${b}</body></html>`;
}

const METODE_LABEL_LAP = { Tinjauan_Dokumen: 'Tinjauan Dokumen', Kuesioner: 'Kuesioner', Wawancara: 'Wawancara', FGD_Skor: 'FGD', Observasi: 'Observasi', Analisis: 'Analisis', Pengujian: 'Pengujian' };

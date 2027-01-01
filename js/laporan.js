// Menu Laporan: menyusun laporan penilaian (format mengikuti laporan contoh yang disetujui) dari skor periode terpilih.
// Hasil dibuat sebagai halaman A4 lalu dicetak ke PDF dari browser. Angka dihitung server (aksi "skor"), bukan di sini.
'use strict';

// Isian laporan per periode (disimpan di browser). '#' = judul kelompok isian.
// Teks bawaan memakai penanda {perusahaan} dan {singkatan}; diganti dengan Nama perusahaan dan Singkatan di Pengaturan.
const LAP_FIELDS = [
  ['#', 'Sampul dan identitas'],
  ['mulai', 'Tanggal mulai pengukuran', 'text', 'mis. 18 Mei 2026'],
  ['selesai', 'Tanggal selesai pengukuran', 'text', 'mis. 3 Juli 2026'],
  ['site', 'Alamat kantor site', 'text', 'mis. Gedung Kantor Site, Kecamatan …, Kabupaten …'],
  ['perizinan', 'Jenis perizinan', 'text', 'mis. Izin Usaha Pertambangan Khusus (IUPK)'],
  ['komoditas', 'Jenis komoditas', 'text', 'mis. Tambang Batubara'],
  ['pejabat', 'Pimpinan perusahaan (satu per baris, "Jabatan: Nama")', 'area', 'Presiden Direktur: …\nKTT: …\nGM HSES: …'],
  ['pekerja', 'Jumlah pekerja saat penilaian', 'text', 'mis. 28.213'],
  ['pekerja_rinci', 'Rincian jumlah pekerja', 'text', 'mis. terdiri dari 3.330 karyawan, 1.783 karyawan labour supply, dan 23.100 karyawan mitra kerja'],
  ['legal', 'Dasar perizinan (nomor SK, luas wilayah, masa berlaku)', 'area', 'mis. {perusahaan} merupakan perusahaan pertambangan dengan … berdasarkan Surat Keputusan nomor … dengan luas … Ha sampai dengan …'],
  ['#', 'Bab 1. Latar belakang'],
  ['dasar', 'Dasar penilaian (teks bawaan, boleh diubah)', 'area', ''],
  ['latar', 'Tujuan / konteks penilaian (opsional)', 'area', 'mis. Penilaian kembali ini bertujuan untuk mendapatkan gambaran tingkat kinerja keselamatan pertambangan sejak penilaian pertama pada tahun 2023.'],
  ['alasan', 'Alasan penilaian dilakukan (satu per baris, menjadi daftar a, b, c)', 'area', 'Penilaian reguler 3 tahunan\nTerjadi pergantian direksi\nTerjadi kecelakaan fatal'],
  ['#', 'Bab 2. Gambaran umum dan metode'],
  ['kegiatan', 'Kegiatan perusahaan (2.2)', 'area', 'Uraian kegiatan operasional perusahaan.'],
  ['gambar_proses', 'Link gambar proses kegiatan (opsional)', 'text', 'https://… (gambar PNG/JPG)'],
  ['gambar_org', 'Link gambar struktur organisasi (opsional)', 'text', 'https://… (gambar PNG/JPG)'],
  ['ruang', 'Ruang lingkup penilaian (2.3.1)', 'area', ''],
  ['tim', 'Tim penilai dan SME (2.3.2), satu per baris "Peran : Nama"', 'area', 'Lead Assessor : …\nAssessor : …'],
  ['metode', 'Metode dan alat ukur (2.3.3)', 'area', ''],
  ['rangkaian', 'Rangkaian pelaksanaan (2.3.4). Judul tahap diakhiri ":", kegiatan diawali "- " dan diakhiri ": N Hari"', 'area', ''],
  ['p24', 'Penilaian tingkat pencapaian (2.4)', 'area', ''],
  ['#', 'Bab 3. Ringkasan dan hasil'],
  ['rincian', 'Rincian pengumpulan data (kosongkan = otomatis dari data aplikasi), satu per baris', 'area', 'Penyebaran Kuesioner: …\nTinjauan Dokumen: …'],
  ['kesA', 'Kalimat hasil indikator 1 (kosongkan = otomatis)', 'area', ''],
  ['kesB', 'Kalimat hasil indikator 2 (kosongkan = otomatis)', 'area', ''],
  ['kesC', 'Kalimat hasil indikator 3 (kosongkan = otomatis)', 'area', ''],
  ['kesD', 'Kalimat hasil indikator 4 (kosongkan = otomatis)', 'area', ''],
  ['#', 'Bab 4. Lampiran dan pengesahan'],
  ['penutup', 'Kalimat sebelum tanda tangan (opsional)', 'area', ''],
  ['kota', 'Kota penandatanganan', 'text', ''],
  ['tgl', 'Tanggal laporan', 'text', 'mis. 3 Juli 2026']
];

const LAP_DEF = {
  dasar: 'Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan ini merupakan bagian dari penerapan Elemen SMKP Minerba sesuai dengan Keputusan Direktur Jenderal Mineral dan Batubara Nomor 185.K/30/DJB/2019 dan Keputusan Direktur Jenderal Mineral dan Batubara Nomor 10.K/MB.01/DJB.T/2023 tentang Petunjuk Teknis Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan.',
  ruang: 'Lingkup penilaian dilakukan di area site {perusahaan} beserta mitra kerjanya.',
  metode: 'Indikator, parameter, item pengukuran, serta metode dan alat ukur setiap item terlampir (Lampiran 1). Metode yang dipakai: tinjauan dokumen, kuesioner, wawancara, focus group discussion (FGD), observasi, analisis, dan pengujian. Nilai kuesioner, tinjauan dokumen, analisis, dan pengujian adalah rata-rata isian; nilai FGD, wawancara, dan observasi adalah nilai grup, narasumber, atau area terendah. Untuk setiap item, nilai yang dipakai adalah nilai terendah di antara metode yang menilai item tersebut.',
  rangkaian: 'Persiapan:\n- Pembentukan tim : 1 Hari\n- Rapat koordinasi awal tim : 1 Hari\n- Pembagian tugas tim : 1 Hari\n- Identifikasi dokumen penilaian : 2 Hari\n- Pembuatan kuesioner : 5 Hari\nPelaksanaan:\n- Penyebaran kuesioner : 7 Hari\n- Tinjauan dokumen : 5 Hari\n- Pelaksanaan observasi : 5 Hari\n- Focus group discussion : 2 Hari\n- Wawancara : 5 Hari\nAnalisis & Pelaporan:\n- Analisis data dan validasi : 7 Hari\n- Pembuatan laporan : 5 Hari',
  p24: '{singkatan} telah melaksanakan Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan berdasarkan Keputusan Direktur Jenderal Mineral dan Batubara Nomor 10.K/MB.01/DJB.T/2023 tentang Petunjuk Teknis Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan.\n\nDalam pelaksanaannya {singkatan} mengidentifikasi tingkatan kinerja keselamatan pertambangan dan menganalisis kesenjangan (gap) kinerja keselamatan pertambangan, sehingga dapat menyusun program peningkatan sesuai dengan hasil penilaian.\n\nManajemen {singkatan} menetapkan Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan wajib diterapkan sesuai dengan peraturan perundangan. Pelaksanaan penilaian meliputi 4 indikator penting sesuai dengan peraturan perundangan, yaitu:',
  penutup: ''
};
// Teks bawaan versi sebelumnya: bila isian tersimpan masih sama persis, pakai teks bawaan baru.
const LAP_DEF_LAMA = {
  dasar: 'Penilaian ini dilaksanakan sesuai Keputusan Direktur Jenderal Mineral dan Batubara Nomor 10.K/MB.01/DJB.T/2023 tentang Petunjuk Teknis Penilaian Kinerja Keselamatan Pertambangan (sebelumnya Kepdirjen 185.K/30/DJB/2019) untuk mengukur tingkat kematangan budaya keselamatan pertambangan pada empat indikator: Partisipasi Pekerja Tambang, Tanggung Jawab Pimpinan Unit Kerja, Analisa dan Statistik Kecelakaan Kerja, serta Upaya Pengendalian yang Dilakukan.',
  metode: 'Penilaian memakai tujuh metode pengumpulan data: tinjauan dokumen, kuesioner, wawancara, FGD, observasi, analisis, dan pengujian. Untuk setiap item pengukuran, nilai yang dipakai adalah nilai terendah di antara metode yang tersedia. Nilai kuesioner adalah rata-rata responden (satu nomor badge satu suara). Nilai FGD adalah nilai grup terendah. Skor sub-parameter = jumlah nilai item / (jumlah item × 5) × bobot sub-parameter; skor indikator adalah jumlah sub-parameter, dan skor total adalah jumlah empat indikator.',
  penutup: 'Demikian laporan penilaian ini dibuat untuk dipakai sebagai bahan Rapat Tinjauan Manajemen SMKP dan penyusunan program tahun berikutnya.'
};
const LAP_DEF_110 = { metode: 'Indikator, parameter, item pengukuran, serta metode dan alat ukur setiap item terlampir (Lampiran 1). Metode yang dipakai: tinjauan dokumen, kuesioner, wawancara, focus group discussion (FGD), observasi, analisis, dan pengujian. Untuk setiap item, nilai yang dipakai adalah nilai terendah di antara metode yang menilai item tersebut.' };
const lapKey = (pid) => 'escml_lap_' + pid;
function lapBaca(pid) {
  let o = {}; try { o = JSON.parse(localStorage.getItem(lapKey(pid)) || '{}') || {}; } catch (e) { o = {}; }
  [LAP_DEF_LAMA, LAP_DEF_110].forEach(lama => Object.keys(lama).forEach(k => { if (o[k] !== undefined && String(o[k]).trim() === String(lama[k]).trim()) delete o[k]; }));
  return o;
}
function lapTulis(pid, o) { try { localStorage.setItem(lapKey(pid), JSON.stringify(o)); } catch (e) { /* abaikan */ } }
// Nilai bawaan isian yang bergantung pada Pengaturan (pejabat dari penanda tangan 2 dan 3).
function lapAwal() {
  const cfg = S.boot.config || {};
  const pj = [2, 3].map(n => cfg['ttd' + n + '_jabatan'] && cfg['ttd' + n + '_nama'] ? cfg['ttd' + n + '_jabatan'] + ': ' + cfg['ttd' + n + '_nama'] : '').filter(Boolean).reverse().join('\n');
  return Object.assign({ site: cfg.site_name || '', pejabat: pj }, LAP_DEF);
}

function renderLaporan() {
  if (!canSeeScore()) { $('#view').innerHTML = '<div class="card"><p class="empty">Peran Anda tidak boleh membuat laporan.</p></div>'; return; }
  $('#view').innerHTML = `<div class="card"><div class="card-head"><div><h3>Laporan penilaian</h3>
    <p class="muted small">Susunan mengikuti format Laporan Pelaksanaan Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan: sampul, 1 Latar Belakang, 2 Gambaran Umum dan Metode, 3 Ringkasan dan Hasil per indikator (dengan catatan per item dan opsi program), 4 Lampiran dan pengesahan. Nama dan singkatan perusahaan diambil dari Pengaturan. Catatan per item dan opsi program diisi di menu Program Peningkatan. Isian di bawah tersimpan per periode di browser ini.</p></div></div>
    <div class="toolbar"><select id="lp-per" aria-label="Periode laporan">${periodeOptions()}</select>
      <button class="btn" id="lp-buat">Pratinjau &amp; cetak PDF</button><button class="btn secondary" id="lp-xlsx">Unduh Excel (format workbook penilaian)</button></div>
    <form id="lp-form" class="form-grid" style="max-width:760px"></form>
    <p class="muted small" id="lp-info"></p></div>`;
  const gambar = () => {
    const pid = $('#lp-per').value, v = lapBaca(pid), awal = lapAwal();
    $('#lp-form').innerHTML = LAP_FIELDS.map(([k, l, t, ph]) => {
      if (k === '#') return `<h4 class="lp-grp" style="grid-column:1/-1;margin:14px 0 0">${esc(l)}</h4>`;
      const val = v[k] !== undefined ? v[k] : (awal[k] || '');
      return t === 'area' ? `<label style="grid-column:1/-1"><span>${esc(l)}</span><textarea data-k="${k}" rows="${['rangkaian', 'p24', 'kegiatan'].includes(k) ? 6 : 3}" placeholder="${esc(ph)}">${esc(val)}</textarea></label>`
        : `<label><span>${esc(l)}</span><input data-k="${k}" value="${esc(val)}" placeholder="${esc(ph)}"></label>`;
    }).join('');
    $('#lp-form').oninput = () => { const o = {}; $('#lp-form').querySelectorAll('[data-k]').forEach(e => { o[e.dataset.k] = e.value; }); lapTulis($('#lp-per').value, o); };
  };
  $('#lp-per').addEventListener('change', (e) => { S.periodeId = e.target.value; gambar(); });
  gambar();
  $('#lp-buat').addEventListener('click', lapBuat);
  $('#lp-xlsx').addEventListener('click', async () => {
    const b = $('#lp-xlsx'), info = $('#lp-info'); b.disabled = true; info.textContent = 'Menyusun berkas Excel… (pertama kali butuh beberapa detik)';
    try {
      const r = await eksporExcel($('#lp-per').value);
      info.textContent = 'Berkas Excel diunduh. Sheet Resume dan Final dihitung ulang otomatis saat dibuka di Excel.' + (r.tidakAda.length ? ' ' + r.tidakAda.length + ' item tidak punya baris di templat (lihat lembar Info).' : '');
      toast('Berkas Excel diunduh.');
    } catch (e) { info.textContent = e.net ? 'Unduh Excel butuh sinyal.' : e.message; toast(info.textContent, 'error'); }
    finally { b.disabled = false; }
  });
}

async function lapBuat() {
  const pid = $('#lp-per').value; if (!pid) { toast('Pilih periode dulu.', 'error'); return; }
  const btn = $('#lp-buat'); btn.disabled = true; $('#lp-info').textContent = 'Menghitung skor…';
  try {
    const daftar = (sheet) => call('list', { sheet }).then(r => (r || []).filter(x => String(x.periode_id) === String(pid))).catch(() => []);
    const [h, d, prog, ks, obs, td, wwc, fgd, rk, asal] = await Promise.all([call('skor', { periode_id: pid }), call('dashboard', { periode_id: pid }), daftar('Program'),
      call('ksRingkasan', { periode_id: pid }).catch(() => null), daftar('Observasi'), daftar('Tinjauan_Dokumen'), daftar('Wawancara'), daftar('FGD_Skor'), daftar('Program_Ringkas'), call('asal', { periode_id: pid }).then(z => z.asal || {}).catch(() => ({}))]);
    const per = S.boot.periode.find(p => String(p.periode_id) === String(pid)) || {};
    const v = Object.assign(lapAwal(), lapBaca(pid));
    lapTampil(lapHtml(h, d, per, v, prog, { ks, obs, td, wwc, fgd, rk, asal, target: lapTargetKs() }), per);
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
    try {
      const doc = lapKeWord(fr.contentDocument, fr.contentWindow);
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([doc.isi], { type: doc.mime }));
      a.download = 'Laporan-' + String(per.nama || 'penilaian').replace(/[^\w.-]+/g, '_') + '.doc'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } catch (e) { toast('Gagal membuat draf Word: ' + e.message, 'error'); }
  };
  ov.querySelector('#lap-tutup').onclick = () => ov.remove();
  ov.querySelector('#lap-cetak').onclick = () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('Cetak gagal: ' + e.message, 'error'); } };
}

// ---------- Draf Word ----------
// Word tidak membaca sebagian besar CSS (kelas bertingkat, @page bernama, data URL). Maka gaya hasil hitung browser
// disalin ke atribut style tiap elemen, halaman dibagi ke seksi Word (potret / lanskap), dan gambar ditanam sebagai MHTML.
function lapKeWord(fd, fw) {
  const pt = (px) => Math.round(parseFloat(px || 0) * 0.75 * 10) / 10;
  const hex = (c) => { const m = String(c || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/); if (!m) return ''; if (m[4] !== undefined && Number(m[4]) === 0) return ''; return '#' + [m[1], m[2], m[3]].map(x => Number(x).toString(16).padStart(2, '0')).join(''); };
  const src = fd.body, klon = src.cloneNode(true);
  const a1 = [src].concat(Array.from(src.querySelectorAll('*'))), a2 = [klon].concat(Array.from(klon.querySelectorAll('*')));
  const gambar = []; const buang = [];
  a1.forEach((el, i) => {
    const k = a2[i]; if (!k) return;
    const cs = fw.getComputedStyle(el), tag = el.tagName.toLowerCase();
    if (cs.display === 'none' || tag === 'script' || tag === 'style' || el.classList.contains('iu')) { buang.push(k); return; }
    k.removeAttribute('class'); k.removeAttribute('contenteditable');
    const st = [];
    const fam = String(cs.fontFamily || 'Arial').split(',')[0].replace(/["']/g, '').trim() || 'Arial';
    st.push(`font-family:'${fam}'`, `font-size:${pt(cs.fontSize)}pt`, `color:${hex(cs.color) || '#000000'}`);
    if (Number(cs.fontWeight) >= 600 || cs.fontWeight === 'bold') st.push('font-weight:bold'); else st.push('font-weight:normal');
    if (cs.fontStyle === 'italic') st.push('font-style:italic');
    if (cs.textTransform === 'uppercase') st.push('text-transform:uppercase');
    const bg = hex(cs.backgroundColor); if (bg && bg !== '#ffffff') st.push(`background:${bg}`, `mso-shading:${bg}`);
    if (/^(p|div|h\d|td|th|li|span)$/.test(tag)) st.push(`text-align:${cs.textAlign === 'start' ? 'left' : cs.textAlign}`);
    if (/^(p|div|h\d|li)$/.test(tag)) { st.push(`margin:${pt(cs.marginTop)}pt 0 ${pt(cs.marginBottom)}pt ${pt(cs.marginLeft)}pt`); if (cs.lineHeight !== 'normal') st.push(`line-height:${pt(cs.lineHeight)}pt`); }
    if (tag === 'td' || tag === 'th') {
      st.push(`vertical-align:${/^(top|bottom|middle)$/.test(cs.verticalAlign) ? cs.verticalAlign : 'top'}`, `padding:${pt(cs.paddingTop)}pt ${pt(cs.paddingRight)}pt ${pt(cs.paddingBottom)}pt ${pt(cs.paddingLeft)}pt`);
      const tb = el.closest('table'), lw = tb ? tb.getBoundingClientRect().width : 0, w = el.getBoundingClientRect().width;
      const wp = /%$/.test(el.style.width || '') ? el.style.width : '';   // lebar % yang ditetapkan di HTML lebih diutamakan
      if (wp) { k.setAttribute('width', wp); st.push('width:' + wp); }
      else if (lw && w && el.colSpan === 1) k.setAttribute('width', Math.max(1, Math.round(w / lw * 100)) + '%');
      if (cs.whiteSpace === 'nowrap') st.push('white-space:nowrap');
    }
    if (/^(td|th|table|div|p|h\d)$/.test(tag)) ['Top', 'Right', 'Bottom', 'Left'].forEach(sd => {
      const w = parseFloat(cs['border' + sd + 'Width']), ss = cs['border' + sd + 'Style'];
      if (w > 0 && ss !== 'none' && ss !== 'hidden') st.push(`border-${sd.toLowerCase()}:${Math.max(0.5, pt(w))}pt ${ss === 'dashed' ? 'dashed' : 'solid'} ${hex(cs['border' + sd + 'Color']) || '#000000'}`);
      else if (tag === 'td' || tag === 'th') st.push(`border-${sd.toLowerCase()}:none`);
    });
    if (tag === 'col') { st.length = 0; if (el.style.width) { st.push('width:' + el.style.width); k.setAttribute('width', el.style.width); } k.setAttribute('style', st.join(';')); return; }
    if (tag === 'table') { if (el.style.tableLayout === 'fixed') st.push('table-layout:fixed'); k.setAttribute('border', '0'); k.setAttribute('cellspacing', '0'); k.setAttribute('cellpadding', '0'); k.setAttribute('width', '100%'); st.push('border-collapse:collapse', 'width:100%', 'mso-table-lspace:0', 'mso-table-rspace:0'); }
    if (tag === 'tr' && el.parentElement && el.parentElement.tagName === 'THEAD') st.push('mso-yfti-tbllook:1184');
    if (tag === 'img') {
      const r = el.getBoundingClientRect(), w = Math.round(r.width * 0.75), h = Math.round(r.height * 0.75);
      k.setAttribute('width', Math.round(r.width)); k.setAttribute('height', Math.round(r.height)); st.length = 0; st.push(`width:${w}pt`, `height:${h}pt`);
      const s0 = el.getAttribute('src') || '';
      if (/^data:image\//.test(s0)) { const m = s0.match(/^data:(image\/[\w+.-]+);base64,(.*)$/); if (m) { const nm = 'gambar' + (gambar.length + 1) + '.' + (m[1].split('/')[1].replace('svg+xml', 'svg').replace('jpeg', 'jpg')); gambar.push({ nm, mime: m[1], b64: m[2] }); k.setAttribute('src', nm); } }
    }
    // Pindah halaman: sebelum elemen yang memulai halaman baru (h2.pb, lampiran, bagian lanskap)
    // Sampul: flex tidak dikenal Word → beri jarak atas dan antarbaris secara manual
    if (el.classList.contains('cover')) st.push('margin:110pt 0 0 0', 'text-align:center');
    if (el.parentElement && el.parentElement.classList.contains('cover')) st.push('margin:0 0 12pt 0', 'text-align:center');
    if (cs.breakAfter === 'page' || cs.pageBreakAfter === 'always') k.setAttribute('data-pba', '1');
    const lans = el.classList.contains('lanskap');
    if (lans) k.setAttribute('data-seksi', 'lanskap');
    else if (cs.breakBefore === 'page' || cs.pageBreakBefore === 'always') k.setAttribute('data-pb', '1');
    k.setAttribute('style', st.join(';'));
  });
  buang.forEach(k => k.remove());
  // Seksi Word: potret, lanskap (bagian 3.3), lalu potret lagi.
  let html = klon.innerHTML;
  const br = (seksi) => `<br clear=all style='mso-special-character:line-break;page-break-before:always${seksi ? ';mso-break-type:section-break' : ''}'>`;
  html = html.replace(/<(h[23]|div|section|p|table)([^>]*?) data-pb="1"/g, (m0, t, r) => br(false) + `<${t}${r}`);
  // Pindah halaman sesudah elemen (sampul): sisipkan penanda lalu ganti dengan pemutus halaman setelah elemen ditutup
  { const d2 = fd.createElement('div'); d2.innerHTML = html; d2.querySelectorAll('[data-pba]').forEach(e => { e.removeAttribute('data-pba'); e.insertAdjacentHTML('afterend', '<!--PBA-->'); }); html = d2.innerHTML.replace(/<!--PBA-->/g, br(false)); }
  html = html.replace(/<section([^>]*?) data-seksi="lanskap"([^>]*)>([\s\S]*?)<\/section>/, (m0, r1, r2, isi) => `</div>${br(true)}<div class="WordSection2"><div${r1}${r2}>${isi}</div></div>${br(true)}<div class="WordSection3">`);
  html = `<div class="WordSection1"><p style="text-align:right;font-family:Arial;font-size:8.5pt;font-weight:bold;margin:0">INTERNAL USE</p>${html}</div>`;
  const css = `@page WordSection1{size:595.3pt 841.9pt;margin:62pt 51pt 57pt 51pt;mso-page-orientation:portrait}div.WordSection1{page:WordSection1}
@page WordSection2{size:841.9pt 595.3pt;margin:40pt 34pt 40pt 34pt;mso-page-orientation:landscape}div.WordSection2{page:WordSection2}
@page WordSection3{size:595.3pt 841.9pt;margin:62pt 51pt 57pt 51pt;mso-page-orientation:portrait}div.WordSection3{page:WordSection3}
body{font-family:Arial;font-size:11pt}table{border-collapse:collapse;mso-table-layout-alt:fixed}p{margin:0 0 6pt 0}`;
  const judul = (fd.title || 'Laporan').replace(/[<&]/g, '');
  const page = `<html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta http-equiv="Content-Type" content="text/html; charset=utf-8"><title>${judul}</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]--><style>${css}</style></head><body lang="ID">${html}</body></html>`;
  if (!gambar.length) return { isi: '\ufeff' + page, mime: 'application/msword' };
  // MHTML: HTML + gambar sebagai bagian terlampir (Word menampilkan gambar tertanam; data URL tidak).
  const bnd = '----=_E_SCML_' + Date.now().toString(36), dasar = 'file:///C:/E_SCML/laporan_files/';
  const enc = (t) => { const u = unescape(encodeURIComponent(t)); let o = ''; for (let i = 0; i < u.length; i += 57) o += btoa(u.slice(i, i + 57)) + '\r\n'; return o; };
  let m = `MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="${bnd}"; type="text/html"\r\n\r\n--${bnd}\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ${dasar}laporan.htm\r\n\r\n${enc(page.replace(/src="(gambar\d+\.\w+)"/g, 'src="' + dasar + '$1"'))}`;
  gambar.forEach(g => { m += `\r\n--${bnd}\r\nContent-Type: ${g.mime}\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ${dasar}${g.nm}\r\n\r\n${g.b64.replace(/(.{76})/g, '$1\r\n')}\r\n`; });
  m += `\r\n--${bnd}--\r\n`;
  return { isi: m, mime: 'application/msword' };
}

const lf = (v, d = 2) => (v === null || v === undefined || isNaN(v)) ? '–' : Number(v).toFixed(d).replace('.', ',');
const lpct = (v) => lf(v * 100, 2) + '%';
const lnl = (t) => esc(t).replace(/\n/g, '<br>');

// Target sampel kuesioner dari menu Target Sampel (disimpan di browser yang sama). 0 bila belum diisi.
function lapTargetKs() {
  let s = {}; try { s = JSON.parse(localStorage.getItem('escml_sampel3') || '{}') || {}; } catch (e) { s = {}; }
  const e = Math.min(5, Number(s.e) || 5) / 100, rows = (s.strata || []).map(r => Math.max(0, Math.floor(Number(r.N) || 0))).filter(n => n > 0);
  if (rows.length) return s.mode === 'prop' ? slovin(rows.reduce((x, y) => x + y, 0), e) : rows.reduce((x, n) => x + slovin(n, e), 0);
  return slovin(Number(s.Ntot) || 0, e);
}

const LAP_METODE = { TD: 'Tinjauan Dokumen', KS: 'Kuesioner', WWC: 'Wawancara', FGD: 'FGD', OBS: 'Observasi', ANL: 'Analisa', PJ: 'Pengujian' };
const LAP_URUT = ['TD', 'KS', 'WWC', 'FGD', 'OBS', 'ANL', 'PJ'];
const lapGabung = (a) => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' & ' + a[a.length - 1];
const lapUnik = (rows, k) => new Set(rows.map(r => String(r[k] || '').trim().toLowerCase()).filter(Boolean)).size;

// Kalimat hasil per indikator (pola laporan acuan).
function lapKesimpulan(ind) {
  if (!ind.item_terisi) return `Indikator ${ind.nama} belum memiliki data penilaian.`;
  let t = `Nilai capaian pada Indikator ${ind.nama} adalah ${lf(ind.skor)} dari nilai maksimum yaitu ${lf(ind.bobot)} atau ${lpct(ind.persen)} sehingga masuk dalam kategori "${ind.kategori}".`;
  if (ind.item_terisi < ind.item_total) t += ` Catatan: baru ${ind.item_terisi} dari ${ind.item_total} item pengukuran yang terisi.`;
  return t;
}

// Rincian pengumpulan data otomatis dari isian aplikasi.
function lapRincian(d, x) {
  const ent = {}; (d.per_metode || []).forEach(m => { ent[m.sheet] = m; });
  const out = [], n = (s) => ent[s] ? ent[s].entri : 0, fn = (v) => Number(v).toLocaleString('id-ID');
  const ks = x.ks && x.ks.responden ? x.ks.responden.unik : 0;
  if (ks || n('Kuesioner')) {
    const jml = ks || n('Kuesioner'), T = x.target;
    out.push(`Penyebaran Kuesioner: ${fn(jml)} kuesioner${T ? ` / ${lf(jml / T * 100, 0)}% dari target ${fn(T)}` : ''}.`);
  }
  if (n('Tinjauan_Dokumen')) out.push(`Tinjauan Dokumen: ${fn(lapUnik(x.td, 'judul_dokumen') || n('Tinjauan_Dokumen'))} dokumen untuk ${fn(ent.Tinjauan_Dokumen.item)} item pengukuran.`);
  if (n('Observasi')) { const ar = lapUnik(x.obs, 'area'), ob = lapUnik(x.obs, 'dibuat_oleh'); out.push(`Observasi: ${fn(ar || n('Observasi'))} titik observasi${ob ? ` oleh ${fn(ob)} observer` : ''}.`); }
  if (n('FGD_Skor')) {
    const grp = new Set(x.fgd.map(r => String(r.kelompok || '-') + '|' + String(r.sesi || '').trim().toLowerCase())).size;
    const kel = [...new Set(x.fgd.map(r => String(r.kelompok || '').trim()).filter(Boolean))];
    out.push(`Focus Group Discussion: ${fn(grp)} sesi/grup${kel.length ? ` dari ${lapGabung(kel)}` : ''}.`);
  }
  if (n('Wawancara')) out.push(`Wawancara: ${fn(lapUnik(x.wwc, 'responden_id') || n('Wawancara'))} narasumber.`);
  if (n('Analisis')) out.push(`Analisa: ${fn(ent.Analisis.item)} item pengukuran.`);
  if (n('Pengujian')) out.push(`Pengujian: ${fn(n('Pengujian'))} isian untuk ${fn(ent.Pengujian.item)} item pengukuran.`);
  return out;
}

// Rangkaian pelaksanaan: baris "Tahap:" dan "- kegiatan : N Hari"; total hari dihitung.
function lapRangkaian(t) {
  let html = '<ul class="rk">', buka = false, total = 0;
  String(t || '').split('\n').map(s => s.trim()).filter(Boolean).forEach(s => {
    const m = /(\d+)\s*hari\s*$/i.exec(s); if (m && /^[-•]/.test(s)) total += Number(m[1]);
    if (/^[-•]/.test(s)) { if (!buka) { html += '<ul>'; buka = true; } html += `<li>${esc(s.replace(/^[-•]\s*/, ''))}</li>`; }
    else { if (buka) { html += '</ul>'; buka = false; } html += `<li>${esc(s.replace(/:$/, ''))} :</li>`; }
  });
  if (buka) html += '</ul>';
  return html + (total ? `<li><strong>Total Hari Pelaksanaan : ${total} Hari</strong></li>` : '') + '</ul>';
}

function lapHtml(h, d, per, v, prog, x) {
  prog = prog || []; x = x || { obs: [], td: [], wwc: [], fgd: [], target: 0 };
  const cfg = S.boot.config || {}, org = cfg.org_name || 'Perusahaan', logo = cfg.logo_url || '';
  const singkat = (cfg.org_singkat || '').trim() || org;
  const tx = (s) => String(s || '').replace(/\{perusahaan\}/g, org).replace(/\{singkatan\}/g, singkat);
  const par = (s) => tx(s).split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => `<p>${lnl(p)}</p>`).join('');
  const hc = hakCipta();
  const periodeTeks = (v.mulai && v.selesai) ? `${v.mulai} – ${v.selesai}` : `${per.nama || ''} (${per.tahun || ''})`;
  const draft = !h.lengkap || String(per.status) !== 'disetujui';
  const subKode = (s) => { const k = s.items[0] && String(s.items[0].kode).split('.'); return k && k.length >= 2 ? k[0] + '.' + k[1] : ''; };
  const reffAuto = (it) => lapGabung(LAP_URUT.filter(k => it && it.nilai && it.nilai[k] !== undefined).map(k => LAP_METODE[k]));
  const itemPer = {}; h.indikator.forEach(i => i.sub.forEach(s => s.items.forEach(it => { itemPer[String(it.kode)] = it; })));
  const progPer = {}; prog.forEach(p => { (progPer[String(p.kode_item)] = progPer[String(p.kode_item)] || []).push(p); });
  const belum = (s) => String(s || '').trim() === '' || String(s).trim() === '(belum diisi)';

  const css = `@page{size:A4;margin:22mm 18mm 20mm 18mm;@top-right{content:"INTERNAL USE";font:bold 8.5pt Arial,sans-serif;letter-spacing:.04em;color:#333}}@page lanskap{size:A4 landscape;margin:14mm 12mm 14mm 12mm;@top-right{content:"INTERNAL USE";font:bold 8.5pt Arial,sans-serif;color:#333}}.lanskap{page:lanskap;break-before:page}table.opsi-tab{font-size:7.6pt;line-height:1.3}table.opsi-tab th{background:#38A853;color:#fff;text-transform:uppercase;font-size:7pt;vertical-align:middle}table.opsi-tab td{vertical-align:middle}table.opsi-tab td.opsi-isi{vertical-align:top}table.opsi-tab .opsi-tot td{background:#38A853;color:#fff;font-weight:bold}table.opsi-tab .opsi-naik{color:#1F4E9E}table.opsi-tab .kat{-webkit-print-color-adjust:exact;print-color-adjust:exact}table.opsi-tab th,table.opsi-tab .opsi-tot td{-webkit-print-color-adjust:exact;print-color-adjust:exact}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;font-size:11pt;color:#000;line-height:1.5;margin:0}
  .iu{text-align:right;font-size:8.5pt;font-weight:bold;letter-spacing:.04em;color:#333}@media print{.iu{display:none}}
  h1{font-size:17pt;text-align:center;margin:0;line-height:1.3}h2{font-size:12.5pt;margin:20px 0 8px;page-break-after:avoid;text-transform:uppercase}h3{font-size:11.5pt;margin:14px 0 6px;page-break-after:avoid}h4{font-size:11pt;margin:10px 0 4px;page-break-after:avoid}
  p{margin:6px 0;text-align:justify}table{width:100%;border-collapse:collapse;margin:6px 0 10px;font-size:9.5pt}th,td{border:1px solid #444;padding:4px 6px;vertical-align:top;text-align:left}th{background:#e8e8e8;text-align:center}td.n,th.n{text-align:center}
  table.kv{font-size:11pt}table.kv td{border:0;padding:2px 4px}table.kv td.k{width:30%;white-space:nowrap}table.kv td.s{width:2%}
  tr{page-break-inside:avoid}.cover{text-align:center;height:240mm;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:14px;page-break-after:always}
  .cover img{max-height:100px;max-width:280px}.cover .o{font-size:15pt;font-weight:bold;margin-top:18px}.cover .l{font-weight:bold;margin-top:14px}.cover .a{text-transform:uppercase;max-width:150mm}.pb{page-break-before:always}
  .fig{text-align:center;margin:10px 0}.fig img{max-width:100%;max-height:150mm}.fig div{font-size:9.5pt;font-style:italic;margin-top:4px}
  ol.ab{list-style:lower-alpha;margin:4px 0 8px 22px;padding:0}ul.ds,ul.rk{margin:4px 0 8px 22px;padding:0}ul.rk ul{list-style:'- ';margin:0 0 4px 22px}
  .ttd{display:flex;gap:10px;margin-top:14px;page-break-inside:avoid}.ttd div{flex:1;text-align:center}.ttd .sp{height:70px}
  .draft{border:2px dashed #b00;color:#b00;padding:6px 10px;margin:8px 0;font-weight:bold}.kat{font-weight:bold}.kecil{font-size:9pt;color:#444}.mrg{font-style:italic;color:#555}
  .foot{margin-top:24px;font-size:8pt;color:#555;border-top:1px solid #999;padding-top:4px}`;

  // ---- sampul
  let b = `<div class="iu">INTERNAL USE</div><div class="cover">${logo ? `<img src="${esc(logo)}" alt="Logo">` : ''}
    <h1>LAPORAN PELAKSANAAN PENILAIAN TINGKAT<br>PENCAPAIAN KINERJA KESELAMATAN<br>PERTAMBANGAN</h1>
    <div class="o">${esc(org.toUpperCase())}</div>
    ${cfg.alamat ? `<div class="l">ALAMAT KANTOR PUSAT :</div><div class="a">${esc(cfg.alamat)}</div>` : ''}
    ${v.site ? `<div class="l">ALAMAT KANTOR SITE :</div><div class="a">${esc(v.site)}</div>` : ''}
    <div class="l">PELAKSANAAN PENGUKURAN :</div><div class="a">${esc(periodeTeks)}</div></div>`;
  if (draft) b += `<div class="draft">DRAFT: ${h.lengkap ? '' : 'data pengukuran belum lengkap atau ada nilai di luar rentang. '}${String(per.status) !== 'disetujui' ? 'Status periode belum "Disetujui".' : ''}</div>`;

  // ---- 1. latar belakang
  const alasan = String(v.alasan || '').split('\n').map(s => s.trim().replace(/^[a-z]\.\s*|^[-•]\s*/i, '')).filter(Boolean);
  b += `<h2>1. Latar Belakang</h2>${par(v.dasar)}${par(v.latar)}
    <p>${esc(org)}${singkat !== org ? `, yang selanjutnya disingkat ${esc(singkat)}` : ''}.${alasan.length ? ' Penilaian dilatarbelakangi :' : ''}</p>
    ${alasan.length ? `<ol class="ab">${alasan.map(s => `<li>${esc(tx(s))},</li>`).join('').replace(/,<\/li>$/, '.</li>')}</ol>` : ''}`;

  // ---- 2. gambaran umum
  const kv = (k, val) => val ? `<tr><td class="k">${esc(k)}</td><td class="s">:</td><td>${val}</td></tr>` : '';
  const pejabat = String(v.pejabat || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => { const i = s.indexOf(':'); return i > 0 ? kv(s.slice(0, i).trim(), esc(s.slice(i + 1).trim())) : kv(s, ''); }).join('');
  b += `<h2>2. Gambaran Umum</h2><p>Adapun gambaran umum ${esc(singkat)} adalah sebagai berikut :</p>
    <h3>2.1 Domisili dan Legalitas</h3><table class="kv"><tbody>
    ${kv('Nama Perusahaan', esc(org))}${kv('Alamat Perusahaan', esc(cfg.alamat || ''))}${kv('Alamat Site', esc(v.site || ''))}
    ${kv('Jenis Perizinan', esc(v.perizinan || ''))}${kv('Jenis Komoditas', esc(v.komoditas || ''))}${pejabat}
    ${kv('Jumlah Pekerja', v.pekerja ? esc(v.pekerja) + ' (pada saat penilaian dilakukan).' : '')}</tbody></table>${par(v.legal)}`;
  b += `<h3>2.2 Kegiatan Perusahaan</h3>${par(v.kegiatan) || '<p class="mrg">(Uraian kegiatan perusahaan belum diisi.)</p>'}`;
  if (v.gambar_proses) b += `<div class="fig"><img src="${esc(v.gambar_proses)}" alt="Proses kegiatan"><div>Gambar 1. Proses kegiatan di ${esc(org)}</div></div>`;
  if (v.pekerja) b += `<p>Pada saat penilaian dilakukan, jumlah tenaga kerja ${esc(org)} adalah sebanyak ${esc(v.pekerja)} orang${v.pekerja_rinci ? ', ' + esc(tx(v.pekerja_rinci).replace(/^,\s*/, '')) : ''}.</p>`;
  if (v.gambar_org) b += `<p>Struktur Organisasi ${esc(org)} adalah sebagai berikut:</p><div class="fig"><img src="${esc(v.gambar_org)}" alt="Struktur organisasi"><div>Gambar ${v.gambar_proses ? 2 : 1}. Struktur organisasi ${esc(org)}</div></div>`;
  const tim = String(v.tim || '').split('\n').map(s => s.trim()).filter(Boolean);
  b += `<h3>2.3 Metode Penilaian</h3>
    <h4>2.3.1 Penentuan Ruang Lingkup Penilaian</h4><ul class="ds"><li>${esc(tx(v.ruang))}</li></ul>
    <h4>2.3.2 Penentuan Tim Penilai &amp; Subject Matter Expert (SME) :</h4>${tim.length ? `<ul class="ds">${tim.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : '<p class="mrg">(Tim penilai belum diisi.)</p>'}
    <h4>2.3.3 Penentuan Metode dan Alat Ukur</h4>${par(v.metode)}
    <h4>2.3.4 Rangkaian Pelaksanaan</h4>${lapRangkaian(v.rangkaian)}
    <h3>2.4 Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan</h3>${par(v.p24)}
    <ul class="ds">${h.indikator.map(i => `<li>${esc(i.nama)}</li>`).join('')}</ul>`;

  // ---- 3. ringkasan dan hasil
  const rincian = String(v.rincian || '').trim() ? v.rincian.split('\n').map(s => s.trim()).filter(Boolean) : lapRincian(d, x);
  const dipakai = (d.per_metode || []).filter(m => m.entri).map(m => String(METODE_LABEL_LAP[m.sheet] || m.sheet).toLowerCase());
  b += `<h2 class="pb">3. Ringkasan Laporan Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan</h2>
    <p>Proses pengambilan data penilaian tingkat pencapaian kinerja keselamatan pertambangan di ${esc(singkat)} telah mengikuti kaidah yang tertuang dalam Kepdirjen Minerba Nomor 10.K/MB.01/DJB.T/2023. Data dikumpulkan melalui ${esc(lapGabung(dipakai).replace(' & ', ' dan ')) || 'metode yang ditetapkan'} dengan rincian sebagai berikut:</p>
    ${rincian.length ? `<ul class="ds">${rincian.map(s => `<li>${esc(tx(s))}</li>`).join('')}</ul>` : '<p class="mrg">(Belum ada data yang dikumpulkan.)</p>'}
    <h3>3.1 Hasil Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan</h3>
    <p>Hasil Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan yang dilaksanakan terhadap ${esc(singkat)}${v.mulai ? ` adalah sejak tanggal ${esc(v.mulai)}` : ''}, dengan memperoleh informasi berikut :</p>`;
  h.indikator.forEach((ind, ix) => {
    const no = ix + 1;
    b += `<h4>3.1.${no} ${esc(ind.nama)}</h4><table><thead><tr><th style="width:7%">No</th><th>Parameter</th><th style="width:12%">Nilai Maksimum</th><th style="width:14%">Nilai Capaian</th><th style="width:14%">Kategori Pencapaian</th></tr></thead><tbody>
      <tr><th class="n">${no}</th><th style="text-align:left">${esc(ind.nama)}</th><th class="n">${lf(ind.bobot)}</th><th class="n">${lf(ind.skor)}<br>${lpct(ind.persen)}</th><th class="n" rowspan="${ind.sub.length + 1}">${esc(ind.kategori || 'Belum ada data')}</th></tr>` +
      ind.sub.map(s => `<tr><td class="n">${esc(subKode(s))}</td><td>${esc(s.nama)}</td><td class="n">${lf(s.bobot)}</td><td class="n">${lf(s.skor)}</td></tr>`).join('') + '</tbody></table>';
    // catatan per item: baris program (temuan + opsi), lalu item < 4 tanpa program
    const grup = ind.sub.map(s => {
      const rows = [];
      s.items.forEach(it => {
        const ps = progPer[String(it.kode)] || [];
        // Temuan kosong → catatan dari sumber nilai terendah (backend 1.9.0 'asal'); Reff ikut metode sumbernya.
        const at = (x && x.asal && x.asal[String(it.kode)]) ? asalTeks(x.asal[String(it.kode)]) : { temuan: '', reff: '' };
        ps.forEach(p => rows.push({ kode: it.kode, temuan: belum(p.temuan) ? at.temuan : p.temuan, reff: String(p.reff || '').trim() || (belum(p.temuan) && at.reff) || reffAuto(it), opsi: belum(p.opsi_program) ? '' : p.opsi_program, x: it.x }));
        if (!ps.length && (it.x == null || it.x < 4)) rows.push({ kode: it.kode, temuan: at.temuan, reff: at.reff || reffAuto(it), opsi: '', x: it.x, tanpa: true });
      });
      return { s, rows };
    }).filter(g => g.rows.length);
    const kes = String(v['kes' + ind.kode] || '').trim() ? tx(v['kes' + ind.kode]) : lapKesimpulan(ind);
    b += `<p>${lnl(kes)}${grup.length ? ` Beberapa catatan pada indikator ${esc(ind.nama)} adalah:` : ''}</p>`;
    if (grup.length) b += `<table><thead><tr><th style="width:22%">Parameter</th><th style="width:36%">Catatan per Item Pengukuran</th><th>Opsi Program</th></tr></thead><tbody>` +
      grup.map(g => g.rows.map((r, i) => `<tr>${i === 0 ? `<td rowspan="${g.rows.length}">${esc(subKode(g.s))} ${esc(g.s.nama)}</td>` : ''}<td><strong>${esc(r.kode)}</strong> ${r.temuan ? lnl(tx(r.temuan)) : `<span class="mrg">Nilai ${r.x == null ? 'belum ada' : lf(r.x)}. Catatan belum diisi di menu Program Peningkatan.</span>`}${r.reff ? `<br>Reff: ${esc(r.reff)}` : ''}</td><td>${r.opsi ? lnl(tx(r.opsi)) : ''}</td></tr>`).join('')).join('') + '</tbody></table>';
  });
  b += `<h3>3.2 Tingkat Pencapaian Kinerja Keselamatan Pertambangan</h3>
    <p>Selanjutnya, berdasarkan Petunjuk Teknis Penilaian Tingkat Pencapaian Kinerja Keselamatan Pertambangan, maka nilai capaian ${esc(singkat)} adalah ${lf(h.total)} dan termasuk dalam Tingkat Pencapaian Kinerja "${esc(h.kategori || 'Belum ada data')}".</p>
    <table><thead><tr><th>No</th><th>Indikator</th><th>Nilai Maksimum</th><th>Nilai Capaian</th><th>Kategori Pencapaian</th></tr></thead><tbody>` +
    h.indikator.map((i, ix) => `<tr><td class="n">${ix + 1}</td><td>${esc(i.nama)}</td><td class="n">${lf(i.bobot)}</td><td class="n">${lf(i.skor)} (${lpct(i.persen)})</td><td class="n">${esc(i.kategori || '–')}</td></tr>`).join('') +
    `<tr><th></th><th style="text-align:left">Total</th><th class="n">1,00</th><th class="n">${lf(h.total)}</th><th class="n">${esc(h.kategori || '–')}</th></tr></tbody></table>` +
    (h.wajib_ulang ? `<p><strong>Penilaian ulang wajib dilakukan tahun berikutnya</strong> (Kepdirjen C.8–C.11) karena: ${esc(h.alasan.join('; '))}. Penilaian ulang untuk seluruh indikator paling lama 3 tahun sejak penilaian terakhir.</p>` : '');

  // ---- 3.3 opsi program per parameter (format RKAB tahun berikutnya)
  const opsiD = opsiSusun(h, prog, (x && x.rk) || [], per.periode_id);
  b += `<section class="lanskap"><h3>3.3 Opsi Program Peningkatan Tahun ${esc(per.tahun ? Number(per.tahun) + 1 : '')}</h3>
    <p class="kecil">Ringkasan per parameter dari menu Program Peningkatan. Nilai target = item yang memiliki program memakai target nilainya, item lain tetap pada nilai saat ini; target kategori dihitung dengan batas kategori indikator. Rincian per item ada di Lampiran 3.</p>
    ${opsiTabelHtml(opsiD, per.tahun, false)}</section>`;

  // ---- 4. lampiran dan pengesahan
  const t = (n, judul, jab) => `<div><div>${judul}</div><div class="sp"></div><div><strong>${esc(cfg['ttd' + n + '_nama'] || '................................')}</strong></div><div>${esc(cfg['ttd' + n + '_jabatan'] || jab)}</div></div>`;
  b += `<h2 class="pb">4. Lampiran – Lampiran</h2><ol><li>Formulir Indikator, Parameter dan Item Pengukuran</li><li>Resume dan Hasil Pengukuran</li><li>Rekomendasi Program Peningkatan Kinerja untuk RKAB.</li></ol>
    ${par(v.penutup)}<p style="text-align:right;margin-top:18px">${esc(v.kota || '..........')}, ${esc(v.tgl || '..........')}</p>
    <div class="ttd">${t(1, 'Dibuat Oleh,', 'Lead Assessor')}${t(2, 'Diketahui Oleh,', '')}${t(3, 'Disetujui Oleh,', '')}</div>`;

  // Lampiran 1: formulir item
  b += `<h3 class="pb">Lampiran 1. Formulir Indikator, Parameter dan Item Pengukuran</h3><table><thead><tr><th style="width:9%">Kode</th><th>Indikator / Parameter / Item Pengukuran</th><th style="width:26%">Metode dan Alat Ukur</th></tr></thead><tbody>` +
    h.indikator.map((i, ix) => `<tr><th class="n">${ix + 1}</th><th colspan="2" style="text-align:left">${esc(i.nama)} (bobot ${lf(i.bobot)})</th></tr>` + i.sub.map(s => `<tr><td class="n"><strong>${esc(subKode(s))}</strong></td><td colspan="2"><strong>${esc(s.nama)}</strong> (bobot ${lf(s.bobot)})</td></tr>` +
      s.items.map(it => `<tr><td class="n">${esc(it.kode)}</td><td>${esc(it.item)}</td><td>${esc((it.metode || []).map(k => LAP_METODE[k] || k).join(', '))}</td></tr>`).join('')).join('')).join('') + '</tbody></table>';
  // Lampiran 2: resume nilai per metode
  b += `<h3 class="pb">Lampiran 2. Resume dan Hasil Pengukuran</h3><p class="kecil">Nilai tiap metode per item (skala 1–5). "Nilai" = nilai terendah di antara metode yang menilai item. Nilai sub-parameter = jumlah nilai item ÷ (jumlah item × 5) × bobot.</p>` +
    h.indikator.map((ind, ix) => `<table><thead><tr><th style="width:44%">${ix + 1}. ${esc(ind.nama)}</th>${LAP_URUT.map(k => `<th class="n">${k}</th>`).join('')}<th class="n">Nilai</th></tr></thead><tbody>` +
      ind.sub.map(s => `<tr><th colspan="9" style="text-align:left">${esc(subKode(s))} ${esc(s.nama)} · bobot ${lf(s.bobot)} · capaian ${lf(s.skor, 4)}</th></tr>` + s.items.map(it => `<tr><td><strong>${esc(it.kode)}</strong> ${esc(it.item)}</td>${LAP_URUT.map(k => `<td class="n">${it.nilai[k] !== undefined ? lf(it.nilai[k]) : ''}</td>`).join('')}<td class="n"><strong>${it.x == null ? '–' : lf(it.x)}</strong></td></tr>`).join('')).join('') +
      `<tr><th style="text-align:left">Nilai indikator</th><th colspan="8" class="n">${lf(ind.skor, 4)} dari ${lf(ind.bobot)} (${lpct(ind.persen)}) · ${esc(ind.kategori || '–')}</th></tr></tbody></table>`).join('');
  // Lampiran 3: rekomendasi program RKAB
  const nilaiTeks = (k) => `${esc(k)} (${itemPer[k] && itemPer[k].x != null ? lf(itemPer[k].x, 1) : '–'})`;
  const ket = (p) => [p.pic ? 'PIC: ' + p.pic : '', p.due_date ? 'Tenggat: ' + p.due_date : '', p.status || '', p.keterangan || ''].filter(Boolean).map(esc).join('<br>');
  const barisA = [];
  h.indikator.forEach((i, ix) => i.sub.forEach(s => {
    const sk = s.bobot ? s.skor / s.bobot : 0;
    const progSub = []; s.items.forEach(it => (progPer[String(it.kode)] || []).forEach(p => progSub.push(p)));
    const tanpa = s.items.filter(it => (it.x == null || it.x < 4) && !progPer[String(it.kode)]);
    progSub.forEach(p => barisA.push(`<tr><td class="n">${ix + 1}</td><td>${esc(subKode(s))} ${esc(s.nama)}</td><td class="n">${lpct(sk)}</td><td>${nilaiTeks(String(p.kode_item))}</td><td>${belum(p.opsi_program) ? '' : lnl(tx(p.opsi_program))}</td><td>${esc(p.durasi || '')}</td><td>${lnl(p.sasaran || '')}</td><td class="n">${p.target_nilai !== '' && p.target_nilai != null ? lf(Number(p.target_nilai), 1) : ''}</td><td class="kecil">${ket(p)}</td></tr>`));
    if (tanpa.length) barisA.push(`<tr><td class="n">${ix + 1}</td><td>${esc(subKode(s))} ${esc(s.nama)}</td><td class="n">${lpct(sk)}</td><td>${tanpa.map(it => nilaiTeks(String(it.kode))).join(', ')}</td><td></td><td></td><td></td><td></td><td></td></tr>`);
  }));
  b += `<h3 class="pb">Lampiran 3. Rekomendasi Program Peningkatan Kinerja untuk RKAB</h3><p class="kecil">Dasar: Kepdirjen bagian G. Program yang disahkan Komite Keselamatan Pertambangan wajib dimuat di RKAB K3 tahun berikutnya dengan target peningkatan nilai dalam 1 tahun. Baris program diambil dari menu Program Peningkatan; item dengan nilai di bawah 4 (Proaktif) yang belum punya program ditampilkan dengan kolom program kosong.</p>
  <table><thead><tr><th>Indikator</th><th>Parameter</th><th>Nilai Capaian</th><th>Item Pengukuran Terkait</th><th>Opsi Program Peningkatan</th><th>Durasi</th><th>Sasaran</th><th>Target Nilai</th><th>Ket.</th></tr></thead><tbody>` +
    (barisA.join('') || '<tr><td colspan="9">Semua item bernilai 4 atau lebih dan belum ada program.</td></tr>') + '</tbody></table>';
  b += `<div class="foot">${esc(hc.kalimat)}</div>`;
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Laporan Penilaian ${esc(per.nama || '')}</title><style>${css}</style></head><body>${b}</body></html>`;
}

const METODE_LABEL_LAP = { Tinjauan_Dokumen: 'Tinjauan Dokumen', Kuesioner: 'Kuesioner', Wawancara: 'Wawancara', FGD_Skor: 'FGD', Observasi: 'Observasi', Analisis: 'Analisis', Pengujian: 'Pengujian' };

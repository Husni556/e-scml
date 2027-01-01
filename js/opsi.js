/* E_SCML — Opsi Program Peningkatan per parameter (format laporan "Opsi Program Peningkatan Tahun N+1").
   Sumber: isian per item di menu Program Peningkatan + skor periode + ringkasan tulis ulang (sheet Program_Ringkas).
   Dipakai bersama oleh menu Program (tampilan per parameter), Laporan, dan Unduh Excel. */
'use strict';

const OPSI_KAT = ['Dasar', 'Reaktif', 'Terencana', 'Proaktif', 'Resilient'];
// Warna kategori mengikuti contoh laporan (merah = Reaktif, kuning = Terencana, hijau = Proaktif/Resilient).
const OPSI_WARNA = { Dasar: ['#7F1D1D', '#FFFFFF'], Reaktif: ['#E8443A', '#FFFFFF'], Terencana: ['#FFFF66', '#1F1F1F'], Proaktif: ['#92D050', '#1F1F1F'], Resilient: ['#00B050', '#FFFFFF'] };

function opsiKategori(nilai, batas) {
  const x = Math.round(Number(nilai) * 1e6) / 1e6; let i = 0;
  while (i < batas.length && x >= batas[i]) i++;
  return OPSI_KAT[i];
}
function opsiSubKode(s) { const k = s.items[0] && String(s.items[0].kode).split('.'); return k && k.length >= 2 ? k[0] + '.' + k[1] : ''; }
const opsiBelum = (v) => { const t = String(v == null ? '' : v).trim(); return !t || /^\(belum diisi\)$/i.test(t); };
// Pecah teks jadi butir: per baris, juga "1. … 2. …" dalam satu baris; buang nomor/tanda di depan.
function opsiButir(t) {
  if (opsiBelum(t)) return [];
  return String(t).split(/\r?\n|\s+(?=\d{1,2}[.)]\s+\S)/).map(x => x.replace(/^\s*(\d{1,2}[.)]|[-•*–])\s*/, '').trim()).filter(Boolean);
}
function opsiUnik(arr) { const o = [], l = new Set(); arr.forEach(x => { const k = x.toLowerCase().replace(/\s+/g, ' '); if (!l.has(k)) { l.add(k); o.push(x); } }); return o; }

// h = hasil skor; prog = baris Program periode ini; ringkas = baris Program_Ringkas periode ini.
// Target item: target_nilai tertinggi dari baris programnya (tidak lebih rendah dari nilai sekarang); item tanpa program tetap di nilai sekarang.
function opsiSusun(h, prog, ringkas, pid) {
  const perItem = {}; (prog || []).forEach(p => { (perItem[String(p.kode_item)] = perItem[String(p.kode_item)] || []).push(p); });
  const rk = {}; (ringkas || []).forEach(r => { const k = String(r.id || '').split('|').pop() || String(r.parameter || ''); if (String(r.periode_id) === String(pid)) rk[k] = r; });
  let totalNow = 0, totalTarget = 0;
  const ind = h.indikator.map((i, ix) => {
    let tInd = 0;
    const subs = i.sub.map(s => {
      const kode = opsiSubKode(s), ps = [];
      let jml = 0;
      s.items.forEach(it => {
        const rows = perItem[String(it.kode)] || []; rows.forEach(p => ps.push(p));
        const x = it.x == null ? 0 : Number(it.x);
        const tt = rows.map(p => Number(String(p.target_nilai).replace(',', '.'))).filter(v => !isNaN(v) && v >= 1 && v <= 5);
        jml += tt.length ? Math.max(x, Math.max.apply(null, tt)) : x;
      });
      const target = s.items.length ? jml / (s.items.length * 5) * s.bobot : 0;
      tInd += target;
      const auto = {
        opsi: opsiUnik([].concat.apply([], ps.map(p => opsiButir(p.opsi_program)))),
        durasi: opsiUnik(ps.map(p => String(p.durasi || '').trim()).filter(Boolean)),
        sasaran: opsiUnik([].concat.apply([], ps.map(p => opsiButir(p.sasaran))))
      };
      const r = rk[kode];
      const pakai = (f, a) => r && String(r[f] || '').trim() ? opsiButir(r[f]).length ? opsiButir(r[f]) : [String(r[f]).trim()] : a;
      return { kode, nama: s.nama, bobot: s.bobot, skor: s.skor, target, nProgram: ps.length, auto, ubah: r || null,
        opsi: pakai('opsi_program', auto.opsi), durasi: pakai('durasi', auto.durasi), sasaran: pakai('sasaran', auto.sasaran) };
    });
    totalNow += i.skor; totalTarget += tInd;
    return { no: ix + 1, kode: i.kode, nama: i.nama, bobot: i.bobot, skor: i.skor, kategori: i.kategori, batas: i.batas, subs, target: tInd, targetKat: i.batas ? opsiKategori(tInd, i.batas) : '' };
  });
  return { ind, total: totalNow, totalTarget, totalKat: h.batas_total ? opsiKategori(totalTarget, h.batas_total) : '' };
}

const opsiF = (v) => (Math.round(Number(v || 0) * 100) / 100).toFixed(2).replace('.', ',');
const opsiEsc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function opsiSel(k) { const w = OPSI_WARNA[k]; return w ? `background:${w[0]};color:${w[1]};` : ''; }
const opsiDaftar = (a) => a.length ? a.map(x => '- ' + opsiEsc(x)).join('<br>') : '';
const opsiSatu = (a) => a.length <= 1 ? opsiEsc(a[0] || '') : a.map(x => '- ' + opsiEsc(x)).join('<br>');

// Tabel HTML format laporan. tahun = tahun periode (capaian); target = tahun + 1. edit = tampilkan tombol tulis ulang.
function opsiTabelHtml(d, tahun, edit) {
  const th = (t, w) => `<th style="${w ? 'width:' + w + ';' : ''}">${t}</th>`;
  const thn = Number(tahun) || '', thn1 = thn ? thn + 1 : '';
  // Lebar kolom tetap (jumlah 100%) di sel kepala: dipakai layar, PDF, Word, dan LibreOffice (yang hanya membaca lebar baris pertama).
  let b = `<table class="opsi-tab" style="width:100%">${''}<thead><tr>${th('No', '3%')}${th('Indikator', '10%')}${th('Parameter', '17%')}${th('Nilai Maksimum', '5%')}${th('Nilai Capaian ' + thn, '5%')}${th('Kategori Capaian', '7%')}${th('Opsi Program', '30%')}${th('Rencana Durasi Pelaksanaan', '7%')}${th('Sasaran Program', '8%')}${th('Nilai Target ' + thn1, '4%')}${th('Target Kategori Capaian', '4%')}</tr></thead><tbody>`;
  d.ind.forEach(i => {
    const n = i.subs.length + 1;
    i.subs.forEach((s, k) => {
      const naik = s.target > s.skor + 1e-9;
      b += `<tr>${k === 0 ? `<td class="n" rowspan="${n}">${i.no}</td><td rowspan="${i.subs.length}"><strong>${opsiEsc(i.nama)}</strong></td>` : ''}
        <td><strong>${opsiEsc(s.kode)}</strong>&nbsp; ${opsiEsc(s.nama)}</td><td class="n">${opsiF(s.bobot)}</td><td class="n">${opsiF(s.skor)}</td>
        ${k === 0 ? `<td class="n kat" rowspan="${i.subs.length}" style="${opsiSel(i.kategori)}"><strong>${opsiEsc(i.kategori || '–')}</strong></td>` : ''}
        <td class="opsi-isi">${opsiDaftar(s.opsi) || '<span class="opsi-kosong">–</span>'}${edit ? `<div class="opsi-aksi">${s.ubah ? '<span class="opsi-tanda">ditulis ulang</span> ' : ''}<button type="button" class="btn ghost" data-opsi-ubah="${opsiEsc(s.kode)}">Tulis ulang ringkasan</button></div>` : ''}</td>
        <td class="n">${opsiSatu(s.durasi)}</td><td class="n">${opsiSatu(s.sasaran)}</td>
        <td class="n${naik ? ' opsi-naik' : ''}">${opsiF(s.target)}</td>
        ${k === 0 ? `<td class="n kat" rowspan="${i.subs.length}" style="${opsiSel(i.targetKat)}"><strong>${opsiEsc(i.targetKat || '–')}</strong></td>` : ''}</tr>`;
    });
    b += `<tr class="opsi-tot"><td colspan="2">Total Nilai Indikator</td><td class="n">${opsiF(i.bobot)}</td><td class="n">${opsiF(i.skor)}</td><td colspan="4"></td><td class="n">${opsiF(i.target)}</td><td></td></tr>`;
  });
  b += `<tr class="opsi-tot"><td colspan="3">Total Nilai</td><td class="n">1,00</td><td class="n">${opsiF(d.total)}</td><td colspan="4"></td><td class="n">${opsiF(d.totalTarget)}</td><td class="n">${opsiEsc(d.totalKat || '')}</td></tr></tbody></table>`;
  return b;
}

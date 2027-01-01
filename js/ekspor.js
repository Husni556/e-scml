// Unduh hasil penilaian dalam format workbook penilaian (sheet Method, KS, FGD, OBS, TD, WWC, ANL, PJ, Resume, Final).
// Templat data/templat_penilaian.xlsx berisi rubrik dan rumus Resume/Final; aplikasi hanya mengisi nilai per metode,
// lalu Excel menghitung ulang Resume dan Final saat berkas dibuka. Pustaka ExcelJS (MIT) dimuat saat tombol ditekan.
'use strict';

const EKS_KATEGORI = ['Dasar', 'Reaktif', 'Terencana', 'Proaktif', 'Resilient'];
let EKS_LIB = null;
function eksMuatPustaka() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  if (EKS_LIB) return EKS_LIB;
  EKS_LIB = new Promise((ok, gagal) => {
    const s = document.createElement('script'); s.src = 'js/vendor/exceljs.min.js';
    s.onload = () => window.ExcelJS ? ok(window.ExcelJS) : gagal(new Error('Pustaka Excel gagal dimuat.'));
    s.onerror = () => { EKS_LIB = null; gagal(new Error('Pustaka Excel gagal dimuat. Periksa sinyal lalu coba lagi.')); };
    document.head.appendChild(s);
  });
  return EKS_LIB;
}

const eksKode = (v) => { const s = String(v == null ? '' : (v.result !== undefined ? v.result : v)).trim(); return /^\d+\.\d+\.\d+$/.test(s) ? s : ''; };
const eksAngka = (v) => { const x = Number(String(v).replace(',', '.')); return isFinite(x) && x >= 1 && x <= 5 ? x : null; };
const eksRata = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const eksBulat = (x) => x == null ? null : Math.round(x * 10000) / 10000;

// Kelompokkan isian satu item per unit (narasumber, area, grup) lalu rata-rata tiap unit.
function eksUnit(rows, kunci, label) {
  const g = {};
  rows.forEach(r => { const x = eksAngka(r.skor); if (x == null) return; const k = kunci(r); (g[k] = g[k] || { label: label(r), v: [], r }).v.push(x); });
  return Object.values(g).map(u => ({ label: u.label, nilai: eksRata(u.v), r: u.r }));
}

// Isi satu baris item. kolom: daftar huruf kolom; nilai null = biarkan kosong.
function eksTulis(ws, baris, isian) {
  Object.keys(isian).forEach(col => {
    const v = isian[col]; if (v === undefined) return;
    const c = ws.getCell(col + baris);
    if (v && typeof v === 'object' && 'catatan' in v) { c.value = v.nilai == null ? null : v.nilai; if (v.catatan) c.note = v.catatan; }
    else c.value = v === '' ? null : v;
  });
}

function eksPetaBaris(ws) {
  const peta = {};
  ws.eachRow({ includeEmpty: false }, (row, n) => { const k = eksKode(row.getCell(1).value); if (k && !peta[k]) peta[k] = n; });
  return peta;
}

// Lembar "Opsi Program": format "Opsi Program Peningkatan Tahun N+1" per parameter (sama dengan tabel 3.3 laporan).
function eksOpsiSheet(wb, d, per) {
  const old = wb.getWorksheet('Opsi Program'); if (old) wb.removeWorksheet(old.id);
  const ws = wb.addWorksheet('Opsi Program', { properties: { tabColor: { argb: 'FF38A853' } }, pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  const thn = Number(per.tahun) || '', thn1 = thn ? thn + 1 : '';
  ws.columns = [5, 22, 6, 32, 10, 10, 12, 70, 13, 16, 10, 13].map(w => ({ width: w }));
  ws.mergeCells('A1:L1'); ws.getCell('A1').value = 'OPSI PROGRAM PENINGKATAN TAHUN ' + thn1; ws.getCell('A1').font = { bold: true, size: 16 };
  const hijau = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF38A853' } }, garis = { style: 'thin', color: { argb: 'FF000000' } };
  const kotak = { top: garis, left: garis, bottom: garis, right: garis };
  const hd = ['NO', 'INDIKATOR', 'PARAMETER', '', 'NILAI MAKSIMUM', 'NILAI CAPAIAN ' + thn, 'KATEGORI CAPAIAN', 'OPSI PROGRAM', 'RENCANA DURASI PELAKSANAAN', 'SASARAN PROGRAM', 'NILAI TARGET ' + thn1, 'TARGET KATEGORI CAPAIAN'];
  const rh = ws.getRow(3); hd.forEach((t, i) => { rh.getCell(i + 1).value = t; }); ws.mergeCells('C3:D3'); rh.height = 42;
  rh.eachCell({ includeEmpty: true }, c => { c.fill = hijau; c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9 }; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; c.border = kotak; });
  const warna = (k) => { const w = OPSI_WARNA[k]; return w ? { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + w[0].slice(1) } }, font: { bold: true, color: { argb: 'FF' + w[1].slice(1) } } } : {}; };
  const daftar = (a) => a.map(x => '- ' + x).join('\n'), satu = (a) => a.length <= 1 ? (a[0] || '') : daftar(a);
  let r = 4;
  d.ind.forEach(i => {
    const r0 = r;
    i.subs.forEach(s => {
      const row = ws.getRow(r);
      row.values = [i.no, i.nama, s.kode, s.nama, s.bobot, Math.round(s.skor * 10000) / 10000, i.kategori || '', daftar(s.opsi), satu(s.durasi), satu(s.sasaran), Math.round(s.target * 10000) / 10000, i.targetKat || ''];
      row.height = Math.max(30, 13 * Math.max(1, s.opsi.length, s.sasaran.length));
      r++;
    });
    const rt = ws.getRow(r); rt.values = ['', 'Total Nilai Indikator', '', '', i.bobot, Math.round(i.skor * 10000) / 10000, '', '', '', '', Math.round(i.target * 10000) / 10000, ''];
    ws.mergeCells(r, 2, r, 4); rt.eachCell({ includeEmpty: true }, c => { c.fill = hijau; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; });
    if (i.subs.length) {
      ws.mergeCells(r0, 1, r, 1); if (i.subs.length > 1) { ws.mergeCells(r0, 2, r - 1, 2); ws.mergeCells(r0, 7, r - 1, 7); ws.mergeCells(r0, 12, r - 1, 12); }
      Object.assign(ws.getCell(r0, 7), warna(i.kategori)); Object.assign(ws.getCell(r0, 12), warna(i.targetKat));
    }
    r++;
  });
  const rg = ws.getRow(r); rg.values = ['', 'Total Nilai', '', '', 1, Math.round(d.total * 10000) / 10000, '', '', '', '', Math.round(d.totalTarget * 10000) / 10000, d.totalKat || ''];
  ws.mergeCells(r, 1, r, 4); rg.eachCell({ includeEmpty: true }, c => { c.fill = hijau; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; });
  for (let y = 4; y <= r; y++) {
    ws.getRow(y).eachCell({ includeEmpty: true }, (c, x) => {
      c.border = kotak;
      c.alignment = { vertical: x === 8 ? 'top' : 'middle', horizontal: [1, 3, 5, 6, 7, 9, 10, 11, 12].includes(x) ? 'center' : 'left', wrapText: true };
      if ([5, 6, 11].includes(x)) c.numFmt = '0.00';
      if (!c.font || !c.font.bold) c.font = Object.assign({ size: 9 }, c.font || {});
    });
  }
  ws.views = [{ state: 'frozen', ySplit: 3 }];
  return ws;
}

async function eksporExcel(pid) {
  if (!pid) throw new Error('Pilih periode dulu.');
  const per = S.boot.periode.find(p => String(p.periode_id) === String(pid)) || {};
  const daftar = (sheet) => call('list', { sheet }).then(r => (r || []).filter(x => String(x.periode_id) === String(pid))).catch(() => []);
  const [ExcelJS, tpl, h, td, anl, pj, obs, wwc, fgd, ks, resp, prog, rk] = await Promise.all([
    eksMuatPustaka(),
    fetch('data/templat_penilaian.xlsx', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('Templat Excel tidak ditemukan (data/templat_penilaian.xlsx).'); return r.arrayBuffer(); }),
    call('skor', { periode_id: pid }), daftar('Tinjauan_Dokumen'), daftar('Analisis'), daftar('Pengujian'), daftar('Observasi'), daftar('Wawancara'), daftar('FGD_Skor'), daftar('Kuesioner'),
    call('list', { sheet: 'Responden' }).catch(() => []), daftar('Program'), daftar('Program_Ringkas')
  ]);
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(tpl);
  const item = {}; h.indikator.forEach(i => i.sub.forEach(s => s.items.forEach(it => { item[String(it.kode)] = it; })));
  const per1 = (rows) => { const m = {}; rows.forEach(r => { (m[String(r.kode_item)] = m[String(r.kode_item)] || []).push(r); }); return m; };
  const R = { td: per1(td), anl: per1(anl), pj: per1(pj), obs: per1(obs), wwc: per1(wwc), fgd: per1(fgd), ks: per1(ks) };
  const respKel = {}, respNama = {}; (resp || []).forEach(r => { respKel[String(r.responden_id)] = String(r.kelompok || ''); respNama[String(r.responden_id)] = String(r.nama || r.responden_id); });
  const nilai = (k, m) => item[k] && item[k].nilai && item[k].nilai[m] !== undefined ? eksBulat(item[k].nilai[m]) : null;
  const gabung = (rows, f) => rows.map(f).filter(Boolean).join('\n');
  const tidakAda = [];
  const isi = (nama, metode, fn) => {
    const ws = wb.getWorksheet(nama); if (!ws) return;
    const peta = eksPetaBaris(ws);
    Object.keys(item).forEach(k => { if ((item[k].metode || []).includes(metode) && !peta[k]) tidakAda.push(nama + ' ' + k); });
    Object.keys(peta).forEach(k => eksTulis(ws, peta[k], fn(k)));
  };

  isi('TD', 'TD', k => ({ I: nilai(k, 'TD'), J: gabung(R.td[k] || [], r => [r.judul_dokumen, r.catatan].filter(Boolean).join(': ')) }));
  isi('KS', 'KS', k => ({ I: nilai(k, 'KS'), L: nilai(k, 'KS'), J: gabung(R.ks[k] || [], r => r.catatan) || undefined }));
  isi('ANL', 'ANL', k => ({ H: nilai(k, 'ANL') }));
  isi('PJ', 'PJ', k => ({ H: nilai(k, 'PJ') }));
  // Observasi: Area A–D = rata-rata tiap area (nama area di catatan sel); P (MIN) dan H = nilai aplikasi (terendah antar semua area).
  isi('OBS', 'OBS', k => {
    const u = eksUnit(R.obs[k] || [], r => String(r.area || '').trim().toLowerCase().replace(/\s+/g, ' ') || 'b:' + r.id, r => String(r.area || '(tanpa area)'));
    const o = { H: nilai(k, 'OBS'), P: nilai(k, 'OBS'), O: u.length ? eksBulat(eksRata(u.map(x => x.nilai))) : null };
    ['K', 'L', 'M', 'N'].forEach((c, i) => { o[c] = u[i] ? { nilai: eksBulat(u[i].nilai), catatan: u[i].label } : null; });
    if (u.length > 4) o.N = { nilai: eksBulat(u[3].nilai), catatan: u[3].label + '\n(+' + (u.length - 4) + ' area lain; nilai MIN sudah mencakup semua area: ' + u.slice(4).map(x => x.label).join(', ') + ')' };
    return o;
  });
  // Wawancara: kolom L = Top, M–Q = Mid, R–W = Emp (Pengawas + Non Pengawas). X dan Y (MIN) = nilai aplikasi.
  isi('WWC', 'WWC', k => {
    const u = eksUnit(R.wwc[k] || [], r => String(r.responden_id || '').trim().toLowerCase() || 'b:' + r.id, r => respNama[String(r.responden_id)] || String(r.responden_id || '(tanpa responden)'));
    const slot = { Top: ['L'], Middle: ['M', 'N', 'O', 'P', 'Q'], Emp: ['R', 'S', 'T', 'U', 'V', 'W'] };
    const o = { I: nilai(k, 'WWC'), X: nilai(k, 'WWC'), Y: nilai(k, 'WWC') };
    Object.values(slot).flat().forEach(c => { o[c] = null; });
    const lebih = [];
    u.forEach(x => {
      const kel = respKel[String(x.r.responden_id)] || '', s = /top/i.test(kel) ? 'Top' : /middle/i.test(kel) ? 'Middle' : 'Emp';
      const c = slot[s].find(col => o[col] === null);
      if (c) o[c] = { nilai: eksBulat(x.nilai), catatan: x.label + (kel ? ' (' + kel + ')' : '') }; else lebih.push(x.label);
    });
    if (lebih.length) o.I = { nilai: nilai(k, 'WWC'), catatan: 'Narasumber di luar kolom tersedia: ' + lebih.join(', ') + '. Nilai MIN sudah mencakup semuanya.' };
    return o;
  });
  // FGD: TOP L–O, MID S–V, EMP Z–AC (Pengawas + Non Pengawas) = rata-rata tiap grup; P/W/AD = terendah tiap level; AG = nilai aplikasi.
  isi('FGD', 'FGD', k => {
    const u = eksUnit(R.fgd[k] || [], r => String(r.kelompok || '-') + '|' + String(r.sesi || '').trim().toLowerCase(), r => (r.kelompok || '-') + ' · ' + (r.sesi || 'tanpa nama grup'));
    const lv = { Top: { s: ['L', 'M', 'N', 'O'], m: 'P', k: 'Q' }, Middle: { s: ['S', 'T', 'U', 'V'], m: 'W', k: 'X' }, Emp: { s: ['Z', 'AA', 'AB', 'AC'], m: 'AD', k: 'AE' } };
    const o = { I: nilai(k, 'FGD'), AG: nilai(k, 'FGD'), AH: u.length ? eksBulat(eksRata(u.map(x => x.nilai))) : null, J: gabung(R.fgd[k] || [], r => r.catatan) };
    Object.keys(lv).forEach(L => {
      const g = u.filter(x => { const kel = String(x.r.kelompok || ''); return L === 'Top' ? /top/i.test(kel) : L === 'Middle' ? /middle/i.test(kel) : !/top|middle/i.test(kel); });
      lv[L].s.forEach((c, i) => { o[c] = g[i] ? { nilai: eksBulat(g[i].nilai), catatan: g[i].label } : null; });
      o[lv[L].m] = g.length ? eksBulat(Math.min(...g.map(x => x.nilai))) : null;
      o[lv[L].k] = g.length ? g.map(x => x.label).join('; ') + (g.length > 4 ? ' (' + (g.length - 4) + ' grup di luar kolom ikut dihitung)' : '') : null;
    });
    return o;
  });
  // Resume: kolom N (KETERANGAN) = kategori item dari nilai aplikasi.
  const rs = wb.getWorksheet('Resume');
  if (rs) { const peta = eksPetaBaris(rs); Object.keys(peta).forEach(k => { const x = item[k] ? item[k].x : null; rs.getCell('N' + peta[k]).value = x == null ? null : EKS_KATEGORI[Math.max(0, Math.min(4, Math.floor(x) - 1))]; }); }
  const fin = wb.getWorksheet('Final'); if (fin && per.tahun) fin.getCell('I2').value = 'KATEGORI CAPAIAN ' + per.tahun;

  // Lembar Info di depan: identitas dan hasil menurut aplikasi untuk pembanding.
  const cfg = S.boot.config || {}, inf = wb.addWorksheet('Info', { properties: { tabColor: { argb: 'FF1F4E79' } } });
  inf.orderNo = -1;   // tampil paling depan
  inf.columns = [{ width: 34 }, { width: 70 }];
  const baris = [['Hasil penilaian (unduhan aplikasi)', cfg.app_name || 'E_SCML'], ['Perusahaan', cfg.org_name || ''], ['Periode', (per.nama || '') + (per.tahun ? ' (' + per.tahun + ')' : '')],
    ['Status periode', per.status || ''], ['Diunduh', new Date().toLocaleString('id-ID')], ['Diunduh oleh', S.user.email || ''], [],
    ['Nilai total menurut aplikasi', eksBulat(h.total)], ['Kategori menurut aplikasi', h.kategori || '']].concat(h.indikator.map(i => ['Indikator ' + i.kode + ' · ' + i.nama, eksBulat(i.skor) + ' (' + (i.kategori || '–') + ')'])).concat([[],
    ['Catatan', 'Sheet Resume dan Final dihitung ulang oleh Excel saat berkas dibuka; hasilnya harus sama dengan nilai menurut aplikasi di atas.'],
    ['', 'Nilai per metode: TD, KS, ANL, PJ = rata-rata isian; WWC, OBS, FGD = narasumber, area, atau grup terendah. Nama narasumber, area, dan grup ada di catatan sel (segitiga merah).'],
    ['', 'Kolom per narasumber/area/grup di templat terbatas (WWC 12, OBS 4, FGD 4 per level); isian di luar kolom tetap ikut dihitung di kolom MIN.']]);
  if (tidakAda.length) baris.push(['Item tanpa baris di templat', tidakAda.join(', ')]);
  baris.forEach(b => inf.addRow(b)); inf.getColumn(1).font = { bold: true }; inf.getRow(1).font = { bold: true, size: 13 };
  inf.eachRow(r => { r.alignment = { wrapText: true, vertical: 'top' }; });
  eksOpsiSheet(wb, opsiSusun(h, prog, rk, pid), per);
  wb.calcProperties = Object.assign({}, wb.calcProperties, { fullCalcOnLoad: true });

  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = 'Penilaian-' + String(per.nama || 'periode').replace(/[^\w.-]+/g, '_') + '.xlsx';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  return { tidakAda };
}

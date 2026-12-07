// Lampiran bukti (Observasi dan Tinjauan Dokumen): foto kamera, galeri, dokumen, atau tautan.
// Berkas diunggah ke Drive lewat backend; kolom hanya menyimpan token "drive:<id>|<nama>" dan/atau tautan http(s), dipisah ";".
'use strict';

const LP_MAKS_BYTE = 6 * 1024 * 1024;
const LP_DOK_MIME = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf,image/jpeg,image/png,image/webp';

const lpToken = (s) => String(s || '').split(';').map(x => x.trim()).filter(Boolean);
function lpParse(tok) {
  const m = /^drive:([A-Za-z0-9_-]+)\|(.+)$/.exec(tok);
  if (m) return { jenis: 'drive', id: m[1], nama: m[2] };
  if (/^https?:\/\//i.test(tok)) return { jenis: 'url', url: tok, nama: tok.replace(/^https?:\/\//i, '').slice(0, 40) };
  return { jenis: 'teks', nama: tok.slice(0, 40) };
}
const lpEsc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Chip untuk sel tabel (hanya baca)
function lampiranCell(v) {
  return lpToken(v).map(t => {
    const p = lpParse(t);
    if (p.jenis === 'drive') return `<button type="button" class="lp-chip" data-lp-id="${lpEsc(p.id)}" data-lp-nama="${lpEsc(p.nama)}" title="Lihat">📎 ${lpEsc(p.nama)}</button>`;
    if (p.jenis === 'url') return `<a class="lp-chip" href="${lpEsc(p.url)}" target="_blank" rel="noopener noreferrer">🔗 ${lpEsc(p.nama)}</a>`;
    return `<span class="lp-chip">${lpEsc(p.nama)}</span>`;
  }).join(' ');
}

function lampiranFieldHtml(f, val) {
  const v = val === undefined || val === null ? '' : val;
  return `<div class="lp-box" data-k="${lpEsc(f.k)}"><span class="lp-judul">${lpEsc(f.l)}</span>
    <input type="hidden" id="fld-${lpEsc(f.k)}" name="${lpEsc(f.k)}" value="${lpEsc(v)}">
    <div class="lp-list" aria-live="polite"></div>
    <div class="lp-aksi">
      <button type="button" class="btn ghost sm" data-lp="kamera">📷 Ambil foto</button>
      <button type="button" class="btn ghost sm" data-lp="galeri">🖼 Galeri</button>
      <button type="button" class="btn ghost sm" data-lp="dokumen">📄 Dokumen</button>
      <button type="button" class="btn ghost sm" data-lp="tautan">🔗 Tautan</button>
    </div>
    <input type="file" class="lp-file" data-lp-in="kamera" accept="image/*" capture="environment" hidden>
    <input type="file" class="lp-file" data-lp-in="galeri" accept="image/*" multiple hidden>
    <input type="file" class="lp-file" data-lp-in="dokumen" accept="${LP_DOK_MIME}" multiple hidden>
    <p class="muted small lp-info">Foto dikecilkan otomatis. Unggah butuh sinyal. Maksimal 8 lampiran, 6 MB per berkas.</p></div>`;
}

function lpGambar(box) {
  const hid = box.querySelector('input[type=hidden]');
  const toks = lpToken(hid.value);
  box.querySelector('.lp-list').innerHTML = toks.map((t, i) => {
    const p = lpParse(t);
    const lbl = p.jenis === 'drive' ? `<button type="button" class="lp-chip" data-lp-id="${lpEsc(p.id)}" data-lp-nama="${lpEsc(p.nama)}">📎 ${lpEsc(p.nama)}</button>`
      : p.jenis === 'url' ? `<a class="lp-chip" href="${lpEsc(p.url)}" target="_blank" rel="noopener noreferrer">🔗 ${lpEsc(p.nama)}</a>`
        : `<span class="lp-chip">${lpEsc(p.nama)}</span>`;
    return `<span class="lp-item">${lbl}<button type="button" class="lp-x" data-lp-x="${i}" aria-label="Lepas lampiran">×</button></span>`;
  }).join('') || '<span class="muted small">Belum ada lampiran.</span>';
}

function lpTambah(box, token) {
  const hid = box.querySelector('input[type=hidden]');
  const t = lpToken(hid.value);
  if (t.length >= 8) { toast('Maksimal 8 lampiran per baris.', 'error'); return false; }
  t.push(token); hid.value = t.join(';'); lpGambar(box); return true;
}

// Foto: kecilkan sisi terpanjang ke 1600 px, JPEG. Mengembalikan {b64, mime, nama}
function lpKecilkan(file) {
  return new Promise((ok, gagal) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        let q = 0.82, d = c.toDataURL('image/jpeg', q);
        while (d.length * 3 / 4 > 3 * 1024 * 1024 && q > 0.4) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
        URL.revokeObjectURL(url);
        ok({ b64: d.split(',')[1], mime: 'image/jpeg', nama: (file.name || 'foto').replace(/\.[^.]+$/, '') + '.jpg' });
      } catch (e) { URL.revokeObjectURL(url); gagal(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Foto tidak bisa dibaca. Coba format JPG atau PNG.')); };
    img.src = url;
  });
}

function lpBaca(file) {
  return new Promise((ok, gagal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = () => gagal(new Error('Berkas tidak bisa dibaca.'));
    r.readAsDataURL(file);
  });
}

async function lpUnggah(box, files) {
  const per = document.getElementById('fld-periode_id');
  const sheet = box.closest('form') && S.formSheet;
  if (!per || !per.value) { toast('Pilih periode dulu sebelum mengunggah.', 'error'); return; }
  if (navigator.onLine === false) { toast('Unggah foto atau dokumen butuh sinyal. Gunakan tautan, atau unggah nanti saat ada sinyal.', 'error'); return; }
  const info = box.querySelector('.lp-info'), asal = info.textContent;
  for (const file of Array.from(files)) {
    try {
      info.textContent = 'Mengunggah ' + file.name + '…';
      let b;
      if (/^image\//.test(file.type)) b = await lpKecilkan(file);
      else {
        if (file.size > LP_MAKS_BYTE) throw new Error(file.name + ' lebih dari 6 MB.');
        b = { b64: await lpBaca(file), mime: file.type, nama: file.name };
      }
      const r = await api('unggah', { sheet, periode_id: per.value, nama: b.nama, mime: b.mime, b64: b.b64 });
      if (!r.success) throw new Error(r.net ? 'Unggah butuh sinyal. Coba lagi saat ada sinyal.' : r.message);
      if (!lpTambah(box, 'drive:' + r.data.id + '|' + String(r.data.nama).replace(/[;|]/g, ' '))) break;
    } catch (e) { toast(e.message, 'error'); }
  }
  info.textContent = asal;
}

function lampiranBind(sheet) {
  S.formSheet = sheet;
  document.querySelectorAll('#modal-form .lp-box').forEach(box => {
    lpGambar(box);
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lp]'); const x = e.target.closest('[data-lp-x]');
      if (x) {
        const hid = box.querySelector('input[type=hidden]'), t = lpToken(hid.value);
        t.splice(Number(x.dataset.lpX), 1); hid.value = t.join(';'); lpGambar(box); return;
      }
      if (!b) return;
      if (b.dataset.lp === 'tautan') {
        const u = (prompt('Tempel tautan (diawali http:// atau https://)') || '').trim();
        if (!u) return;
        if (!/^https?:\/\/\S{3,480}$/i.test(u)) { toast('Tautan harus diawali http:// atau https://', 'error'); return; }
        lpTambah(box, u); return;
      }
      box.querySelector(`[data-lp-in="${b.dataset.lp}"]`).click();
    });
    box.querySelectorAll('.lp-file').forEach(inp => inp.addEventListener('change', () => {
      const fl = Array.from(inp.files || []); inp.value = '';
      if (fl.length) lpUnggah(box, fl);
    }));
  });
}

// ---------- Pratinjau berkas (modal lapis atas) ----------
async function lampiranLihat(id, nama) {
  if (navigator.onLine === false) { toast('Melihat berkas butuh sinyal.', 'error'); return; }
  toast('Membuka ' + nama + '…');
  const r = await api('berkasLihat', { id });
  if (!r.success) { toast(r.net ? 'Tidak ada sinyal.' : r.message, 'error'); return; }
  const bin = atob(r.data.b64), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([arr], { type: r.data.mime }));
  const ov = document.createElement('div'); ov.className = 'lp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Pratinjau ' + nama);
  const isi = /^image\//.test(r.data.mime) ? `<img src="${url}" alt="${lpEsc(nama)}">`
    : r.data.mime === 'application/pdf' ? `<iframe src="${url}" title="${lpEsc(nama)}"></iframe>`
      : '<p class="muted">Jenis berkas ini tidak bisa dipratinjau. Gunakan tombol Unduh.</p>';
  ov.innerHTML = `<div class="lp-ov-box"><div class="lp-ov-bar"><strong>${lpEsc(nama)}</strong>
    <a class="btn ghost sm" href="${url}" download="${lpEsc(nama)}">Unduh</a><button type="button" class="btn sm" id="lp-tutup">Tutup</button></div><div class="lp-ov-isi">${isi}</div></div>`;
  document.body.appendChild(ov);
  const tutup = () => { ov.remove(); URL.revokeObjectURL(url); };
  ov.querySelector('#lp-tutup').addEventListener('click', tutup);
  ov.addEventListener('click', (e) => { if (e.target === ov) tutup(); });
}

document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-lp-id]');
  if (c) { e.preventDefault(); lampiranLihat(c.dataset.lpId, c.dataset.lpNama || 'berkas'); }
});

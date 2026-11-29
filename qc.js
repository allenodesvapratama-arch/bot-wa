// Pesan jadi stiker gelembung chat (.qc).
import { readFileSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { diFolderSementara, ffmpeg } from './sticker.js'

const berkasFont = (nama) => fileURLToPath(new URL(`./media/${nama}`, import.meta.url))
const TEBAL = berkasFont('font.ttf')
const BIASA = berkasFont('font-biasa.ttf')
const aman = (path) => path.replace(/([\\':])/g, '\\$1')
export const MAKS_HURUF = 300

/** Lebar tiap huruf dibaca dari file font, supaya ukuran gelembungnya pas. */
const dimuat = new Map()
export function font(berkas) {
  if (dimuat.has(berkas)) return dimuat.get(berkas)
  const f = readFileSync(berkas)
  const tabel = {}
  for (let i = 0; i < f.readUInt16BE(4); i++) {
    const awal = 12 + i * 16
    tabel[f.toString('ascii', awal, awal + 4)] = f.readUInt32BE(awal + 8)
  }
  const satuan = f.readUInt16BE(tabel.head + 18)
  const jumlahLebar = f.readUInt16BE(tabel.hhea + 34)
  // peta huruf -> nomor gambar huruf (cmap format 4)
  let sub = 0
  for (let i = 0; i < f.readUInt16BE(tabel.cmap + 2); i++) {
    const awal = tabel.cmap + f.readUInt32BE(tabel.cmap + 8 + i * 8)
    if (f.readUInt16BE(awal) === 4) sub = awal
  }
  const n = f.readUInt16BE(sub + 6) // 2 x jumlah rentang
  const glyph = (kode) => {
    if (kode > 0xffff) return 0
    for (let i = 0; i < n; i += 2) {
      if (kode > f.readUInt16BE(sub + 14 + i)) continue
      const mulai = f.readUInt16BE(sub + 16 + n + i)
      if (kode < mulai) return 0
      const geser = f.readUInt16BE(sub + 16 + n * 2 + i)
      const lompat = f.readUInt16BE(sub + 16 + n * 3 + i)
      if (!lompat) return (kode + geser) & 0xffff
      const g = f.readUInt16BE(sub + 16 + n * 3 + i + lompat + (kode - mulai) * 2)
      return g ? (g + geser) & 0xffff : 0
    }
    return 0
  }
  const hasil = {
    ada: (huruf) => glyph(huruf.codePointAt(0)) > 0,
    lebar: (teks, ukuran) => [...teks].reduce((t, h) =>
      t + f.readUInt16BE(tabel.hmtx + Math.min(glyph(h.codePointAt(0)), jumlahLebar - 1) * 4), 0) * ukuran / satuan,
  }
  dimuat.set(berkas, hasil)
  return hasil
}

/** Membuang huruf yang tidak ada di font (misalnya emoji). */
export function saring(teks, berkas) {
  const f = font(berkas)
  return String(teks || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((baris) => [...baris.replace(/\s+/g, ' ')].filter((h) => f.ada(h)).join('').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
export const teksQc = (teks) => saring(teks, BIASA)

export function bungkus(teks, berkas, ukuran, maks) {
  const f = font(berkas)
  const muat = (t) => f.lebar(t, ukuran) <= maks
  return teks.split('\n').flatMap((paragraf) => {
    const baris = []
    let isi = ''
    for (const kata of paragraf.split(' ')) {
      const gabung = isi ? `${isi} ${kata}` : kata
      if (muat(gabung)) { isi = gabung; continue }
      if (isi) baris.push(isi)
      isi = ''
      for (const huruf of kata) { // kata yang terlalu panjang dipotong
        if (!muat(isi + huruf)) { baris.push(isi); isi = '' }
        isi += huruf
      }
    }
    baris.push(isi)
    return baris
  })
}

const potong = (teks, berkas, ukuran, maks) => {
  if (font(berkas).lebar(teks, ukuran) <= maks) return teks
  let huruf = [...teks]
  while (huruf.length && font(berkas).lebar(`${huruf.join('')}…`, ukuran) > maks) huruf.pop()
  return `${huruf.join('').trim()}…`
}

const WARNA = ['#53bdeb', '#06cf9c', '#ff72a1', '#a791ff', '#fc9775', '#ffd279', '#7ee787', '#ff8a8a']
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** Mengisi bentuk pada kanvas; jarak(x, y) negatif berarti di dalam bentuk. */
export function isiBentuk(kanvas, [x0, y0, x1, y1], jarak, warna) {
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(512, Math.ceil(y1)); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(512, Math.ceil(x1)); x++) {
      const tutup = Math.min(1, Math.max(0, 0.5 - jarak(x + 0.5, y + 0.5))) // tepi halus
      if (!tutup) continue
      const i = (y * 512 + x) * 4
      const [r, g, b, a = 255] = typeof warna === 'function' ? warna(x, y) : warna
      const atas = tutup * a / 255
      const bawah = (kanvas[i + 3] / 255) * (1 - atas)
      const total = atas + bawah
      if (!total) continue
      kanvas[i] = Math.round((r * atas + kanvas[i] * bawah) / total)
      kanvas[i + 1] = Math.round((g * atas + kanvas[i + 1] * bawah) / total)
      kanvas[i + 2] = Math.round((b * atas + kanvas[i + 2] * bawah) / total)
      kanvas[i + 3] = Math.round(total * 255)
    }
  }
}

const AVATAR = 80
const CELAH = 14
const BANTAL = 22

function tataLetak(nama, teks) {
  const maks = 512 - AVATAR - CELAH - BANTAL * 2
  for (const ukuran of [52, 46, 40, 35, 30, 26, 22]) {
    const ukuranNama = Math.round(Math.min(34, Math.max(24, ukuran * 0.8)))
    const jarakBaris = ukuran * 1.25
    let baris = bungkus(teks, BIASA, ukuran, maks)
    const muat = Math.floor((512 - BANTAL * 2 - ukuranNama * 1.5) / jarakBaris)
    // teks pendek boleh besar; yang panjang memakai huruf lebih kecil
    if (ukuran > 22 && (baris.length > muat || baris.length > Math.max(2, 560 / ukuran - 6))) continue
    if (baris.length > muat) baris = [...baris.slice(0, muat - 1), potong(`${baris[muat - 1]}…`, BIASA, ukuran, maks)]
    const judul = potong(nama, TEBAL, ukuranNama, maks)
    const isi = Math.max(
      font(TEBAL).lebar(judul, ukuranNama), ...baris.map((b) => font(BIASA).lebar(b, ukuran)), 90,
    )
    return {
      ukuran, ukuranNama, jarakBaris, baris, judul,
      lebar: Math.ceil(Math.min(maks, isi) + BANTAL * 2),
      tinggi: Math.ceil(BANTAL * 1.7 + ukuranNama * 1.45 + baris.length * jarakBaris),
    }
  }
}

/** foto: gambar profil (boleh kosong). Hasilnya PNG 512x512 transparan. */
export function gambarQc({ nama, teks, foto }) {
  return diFolderSementara(foto || Buffer.alloc(0), async (masuk, dir) => {
    let namaBersih = saring(nama, TEBAL).replace(/\n/g, ' ') || 'Anggota'
    const t = tataLetak(namaBersih, teks)
    const warna = WARNA[[...namaBersih].reduce((n, h) => n + h.codePointAt(0), 0) % WARNA.length]
    const tinggi = Math.max(t.tinggi, AVATAR)
    const kiri = Math.floor((512 - AVATAR - CELAH - t.lebar) / 2)
    const atas = Math.floor((512 - tinggi) / 2)
    const bx = kiri + AVATAR + CELAH
    const kanvas = Buffer.alloc(512 * 512 * 4)
    const gelembung = rgb('#1f2c34')

    // gelembung bersudut bulat dengan ekor kecil di kiri atas
    const R = 26
    isiBentuk(kanvas, [bx, atas, bx + t.lebar, atas + t.tinggi], (x, y) => {
      const dx = Math.abs(x - (bx + t.lebar / 2)) - (t.lebar / 2 - R)
      const dy = Math.abs(y - (atas + t.tinggi / 2)) - (t.tinggi / 2 - R)
      return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - R
    }, gelembung)
    isiBentuk(kanvas, [bx - 13, atas, bx + R, atas + R],
      (x, y) => Math.max(atas - y, (y - atas) * 0.7 - (x - (bx - 12)), x - (bx + R)), gelembung)

    let profil = null
    if (foto?.length) {
      const mentah = join(dir, 'profil.rgba')
      try {
        await ffmpeg(['-protocol_whitelist', 'file', '-i', masuk, '-vf',
          `scale=${AVATAR}:${AVATAR}:force_original_aspect_ratio=increase,crop=${AVATAR}:${AVATAR}`,
          '-frames:v', '1', '-pix_fmt', 'rgba', '-f', 'rawvideo', mentah])
        profil = await readFile(mentah)
      } catch { /* foto profil tidak terbaca, pakai huruf awal */ }
    }
    const r = AVATAR / 2
    isiBentuk(kanvas, [kiri, atas, kiri + AVATAR, atas + AVATAR],
      (x, y) => Math.hypot(x - kiri - r, y - atas - r) - r,
      profil ? (x, y) => {
        const i = ((y - atas) * AVATAR + (x - kiri)) * 4
        return [profil[i], profil[i + 1], profil[i + 2]]
      } : rgb(warna))

    const tulisan = []
    const tulis = async (isi, berkas, ukuran, cat, x, y) => {
      const file = join(dir, `t${tulisan.length}.txt`)
      await writeFile(file, isi)
      tulisan.push(`drawtext=fontfile='${aman(berkas)}':textfile='${aman(file)}':expansion=none:`
        + `fontsize=${ukuran}:fontcolor=${cat.replace('#', '0x')}:x=${x}:y=${y}-max_glyph_a`)
    }
    const dasarNama = atas + BANTAL * 0.8 + t.ukuranNama
    await tulis(t.judul, TEBAL, t.ukuranNama, warna, bx + BANTAL, Math.round(dasarNama))
    const mulai = dasarNama + t.ukuranNama * 0.45
    for (const [i, baris] of t.baris.entries()) {
      if (!baris) continue
      await tulis(baris, BIASA, t.ukuran, '#e9edef', bx + BANTAL,
        Math.round(mulai + i * t.jarakBaris + t.ukuran * 0.95))
    }
    if (!profil) {
      const awal = String.fromCodePoint(namaBersih.codePointAt(0)).toUpperCase()
      await tulis(awal, TEBAL, 42, '#111b21', `${kiri + r}-text_w/2`, atas + r + 15)
    }

    const mentah = join(dir, 'dasar.rgba')
    const keluar = join(dir, 'qc.png')
    await writeFile(mentah, kanvas)
    await ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '512x512', '-i', mentah,
      '-vf', tulisan.join(','), '-frames:v', '1', keluar])
    return readFile(keluar)
  })
}

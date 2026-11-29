// Stiker kata (.kata dan .katagerak): kartu gelap bergaris jingga. Versi
// geraknya memunculkan kata satu per satu.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bungkus, font, isiBentuk, saring } from './qc.js'
import { diFolderSementara, ffmpeg } from './sticker.js'

const FONT = fileURLToPath(new URL('./media/font.ttf', import.meta.url))
const aman = (path) => path.replace(/([\\':])/g, '\\$1')
export const MAKS_HURUF_KATA = 100
export const MAKS_JUMLAH_KATA = 20

const KARTU = [27, 34, 56] // biru gelap
const AKSEN = [255, 163, 26] // jingga
const PUTIH = '0xf4f6fb'
const JINGGA = '0xffa31a'
const LEBAR_TEKS = 400
const BANTAL = 40

export const teksKata = (teks) => saring(String(teks || '').replace(/\s+/g, ' '), FONT)
  .replace(/ +/g, ' ')

function tataLetak(teks) {
  const f = font(FONT)
  const kata = teks.split(' ')
  for (const ukuran of [100, 86, 74, 64, 56, 48, 40, 34]) {
    const baris = bungkus(teks, FONT, ukuran, LEBAR_TEKS)
    const jarak = Math.round(ukuran * 1.25)
    const utuh = kata.every((k) => f.lebar(k, ukuran) <= LEBAR_TEKS)
    if (ukuran > 34 && (!utuh || baris.length * jarak > 340)) continue
    return { ukuran, jarak, baris: baris.slice(0, Math.floor(380 / jarak)) }
  }
}

/** Kartu kosong sebagai piksel RGBA 512x512. */
function kartu(lebar, tinggi) {
  const kanvas = Buffer.alloc(512 * 512 * 4)
  const bulat = (cx, cy, w, h, r) => (x, y) => {
    const dx = Math.abs(x - cx) - (w / 2 - r)
    const dy = Math.abs(y - cy) - (h / 2 - r)
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r
  }
  const isi = (cx, cy, w, h, r, warna) =>
    isiBentuk(kanvas, [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], bulat(cx, cy, w, h, r), warna)
  const atas = 256 - tinggi / 2
  isi(256, 256, lebar + 8, tinggi + 8, 40, AKSEN) // bingkai tipis
  isi(256, 256, lebar, tinggi, 36, KARTU)
  isi(256, atas + 24, 72, 10, 5, AKSEN)
  return kanvas
}

/** Posisi setiap kata, supaya kata yang sudah tampil tidak bergeser. */
function posisiKata({ ukuran, jarak, baris }, atas) {
  const f = font(FONT)
  return baris.flatMap((isi, i) => {
    const mulai = 256 - f.lebar(isi, ukuran) / 2
    const kata = isi.split(' ').filter(Boolean)
    return kata.map((teks, k) => ({
      teks,
      x: Math.round(mulai + f.lebar(k ? `${kata.slice(0, k).join(' ')} ` : '', ukuran)),
      y: Math.round(atas + i * jarak + ukuran * 0.95),
    }))
  })
}

/**
 * gerak false: PNG 512x512. gerak true: video transparan, kata muncul satu per
 * satu (yang terbaru jingga lalu memutih), kemudian ditahan sebentar.
 */
export function gambarKata(teks, { gerak = false } = {}) {
  const t = tataLetak(teks)
  const f = font(FONT)
  const lebar = Math.min(480, Math.max(260, Math.max(...t.baris.map((b) => f.lebar(b, t.ukuran))) + BANTAL * 2))
  const isiTinggi = t.baris.length * t.jarak
  const tinggi = Math.min(480, Math.max(180, isiTinggi + BANTAL * 2 + 20))
  const kata = posisiKata(t, 256 - isiTinggi / 2 + 10)
  const langkah = Math.min(0.45, 7.5 / kata.length)
  const total = kata.length * langkah + 1.5

  return diFolderSementara(kartu(lebar, tinggi), async (masuk, dir) => {
    const dasar = join(dir, 'kartu.png')
    await ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '512x512', '-i', masuk, '-frames:v', '1', dasar])

    const filter = (await Promise.all(kata.map(async (k, i) => {
      const berkas = join(dir, `k${i}.txt`)
      await writeFile(berkas, k.teks)
      const tulis = (warna, kapan) => `drawtext=fontfile='${aman(FONT)}':textfile='${aman(berkas)}':expansion=none:`
        + `fontsize=${t.ukuran}:fontcolor=${warna}:x=${k.x}:y=${k.y}-max_glyph_a${kapan ? `:enable='${kapan}'` : ''}`
      if (!gerak) return [tulis(PUTIH)]
      const mulai = (i * langkah).toFixed(3)
      const berikut = ((i + 1) * langkah).toFixed(3)
      return [tulis(JINGGA, `gte(t,${mulai})*lt(t,${berikut})`), tulis(PUTIH, `gte(t,${berikut})`)]
    }))).flat()

    const keluar = join(dir, gerak ? 'kata.mkv' : 'kata.png')
    await ffmpeg(gerak
      ? ['-loop', '1', '-framerate', '12', '-t', total.toFixed(3), '-i', dasar,
        '-vf', `format=rgba,${filter.join(',')}`, '-c:v', 'ffv1', '-pix_fmt', 'bgra', keluar]
      : ['-i', dasar, '-vf', `format=rgba,${filter.join(',')}`, '-frames:v', '1', keluar])
    return readFile(keluar)
  })
}

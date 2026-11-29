// Teks jadi stiker (.ttp) dan stiker meme (.smeme), digambar dengan ffmpeg.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ffmpeg, diFolderSementara } from './sticker.js'

const FONT = fileURLToPath(new URL('./media/font.ttf', import.meta.url))
const aman = (path) => path.replace(/([\\':])/g, '\\$1')

/** Font ini tidak punya emoji, jadi emoji dibuang. */
export const bersihkan = (teks) => String(teks || '')
  .replace(/[\p{Extended_Pictographic}‍️⃣]|\p{Emoji_Modifier}|\p{Regional_Indicator}/gu, '')
  .replace(/\s+/g, ' ')
  .trim()

// perkiraan lebar huruf DejaVu Bold, dalam satuan ukuran font
const lebar = (teks) => [...teks].reduce((n, h) => n + (
  /[MW@%mw]/.test(h) ? 1.05 : /[ijlI.,:;!'| ]/.test(h) ? 0.4 : /[A-Z0-9]/.test(h) ? 0.8 : 0.72
), 0)

function bungkus(teks, ukuran, maks) {
  const baris = []
  let isi = ''
  for (const kata of teks.split(' ')) {
    const gabung = isi ? `${isi} ${kata}` : kata
    if (lebar(gabung) * ukuran <= maks) { isi = gabung; continue }
    if (isi) baris.push(isi)
    isi = ''
    for (const huruf of kata) { // kata yang terlalu panjang dipotong
      if (lebar(isi + huruf) * ukuran > maks) { baris.push(isi); isi = '' }
      isi += huruf
    }
  }
  if (isi) baris.push(isi)
  return baris
}

function tataLetak(teks, pilihan, tinggiMaks) {
  for (const ukuran of pilihan) {
    const baris = bungkus(teks, ukuran, 480)
    // kata utuh diutamakan selama ukuran yang lebih kecil masih tersedia
    const terpotong = teks.split(' ').some((k) => lebar(k) * ukuran > 480)
    if (baris.length * ukuran * 1.2 <= tinggiMaks && (!terpotong || ukuran === pilihan.at(-1))) {
      return { ukuran, baris }
    }
  }
  const ukuran = pilihan.at(-1)
  return { ukuran, baris: bungkus(teks, ukuran, 480).slice(0, Math.floor(tinggiMaks / (ukuran * 1.2))) }
}

/** Pilihan warna untuk .ttp */
export const WARNA = {
  putih: 'white', merah: '0xff3b30', biru: '0x2f80ed', hijau: '0x2ecc71', kuning: '0xffd60a',
  oranye: '0xff8c00', ungu: '0x9b51e0', pink: '0xff69b4', hitam: 'black',
}

/** Satu filter drawtext per baris. Teks dibaca dari file supaya aman. */
async function filterTeks(dir, nama, { ukuran, baris }, atas, warna = 'putih') {
  // garis tepi dibuat kontras dengan warna hurufnya
  const tepi = warna === 'hitam' ? 'white' : 'black'
  return Promise.all(baris.map(async (isi, i) => {
    const berkas = join(dir, `${nama}${i}.txt`)
    await writeFile(berkas, isi)
    const dasar = Math.round(atas + i * ukuran * 1.2 + ukuran * 0.95)
    return `drawtext=fontfile='${aman(FONT)}':textfile='${aman(berkas)}':expansion=none:`
      + `fontsize=${ukuran}:fontcolor=${WARNA[warna]}:borderw=${Math.max(3, Math.round(ukuran / 13))}:bordercolor=${tepi}:`
      + `x=(w-text_w)/2:y=${dasar}-max_glyph_a`
  }))
}

/** Teks -> gambar PNG 512x512 berlatar transparan. */
export function gambarTeks(teks, warna = 'putih') {
  return diFolderSementara(Buffer.alloc(0), async (_masuk, dir) => {
    const letak = tataLetak(teks, [150, 125, 105, 90, 76, 64, 54, 46, 38], 480)
    const tinggi = letak.baris.length * letak.ukuran * 1.2
    const filter = await filterTeks(dir, 't', letak, (512 - tinggi) / 2, warna)
    const keluar = join(dir, 'teks.png')
    await ffmpeg(['-f', 'lavfi', '-i', 'color=c=black@0.0:s=512x512,format=rgba',
      '-vf', filter.join(','), '-frames:v', '1', keluar])
    return readFile(keluar)
  })
}

/** Filter teks meme atas/bawah untuk gambar 512x512, diam maupun gerak. */
export async function filterMeme(dir, atas, bawah) {
  const filter = []
  const pilihan = [68, 58, 50, 42, 34]
  if (atas) filter.push(...await filterTeks(dir, 'a', tataLetak(atas.toUpperCase(), pilihan, 180), 12))
  if (bawah) {
    const letak = tataLetak(bawah.toUpperCase(), pilihan, 180)
    const mulai = 512 - 16 - letak.baris.length * letak.ukuran * 1.2
    filter.push(...await filterTeks(dir, 'b', letak, mulai))
  }
  return filter
}

/** Foto + teks atas/bawah -> gambar PNG 512x512. */
export function gambarMeme(input, atas, bawah) {
  return diFolderSementara(input, async (masuk, dir) => {
    const filter = [
      'scale=512:512:force_original_aspect_ratio=increase', 'crop=512:512', 'format=rgba',
      ...await filterMeme(dir, atas, bawah),
    ]
    const keluar = join(dir, 'meme.png')
    await ffmpeg(['-protocol_whitelist', 'file', '-i', masuk, '-vf', filter.join(','), '-frames:v', '1', keluar])
    return readFile(keluar)
  })
}

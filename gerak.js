// Membuka stiker bergerak (WebP animasi) menjadi video, supaya bisa diberi teks.
// ffmpeg versi lama tidak bisa membaca animasi WebP, jadi bingkainya dirakit di sini.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { bongkar, diFolderSementara, ffmpeg, infoAnimasi, susun } from './sticker.js'

const FPS_MAKS = 15
const MAKS_KELUAR = 300 // animasi panjang: bingkainya dijarangkan
const MAKS_SISI = 1024
const MAKS_BINGKAI = 400
const MAKS_DETIK = 600
const SEKALI = 40 // bingkai per satu proses ffmpeg

/** Tiap potongan ANMF dijadikan file WebP diam. */
function bacaAnimasi(webp) {
  const potongan = bongkar(webp)
  const kanvas = potongan.find((p) => p.id === 'VP8X')?.data
  const anmf = potongan.filter((p) => p.id === 'ANMF' && p.data.length > 24).slice(0, MAKS_BINGKAI)
  if (!kanvas || !anmf.length) throw new Error('BUKAN_ANIMASI')
  const lebar = kanvas.readUIntLE(4, 3) + 1
  const tinggi = kanvas.readUIntLE(7, 3) + 1
  if (lebar > MAKS_SISI || tinggi > MAKS_SISI) throw new Error('TERLALU_BESAR')

  const bingkai = anmf.map(({ data }) => {
    const b = {
      x: data.readUIntLE(0, 3) * 2,
      y: data.readUIntLE(3, 3) * 2,
      w: data.readUIntLE(6, 3) + 1,
      h: data.readUIntLE(9, 3) + 1,
      lama: data.readUIntLE(12, 3),
      timpa: Boolean(data[15] & 2), // tanpa dicampur dengan bingkai sebelumnya
      buang: Boolean(data[15] & 1), // areanya dikosongkan setelah tampil
    }
    if (b.x + b.w > lebar || b.y + b.h > tinggi) throw new Error('STIKER_RUSAK')
    if (b.lama <= 10) b.lama = 100
    const isi = bongkar(Buffer.concat([Buffer.alloc(12), data.subarray(16)]))
      .filter((p) => ['ALPH', 'VP8 ', 'VP8L'].includes(p.id))
    if (isi.some((p) => p.id === 'ALPH')) {
      const kepala = Buffer.alloc(10)
      kepala[0] = 0x10
      kepala.writeUIntLE(b.w - 1, 4, 3)
      kepala.writeUIntLE(b.h - 1, 7, 3)
      isi.unshift({ id: 'VP8X', data: kepala })
    }
    b.webp = susun(isi)
    return b
  })
  return { lebar, tinggi, bingkai }
}

/** Menempelkan satu bingkai ke kanvas RGBA. */
function tempel(kanvas, lebar, b, piksel) {
  for (let y = 0; y < b.h; y++) {
    const asal = y * b.w * 4
    const tuju = ((b.y + y) * lebar + b.x) * 4
    if (b.timpa) {
      piksel.copy(kanvas, tuju, asal, asal + b.w * 4)
      continue
    }
    for (let i = 0; i < b.w * 4; i += 4) {
      const a = piksel[asal + i + 3]
      if (!a) continue
      if (a === 255) {
        piksel.copy(kanvas, tuju + i, asal + i, asal + i + 4)
        continue
      }
      const bawah = kanvas[tuju + i + 3] * (255 - a) / 255
      const total = a + bawah
      for (let k = 0; k < 3; k++) {
        kanvas[tuju + i + k] = Math.round((piksel[asal + i + k] * a + kanvas[tuju + i + k] * bawah) / total)
      }
      kanvas[tuju + i + 3] = Math.round(total)
    }
  }
}

/** WebP animasi -> video tanpa kehilangan kualitas (transparansi tetap ada). */
export function animasiKeVideo(webp) {
  const { lebar, tinggi, bingkai } = bacaAnimasi(webp)
  return diFolderSementara(Buffer.alloc(0), async (_masuk, dir) => {
    const nama = (i, akhiran) => join(dir, `b${i}.${akhiran}`)
    for (let awal = 0; awal < bingkai.length; awal += SEKALI) {
      const kelompok = bingkai.slice(awal, awal + SEKALI)
      await Promise.all(kelompok.map((b, i) => writeFile(nama(awal + i, 'webp'), b.webp)))
      await ffmpeg([
        ...kelompok.flatMap((_, i) => ['-protocol_whitelist', 'file', '-f', 'webp_pipe', '-i', nama(awal + i, 'webp')]),
        ...kelompok.flatMap((_, i) => [
          '-map', `${i}:v`, '-frames:v', '1', '-pix_fmt', 'rgba', '-f', 'rawvideo', nama(awal + i, 'rgba'),
        ]),
      ])
    }

    const hasil = join(dir, 'animasi.mkv')
    const total = Math.min(MAKS_DETIK, bingkai.reduce((t, b) => t + b.lama, 0) / 1000)
    const fps = Math.min(FPS_MAKS, MAKS_KELUAR / total)
    const proses = spawn('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${lebar}x${tinggi}`, '-r', fps.toFixed(6), '-i', 'pipe:0',
      '-c:v', 'ffv1', '-pix_fmt', 'bgra', hasil,
    ], { stdio: ['pipe', 'ignore', 'pipe'] })
    let pesanGagal = ''
    proses.stderr.on('data', (d) => { pesanGagal = (pesanGagal + d).slice(-500) })
    proses.stdin.on('error', () => {}) // sebabnya sudah ada di stderr
    const selesai = new Promise((resolve, reject) => {
      proses.on('error', reject)
      proses.on('close', (kode) => (kode === 0 ? resolve() : reject(new Error(pesanGagal || 'ffmpeg gagal'))))
    })

    const tulisSemua = async () => {
      const kanvas = Buffer.alloc(lebar * tinggi * 4)
      let waktu = 0 // akhir bingkai sekarang, milidetik
      let tertulis = 0
      for (const [i, b] of bingkai.entries()) {
        const piksel = await readFile(nama(i, 'rgba'))
        if (piksel.length < b.w * b.h * 4) throw new Error('STIKER_RUSAK')
        tempel(kanvas, lebar, b, piksel)
        waktu = Math.min(MAKS_DETIK * 1000, waktu + b.lama)
        const sampai = Math.round(waktu * fps / 1000)
        for (; tertulis < sampai; tertulis++) {
          if (!proses.stdin.writable) return
          // disalin karena kanvas masih akan diubah
          if (!proses.stdin.write(Buffer.from(kanvas))) await Promise.race([once(proses.stdin, 'drain'), selesai])
        }
        if (b.buang) {
          for (let y = 0; y < b.h; y++) {
            const mulai = ((b.y + y) * lebar + b.x) * 4
            kanvas.fill(0, mulai, mulai + b.w * 4)
          }
        }
      }
    }
    try {
      await tulisSemua()
      proses.stdin.end()
      await selesai
    } catch (err) {
      proses.kill('SIGKILL')
      selesai.catch(() => {})
      throw err
    }
    return readFile(hasil)
  })
}

/**
 * Stiker bergerak -> MP4 yang bisa diputar WhatsApp. Latar transparan dibuat
 * putih; animasi yang sangat pendek diulang sampai minimal 3 detik.
 */
export async function stikerKeVideo(webp) {
  const video = await animasiKeVideo(webp)
  const ulang = Math.max(0, Math.ceil(3 / Math.max(0.1, infoAnimasi(webp).detik)) - 1)
  return diFolderSementara(video, async (masuk, dir) => {
    const keluar = join(dir, 'video.mp4')
    await ffmpeg([
      '-protocol_whitelist', 'file', '-stream_loop', String(ulang), '-i', masuk,
      '-vf', 'format=rgba,split[a][b];[a]lutrgb=r=255:g=255:b=255:a=255[latar];'
        + '[latar][b]overlay=format=auto,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-movflags', '+faststart', '-an', keluar,
    ])
    return readFile(keluar)
  })
}

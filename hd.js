// Memperjelas foto tanpa AI: noise dikurangi, diperbesar, lalu dipertajam.
// Detail yang memang tidak ada di foto asli tidak bisa dimunculkan.
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { diFolderSementara, ffmpeg } from './sticker.js'

// dibatasi supaya HP tidak kehabisan memori
const SISI_TUJUAN = 2048
const SISI_MAKS = 3840
const BATAS_HALUS = 3_000_000 // piksel

const ukuran = (berkas) => new Promise((resolve, reject) => {
  execFile('ffprobe', [
    '-v', 'error', '-protocol_whitelist', 'file', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height', '-of', 'csv=p=0', berkas,
  ], { timeout: 60_000 }, (err, hasil) => {
    const [lebar, tinggi] = String(hasil).trim().split('\n')[0].split(',').map(Number)
    if (err || !lebar || !tinggi) return reject(new Error('FOTO_TIDAK_TERBACA'))
    resolve([lebar, tinggi])
  })
})

/**
 * Ukuran hasil: dua kali lipat, foto kecil sampai empat kali. Foto yang sudah
 * besar hanya dipertajam, dan yang melewati SISI_MAKS diperkecil ke batas itu.
 */
export function ukuranHd(lebar, tinggi) {
  const panjang = Math.max(lebar, tinggi)
  const kali = Math.min(SISI_MAKS / panjang, Math.min(4, Math.max(2, SISI_TUJUAN / panjang)))
  const genap = (n) => Math.max(2, Math.round((n * kali) / 2) * 2)
  return [genap(lebar), genap(tinggi)]
}

/** Foto -> { gambar: JPEG, asal: [lebar, tinggi], hasil: [lebar, tinggi] } */
export function perjelas(input) {
  return diFolderSementara(input, async (masuk, dir) => {
    const asal = await ukuran(masuk)
    const hasil = ukuranHd(...asal)
    const keluar = join(dir, 'hd.jpg')
    const bersihkan = asal[0] * asal[1] <= BATAS_HALUS
      // kotak-kotak bekas kompresi dan bintik dibuang dulu, supaya tidak ikut dipertajam
      ? ['deblock=filter=strong:block=8:alpha=0.12:beta=0.1', 'nlmeans=s=3:p=7:r=9']
      // foto besar memakai cara yang ringan, supaya tidak terlalu lama di HP
      : ['hqdn3d=2:1.5:0:0']
    await ffmpeg([
      '-protocol_whitelist', 'file', '-i', masuk,
      '-vf', [
        'format=yuv444p',
        ...bersihkan,
        `scale=${hasil[0]}:${hasil[1]}:flags=lanczos+accurate_rnd`,
        'unsharp=5:5:0.45:5:5:0',
        'unsharp=13:13:0.3:13:13:0',
        'eq=contrast=1.02:saturation=1.03',
        'format=yuvj420p',
      ].join(','),
      '-frames:v', '1', '-q:v', '2', keluar,
    ])
    return { gambar: await readFile(keluar), asal, hasil }
  })
}

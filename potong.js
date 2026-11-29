// Memotong video/suara: .saudio 0:05 0:15 hanya mengambil bagian itu.
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { diFolderSementara, ffmpeg } from './sticker.js'

/** "75", "1:15", "0:01:15.5", "8s" menjadi detik. undefined kalau bukan waktu. */
export function bacaWaktu(teks) {
  const t = String(teks || '').toLowerCase().replace(/(detik|dtk|s)$/, '').replace(',', '.')
  if (!/^(\d{1,2}:){0,2}\d{1,5}(\.\d{1,3})?$/.test(t)) return undefined
  const bagian = t.split(':').map(Number)
  // di belakang titik dua, menit dan detik tidak boleh 60 ke atas
  if (bagian.slice(1).some((n) => n >= 60)) return undefined
  return bagian.reduce((total, n) => total * 60 + n, 0)
}

export const tulisWaktu = (detik) => {
  const d = Math.floor(detik)
  const j = Math.floor(d / 3600)
  const m = Math.floor((d % 3600) / 60)
  const s = String(d % 60).padStart(2, '0')
  return j ? `${j}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/**
 * Membaca waktu potong di awal argumen: "0:05 0:15", "0:05-0:15", "5 15",
 * atau "0:05" saja (sampai habis). Sisa argumennya dikembalikan di `sisa`.
 */
export function ambilRentang(args) {
  const [a = '', b = ''] = args
  const strip = a.split(/[-–]/)
  let awal, akhir, dipakai = 0
  if (strip.length === 2 && bacaWaktu(strip[0]) !== undefined && bacaWaktu(strip[1]) !== undefined) {
    ;[awal, akhir] = strip.map(bacaWaktu)
    dipakai = 1
  } else if (bacaWaktu(a) !== undefined && bacaWaktu(b) !== undefined) {
    ;[awal, akhir] = [bacaWaktu(a), bacaWaktu(b)]
    dipakai = 2
  } else if (a.includes(':') && bacaWaktu(a) !== undefined) {
    ;[awal, akhir] = [bacaWaktu(a), null]
    dipakai = 1
  }
  if (!dipakai) return { rentang: null, sisa: args, salah: false }
  return {
    rentang: { awal, akhir }, sisa: args.slice(dipakai), salah: akhir !== null && akhir - awal < 0.5,
  }
}

function lamaBerkas(berkas) {
  return new Promise((resolve) => {
    execFile('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file', '-show_entries', 'format=duration',
      '-of', 'csv=p=0', berkas], { timeout: 60_000 }, (_err, hasil) => resolve(Number(String(hasil).trim()) || 0))
  })
}

/**
 * Mengambil bagian awal..akhir menjadi file baru. Gambar dan suara dipotong
 * bersamaan supaya tetap pas. Error DI_LUAR (dengan .lama) kalau titik awalnya
 * melewati panjang file.
 */
export function potong(input, { awal, akhir }, { tanpaGambar = false } = {}) {
  return diFolderSementara(input, async (masuk, dir) => {
    const lama = await lamaBerkas(masuk)
    if (lama && awal > lama - 0.3) throw Object.assign(new Error('DI_LUAR'), { lama })
    const sampai = akhir === null ? lama || null : lama ? Math.min(akhir, lama) : akhir
    const keluar = join(dir, 'potongan.mkv')
    await ffmpeg([
      '-protocol_whitelist', 'file', '-ss', awal.toFixed(3), '-i', masuk,
      ...(sampai ? ['-t', (sampai - awal).toFixed(3)] : []),
      ...(tanpaGambar ? ['-vn'] : [
        '-map', '0:v:0?',
        '-vf', "scale='min(720,iw)':'min(720,ih)':force_original_aspect_ratio=decrease,"
          + 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18', '-pix_fmt', 'yuv420p',
      ]),
      // flac: tanpa kehilangan kualitas dan tidak menggeser waktu suara
      '-map', '0:a:0?', '-c:a', 'flac', keluar,
    ])
    return readFile(keluar)
  })
}

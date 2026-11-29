import { execFile } from 'node:child_process'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import config from './config.js'

const BATAS_DIAM = 100 * 1024     // batas stiker diam WhatsApp
const BATAS_GERAK = 500 * 1024    // batas stiker bergerak
const FPS_MAKS = 15
const MAKS_BINGKAI = 150          // video panjang: bingkainya dijarangkan, bukan dipotong

/** Lama animasi mengikuti sumbernya, kecuali dibatasi lewat maksDetikStiker. */
export const batasi = (detik) => (config.maksDetikStiker > 0 ? Math.min(detik, config.maksDetikStiker) : detik)

export function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    execFile(
      'ffmpeg',
      ['-y', '-hide_banner', '-loglevel', 'error', ...args],
      { timeout: 15 * 60_000 }, // video panjang butuh waktu lama di HP
      (err, _out, stderr) => {
        if (!err) return resolve()
        if (err.code === 'ENOENT') return reject(new Error('ffmpeg belum terpasang'))
        reject(new Error(stderr || err.message))
      },
    )
  })
}

export async function diFolderSementara(input, kerja) {
  const dir = await mkdtemp(join(tmpdir(), 'stiker-'))
  try {
    const masuk = join(dir, 'masuk')
    await writeFile(masuk, input)
    return await kerja(masuk, dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

// libwebp_anim menyusun bingkai dengan benar; encoder libwebp biasa meninggalkan
// jejak pada animasi berlatar transparan
let penyandi
const penyandiGerak = () => (penyandi ??= new Promise((resolve) => {
  execFile('ffmpeg', ['-hide_banner', '-encoders'], (_err, daftar) =>
    resolve(String(daftar).includes('libwebp_anim') ? 'libwebp_anim' : 'libwebp'))
}))

/** Lama gambar di file video, dalam detik. 0 kalau tidak diketahui. */
function lamaVideo(berkas) {
  return new Promise((resolve) => {
    execFile('ffprobe', [
      '-v', 'error', '-protocol_whitelist', 'file', '-select_streams', 'v:0',
      '-show_entries', 'stream=duration:format=duration', '-of', 'json', berkas,
    ], { timeout: 60_000 }, (err, hasil) => {
      try {
        const info = JSON.parse(hasil)
        resolve(Number(info.streams?.[0]?.duration) || Number(info.format?.duration) || 0)
      } catch {
        resolve(0)
      }
    })
  })
}

/**
 * Menyiapkan video sepanjang `tampil` detik dengan bingkai secukupnya, supaya
 * video panjang cukup dibaca sekali. kali > 1 memperlambat, < 1 mempercepat.
 */
async function siapkanVideo(masuk, dir, { kali, tampil, tahan }) {
  const hasil = join(dir, 'siap.mkv')
  await ffmpeg([
    '-protocol_whitelist', 'file', '-i', masuk,
    '-vf', [
      `setpts=(PTS-STARTPTS)*${kali.toFixed(8)}`,
      // gambar terakhir ditahan kalau videonya habis lebih dulu daripada suara
      tahan > 0 ? `tpad=stop_mode=clone:stop_duration=${tahan.toFixed(3)}` : null,
      `fps=${Math.min(FPS_MAKS, MAKS_BINGKAI / tampil).toFixed(6)}`,
      'scale=640:640:force_original_aspect_ratio=decrease',
    ].filter(Boolean).join(','),
    '-t', tampil.toFixed(3), '-an', '-c:v', 'ffv1', hasil,
  ])
  return hasil
}

/**
 * Foto/video/GIF -> WebP 512x512 dengan latar transparan.
 * Video diambil seluruhnya dengan kecepatan asli. Untuk stiker bersuara, isi
 * lamaTujuan dengan lama suaranya:
 *  - ulur false: video dan suara dari sumber yang sama, kecepatan tetap
 *  - ulur true: gambar dari sumber lain, diputar tepat satu kali sepanjang suara
 * lapisan: fungsi (folder) yang memberi filter tambahan di atas gambar 512x512.
 */
export function buatStiker(input, {
  bergerak = false, lamaTujuan = 0, ulur = false, pack = '', author = '', bentuk = '', lapisan = null,
} = {}) {
  return diFolderSementara(input, async (asli, dir) => {
    let masuk = asli
    let tampil = 0
    if (bergerak) {
      const lama = await lamaVideo(asli)
      const asal = lama || 10 // lamanya tidak diketahui: ambil 10 detik awal
      let kali = ulur && lamaTujuan ? lamaTujuan / asal : 1
      tampil = lamaTujuan || asal
      const batas = batasi(tampil)
      kali *= batas / tampil
      tampil = batas
      const tahan = !ulur && lamaTujuan && lama ? tampil - lama * kali : 0
      if (Math.abs(kali - 1) > 0.001 || tahan > 0.05 || tampil > 10.3) {
        masuk = await siapkanVideo(asli, dir, { kali, tampil, tahan })
      }
    }
    const keluar = join(dir, 'keluar.webp')
    const tambahan = lapisan ? await lapisan(dir) : []
    const encoder = bergerak ? await penyandiGerak() : 'libwebp'
    // dicoba dari kualitas terbaik, diturunkan sampai ukurannya lolos
    // gerak: [kualitas, fps, jumlah bingkai, ketajaman]. Durasinya tidak dikurangi
    const percobaan = bergerak
      ? [[60, 15, 150], [40, 12, 150], [25, 10, 130], [15, 8, 100], [5, 6, 80, 256],
        [1, 5, 60, 160], [1, 4, 40, 112]]
      : [[85], [65], [45], [25], [10], [1]]

    for (const [kualitas, fps, bingkai, tajam] of percobaan) {
      const filter = [
        bergerak ? `fps=${Math.min(fps, bingkai / tampil).toFixed(6)}` : null,
        // gambar yang agak buram jauh lebih kecil ukurannya
        tajam ? `scale=${tajam}:${tajam}:force_original_aspect_ratio=decrease` : null,
        // bentuk 'kotak'/'bulat' memenuhi bingkai; selain itu gambar utuh
        `scale=512:512:force_original_aspect_ratio=${bentuk ? 'increase' : 'decrease'}`,
        'format=rgba',
        bentuk ? 'crop=512:512' : 'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000',
        bentuk === 'bulat'
          ? "geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*clip(256-hypot(X-255.5,Y-255.5),0,1)'"
          : null,
        ...tambahan,
        'setsar=1',
      ].filter(Boolean).join(',')

      await ffmpeg([
        '-protocol_whitelist', 'file', // file kiriman orang tidak boleh membuka URL
        '-i', masuk,
        '-vf', filter,
        ...(bergerak ? ['-t', tampil.toFixed(3), '-loop', '0'] : ['-frames:v', '1']),
        '-an', '-c:v', encoder, '-quality', String(kualitas), '-compression_level', '4',
        keluar,
      ])

      const hasil = tambahInfo(await readFile(keluar), pack, author)
      if (hasil.length <= (bergerak ? BATAS_GERAK : BATAS_DIAM)) {
        return lamaTujuan ? paskanDurasi(hasil, tampil) : hasil
      }
    }
    throw new Error('TERLALU_BESAR')
  })
}

/** Stiker diam (WebP) -> PNG. */
export function stikerKeGambar(input) {
  return diFolderSementara(input, async (masuk, dir) => {
    const keluar = join(dir, 'keluar.png')
    await ffmpeg(['-protocol_whitelist', 'file', '-i', masuk, '-frames:v', '1', keluar])
    return readFile(keluar)
  })
}

/** Memecah file WebP menjadi potongan-potongannya. */
export function bongkar(webp) {
  const potongan = []
  for (let i = 12; i + 8 <= webp.length;) {
    const id = webp.toString('ascii', i, i + 4)
    const n = webp.readUInt32LE(i + 4)
    potongan.push({ id, data: webp.subarray(i + 8, i + 8 + n) })
    i += 8 + n + (n % 2)
  }
  return potongan
}

export function susun(potongan) {
  const isi = Buffer.concat(potongan.flatMap(({ id, data }) => {
    const kepala = Buffer.alloc(8)
    kepala.write(id, 0, 'ascii')
    kepala.writeUInt32LE(data.length, 4)
    return [kepala, data, Buffer.alloc(data.length % 2)]
  }))
  const riff = Buffer.alloc(12)
  riff.write('RIFF', 0, 'ascii')
  riff.writeUInt32LE(isi.length + 4, 4)
  riff.write('WEBP', 8, 'ascii')
  return Buffer.concat([riff, isi])
}

// lama tiap bingkai (milidetik) ada di byte 12-14 potongan ANMF
const bingkaiSah = (p) => p.id === 'ANMF' && p.data.length >= 16
const adalahWebp = (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'

/** Jumlah bingkai dan lama satu putaran animasi WebP. Nol untuk stiker diam. */
export function infoAnimasi(webp) {
  const bingkai = adalahWebp(webp) ? bongkar(webp).filter(bingkaiSah) : []
  return { bingkai: bingkai.length, detik: bingkai.reduce((t, p) => t + p.data.readUIntLE(12, 3), 0) / 1000 }
}

/**
 * Mengatur lama animasi WebP supaya satu putarannya sama dengan lama suara,
 * jadi gambarnya tidak terulang selagi suara masih berjalan.
 * Stiker diam dikembalikan apa adanya.
 */
export function paskanDurasi(webp, detik) {
  const lama = infoAnimasi(webp).detik * 1000
  if (!lama) return webp
  const skala = Math.round(batasi(Math.max(1, detik)) * 1000) / lama

  let asli = 0 // posisi waktu sebelum diubah
  return susun(bongkar(webp).map((p) => {
    if (!bingkaiSah(p)) return p
    const awal = asli
    asli += p.data.readUIntLE(12, 3)
    const data = Buffer.from(p.data)
    // dibulatkan dari posisi kumulatif supaya selisihnya tidak menumpuk
    data.writeUIntLE(Math.max(8, Math.round(asli * skala) - Math.round(awal * skala)), 12, 3)
    return { id: p.id, data }
  }))
}

/** Menyisipkan nama pack & author (metadata EXIF) ke file WebP 512x512. */
export function tambahInfo(webp, pack, author) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': 'lenzzt',
    'sticker-pack-name': pack,
    'sticker-pack-publisher': author,
    emojis: ['✨'],
  }))
  const header = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00,
    0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ])
  header.writeUInt32LE(json.length, 14)

  const potongan = bongkar(webp)

  let vp8x = potongan.find((p) => p.id === 'VP8X')
  if (!vp8x) {
    const data = Buffer.alloc(10)
    if (potongan.some((p) => p.id === 'VP8L' || p.id === 'ALPH')) data[0] |= 0x10
    data.writeUIntLE(511, 4, 3) // lebar - 1
    data.writeUIntLE(511, 7, 3) // tinggi - 1
    vp8x = { id: 'VP8X', data }
    potongan.unshift(vp8x)
  }
  vp8x.data = Buffer.from(vp8x.data)
  vp8x.data[0] |= 0x08 // penanda "ada EXIF"

  const semua = potongan.filter((p) => p.id !== 'EXIF')
  semua.push({ id: 'EXIF', data: Buffer.concat([header, json]) })

  return susun(semua)
}

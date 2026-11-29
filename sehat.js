// Pemeriksaan kesehatan bot: laporan lewat .cekbot, dan peringatan otomatis ke
// owner kalau ada masalah yang bisa membuat bot rusak.
import { execFile } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statfsSync } from 'node:fs'
import { freemem, homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import config from './config.js'
import { menungguJawaban } from './cs.js'
import { daftarError, lapor, tujuanOwner } from './lapor.js'
import { PANEL } from './panel.js'
import { PEMBARUAN } from './pembaruan.js'
import { daftarPremium } from './premium.js'
import { kirimSaluranTerakhir, saluranSiap } from './saluran.js'
import { baca, tulis } from './simpan.js'
import * as tampilan from './tampilan.js'
import { menunggu } from './toko.js'
import { tanggalWib } from './waktu.js'

const FOLDER = fileURLToPath(new URL('./', import.meta.url))
const SEHARI = 24 * 60 * 60 * 1000
const MB = 1024 * 1024
export const MIN_SISA_MB = 500

const adaProgram = (nama) => new Promise((selesai) => {
  execFile(nama, ['-version'], { timeout: 20_000 }, (err) => selesai(!err))
})

/** Sisa penyimpanan dalam MB, null kalau tidak bisa dibaca. */
function sisaSimpan() {
  try {
    const s = statfsSync(FOLDER)
    return Math.floor((s.bavail * s.bsize) / MB)
  } catch {
    return null
  }
}

/** File data yang isinya tidak bisa dibaca lagi. */
function dataRusak() {
  const folder = join(FOLDER, 'data')
  if (!existsSync(folder)) return []
  return readdirSync(folder).filter((n) => n.endsWith('.json')).filter((n) => {
    try {
      JSON.parse(readFileSync(join(folder, n), 'utf8'))
      return false
    } catch {
      return true
    }
  })
}

/** Tanggal backup terbaru (YYYY-MM-DD), atau ''. */
function backupTerakhir() {
  const folder = join(FOLDER, 'backup')
  if (!existsSync(folder)) return ''
  return readdirSync(folder).map((n) => /^database-(\d{4}-\d\d-\d\d)\.json$/.exec(n)?.[1])
    .filter(Boolean).sort().at(-1) || ''
}

export async function periksa(sekarang = Date.now(), { cekProgram = adaProgram, panel = PANEL } = {}) {
  const [ffmpeg, ffprobe] = await Promise.all([cekProgram('ffmpeg'), cekProgram('ffprobe')])
  const rusak = dataRusak()
  const backup = backupTerakhir()
  // daftar premium dan pesanan tidak dibaca kalau filenya rusak
  const aman = (ambil) => { try { return ambil() } catch { return null } }
  return {
    versi: PEMBARUAN.versi,
    node: process.version,
    lamaAktif: process.uptime(),
    ffmpeg: ffmpeg && ffprobe,
    panel,
    // di panel angka disk dan RAM yang terbaca milik server induk, bukan jatah bot
    sisaMb: panel ? null : sisaSimpan(),
    ramMb: Math.floor((panel ? process.memoryUsage.rss() : freemem()) / MB),
    rusak,
    backup,
    backupBasi: backup < tanggalWib(sekarang - SEHARI),
    saluranSiap: saluranSiap(),
    saluranKirim: kirimSaluranTerakhir(),
    otomatis: existsSync(join(homedir(), '.termux/boot/lenzzt-bot.sh')),
    premium: aman(() => daftarPremium().length),
    pesanan: aman(() => menunggu().length),
    pertanyaan: aman(() => menungguJawaban().length),
    error: daftarError(),
  }
}

/** Masalah yang perlu tindakan owner: [kunci, penjelasan, saran]. */
export function masalah(h) {
  return [
    !h.ffmpeg && ['ffmpeg', 'ffmpeg tidak bisa dijalankan.',
      h.panel ? 'Upload ffmpeg ke folder bin/ atau ganti Docker image.' : 'Di Termux: pkg install ffmpeg'],
    h.sisaMb !== null && h.sisaMb < MIN_SISA_MB
      && ['simpan', `Penyimpanan HP tinggal ${h.sisaMb} MB.`, 'Hapus file yang tidak dipakai.'],
    h.rusak.length && ['data', `File data rusak: ${h.rusak.join(', ')}`, `Pulihkan dengan ${config.prefix}restore`],
    h.backupBasi && ['backup', h.backup ? `Backup terakhir tanggal ${h.backup}.` : 'Belum ada backup.', `Coba ketik ${config.prefix}backup`],
  ].filter(Boolean)
}

export const laporanSehat = async () => {
  const h = await periksa()
  return tampilan.cekBot(h, masalah(h), MIN_SISA_MB)
}

/** Masalah yang sama paling sering diberitahukan dua kali sehari. */
export async function peringatkan(sock, sekarang = Date.now(), alat) {
  const daftar = masalah(await periksa(sekarang, alat))
  // catatannya sendiri boleh rusak tanpa membuat peringatan ikut gagal
  let lama = {}
  try { lama = baca('sehat.json', {}) } catch { /* dibuat ulang */ }
  const baru = daftar.filter(([kunci]) => sekarang - (lama[kunci] || 0) >= SEHARI / 2)
  if (!baru.length) return 0
  const text = tampilan.peringatanSehat(baru)
  const hasil = await Promise.allSettled(tujuanOwner(sock).map((jid) => sock.sendMessage(jid, { text })))
  if (hasil.every((x) => x.status === 'rejected')) throw hasil[0].reason
  tulis('sehat.json', { ...lama, ...Object.fromEntries(baru.map(([kunci]) => [kunci, sekarang])) })
  return baru.length
}

export function jadwalkanKesehatan(ambilSock, jeda = 15 * 60_000) {
  return setInterval(async () => {
    try {
      const sock = ambilSock()
      if (sock) await peringatkan(sock)
    } catch (err) {
      console.error('Pemeriksaan bot gagal:', err.message)
      await lapor('cek kesehatan', err, 24 * 60)
    }
  }, jeda)
}

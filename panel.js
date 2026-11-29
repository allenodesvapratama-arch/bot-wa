// Penyesuaian supaya bot bisa jalan di panel Pterodactyl. Di Termux file ini
// tidak mengubah apa-apa. Harus di-import paling pertama oleh index.js.
import { execFile } from 'node:child_process'
import {
  chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync,
} from 'node:fs'
import { delimiter, join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const FOLDER = fileURLToPath(new URL('./', import.meta.url))
export const BERKAS_PANEL = join(FOLDER, 'pengaturan-panel.txt')
export const FOLDER_SESI = join(FOLDER, 'sesi')
export const PANEL = Boolean(process.env.P_SERVER_UUID) || existsSync(BERKAS_PANEL)

export function siapkanFolder(folder = FOLDER, env = process.env) {
  process.chdir(folder)
  // /tmp di server panel kecil (bawaan 100 MB), video panjang butuh lebih besar.
  // Sisa file sementara dari jalan sebelumnya sekalian dibuang.
  const sementara = join(folder, 'tmp')
  rmSync(sementara, { recursive: true, force: true })
  mkdirSync(sementara, { recursive: true })
  env.TMPDIR = sementara
  // ffmpeg cadangan yang diupload sendiri ke folder bin/
  const bin = join(folder, 'bin')
  if (existsSync(bin)) {
    for (const nama of ['ffmpeg', 'ffprobe']) {
      // upload lewat File Manager menghilangkan izin menjalankan
      try { chmodSync(join(bin, nama), 0o755) } catch { /* filenya tidak ada */ }
    }
    env.PATH = `${bin}${delimiter}${env.PATH || ''}`
  }
}

if (PANEL) siapkanFolder()

const jalankanProgram = (nama, args) => new Promise((selesai) => {
  execFile(nama, args, { timeout: 20_000, maxBuffer: 4 * 1024 * 1024 }, (err, hasil) => selesai(err ? null : String(hasil)))
})

/** Memberi tahu di console kalau server tidak punya ffmpeg yang dibutuhkan. */
export async function cekFfmpeg(catat = console.log, jalan = jalankanProgram) {
  const [encoder, probe] = await Promise.all([
    jalan('ffmpeg', ['-hide_banner', '-encoders']), jalan('ffprobe', ['-version']),
  ])
  if (encoder?.includes('libwebp') && probe) return true
  catat([
    '',
    encoder && probe
      ? '⚠️ ffmpeg di server ini tidak bisa membuat WebP (tanpa libwebp).'
      : '⚠️ ffmpeg / ffprobe tidak ada di server ini, jadi stiker belum bisa dibuat.',
    'Pilih salah satu:',
    '1. Minta admin panel memakai Docker image Node.js yang sudah berisi ffmpeg.',
    '2. Upload file ffmpeg dan ffprobe (versi Linux static) ke folder bin/, lalu Restart.',
    '',
  ].join('\n'))
  return false
}

/** Isi pengaturan-panel.txt: baris nomor=. */
export function bacaPengaturan(berkas = BERKAS_PANEL) {
  let isi = ''
  try {
    isi = readFileSync(berkas, 'utf8')
  } catch {
    return {}
  }
  const hasil = {}
  for (const baris of isi.replace(/^﻿/, '').split(/\r?\n/)) {
    const cocok = /^\s*(nomor)\s*=\s*(.*?)\s*$/i.exec(baris)
    if (cocok) hasil[cocok[1].toLowerCase()] = cocok[2].replace(/^["']|["']$/g, '').trim()
  }
  return hasil
}

export function rapikanNomor(teks) {
  const angka = String(teks || '').replace(/\D/g, '').replace(/^0/, '62')
  return angka.length >= 8 && angka.length <= 15 ? angka : ''
}

/** 'kosong', 'masuk', 'setengah' (pairing belum selesai), atau 'keluar'. */
export function keadaanSesi(folder = FOLDER_SESI) {
  if (existsSync(join(folder, '.keluar'))) return 'keluar'
  try {
    const creds = JSON.parse(readFileSync(join(folder, 'creds.json'), 'utf8'))
    if (creds.account || creds.registered) return 'masuk'
    return creds.me ? 'setengah' : 'kosong'
  } catch {
    return 'kosong'
  }
}

/** Dipanggil saat WhatsApp mengeluarkan bot: sesinya dibuang saat Restart. */
export function tandaiKeluar(folder = FOLDER_SESI) {
  try {
    writeFileSync(join(folder, '.keluar'), '')
  } catch (err) {
    console.error('Gagal menandai sesi:', err.message)
  }
}

/** Menunggu nomor diketik di console panel. '' = pakai QR. */
export function tanyaNomor(masukan = process.stdin, catat = console.log) {
  return new Promise((selesai) => {
    // terminal: false supaya tombol Stop di panel tetap bekerja
    const baca = createInterface({ input: masukan, terminal: false })
    let nomor = ''
    catat('\n📱 Ketik nomor WhatsApp untuk bot di console ini (contoh 628123456789), lalu Enter.')
    catat('Ketik qr kalau ingin login dengan scan QR.\n')
    baca.on('line', (baris) => {
      if (baris.trim().toLowerCase() === 'qr') return baca.close()
      nomor = rapikanNomor(baris)
      if (!nomor) return catat('Nomor tidak dikenali. Contoh: 628123456789')
      return baca.close()
    })
    baca.on('close', () => selesai(nomor))
  })
}

/** Menentukan nomor untuk kode pairing sebelum bot menyambung. */
export async function siapkanLogin({
  nomorEnv = '', berkas = BERKAS_PANEL, folder = FOLDER_SESI, masukan, catat = console.log,
} = {}) {
  const keadaan = keadaanSesi(folder)
  if (keadaan === 'masuk') return nomorEnv
  if (keadaan === 'setengah' || keadaan === 'keluar') {
    // dipindah, bukan dihapus
    const lama = `${folder}-lama`
    rmSync(lama, { recursive: true, force: true })
    renameSync(folder, lama)
    catat(keadaan === 'keluar' ? 'Sesi lama sudah keluar, login dari awal.' : 'Pairing sebelumnya belum selesai, mulai dari awal.')
  }
  return rapikanNomor(nomorEnv) || rapikanNomor(bacaPengaturan(berkas).nomor) || tanyaNomor(masukan, catat)
}

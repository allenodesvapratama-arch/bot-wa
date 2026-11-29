// Database pengguna premium: data/database.json (tidak ikut tertimpa saat update).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import config from './config.js'

const FOLDER = join(dirname(fileURLToPath(import.meta.url)), 'data')
const BERKAS = join(FOLDER, 'database.json')
const LAMA = join(FOLDER, 'premium.json') // format versi sebelumnya
const SEHARI = 24 * 60 * 60 * 1000

const json = (berkas) => JSON.parse(readFileSync(berkas, 'utf8'))
function baca() {
  if (existsSync(BERKAS)) return json(BERKAS).pengguna
  return existsSync(LAMA) ? json(LAMA) : []
}
function tulis(pengguna) {
  mkdirSync(FOLDER, { recursive: true })
  writeFileSync(`${BERKAS}.tmp`, JSON.stringify({ pengguna }, null, 2))
  renameSync(`${BERKAS}.tmp`, BERKAS)
}

/** Dipakai untuk mencadangkan dan memulihkan. */
export const isiDatabase = () => ({ pengguna: baca() })
export const gantiDatabase = (pengguna) => tulis(pengguna)

const masihAktif = (d) => d.sampai === null || d.sampai > Date.now()
const cocok = (d, ids) => d.ids.some((id) => ids.includes(id))

const angka = (jid) => jid.split('@')[0].split(':')[0].replace(/\D/g, '')

/** Semua identitas (nomor HP dan LID) dari sekumpulan JID WhatsApp. */
export async function identitas(sock, jids) {
  const hasil = new Set()
  const peta = sock.signalRepository?.lidMapping
  for (const jid of jids.filter(Boolean)) {
    hasil.add(angka(jid))
    try {
      const pasangan = jid.endsWith('@lid')
        ? await peta?.getPNForLID?.(jid)
        : await peta?.getLIDForPN?.(jid)
      if (pasangan) hasil.add(angka(pasangan))
    } catch { /* pemetaan belum tersedia */ }
  }
  return [...hasil]
}

export const adalahOwner = (ids) =>
  config.owner.some((n) => ids.includes(String(n).replace(/\D/g, '')))

export const cekPremium = (ids) => baca().find((d) => cocok(d, ids) && masihAktif(d)) || null
export const pernahPremium = (ids) => baca().some((d) => cocok(d, ids))
export const dataOrang = (ids) => baca().filter((d) => cocok(d, ids))

/** hari = null berarti selamanya. Premium yang masih aktif diperpanjang. */
// asal: { sumber, nominal } untuk riwayat
export function tambahPremium(ids, hari, jid, nama = '', asal = {}) {
  const daftar = baca()
  const lama = daftar.filter((d) => cocok(d, ids))
  const aktif = lama.filter(masihAktif)
  const selamanya = hari === null || aktif.some((d) => d.sampai === null)
  const sekarang = Date.now()
  const mulaiDari = Math.max(sekarang, ...aktif.map((d) => d.sampai || 0))
  const semuaId = [...new Set([...ids, ...lama.flatMap((d) => d.ids)])]
  const baru = {
    ids: semuaId,
    jid: jid || lama.find((d) => d.jid)?.jid,
    nama: nama || lama.find((d) => d.nama)?.nama || '',
    terdaftar: Math.min(sekarang, ...lama.map((d) => d.terdaftar || sekarang)),
    diperbarui: sekarang,
    sampai: selamanya ? null : mulaiDari + hari * SEHARI,
    riwayat: [...lama.flatMap((d) => d.riwayat || []), { tanggal: sekarang, hari: hari ?? 'selamanya', ...asal }],
  }
  tulis([...daftar.filter((d) => !lama.includes(d)), baru])
  return baru
}

/** Menambah masa aktif semua premium berjangka. Mengembalikan yang ditambah. */
export function tambahHari(hari) {
  const daftar = baca()
  const kena = daftar.filter((d) => masihAktif(d) && d.sampai !== null)
  const sekarang = Date.now()
  for (const d of kena) {
    Object.assign(d, { sampai: d.sampai + hari * SEHARI, diperbarui: sekarang })
    d.riwayat = [...(d.riwayat || []), { tanggal: sekarang, hari, sumber: 'bonus' }]
  }
  if (kena.length) tulis(daftar)
  return kena
}

/** Premium dicabut, tetapi orangnya tetap tercatat di database. */
export function hapusPremium(ids) {
  const daftar = baca()
  const kena = daftar.filter((d) => cocok(d, ids) && masihAktif(d))
  if (!kena.length) return false
  for (const d of kena) Object.assign(d, { sampai: 0, diperbarui: Date.now() })
  tulis(daftar)
  return true
}

/** Melengkapi nama pengguna premium dari nama profil WhatsApp-nya. */
export function catatNama(ids, nama) {
  if (!nama) return
  const daftar = baca()
  const data = daftar.find((d) => cocok(d, ids))
  if (!data || data.nama === nama) return
  data.nama = nama
  tulis(daftar)
}

export function tandaiDiingatkan(ids, sampai) {
  const daftar = baca()
  const data = daftar.find((d) => cocok(d, ids))
  if (!data) return
  data.diingatkan = sampai
  tulis(daftar)
}

export const daftarPremium = () => baca().filter(masihAktif)

export const masaBerlaku = (d) => (d.sampai === null
  ? 'selamanya'
  : `sampai ${new Date(d.sampai).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'long', timeStyle: 'short' })} WIB`)

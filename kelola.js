// Pengaturan owner: on/off per grup, mode perbaikan, daftar blokir, dan kode voucher.
import { baca, tulis } from './simpan.js'

const cocok = (a, b) => a.some((id) => b.includes(id))

// ---------- grup ----------
export const grupAktif = (jid) => !baca('grup-mati.json', []).includes(jid)
export function aturGrup(jid, aktif) {
  const mati = baca('grup-mati.json', []).filter((g) => g !== jid)
  tulis('grup-mati.json', aktif ? mati : [...mati, jid])
}

/** Grup tempat bot pernah dipakai, tujuan pengumuman. */
export const grupDipakai = () => baca('grup.json', [])
export function catatGrup(jid) {
  const daftar = grupDipakai()
  if (!daftar.includes(jid)) tulis('grup.json', [...daftar, jid])
}

// ---------- welcome & leave ----------
// menyala di semua grup; yang disimpan hanya grup yang mematikannya
const sambutan = () => ({ welcome: [], leave: [], ...baca('sambutan.json', {}) })
export const sambutanAktif = (jid, jenis) => !sambutan()[jenis].includes(jid)
export function aturSambutan(jid, jenis, aktif) {
  const semua = sambutan()
  const mati = semua[jenis].filter((g) => g !== jid)
  tulis('sambutan.json', { ...semua, [jenis]: aktif ? mati : [...mati, jid] })
}

// ---------- mode perbaikan ----------
export const sedangPerbaikan = () => baca('mode.json', {}).perbaikan === true
export const aturPerbaikan = (aktif) => tulis('mode.json', { perbaikan: aktif })

// ---------- blokir ----------
export const daftarBlokir = () => baca('ban.json', [])
export const diblokir = (ids) => baca('ban.json', []).some((d) => cocok(d, ids))
export function blokir(ids) {
  const daftar = baca('ban.json', [])
  const lama = daftar.filter((d) => cocok(d, ids))
  tulis('ban.json', [...daftar.filter((d) => !lama.includes(d)), [...new Set([...ids, ...lama.flat()])]])
}
export function bukaBlokir(ids) {
  const daftar = baca('ban.json', [])
  const sisa = daftar.filter((d) => !cocok(d, ids))
  tulis('ban.json', sisa)
  return sisa.length < daftar.length
}

// ---------- voucher ----------
/** 4-20 huruf/angka, minimal satu huruf supaya tidak tertukar dengan jumlah hari. */
export const kodeSah = (kode) => /^(?=.*[A-Z])[A-Z0-9]{4,20}$/.test(kode)
  && !['PERMANEN', 'SELAMANYA'].includes(kode)

/** Menyimpan kode buatan owner. Kode yang sudah ada tidak ditimpa. */
export function buatKode(kode, hari, kuota) {
  const semua = baca('voucher.json', {})
  if (Object.hasOwn(semua, kode)) return false
  semua[kode] = { hari, kuota, dipakai: [] }
  tulis('voucher.json', semua)
  return true
}
export const daftarKode = () => Object.entries(baca('voucher.json', {}))
export function hapusKode(kode) {
  const semua = baca('voucher.json', {})
  if (!Object.hasOwn(semua, kode)) return false
  delete semua[kode]
  tulis('voucher.json', semua)
  return true
}

/** Memakai satu jatah kode. Satu orang hanya bisa memakai kode yang sama sekali. */
export function pakaiKode(kode, ids) {
  const semua = baca('voucher.json', {})
  if (!Object.hasOwn(semua, kode)) return { gagal: 'Kode tidak ditemukan.' }
  const v = semua[kode]
  if (v.dipakai.some((d) => cocok(d, ids))) return { gagal: 'Kamu sudah memakai kode ini.' }
  if (v.dipakai.length >= v.kuota) return { gagal: 'Kuota kode ini sudah habis.' }
  v.dipakai.push(ids)
  tulis('voucher.json', semua)
  return { hari: v.hari }
}

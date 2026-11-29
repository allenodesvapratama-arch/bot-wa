// Coba premium gratis (.trial) dan bonus ajak teman (.referral).
import { randomInt } from 'node:crypto'
import config from './config.js'
import { cekPremium, pernahPremium, tambahPremium } from './premium.js'
import { baca, tulis } from './simpan.js'

const cocok = (a, b) => a.some((id) => b.includes(id))

// ---------- trial ----------
/** Sekali per orang, dan hanya untuk yang belum pernah premium. */
export function cobaGratis(ids, jid, nama) {
  if (!config.trialHari) return { gagal: 'Coba gratis sedang tidak tersedia.' }
  if (cekPremium(ids)) return { gagal: 'Premium kamu masih aktif 💎' }
  const sudah = baca('trial.json', [])
  if (sudah.some((d) => cocok(d, ids))) return { gagal: 'Kamu sudah pernah coba gratis.' }
  if (pernahPremium(ids)) return { gagal: 'Coba gratis hanya untuk yang belum pernah premium.' }
  tulis('trial.json', [...sudah, ids])
  return { data: tambahPremium(ids, config.trialHari, jid, nama, { sumber: 'coba' }) }
}

// ---------- ajak teman ----------
const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // tanpa yang mirip: I O 0 1
const semua = () => baca('referral.json', [])

function orang(daftar, ids) {
  let o = daftar.find((x) => cocok(x.ids, ids))
  if (!o) daftar.push(o = { ids: [], jid: null, kode: null, bonus: 0, ajakan: 0, pengajak: null, cair: false })
  o.ids = [...new Set([...o.ids, ...ids])]
  return o
}

export const saldoBonus = (ids) => semua().find((x) => cocok(x.ids, ids))?.bonus || 0

export function pakaiBonus(ids) {
  const daftar = semua()
  const o = daftar.find((x) => x.bonus > 0 && cocok(x.ids, ids))
  if (!o) return false
  o.bonus--
  tulis('referral.json', daftar)
  return true
}

export function kembalikanBonus(ids) {
  const daftar = semua()
  orang(daftar, ids).bonus++
  tulis('referral.json', daftar)
}

/** Data ajakan milik seseorang; kodenya dibuat saat pertama diminta. */
export function kodeSaya(ids, jid) {
  const daftar = semua()
  const o = orang(daftar, ids)
  o.jid = jid
  while (!o.kode) {
    const baru = `LZ${Array.from({ length: 5 }, () => HURUF[randomInt(HURUF.length)]).join('')}`
    if (!daftar.some((x) => x.kode === baru)) o.kode = baru
  }
  tulis('referral.json', daftar)
  return o
}

/**
 * Orang baru memasukkan kode temannya. Bonus belum diberikan di sini, tetapi
 * setelah dia berhasil memakai satu fitur.
 */
export function pasangAjakan(kode, ids, jid, sudahPernahPakai) {
  const daftar = semua()
  const pengajak = daftar.find((x) => x.kode === kode)
  if (!pengajak) return { gagal: 'Kode ajakan tidak ditemukan.' }
  if (cocok(pengajak.ids, ids)) return { gagal: 'Itu kode kamu sendiri.' }
  const lama = daftar.find((x) => cocok(x.ids, ids))
  if (lama?.pengajak) return { gagal: 'Kamu sudah memakai kode ajakan.' }
  if (sudahPernahPakai) return { gagal: 'Kode ajakan hanya untuk pengguna baru.' }
  // dua orang tidak boleh saling mengajak
  if (lama?.kode && pengajak.pengajak === lama.kode) return { gagal: 'Dia bergabung lewat kode kamu.' }
  const o = orang(daftar, ids)
  Object.assign(o, { jid, pengajak: kode, cair: false })
  tulis('referral.json', daftar)
  return {}
}

/** Dipanggil setelah fitur berhasil. null kalau tidak ada bonus yang perlu diberikan. */
export function cairkanAjakan(ids, diblokir = () => false) {
  const daftar = semua()
  const o = daftar.find((x) => x.pengajak && !x.cair && cocok(x.ids, ids))
  if (!o) return null
  o.cair = true
  const pengajak = daftar.find((x) => x.kode === o.pengajak)
  if (!pengajak || diblokir(pengajak.ids)) {
    tulis('referral.json', daftar)
    return null
  }
  const { bonusPengajak, bonusDiajak, targetPremium, hariPremium } = config.referral
  o.bonus += bonusDiajak
  pengajak.bonus += bonusPengajak
  pengajak.ajakan++
  tulis('referral.json', daftar)
  const hari = targetPremium > 0 && pengajak.ajakan % targetPremium === 0 ? hariPremium : 0
  const premium = hari ? tambahPremium(pengajak.ids, hari, pengajak.jid, '', { sumber: 'ajak' }) : null
  return { pengajak, bonusPengajak, bonusDiajak, hari, premium }
}

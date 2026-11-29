// Balasan kata kunci buatan owner.
import { baca, tulis } from './simpan.js'
import { basaBasi } from './tanya.js'

// ---------- balasan kata kunci ----------
const MAKS_BALASAN = 100
const rapikan = (teks) => String(teks || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export const daftarBalasan = () => baca('balasan.json', [])

/** Mengembalikan kata kunci yang tersimpan, null kalau penuh, [] kalau tidak sah. */
export function tambahBalasan(kata, jawab) {
  const kunci = [...new Set(kata.map(rapikan).filter(Boolean))]
  if (!kunci.length) return []
  // kata kunci yang sama dipindahkan ke balasan yang baru
  const lama = daftarBalasan().map((b) => ({ ...b, kata: b.kata.filter((k) => !kunci.includes(k)) }))
    .filter((b) => b.kata.length)
  if (lama.length >= MAKS_BALASAN) return null
  tulis('balasan.json', [...lama, { kata: kunci, jawab }])
  return kunci
}

export function hapusBalasan(nomor) {
  const semua = daftarBalasan()
  if (!semua[nomor - 1]) return false
  tulis('balasan.json', semua.filter((_, i) => i !== nomor - 1))
  return true
}

/** Balasan owner yang kata kuncinya ada di pesan. Kata kunci terpanjang menang. */
export function cariBalasan(teks) {
  const isi = ` ${rapikan(teks)} `
  const hanyaBasaBasi = Boolean(basaBasi(teks))
  let hasil = null
  let panjang = 0
  for (const b of daftarBalasan()) {
    for (const k of b.kata) {
      // kata sapaan seperti "halo" tidak boleh menutupi pertanyaan di belakangnya
      if (basaBasi(k) && !hanyaBasaBasi) continue
      if (k.length > panjang && isi.includes(` ${k} `)) [hasil, panjang] = [b.jawab, k.length]
    }
  }
  return hasil
}

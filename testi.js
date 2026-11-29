// Testimoni pembeli: hanya dari orang yang tercatat pernah membeli, dan baru
// tampil di saluran setelah disetujui owner. Tulisannya tidak diubah.
import { baca, tulis } from './simpan.js'

const BERKAS = 'testimoni.json'
const SEHARI = 24 * 60 * 60 * 1000
const MAKS_RIWAYAT = 200
export const MIN_HURUF_TESTI = 10
export const MAKS_HURUF_TESTI = 300
const cocok = (a, b) => a.some((id) => b.includes(id))
const isi = () => baca(BERKAS, { nomor: 0, daftar: [] })

export const pernahBeli = (ids) => baca('penjualan.json', []).some((x) => cocok(x.ids, ids))
export const testiMenunggu = () => isi().daftar.filter((t) => t.status === 'menunggu')
export const ambilTesti = (id) => isi().daftar.find((t) => t.id === id) || null

/** Alasan teks ditolak, atau null kalau boleh. */
export function salahTesti(teks) {
  if (teks.length < MIN_HURUF_TESTI) return `Terlalu pendek, minimal ${MIN_HURUF_TESTI} huruf.`
  if (teks.length > MAKS_HURUF_TESTI) return `Terlalu panjang, maksimal ${MAKS_HURUF_TESTI} huruf.`
  if (/https?:\/\/|wa\.me|www\.|\.com\b|\d{8,}/i.test(teks)) return 'Testimoni tidak boleh berisi link atau nomor.'
  return null
}

/** Satu orang satu antrean, dan paling sering satu kiriman per hari. */
export function simpanTesti({ ids, jid, nama, teks }, sekarang = Date.now()) {
  const s = isi()
  if (s.daftar.some((t) => cocok(t.ids, ids) && sekarang - t.waktu < SEHARI)) return null
  // kiriman lama yang belum diputuskan diganti dengan yang baru
  const lama = s.daftar.find((t) => t.status === 'menunggu' && cocok(t.ids, ids))
  const t = lama || { id: ++s.nomor, status: 'menunggu' }
  Object.assign(t, { ids, jid, nama, teks, waktu: sekarang })
  if (!lama) s.daftar.push(t)
  tulis(BERKAS, { nomor: s.nomor, daftar: s.daftar.slice(-MAKS_RIWAYAT) })
  return t
}

export function ubahTesti(id, status) {
  const s = isi()
  const t = s.daftar.find((x) => x.id === id)
  if (!t) return
  t.status = status
  tulis(BERKAS, s)
}

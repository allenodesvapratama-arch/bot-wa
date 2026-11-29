// Pesanan (bukti bayar yang menunggu dicek) dan catatan penjualan.
import config from './config.js'
import { baca, tulis } from './simpan.js'
import { tanggalWib } from './waktu.js'

const SEHARI = 24 * 60 * 60 * 1000
const MAKS_RIWAYAT = 300
const cocok = (a, b) => a.some((id) => b.includes(id))

export const daftarPaket = () =>
  config.harga.map((h) => ({ ...h, nominal: Number(String(h.harga).replace(/\D/g, '')) }))

/** "3", "3h", atau "permanen" menjadi paket di config.js. null kalau tidak ada. */
export function cariPaket(teks) {
  const t = String(teks ?? '').toLowerCase()
  const hari = /^(permanen|selamanya)$/.test(t) ? null : Number(/^(\d{1,4})h?$/.exec(t)?.[1])
  return daftarPaket().find((p) => p.hari === hari) || null
}

const pesanan = () => baca('pesanan.json', { nomor: 0, daftar: [] })
export const menunggu = () => pesanan().daftar.filter((p) => p.status === 'menunggu')
export const pesananOrang = (ids) => menunggu().find((p) => cocok(p.ids, ids)) || null
export const ambilPesanan = (id) => pesanan().daftar.find((p) => p.id === id) || null
/** Pesanan paling baru milik seseorang, apa pun statusnya. */
export const pesananTerakhir = (ids) =>
  pesanan().daftar.filter((p) => cocok(p.ids, ids)).sort((a, b) => b.waktu - a.waktu)[0] || null

/** Satu orang hanya punya satu pesanan menunggu; bukti baru menggantikan yang lama. */
export function simpanPesanan({ ids, jid, nama, hari, nominal, sidik }) {
  const s = pesanan()
  const lama = s.daftar.find((p) => p.status === 'menunggu' && cocok(p.ids, ids))
  // file foto yang persis sama pernah dikirim di pesanan lain
  const kembar = sidik ? s.daftar.find((p) => p !== lama && p.status !== 'gagal' && p.sidik === sidik) : null
  const p = lama || { id: ++s.nomor, status: 'menunggu' }
  Object.assign(p, { ids, jid, nama, hari, nominal, sidik, waktu: Date.now(), diingatkan: 0, diingatkanPada: 0 })
  if (!lama) s.daftar.push(p)
  const buang = new Set(s.daftar.filter((x) => x.status !== 'menunggu').slice(0, -MAKS_RIWAYAT))
  tulis('pesanan.json', { nomor: s.nomor, daftar: s.daftar.filter((x) => !buang.has(x)) })
  return { pesanan: p, ganti: Boolean(lama), kembar: kembar?.id ?? null }
}

export function ubahPesanan(id, status) {
  const s = pesanan()
  const p = s.daftar.find((x) => x.id === id)
  if (!p) return
  p.status = status
  tulis('pesanan.json', s)
}

/**
 * Pesanan yang perlu diingatkan ke owner: pertama setelah menit yang diatur,
 * lalu paling sering sejam sekali, tiga kali saja.
 */
export function perluDiingatkan(sekarang = Date.now()) {
  const menit = config.pengingatPesananMenit
  if (!menit) return []
  const ulang = Math.max(60, menit) * 60_000
  return menunggu().filter((p) => (p.diingatkan || 0) < 3 && sekarang - p.waktu >= menit * 60_000
    && (!p.diingatkan || sekarang - p.diingatkanPada >= ulang))
}

export function tandaiPesananDiingatkan(daftarId, sekarang = Date.now()) {
  const s = pesanan()
  for (const p of s.daftar.filter((x) => daftarId.includes(x.id))) {
    Object.assign(p, { diingatkan: (p.diingatkan || 0) + 1, diingatkanPada: sekarang })
  }
  tulis('pesanan.json', s)
}

export function catatPenjualan({ ids, nama = '', hari, nominal, sumber }) {
  tulis('penjualan.json', [...baca('penjualan.json', []), { tanggal: Date.now(), ids, nama, hari, nominal, sumber }])
}

export function ringkasanOmset(sekarang = Date.now()) {
  const semua = baca('penjualan.json', [])
  const hariIni = tanggalWib(sekarang)
  const awalMinggu = tanggalWib(sekarang - 6 * SEHARI)
  const jumlah = (daftar) => ({ n: daftar.length, total: daftar.reduce((t, x) => t + x.nominal, 0) })
  const bulan = semua.filter((x) => tanggalWib(x.tanggal).startsWith(hariIni.slice(0, 7)))
  return {
    hari: jumlah(semua.filter((x) => tanggalWib(x.tanggal) === hariIni)),
    minggu: jumlah(semua.filter((x) => tanggalWib(x.tanggal) >= awalMinggu)),
    bulan: jumlah(bulan),
    semua: jumlah(semua),
    paket: daftarPaket()
      .map((p) => ({ nama: p.nama, ...jumlah(bulan.filter((x) => x.hari === p.hari)) }))
      .filter((p) => p.n),
    menunggu: menunggu().length,
  }
}

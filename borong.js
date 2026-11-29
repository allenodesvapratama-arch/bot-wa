// Stiker borongan: setelah .borong, tiap foto/video dari orang itu di chat itu
// langsung jadi stiker, sampai .selesai, penuh, atau lama tidak mengirim.
import config from './config.js'

const sesi = new Map()

export const sedangBorong = (kunci) => sesi.has(kunci)

function pasangWaktu(kunci, s) {
  clearTimeout(s.waktu)
  s.waktu = setTimeout(() => {
    akhiriBorong(kunci)?.laporkan('diam')
  }, config.menitBorong * 60_000)
}

/**
 * laporkan(alasan, hasil) dipanggil sekali setelah semua kiriman selesai
 * diproses. false kalau borongan orang itu memang sedang berjalan.
 */
export function mulaiBorong(kunci, laporkan) {
  if (sesi.has(kunci)) return false
  const s = { jumlah: 0, jadi: 0, antrean: [] }
  s.laporkan = async (alasan) => {
    await Promise.allSettled(s.antrean)
    await laporkan(alasan, { jadi: s.jadi, gagal: s.jumlah - s.jadi })
  }
  sesi.set(kunci, s)
  pasangWaktu(kunci, s)
  return true
}

/** Sesi yang diakhiri, atau null kalau sudah tidak ada. */
export function akhiriBorong(kunci) {
  const s = sesi.get(kunci)
  if (!s) return null
  clearTimeout(s.waktu)
  sesi.delete(kunci)
  return s
}

/** Menambah satu kiriman. kerja() mengembalikan true kalau stikernya jadi. */
export function tambahBorong(kunci, kerja) {
  const s = sesi.get(kunci)
  if (!s) return Promise.resolve()
  s.jumlah++
  const janji = kerja().then((berhasil) => { if (berhasil) s.jadi++ })
  s.antrean.push(janji.catch(() => {}))
  pasangWaktu(kunci, s)
  if (s.jumlah >= config.maksBorong) akhiriBorong(kunci).laporkan('penuh').catch(() => {})
  return janji
}

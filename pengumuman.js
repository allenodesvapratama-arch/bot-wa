// Pengumuman ke saluran dan grup, misalnya saat mode perbaikan.
import config from './config.js'
import { grupAktif, grupDipakai } from './kelola.js'
import { postingKeSaluran } from './saluran.js'

const tunggu = (ms) => new Promise((selesai) => setTimeout(selesai, ms))
let nomorKirim = 0

/** Menghentikan pengiriman yang sedang berjalan. */
export const batalkanPengumuman = () => { nomorKirim++ }

/** Pengumuman yang lebih baru menghentikan pengiriman yang lama. */
export async function umumkan(sock, text) {
  const nomor = ++nomorKirim
  const hasil = { saluran: false, terkirim: 0, gagal: 0, total: 0, dibatalkan: false }
  try {
    await postingKeSaluran(sock, text)
    hasil.saluran = true
  } catch (err) {
    console.error('Pengumuman ke saluran gagal:', err.message)
  }

  let daftar = grupDipakai()
  if (config.pengumumanGrup === 'semua') {
    try {
      daftar = Object.keys(await sock.groupFetchAllParticipating())
    } catch (err) {
      console.error('Daftar grup tidak terambil:', err.message)
    }
  }
  daftar = daftar.filter(grupAktif)
  hasil.total = daftar.length

  for (const [i, jid] of daftar.entries()) {
    // diberi jarak supaya tidak dianggap spam oleh WhatsApp
    if (i) await tunggu(config.jedaPengumumanDetik * 1000)
    if (nomor !== nomorKirim) {
      hasil.dibatalkan = true
      break
    }
    try {
      await sock.sendMessage(jid, { text })
      hasil.terkirim++
    } catch (err) {
      hasil.gagal++
      console.error('Pengumuman ke grup gagal:', err.message)
    }
  }
  return hasil
}

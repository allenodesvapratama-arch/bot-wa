// Tutup dan buka grup otomatis pada jam yang diatur owner (WIB).
import { grupAktif, sedangPerbaikan } from './kelola.js'
import { lapor } from './lapor.js'
import { baca, tulis } from './simpan.js'
import * as tampilan from './tampilan.js'
import { tanggalWib } from './waktu.js'

const BERKAS = 'jadwal.json'
const SEHARI = 24 * 60 * 60 * 1000

/** "22:00", "22.00", atau "22" menjadi "22:00". null kalau bukan jam. */
export function bacaJam(teks) {
  const m = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(String(teks || ''))
  if (!m || Number(m[1]) > 23 || Number(m[2] || 0) > 59) return null
  return `${m[1].padStart(2, '0')}:${m[2] || '00'}`
}

const semua = () => baca(BERKAS, {})
export const jadwalGrup = (grup) => semua()[grup] || null

/** Pergantian paling baru yang sudah lewat: { kunci, tutup }. */
export function batasTerakhir({ tutup, buka }, sekarang = Date.now()) {
  let hasil = null
  for (const hari of [tanggalWib(sekarang - SEHARI), tanggalWib(sekarang)]) {
    for (const [jam, menutup] of [[tutup, true], [buka, false]]) {
      const waktu = Date.parse(`${hari}T${jam}:00+07:00`)
      if (waktu <= sekarang && (!hasil || waktu > hasil.waktu)) {
        hasil = { waktu, kunci: `${hari}T${jam}`, tutup: menutup }
      }
    }
  }
  return hasil
}

/** Berlaku mulai pergantian berikutnya; keadaan grup sekarang tidak diubah. */
export function aturJadwal(grup, tutup, buka, sekarang = Date.now()) {
  const terakhir = batasTerakhir({ tutup, buka }, sekarang).kunci
  tulis(BERKAS, { ...semua(), [grup]: { tutup, buka, terakhir } })
  dicobaLagi.delete(grup)
}

export function hapusJadwal(grup) {
  const isi = semua()
  if (!isi[grup]) return false
  delete isi[grup]
  tulis(BERKAS, isi)
  return true
}

const dicobaLagi = new Map()

/**
 * Menerapkan pergantian yang sudah waktunya. Kalau bot sempat mati, keadaan
 * yang seharusnya berlaku diterapkan begitu bot hidup lagi.
 */
export async function jalankanJadwal(sock, sekarang = Date.now()) {
  if (sedangPerbaikan()) return
  for (const [grup, j] of Object.entries(semua())) {
    const batas = batasTerakhir(j, sekarang)
    if (j.terakhir === batas.kunci || !grupAktif(grup) || (dicobaLagi.get(grup) || 0) > sekarang) continue
    try {
      await sock.groupSettingUpdate(grup, batas.tutup ? 'announcement' : 'not_announcement')
    } catch (err) {
      // biasanya karena bot belum admin; dicoba lagi 10 menit kemudian
      dicobaLagi.set(grup, sekarang + 10 * 60_000)
      console.error('Jadwal grup gagal:', err.message)
      await lapor('jadwal grup (pastikan bot admin)', err, 6 * 60)
      continue
    }
    // dibaca ulang: owner bisa saja mengubah jadwal selagi menunggu
    const isi = semua()
    if (isi[grup]?.tutup !== j.tutup || isi[grup]?.buka !== j.buka) continue
    isi[grup].terakhir = batas.kunci
    tulis(BERKAS, isi)
    await sock.sendMessage(grup, { text: tampilan.gantiJadwal(batas.tutup, j) })
      .catch((err) => console.error('Info jadwal gagal dikirim:', err.message))
  }
}

export function jadwalkanGrup(ambilSock, jeda = 30_000) {
  let sibuk = false
  return setInterval(async () => {
    const sock = ambilSock()
    if (!sock || sibuk) return
    sibuk = true
    try {
      await jalankanJadwal(sock)
    } catch (err) {
      console.error('Jadwal grup gagal:', err.message)
      await lapor('jadwal grup', err, 6 * 60)
    } finally {
      sibuk = false
    }
  }, jeda)
}

// Promo berwaktu: harga paket turun sementara, lalu kembali normal sendiri.
// Sengaja tidak mengimpor config.js karena dipakai saat config disusun.
import { baca, tulis } from './simpan.js'

const BERKAS = 'promo.json'
export const MAKS_HARI_PROMO = 30
const angka = (harga) => Number(String(harga).replace(/\D/g, ''))

/** Promo yang masih berlaku. */
export const daftarPromo = (sekarang = Date.now()) => baca(BERKAS, []).filter((x) => x.sampai > sekarang)
export const adaPromoLewat = (sekarang = Date.now()) => baca(BERKAS, []).some((x) => x.sampai <= sekarang)

/** Menimpa harga paket yang sedang promo. Promo yang tidak lebih murah diabaikan. */
export function terapkanPromo(harga, sekarang = Date.now()) {
  const berlaku = daftarPromo(sekarang)
  return harga.map((h) => {
    const promo = berlaku.find((x) => x.hari === h.hari)
    return promo && angka(promo.harga) < angka(h.harga)
      ? { ...h, harga: promo.harga, normal: h.harga, sampai: promo.sampai }
      : h
  })
}

export function simpanPromo(hari, harga, sampai) {
  tulis(BERKAS, [...daftarPromo().filter((x) => x.hari !== hari), { hari, harga, sampai }])
}

/** hari = undefined menghapus semua. Mengembalikan jumlah yang dihapus. */
export function hapusPromo(hari) {
  const lama = daftarPromo()
  const sisa = hari === undefined ? [] : lama.filter((x) => x.hari !== hari)
  tulis(BERKAS, sisa)
  return lama.length - sisa.length
}

export const buangPromoLewat = () => tulis(BERKAS, daftarPromo())

export const waktuPromo = (sampai) => `${new Date(sampai).toLocaleString('id-ID', {
  timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
})} WIB`

/** Satu baris daftar harga, dengan harga coret kalau sedang promo. */
export const barisHarga = (h) => (h.normal
  ? `${h.nama}  •  ~${h.normal}~ *${h.harga}* 🔥 s/d ${waktuPromo(h.sampai)}`
  : `${h.nama}  •  *${h.harga}*`)

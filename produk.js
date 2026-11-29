// Daftar produk per grup (.addlist / .list). Pembeli cukup mengetik nama
// produknya. Gambar disimpan di data/produk/.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { baca, tulis } from './simpan.js'
import * as tampilan from './tampilan.js'

const BERKAS = 'produk.json'
const FOLDER = fileURLToPath(new URL('./data/produk/', import.meta.url))
export const MAKS_PRODUK = 50
export const MAKS_NAMA = 40
// kata yang sudah dipakai bot walau tanpa titik
const TERPAKAI = ['menu', 'help', 'ownermenu', 'list', 's', 'tt', 'ttgif', 'saudio', 'audiosticker']

export const kunciNama = (teks) => String(teks || '').toLowerCase().replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim()
export const namaSah = (nama) => {
  const k = kunciNama(nama)
  return Boolean(k) && k.length <= MAKS_NAMA && !String(nama).trim().includes('\n') && !k.startsWith('.')
    && !TERPAKAI.includes(k)
}

export const daftarProduk = (grup) => baca(BERKAS, {})[grup] || []

/** Produk yang namanya persis sama dengan isi pesan. */
export function cariProduk(grup, teks) {
  if (!teks || teks.length > MAKS_NAMA + 10 || teks.includes('\n')) return null
  const k = kunciNama(teks)
  return daftarProduk(grup).find((p) => p.nama === k) || null
}

const buangGambar = (produk) => produk?.gambar && rmSync(join(FOLDER, produk.gambar), { force: true })

/** 'baru', 'diganti', atau 'penuh'. */
export function simpanProduk(grup, judul, isi, gambar = null) {
  const semua = baca(BERKAS, {})
  const daftar = semua[grup] || []
  const nama = kunciNama(judul)
  const lama = daftar.find((p) => p.nama === nama)
  if (!lama && daftar.length >= MAKS_PRODUK) return 'penuh'

  const produk = { nama, judul: judul.replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim(), isi }
  if (gambar) {
    mkdirSync(FOLDER, { recursive: true })
    produk.gambar = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`
    writeFileSync(join(FOLDER, produk.gambar), gambar)
  }
  const baru = lama ? daftar.map((p) => (p === lama ? produk : p)) : [...daftar, produk]
  tulis(BERKAS, { ...semua, [grup]: baru })
  buangGambar(lama)
  return lama ? 'diganti' : 'baru'
}

export function hapusProduk(grup, judul) {
  const semua = baca(BERKAS, {})
  const nama = kunciNama(judul)
  const lama = (semua[grup] || []).find((p) => p.nama === nama)
  if (!lama) return false
  tulis(BERKAS, { ...semua, [grup]: semua[grup].filter((p) => p !== lama) })
  buangGambar(lama)
  return true
}

/** Isi gambar produk, atau null kalau tidak ada (misalnya setelah restore). */
export function gambarProduk(produk) {
  if (!produk.gambar) return null
  const berkas = join(FOLDER, produk.gambar)
  return existsSync(berkas) ? readFileSync(berkas) : null
}

const terakhir = new Map()
/** Mengirim detail produk kalau pesan grup persis namanya. true kalau cocok. */
export async function layaniProduk(sock, pesan, teks) {
  const jid = pesan.key.remoteJid
  // "list" tanpa titik juga membuka daftar, asal grupnya memang punya produk
  const mauDaftar = kunciNama(teks) === 'list' && daftarProduk(jid).length > 0
  const produk = mauDaftar ? { nama: 'list' } : cariProduk(jid, teks)
  if (!produk) return false
  // nama yang sama diketik beruntun cukup dijawab sekali
  const kunci = `${jid}|${produk.nama}`
  if (Date.now() - (terakhir.get(kunci) || 0) < 5000) return true
  terakhir.set(kunci, Date.now())
  if (terakhir.size > 2000) terakhir.delete(terakhir.keys().next().value)

  const gambar = !mauDaftar && gambarProduk(produk)
  const isi = mauDaftar ? { text: tampilan.daftarProdukTeks(daftarProduk(jid)) }
    : gambar ? { image: gambar, caption: produk.isi || produk.judul }
      : { text: produk.isi || produk.judul }
  await sock.sendMessage(jid, isi, { quoted: pesan })
  return true
}

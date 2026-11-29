// Pengaturan yang diubah owner dari chat. Disimpan di data/pengaturan.json,
// jadi tidak tertimpa saat script diperbarui. Nilainya menimpa isi config.js.
import { terapkanPromo } from './promo.js'
import { baca, tulis } from './simpan.js'

const BERKAS = 'pengaturan.json'
const FITUR = ['s', 'sgif', 'ttp', 'qc', 'kata', 'katagerak', 'smeme', 'scrop', 'sbulat', 'nobg', 'take',
  'toimg', 'tovideo', 'tomp3', 'tt', 'ttgif', 'audiosticker', 'hd']
const MAKS_PAKET = 10

const rupiah = (n) => `Rp${n.toLocaleString('id-ID')}`
const nomorHp = (t) => String(t).replace(/\D/g, '').replace(/^0/, '62')

// tiap jenis: sah(nilai tersimpan), dari(teks yang diketik) -> nilai atau undefined
const angka = (min, max) => ({
  sah: (v) => Number.isInteger(v) && v >= min && v <= max,
  dari: (t) => (/^\d{1,6}$/.test(t) && Number(t) >= min && Number(t) <= max ? Number(t) : undefined),
  petunjuk: `angka ${min} sampai ${max}`,
})
const saklar = {
  sah: (v) => typeof v === 'boolean',
  dari: (t) => ({ on: true, off: false })[t.toLowerCase()],
  petunjuk: 'on atau off',
}
const tulisan = (maks, { kosong = false } = {}) => ({
  sah: (v) => typeof v === 'string' && v.length <= maks && (kosong || v.trim() !== ''),
  dari: (t) => {
    if (kosong && t.toLowerCase() === 'kosong') return ''
    return t && t.length <= maks ? t : undefined
  },
  petunjuk: `tulisan maksimal ${maks} huruf${kosong ? ', atau kosong' : ''}`,
})
const pola = (re, petunjuk, rapikan = (t) => t) => ({
  sah: (v) => v === '' || (typeof v === 'string' && re.test(v)),
  dari: (t) => {
    if (t.toLowerCase() === 'kosong') return ''
    const hasil = rapikan(t)
    return re.test(hasil) ? hasil : undefined
  },
  petunjuk,
})
const pilihan = (...isi) => ({
  sah: (v) => isi.includes(v),
  dari: (t) => isi.find((x) => x === t.toLowerCase()),
  petunjuk: isi.join(' atau '),
})
const daftarFitur = {
  sah: (v) => Array.isArray(v) && v.every((x) => FITUR.includes(x)),
  dari: (t) => {
    if (t.toLowerCase() === 'kosong') return []
    const isi = [...new Set(t.toLowerCase().split(/[\s,.]+/).filter(Boolean))]
    return isi.length && isi.every((x) => FITUR.includes(x)) ? isi : undefined
  },
  petunjuk: `daftar fitur dipisah koma (${FITUR.join(', ')}), atau kosong`,
}
const daftarHarga = {
  sah: (v) => Array.isArray(v) && v.length > 0 && v.length <= MAKS_PAKET && v.every((h) =>
    h && typeof h.nama === 'string' && typeof h.harga === 'string'
    && (h.hari === null || (Number.isInteger(h.hari) && h.hari > 0 && h.hari <= 9999))),
}
const daftarOwner = {
  sah: (v) => Array.isArray(v) && v.length <= 20 && v.every((n) => /^\d{8,20}$/.test(String(n))),
}

const jam = {
  sah: (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v),
  dari: (t) => {
    const [, j, m] = /^(\d{1,2})[:.](\d{2})$/.exec(t) || []
    return j === undefined ? undefined : `${j.padStart(2, '0')}:${m}`
  },
  petunjuk: 'jam seperti 21:00',
}

/** [nama di perintah .set, kunci di config, jenis, keterangan] */
export const DAFTAR = [
  ['limit', 'limitGratis', angka(0, 1000), 'Limit gratis per hari'],
  ['jeda', 'jedaDetik', angka(0, 600), 'Jeda antar fitur (detik)'],
  ['harga', 'harga', daftarHarga, 'Harga premium'],
  ['premium', 'khususPremium', daftarFitur, 'Fitur khusus premium'],
  ['kontak', 'kontakPremium', pola(/^\d{8,20}$/, 'nomor HP, atau kosong', nomorHp), 'Nomor admin'],
  ['trial', 'trialHari', angka(0, 30), 'Hari coba gratis (0 = mati)'],
  ['bonuspengajak', 'referral.bonusPengajak', angka(0, 100), 'Bonus limit pengajak'],
  ['bonusteman', 'referral.bonusDiajak', angka(0, 100), 'Bonus limit teman baru'],
  ['targetajak', 'referral.targetPremium', angka(0, 1000), 'Jumlah teman untuk premium'],
  ['hadiahajak', 'referral.hariPremium', angka(1, 365), 'Hari premium hadiah ajakan'],
  ['saluran', 'saluran',
    pola(/^https:\/\/(www\.)?whatsapp\.com\/channel\/[A-Za-z0-9_-]+$/, 'link saluran, atau kosong'), 'Link saluran'],
  ['namasaluran', 'namaSaluran', tulisan(60), 'Nama saluran'],
  ['namapack', 'namaPack', tulisan(300), 'Keterangan stiker'],
  ['pembuat', 'author', tulisan(100, { kosong: true }), 'Tulisan kedua di stiker'],
  ['maksperingatan', 'maksPeringatan', angka(1, 20), 'Peringatan sebelum dikeluarkan'],
  ['jedatagall', 'jedaTagallDetik', angka(0, 3600), 'Jeda tagall admin (detik)'],
  ['pengumuman', 'pengumumanGrup', pilihan('terpakai', 'semua'), 'Grup tujuan pengumuman'],
  ['jedapengumuman', 'jedaPengumumanDetik', angka(1, 600), 'Jarak kirim pengumuman (detik)'],
  ['ttotomatis', 'otomatisStikerTiktok', saklar, 'Link TikTok jadi stiker otomatis'],
  ['fotootomatis', 'otomatisDiPribadi', saklar, 'Foto di chat pribadi jadi stiker'],
  ['saran', 'saranSalahKetik', saklar, 'Saran kalau salah ketik'],
  ['videoleave', 'videoLeaveBersuara', saklar, 'Video leave bersuara'],
  ['filebackup', 'kirimFileBackup', saklar, 'Kirim file backup ke nomor bot'],
  ['maksfile', 'maksUkuranFileMB', angka(1, 500), 'Ukuran file maksimal (MB)'],
  ['maksgerak', 'maksDetikStiker', angka(0, 3600), 'Lama gerak stiker (0 = penuh)'],
  ['maksaudio', 'maksDurasiAudio', angka(0, 3600), 'Lama suara stiker (0 = penuh)'],
  ['menitaudio', 'menitSimpanSuara', angka(1, 1440), 'Jarak langkah audiosticker (menit)'],
  ['jedabalas', 'jedaAiOwnerMenit', angka(1, 1440), 'Jawab otomatis diam setelah owner mengetik (menit)'],
  ['pengingatpesanan', 'pengingatPesananMenit', angka(0, 1440), 'Ingatkan bukti belum dicek (menit, 0 = mati)'],
  ['rekap', 'rekapHarian', saklar, 'Rekap harian ke owner'],
  ['jamrekap', 'jamRekap', jam, 'Jam rekap (WIB)'],
  ['batasspam', 'batasSpam', angka(4, 50), 'Pesan dalam 10 detik yang dianggap spam'],
  ['owner', 'owner', daftarOwner, 'Nomor owner tambahan'],
]

const cari = (nama) => DAFTAR.find((d) => d[0] === nama)
const ambil = (obj, kunci) => kunci.split('.').reduce((o, k) => o?.[k], obj)
function pasang(obj, kunci, nilai) {
  const bagian = kunci.split('.')
  const akhir = bagian.pop()
  bagian.reduce((o, k) => o[k], obj)[akhir] = structuredClone(nilai)
}

let aktif = null // objek config yang dipakai seluruh bot
let bawaan = null // isi asli config.js

const isiBerkas = () => {
  const x = baca(BERKAS, {})
  return x && typeof x === 'object' && !Array.isArray(x) ? x : {}
}

/** Menghitung ulang config dari config.js ditambah pengaturan tersimpan. */
export function muatUlang() {
  const simpanan = isiBerkas()
  for (const [, kunci, jenis] of DAFTAR) {
    const punya = Object.hasOwn(simpanan, kunci) && jenis.sah(simpanan[kunci])
    pasang(aktif, kunci, punya ? simpanan[kunci] : ambil(bawaan, kunci))
  }
  aktif.harga = terapkanPromo(aktif.harga)
}

/** Daftar harga normal, tanpa promo. */
export function hargaNormal() {
  const simpanan = isiBerkas()
  const jenis = cari('harga')[2]
  return structuredClone(Object.hasOwn(simpanan, 'harga') && jenis.sah(simpanan.harga) ? simpanan.harga : bawaan.harga)
}

export function terapkan(config) {
  aktif = config
  bawaan = structuredClone(config)
  muatUlang()
  return config
}

/** Pemeriksa untuk file backup. Kunci yang tidak dikenal dibiarkan. */
export const pengaturanSah = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
  && DAFTAR.every(([, kunci, jenis]) => !Object.hasOwn(x, kunci) || jenis.sah(x[kunci]))

function simpan(kunci, nilai) {
  tulis(BERKAS, { ...isiBerkas(), [kunci]: nilai })
  muatUlang()
}

export function kembalikanBawaan(nama) {
  const [, kunci] = cari(nama)
  const semua = isiBerkas()
  delete semua[kunci]
  tulis(BERKAS, semua)
  muatUlang()
}

export const adaPengaturan = (nama) => Boolean(cari(nama))
export const petunjuk = (nama) => cari(nama)?.[2].petunjuk || ''

export function tampilNilai(nama) {
  const [, kunci] = cari(nama)
  const v = kunci === 'harga' ? hargaNormal() : ambil(aktif, kunci)
  if (kunci === 'harga') return v.map((h) => `${h.hari ?? 'permanen'}=${h.harga}`).join(', ')
  if (typeof v === 'boolean') return v ? 'on' : 'off'
  if (Array.isArray(v)) return v.join(', ') || '(kosong)'
  return String(v) || '(kosong)'
}

/** Mengubah satu pengaturan biasa. false kalau nilainya tidak sah. */
export function ubah(nama, teks) {
  const [, kunci, jenis] = cari(nama)
  const nilai = jenis.dari?.(teks.trim())
  if (nilai === undefined || !jenis.sah(nilai)) return false
  simpan(kunci, nilai)
  return true
}

/** "2000", "2.000", "Rp2.000", atau "2k" */
export function bacaRupiah(teks) {
  const t = teks.toLowerCase().replace(/^rp\.?/, '').replace(/\s/g, '')
  const ribuan = /^(\d{1,4}(?:[.,]\d)?)(k|rb|ribu)$/.exec(t)
  if (ribuan) return Math.round(Number(ribuan[1].replace(',', '.')) * 1000)
  return /^(\d{1,3}(\.\d{3})+|\d+)$/.test(t) ? Number(t.replace(/\./g, '')) : NaN
}

/**
 * Mengubah, menambah, atau menghapus satu paket. paket: "3" atau "permanen".
 * Mengembalikan pesan kegagalan, atau null kalau berhasil.
 */
export function ubahHarga(paket, harga) {
  const t = String(paket || '').toLowerCase()
  const hari = /^(permanen|selamanya)$/.test(t) ? null : Number(/^(\d{1,4})h?$/.exec(t)?.[1])
  if (hari === 0 || Number.isNaN(hari)) return 'Paket ditulis angka hari atau *permanen*.'
  const dasar = hargaNormal()
  const lain = dasar.filter((h) => h.hari !== hari)
  if (String(harga).toLowerCase() === 'hapus') {
    if (lain.length === dasar.length) return 'Paket itu tidak ada.'
    if (!lain.length) return 'Minimal harus ada satu paket.'
    simpan('harga', lain)
    return null
  }
  const nilai = bacaRupiah(String(harga || ''))
  if (!(nilai >= 100 && nilai <= 100_000_000)) return 'Harga tidak valid. Contoh: 2000 atau Rp2.000'
  const baru = { nama: hari === null ? 'Permanen' : `${hari} Hari`, hari, harga: rupiah(nilai) }
  const semua = [...lain, baru].sort((a, b) => (a.hari ?? Infinity) - (b.hari ?? Infinity))
  if (semua.length > MAKS_PAKET) return `Maksimal ${MAKS_PAKET} paket.`
  simpan('harga', semua)
  return null
}

export function ubahOwner(aksi, nomor) {
  const n = nomorHp(nomor)
  if (!/^\d{8,20}$/.test(n)) return 'Nomornya tidak valid. Contoh: 628123456789'
  const sekarang = aktif.owner.map(nomorHp)
  if (aksi === 'tambah') {
    if (sekarang.includes(n)) return 'Nomor itu sudah jadi owner.'
    if (sekarang.length >= 20) return 'Maksimal 20 owner.'
    simpan('owner', [...sekarang, n])
    return null
  }
  if (!sekarang.includes(n)) return 'Nomor itu bukan owner.'
  simpan('owner', sekarang.filter((x) => x !== n))
  return null
}

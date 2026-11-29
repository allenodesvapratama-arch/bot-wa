import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import config from './config.js'
import { gantiDatabase, isiDatabase } from './premium.js'
import { lapor } from './lapor.js'
import { postingKeSaluran } from './saluran.js'
import { baca, tulis } from './simpan.js'
import { muatUlang, pengaturanSah } from './pengaturan.js'
import { kotak } from './tampilan.js'
import { tanggalWib } from './waktu.js'

const FOLDER = join(dirname(fileURLToPath(import.meta.url)), 'backup')
const PENANDA = join(FOLDER, 'terkirim.txt')
const INFO = join(FOLDER, 'info-terkirim.txt')
const SIMPAN_HARI = 30

const objek = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const daftarTeks = (x) => Array.isArray(x) && x.every((i) => typeof i === 'string')
const semua = (x, sah) => Array.isArray(x) && x.every(sah)
const hariSah = (h) => h === null || (Number.isInteger(h) && h > 0)
const orang = (x) => objek(x) && daftarTeks(x.ids) && x.ids.length > 0
const jamSah = (j) => typeof j === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(j)

// isi backup selain database premium: [file di data/, nilai kalau belum ada, pemeriksa]
const BAGIAN = {
  voucher: ['voucher.json', {}, (x) => objek(x) && Object.values(x).every((v) =>
    objek(v) && hariSah(v.hari) && Number.isInteger(v.kuota) && semua(v.dipakai, daftarTeks))],
  blokir: ['ban.json', [], (x) => semua(x, daftarTeks)],
  grupMati: ['grup-mati.json', [], daftarTeks],
  grupDipakai: ['grup.json', [], daftarTeks],
  sambutan: ['sambutan.json', { welcome: [], leave: [] }, (x) =>
    objek(x) && daftarTeks(x.welcome) && daftarTeks(x.leave)],
  penjualan: ['penjualan.json', [], (x) => semua(x, (j) =>
    orang(j) && Number.isFinite(j.tanggal) && Number.isFinite(j.nominal) && hariSah(j.hari))],
  pesanan: ['pesanan.json', { nomor: 0, daftar: [] }, (x) => objek(x) && Number.isInteger(x.nomor)
    && semua(x.daftar, (d) => orang(d) && Number.isInteger(d.id) && typeof d.jid === 'string'
      && typeof d.status === 'string' && hariSah(d.hari))],
  pemakaian: ['pemakaian.json', null, (x) => x === null || (objek(x) && typeof x.tanggal === 'string'
    && semua(x.daftar, (d) => orang(d) && Number.isFinite(d.n)))],
  statistik: ['statistik.json', null, (x) => x === null || (objek(x) && objek(x.fitur) && objek(x.hari)
    && daftarTeks(x.pengguna))],
  antilink: ['antilink.json', [], daftarTeks],
  // yang dicadangkan teksnya; file gambar/video sambutan tidak ikut
  sambutanIsi: ['sambutan-isi.json', {}, (x) => objek(x) && Object.values(x).every((grup) => objek(grup)
    && Object.values(grup).every((v) => objek(v) && (v.teks === undefined || typeof v.teks === 'string')
      && (v.berkas === undefined || /^[a-z0-9-]+\.(jpg|mp4)$/.test(v.berkas))))],
  trial: ['trial.json', [], (x) => semua(x, daftarTeks)],
  referral: ['referral.json', [], (x) => semua(x, (d) => orang(d) && Number.isInteger(d.bonus)
    && Number.isInteger(d.ajakan))],
  pengaturan: ['pengaturan.json', {}, pengaturanSah],
  peringatan: ['peringatan.json', {}, (x) => objek(x) && Object.values(x).every((g) =>
    semua(g, (d) => orang(d) && Number.isInteger(d.n)))],
  antikasar: ['antikasar.json', [], daftarTeks],
  kataKasar: ['kata-kasar.json', [], daftarTeks],
  jadwal: ['jadwal.json', {}, (x) => objek(x) && Object.values(x).every((j) =>
    objek(j) && jamSah(j.tutup) && jamSah(j.buka) && j.tutup !== j.buka)],
  faq: ['faq.json', [], (x) => semua(x, (f) => objek(f) && daftarTeks(f.tanya) && typeof f.jawab === 'string')],
  // daftar produk per grup; file fotonya tidak ikut
  produk: ['produk.json', {}, (x) => objek(x) && Object.values(x).every((g) => semua(g, (d) => objek(d)
    && typeof d.nama === 'string' && typeof d.judul === 'string' && typeof d.isi === 'string'
    && (d.gambar === undefined || /^[a-z0-9-]+\.jpg$/.test(d.gambar))))],
  balasan: ['balasan.json', [], (x) => semua(x, (b) => objek(b) && daftarTeks(b.kata) && typeof b.jawab === 'string')],
  jawabOtomatis: ['jawab-otomatis.json', { pribadi: true, grup: [] }, (x) =>
    objek(x) && typeof x.pribadi === 'boolean' && daftarTeks(x.grup)],
  pembaruan: ['pembaruan.json', {}, (x) => objek(x)
    && (x.versi === undefined || (typeof x.versi === 'string' && Number.isFinite(x.waktu)))],
  kecuali: ['kecuali.json', [], (x) => semua(x, daftarTeks)],
  antispam: ['antispam.json', [], daftarTeks],
  promo: ['promo.json', [], (x) => semua(x, (d) => objek(d) && hariSah(d.hari)
    && typeof d.harga === 'string' && Number.isFinite(d.sampai))],
  testimoni: ['testimoni.json', { nomor: 0, daftar: [] }, (x) => objek(x) && Number.isInteger(x.nomor)
    && semua(x.daftar, (d) => orang(d) && Number.isInteger(d.id) && typeof d.teks === 'string'
      && typeof d.status === 'string' && typeof d.jid === 'string')],
}
const premiumSah = (x) => objek(x) && semua(x.pengguna, (d) => orang(d)
  && (d.sampai === null || Number.isFinite(d.sampai))
  && (d.riwayat === undefined || Array.isArray(d.riwayat)))

const kumpulkan = () => ({
  aplikasi: 'lenzzt',
  versi: 2,
  dibuat: Date.now(),
  data: {
    database: isiDatabase(),
    ...Object.fromEntries(Object.entries(BAGIAN).map(([k, [file, awal]]) => [k, baca(file, awal)])),
  },
})

const hitung = (data) => ({
  premium: data.database.pengguna.length,
  voucher: data.voucher ? Object.keys(data.voucher).length : null,
  blokir: data.blokir?.length ?? null,
  penjualan: data.penjualan?.length ?? null,
})

const berkasHari = (tanggal) => join(FOLDER, `database-${tanggal}.json`)

function rapikan(pola, simpan) {
  const daftar = readdirSync(FOLDER).filter((n) => pola.test(n)).sort()
  for (const nama of daftar.slice(0, -simpan)) rmSync(join(FOLDER, nama))
}

export function cadangkan(tanggal = tanggalWib()) {
  mkdirSync(FOLDER, { recursive: true })
  const berkas = berkasHari(tanggal)
  writeFileSync(berkas, JSON.stringify(kumpulkan(), null, 2))
  rapikan(/^database-.*\.json$/, SIMPAN_HARI)
  return berkas
}

/**
 * Memulihkan data dari isi file backup. Semua bagian diperiksa dulu; kalau ada
 * yang tidak sah, tidak ada yang diubah. Data sekarang disalin lebih dulu.
 */
export function pulihkan(teks, { dariBot = false } = {}) {
  let isi
  try {
    isi = JSON.parse(teks)
  } catch {
    throw new Error('FILE_TIDAK_SAH')
  }
  // backup versi lama hanya berisi database premium
  const data = isi?.aplikasi === 'lenzzt' && objek(isi.data) ? isi.data
    : Array.isArray(isi?.pengguna) ? { database: isi } : null
  if (!data || !premiumSah(data.database)
    || Object.entries(BAGIAN).some(([k, [, , sah]]) => data[k] !== undefined && !sah(data[k]))) {
    throw new Error('FILE_TIDAK_SAH')
  }

  mkdirSync(FOLDER, { recursive: true })
  const salinan = join(FOLDER, `sebelum-restore-${Date.now()}.json`)
  writeFileSync(salinan, JSON.stringify(kumpulkan(), null, 2))
  rapikan(/^sebelum-restore-.*\.json$/, 5)

  // daftar owner hanya boleh diganti dari nomor bot sendiri
  if (data.pengaturan && !dariBot) {
    const { owner: _dibuang, ...lain } = data.pengaturan
    const sekarang = baca('pengaturan.json', {})
    data.pengaturan = Object.hasOwn(sekarang, 'owner') ? { ...lain, owner: sekarang.owner } : lain
  }
  gantiDatabase(data.database.pengguna)
  for (const [k, [file]] of Object.entries(BAGIAN)) {
    if (data[k] !== undefined && data[k] !== null) tulis(file, data[k])
  }
  muatUlang()
  return { ...hitung(data), dibuat: isi.dibuat || null, salinan: basename(salinan) }
}

export function kirimBackup(sock, berkas) {
  const nomor = sock.user.id.split('@')[0].split(':')[0]
  const n = hitung(JSON.parse(readFileSync(berkas, 'utf8')).data)
  return sock.sendMessage(`${nomor}@s.whatsapp.net`, {
    document: readFileSync(berkas),
    fileName: basename(berkas),
    mimetype: 'application/json',
    caption: `Premium: ${n.premium} | Voucher: ${n.voucher} | Blokir: ${n.blokir} | Penjualan: ${n.penjualan}\n`
      + `Pulihkan: balas file ini dengan ${config.prefix}restore`,
  })
}

const sudah = (penanda, hari) => existsSync(penanda) && readFileSync(penanda, 'utf8') === hari

/** Pemberitahuan publik: sengaja tanpa nomor, nama, atau isi database. */
export function kirimInfo(sock) {
  const waktu = new Date().toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta', dateStyle: 'long', timeStyle: 'short',
  })
  return postingKeSaluran(sock, kotak('INFO BACKUP LENZZT 💾', [
    '✅ Backup database berhasil', `🕛 ${waktu} WIB`,
  ]))
}

/** Diperiksa tiap 30 detik; lebih tahan HP tidur daripada satu timer panjang. */
export function jadwalkanBackup(ambilSock, jeda = 30_000) {
  let sibuk = false
  let cobaInfoLagi = 0
  return setInterval(async () => {
    if (sibuk) return
    sibuk = true
    try {
      const hari = tanggalWib()
      const berkas = berkasHari(hari)
      if (!existsSync(berkas)) {
        cadangkan(hari)
        console.log('💾 Backup dibuat:', basename(berkas))
      }
      const sock = ambilSock()
      if (sock && config.kirimFileBackup && !sudah(PENANDA, hari)) {
        await kirimBackup(sock, berkas)
        writeFileSync(PENANDA, hari)
      }
      if (sock && !sudah(INFO, hari) && Date.now() >= cobaInfoLagi) {
        cobaInfoLagi = Date.now() + 10 * 60_000 // kalau gagal, ulangi 10 menit lagi
        await kirimInfo(sock)
        writeFileSync(INFO, hari)
        cobaInfoLagi = 0
        console.log('📢 Info backup dikirim ke saluran')
      }
    } catch (err) {
      console.error('Backup gagal:', err.message)
      await lapor('backup', err, 24 * 60)
    } finally {
      sibuk = false
    }
  }, jeda)
}

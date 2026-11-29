// Bahan jawab otomatis: mengenali maksud pertanyaan dan menyusun jawabannya.
// Jawaban selalu berasal dari sini (mengikuti pengaturan bot saat itu) atau dari
// FAQ tulisan owner. Kalau tidak yakin, tidak dijawab: diteruskan ke owner.
import config from './config.js'
import { barisHarga } from './promo.js'
import { sisaLimit } from './akses.js'
import { saldoBonus } from './bonus.js'
import { cekPremium, masaBerlaku, pernahPremium } from './premium.js'
import * as tampilan from './tampilan.js'
import { pesananTerakhir } from './toko.js'

// ---------- membakukan kata ----------
// bentuk baku, lalu ejaan lain yang sering dipakai
const KAMUS = `
cara: gmn gmna gimna gimana gmana bagaimana caranya carany gmnaa gimanaa piye
berapa: brp brapa berapaan brpa
harga: hrg price pricelist tarif biaya
premium: prem premiun primium premum vip
bayar: byr membayar pembayaran tf transfer tranfer dibayar bayaran
beli: membeli order orderan langganan berlangganan upgrade
sudah: udh udah sdh dah uda udeh sdah
belum: blm belom blum blom
tidak: gk ga gak nggak ngga enggak engga tdk gx kagak g gag kaga
bisa: bs bsa
stiker: stkr sticker stik stikers stickers
video: vid vidio
foto: poto gambar pict pic photo gbr
aktif: aktiv aktip ngaktif aktifin diaktifkan diaktifin aktifkan
limit: jatah kuota
habis: abis hbis
gagal: error eror rusak
gerak: bergerak gif animasi gerakan
suara: audio bersuara sound musik lagu
kenapa: knp napa mengapa knapa
pakai: pake dipake dipakai memakai gunakan menggunakan make
perpanjang: renew memperpanjang diperpanjang
voucher: vocer voc voucer
referral: reff ref ajak undang reffer referal mengajak
trial: coba cobain mencoba
fitur: menu perintah command cmd
potong: pangkas dipotong memotong
teks: tulisan kata text
latar: background
hapus: hilangkan menghapus hapusin ilangin
ganti: ubah mengganti gantiin
owner: admin pemilik atmin
kontak: hubungi nomor wa nomer menghubungi hubungin
saluran: channel
tiktok: tt
unduh: download donlot downlod dl
bulat: bundar
kotak: persegi
balas: bales respon merespon membalas jawab respons
lama: lambat lemot
buat: bikin membuat
jadi: jd menjadi jadiin jadikan
audiosticker: audiostiker audiostick audiostik
redeem: tukar klaim claim redem
gratis: free
keuntungan: kelebihan manfaat benefit
dapat: dapet dpt
kirim: krm mengirim kirimin
cek: check lihat liat
sampai: sampe smpe
patah: lag macet kaku ngelag
diam: diem
nama: wm watermark
daftar: list
qris: qr
link: tautan
permanen: selamanya lifetime
bunyi: kedengaran kedengeran denger dengar
beda: bedanya perbedaan
dan: n
`
const SINONIM = new Map(KAMUS.trim().split('\n').flatMap((baris) => {
  const [baku, lain] = baris.split(':')
  return [[baku, baku], ...lain.trim().split(' ').map((x) => [x, baku])]
}))
const GABUNGAN = {
  gabisa: 'tidak bisa', gakbisa: 'tidak bisa', gbs: 'tidak bisa', gabsa: 'tidak bisa',
  gaada: 'tidak ada', gakada: 'tidak ada',
}

// kata pelengkap: boleh ada tanpa mengubah maksud pertanyaan
const PELENGKAP = new Set(`kak kaka kakak kk bang bg min mimin mas mbak dong sih ya iya yah deh nih ni kok lah kah
aja saja dulu lagi nya bro sis gan sob bos bosku om halo hai hi hello hallo p permisi assalamualaikum
assalamu alaikum salam pagi siang sore malam tolong mohon tanya nanya bertanya mau ingin pengen pingin dan atau
juga di ke yang yg ini itu kalo kalau kl klo untuk cara apa apakah bisa ada buat jadi pakai dengan sama dari pas
soalnya soal tentang info informasi aku saya gue gw gua ku kamu lu lo anda tuh loh lho kan banget bgt sekali tau
tahu kasih kasi oke ok sip terus trus tapi tp karena krn pun si mana dimana kemana gitu gini begitu begini emang
memang kira makasih thanks terima sudah mu nih dongg`.split(/\s+/))

// kata yang membuat pertanyaan jelas menyangkut bot
const KUAT = ['premium', 'stiker', 'bot', 'limit', 'qris', 'voucher', 'tiktok', 'fitur', 'trial', 'referral',
  'saluran', 'owner', 'saudio', 'audiosticker', 'redeem', 'perpanjang']
const LEMAH = ['harga', 'beli', 'bayar', 'aktif', 'video', 'foto', 'bukti', 'pakai', 'gerak', 'suara', 'kode',
  'paket', 'link', 'unduh', 'potong', 'meme', 'mp3']

const dikenal = (k) => SINONIM.get(k) || (PELENGKAP.has(k) || KUAT.includes(k) || LEMAH.includes(k) ? k : null)

function bakukanKata(kata) {
  if (GABUNGAN[kata]) return GABUNGAN[kata].split(' ')
  const langsung = dikenal(kata)
  if (langsung) return [langsung]
  // "premiumnya", "limitku", "kakk"
  for (const pendek of [kata.replace(/(nya|ku|mu|kah)$/, ''), kata.replace(/(.)\1$/, '$1')]) {
    if (pendek !== kata && pendek.length > 1 && dikenal(pendek)) return [dikenal(pendek)]
  }
  return [kata.replace(/nya$/, '') || kata]
}

/** Teks bebas menjadi daftar kata baku. */
export function bakukan(teks) {
  const kata = String(teks || '')
    .normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase()
    .replace(/https?:\/\/\S+/g, ' link ')
    .replace(/([a-z])\1{2,}/g, '$1')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .flatMap(bakukanKata)
  // "bisa ga kak?": "ga" di ujung hanya penanda tanya
  const akhir = kata.findLastIndex((k) => k === 'tidak' || !PELENGKAP.has(k))
  if (akhir > 0 && kata[akhir] === 'tidak') kata.splice(akhir, 1)
  return kata
}

export const bermakna = (kata) => kata.filter((k) => !PELENGKAP.has(k))

export const urusanBot = (kata) => kata.some((k) => KUAT.includes(k))
  || new Set(kata.filter((k) => LEMAH.includes(k))).size >= 2

/** Pesan ini terdengar seperti pertanyaan atau keluhan? */
export function terdengarTanya(teks, kata = bakukan(teks)) {
  const ada = (...cari) => cari.some((k) => kata.includes(k))
  return teks.includes('?')
    || ada('cara', 'berapa', 'kenapa', 'apa', 'apakah', 'bisa', 'kapan', 'dimana', 'kemana', 'belum', 'gagal', 'mau')
    || (ada('tidak') && ada('aktif', 'bunyi', 'gerak', 'balas', 'keluar', 'ada'))
    || (ada('sudah') && ada('bayar', 'beli', 'bukti'))
    || (bermakna(kata).length <= 3 && ada('harga', 'premium', 'qris', 'owner', 'limit', 'fitur', 'trial', 'voucher',
      'referral', 'saluran', 'tiktok'))
}

// ---------- jawaban bawaan ----------
const p = config.prefix
const { kotak } = tampilan
const admin = () => (config.kontakPremium ? `👤 Admin: https://wa.me/${config.kontakPremium}` : '👤 Hubungi owner bot.')
const harga = () => config.harga.map(barisHarga)
const premiumSaja = (fitur) => (config.khususPremium.includes(fitur) ? 'Khusus premium 💎' : null)
const contohPaket = () => config.harga.find((h) => h.hari !== null)?.hari ?? 'permanen'

const caraBeli = () => kotak('🛒 CARA BELI PREMIUM', [
  `1. Ketik ${p}premium di chat bot`,
  '2. Scan QRIS, bayar sesuai paket',
  '3. Kirim foto bukti ke chat pribadi bot',
  `4. Tulis keterangannya: ${p}bukti ${contohPaket()}`,
  '   (angka = hari paket, atau permanen)',
  '5. Premium aktif setelah dicek owner',
])

/** Status akun penanya. Tidak pernah menyatakan lunas sebelum owner menyetujui. */
function statusBayar({ ids, grup }) {
  if (grup) return { teks: 'Status pembayaran dicek di *chat pribadi* bot ya.' }
  const terakhir = pesananTerakhir(ids)
  const premium = cekPremium(ids)
  if (terakhir?.status === 'menunggu') {
    return {
      teks: kotak('⏳ BUKTI MENUNGGU DICEK', [
        `Pesanan #${terakhir.id} sudah masuk,`,
        'tetapi belum disetujui owner.',
        'Premium aktif setelah disetujui,',
        'dan kamu dikabari di chat ini.',
        premium && `Premium sekarang: ${masaBerlaku(premium)}`,
      ]),
      teruskan: true,
    }
  }
  if (premium) return { teks: kotak('PREMIUM KAMU AKTIF ✅', [`Masa : ${masaBerlaku(premium)}`]) }
  if (terakhir?.status === 'ditolak') {
    return {
      teks: [kotak('❌ BUKTI DITOLAK', [
        `Pesanan #${terakhir.id} ditolak owner.`,
        'Kalau merasa sudah benar bayar,',
        'hubungi admin.',
      ]), admin()].join('\n\n'),
      teruskan: true,
    }
  }
  return {
    teks: [kotak('BELUM ADA BUKTI MASUK', [
      'Dari nomor ini belum ada bukti',
      'bayar yang sedang diproses.',
      'Sudah bayar? Kirim foto buktinya',
      'di chat pribadi bot, keterangan:',
      `${p}bukti ${contohPaket()}`,
    ]), admin()].join('\n\n'),
  }
}

function statusSaya({ ids, grup }) {
  if (grup) return { teks: `Ketik *${p}cekprem* untuk lihat status kamu.` }
  const premium = cekPremium(ids)
  const bonus = saldoBonus(ids)
  return {
    teks: kotak('STATUS KAMU', premium
      ? ['Premium aktif 💎', masaBerlaku(premium)]
      : [
        'Belum premium 🔒',
        `Sisa limit hari ini : ${sisaLimit(ids)}/${config.limitGratis}`,
        bonus > 0 && `Bonus limit : ${bonus}`,
        `Beli: ketik ${p}premium`,
      ]),
  }
}

const K = (judul, baris) => () => ({ teks: kotak(judul, typeof baris === 'function' ? baris() : baris) })

/**
 * aturan: cukup salah satu terpenuhi (semua katanya ada). lain: kata tambahan
 * yang masih termasuk topik ini. Pertanyaan dengan kata di luar topik tidak
 * dianggap yakin.
 */
const topik = (id, judul, aturan, lain, jawab, { paket = false } = {}) => {
  const daftar = aturan.split('|').map((a) => a.trim().split(' '))
  return { id, judul, aturan: daftar, kosakata: new Set([...daftar.flat(), ...lain.split(' ')]), jawab, paket }
}

export const TOPIK = [
  topik('status_bayar', 'Sudah bayar/kirim bukti tetapi premium belum aktif; menanyakan status pesanan',
    'sudah bayar|sudah beli|sudah bukti|belum aktif|premium belum aktif|premium tidak aktif|premium tidak bisa|pesanan|bayar belum|status bayar',
    'sudah bayar beli belum aktif premium bukti pesanan kirim kapan tadi masuk cek status kenapa tidak diterima di acc proses',
    statusBayar, { paket: true }),
  topik('status_saya', 'Melihat status premium, masa aktif, atau sisa limit sendiri',
    'cek premium|cek limit|sisa limit|premium sampai|premium kapan habis|masa aktif|cek status|premium aktif sampai',
    'cek premium limit sisa sampai kapan habis masa aktif status berapa', statusSaya),
  topik('harga', 'Daftar harga paket premium', 'harga|berapa premium|premium',
    'harga berapa premium daftar paket hari permanen semua', () => ({
      teks: [kotak('HARGA PREMIUM 💎', harga()), `🛒 Ketik \`${p}premium\` untuk bayar.`].join('\n\n'),
    }), { paket: true }),
  topik('cara_beli', 'Cara membeli dan membayar premium (QRIS)',
    'cara beli|cara bayar|beli premium|bayar premium|qris|mau premium|cara premium|bayar|beli',
    'beli bayar premium qris daftar paket hari permanen lewat', () => ({
      teks: [caraBeli(), kotak('HARGA PREMIUM 💎', harga())].join('\n\n'),
    }), { paket: true }),
  topik('bukti', 'Cara mengirim foto bukti pembayaran', 'kirim bukti|cara bukti|bukti|bukti bayar',
    'kirim bukti bayar foto beli premium', () => ({ teks: tampilan.caraBukti() }), { paket: true }),
  topik('limit', 'Aturan limit gratis, limit habis, cara menambah limit',
    'limit|limit habis|kenapa limit|gratis berapa|tambah limit',
    'limit habis gratis hari reset kapan berapa tambah kenapa jam pakai',
    (ctx) => ({
      teks: kotak('⏳ LIMIT GRATIS', [
        `Gratis ${config.limitGratis} kali sehari.`,
        'Reset jam 00.00 WIB.',
        !ctx.grup && !cekPremium(ctx.ids) && `Sisa kamu hari ini: ${sisaLimit(ctx.ids)}`,
        'Gagal diproses, limit tidak hilang.',
        `Tambah limit: ${p}referral`,
        config.trialHari > 0 && `Coba premium: ${p}trial`,
        `Tanpa limit: ${p}premium`,
      ]),
    })),
  topik('keuntungan', 'Keuntungan atau isi fitur premium',
    'keuntungan|premium apa|premium fitur|premium dapat|beda premium|premium pakai|premium keuntungan',
    'premium keuntungan fitur dapat apa beda gratis', K('💎 KEUNTUNGAN PREMIUM', () => [
      'Tanpa limit harian.',
      ...tampilan.namaFiturPremium(),
      `Harga: ketik ${p}premium`,
    ])),
  topik('perpanjang', 'Memperpanjang premium', 'perpanjang', 'perpanjang premium habis beli', () => ({
    teks: [kotak('🔁 PERPANJANG PREMIUM', [
      'Beli lagi dengan cara yang sama.',
      'Masa aktif ditambahkan ke sisa',
      'yang masih berjalan.',
    ]), caraBeli()].join('\n\n'),
  })),
  topik('trial', 'Coba premium gratis (trial)', 'trial|premium gratis', 'trial premium gratis hari berapa',
    (ctx) => ({
      teks: kotak('🎁 COBA PREMIUM', !config.trialHari
        ? ['Saat ini tidak ada coba gratis.']
        : !ctx.grup && pernahPremium(ctx.ids)
          ? ['Coba gratis hanya untuk yang', 'belum pernah premium.', 'Nomor kamu sudah pernah premium.']
          : [`Ketik ${p}trial`, `Premium ${config.trialHari} hari gratis,`, 'sekali per orang, untuk yang',
            'belum pernah premium.']),
    })),
  topik('referral', 'Ajak teman (referral) untuk bonus limit', 'referral', 'referral teman kode bonus limit dapat gratis tambah',
    K('🤝 AJAK TEMAN', () => [
      `Ketik ${p}referral untuk kode kamu.`,
      `Teman baru ketik ${p}referral KODE`,
      'lalu memakai satu fitur.',
      `Kamu +${config.referral.bonusPengajak} limit, dia +${config.referral.bonusDiajak}.`,
      config.referral.targetPremium > 0
        && `Tiap ${config.referral.targetPremium} teman: premium ${config.referral.hariPremium} hari.`,
    ])),
  topik('voucher', 'Cara memakai kode voucher', 'voucher|redeem', 'voucher kode redeem masukkan dapat premium',
    K('🎟️ KODE VOUCHER', () => [
      `Ketik ${p}redeem KODE`,
      'Satu kode sekali per orang.',
      'Kode dibagikan oleh owner.',
    ])),
  topik('stiker_tidak_gerak', 'Stiker bergerak tidak bergerak, patah-patah, atau macet',
    'stiker tidak gerak|gerak patah|kenapa stiker gerak|kenapa stiker diam|stiker patah|video patah',
    'stiker tidak gerak patah kenapa video diam', K('🎞️ STIKER KURANG LANCAR', () => [
      `Pakai ${p}sgif pada video atau GIF.`,
      'Stiker maksimal 500 KB, jadi video',
      'panjang gambarnya patah-patah.',
      `Ambil potongan pendek: ${p}sgif 0:00 0:08`,
      'Kalau stiker lebih dari 10 detik tidak',
      'bergerak, potong jadi di bawah 10 detik.',
    ])),
  topik('suara_mati', 'Stiker bersuara tidak ada suaranya',
    'suara tidak bunyi|suara tidak ada|suara mati|tidak ada suara|suara tidak keluar|tidak keluar suara|suara tidak bisa bunyi',
    'stiker suara tidak bunyi ada mati keluar kenapa saudio', K('🔇 SUARA STIKER', () => [
      'Suara stiker mati sampai ikon',
      'speaker di stiker diketuk.',
      'Penerima perlu WhatsApp versi baru,',
      'jadi perbarui WhatsApp dulu.',
    ])),
  topik('gagal', 'Gagal membuat stiker',
    'gagal stiker|stiker tidak bisa|kenapa gagal|tidak bisa buat stiker|stiker gagal|tidak jadi stiker',
    'gagal stiker tidak video foto kenapa gerak', () => ({
      teks: kotak('⚠️ STIKER GAGAL?', [
        'Kirim/balas file dengan perintahnya,',
        `misalnya ${p}s atau ${p}sgif.`,
        `File maksimal ${config.maksUkuranFileMB} MB.`,
        `Video panjang? Potong: ${p}sgif 0:00 0:10`,
        'Gagal diproses, limit tidak hilang.',
      ]),
      teruskan: true,
    })),
  topik('bot_diam', 'Bot tidak membalas atau lambat', 'bot tidak balas|bot lama|kenapa bot|bot diam|tidak balas bot|bot mati',
    'bot tidak balas lama kenapa diam mati', () => ({
      teks: kotak('🤖 BOT LAMBAT?', [
        `Cek dengan ${p}ping`,
        'Video panjang butuh waktu, dan',
        'diproses satu per satu.',
        `Antar fitur ada jeda ${config.jedaDetik} detik.`,
      ]),
      teruskan: true,
    })),
  topik('potong', 'Memotong video atau suara (mengambil sebagian)', 'potong|ambil detik|ambil sebagian',
    'potong video suara detik durasi ambil sebagian stiker bagian menit', K('✂️ POTONG VIDEO/SUARA', () => [
      'Tulis waktu awal dan akhir:',
      `${p}sgif 0:05 0:15`,
      `${p}saudio 0:05 0:15`,
      `Juga bisa di ${p}s, ${p}tomp3,`,
      `${p}scrop, dan ${p}audiosticker.`,
    ])),
  topik('stiker_suara', 'Cara membuat stiker bersuara',
    'stiker suara|saudio|audiosticker|buat stiker suara',
    'stiker suara video saudio audiosticker gabung foto premium', (ctx) => ({
      teks: kotak('🎵 STIKER BERSUARA', [
        premiumSaja('audiosticker'),
        `Dari satu video: balas ${p}saudio`,
        'Gabung dengan gambar lain:',
        `1. Balas audio/video: ${p}audiosticker`,
        `2. Balas stiker/gambar: ${p}audiosticker`,
        `Jarak langkah maksimal ${config.menitSimpanSuara} menit.`,
      ]),
    })),
  topik('nama_stiker', 'Mengganti nama atau pembuat stiker', 'ganti nama stiker|nama stiker|nama',
    'ganti nama stiker pembuat', K('🏷️ NAMA STIKER', () => [
      `Balas stiker: ${p}take Nama|Pembuat`,
      `Saat membuat: ${p}s Nama|Pembuat`,
    ])),
  topik('stiker_teks', 'Membuat stiker dari tulisan', 'stiker teks|teks stiker', 'stiker teks gerak chat',
    K('🔤 STIKER TULISAN', () => [
      `${p}ttp teks (tulisan polos)`,
      `${p}kata teks (kartu kata)`,
      `${p}katagerak teks (kata muncul satu-satu)`,
      `${p}qc teks (gelembung chat)`,
    ])),
  topik('meme', 'Membuat stiker meme', 'meme', 'meme stiker teks atas bawah tambah foto video gerak',
    K('😂 STIKER MEME', () => [
      'Balas foto, video, GIF, atau stiker:',
      `${p}smeme atas|bawah`,
      `Teks bawah saja: ${p}smeme |teks`,
    ])),
  topik('hapus_latar', 'Menghapus latar belakang foto', 'hapus latar|latar', 'hapus latar foto stiker polos',
    K('🪄 HAPUS LATAR', () => [
      `Balas foto dengan ${p}nobg`,
      'Hanya untuk latar satu warna.',
      'Latar ramai belum bisa.',
    ])),
  topik('stiker_ke_video', 'Mengubah stiker bergerak menjadi video', 'stiker jadi video|stiker gerak jadi video|tovideo',
    'stiker jadi video gerak ganti tovideo', K('🎬 STIKER JADI VIDEO', () => [
      `Balas stiker bergerak: ${p}tovideo`,
    ])),
  topik('stiker_ke_foto', 'Mengubah stiker diam menjadi foto', 'stiker jadi foto|toimg', 'stiker jadi foto ganti toimg diam',
    K('🖼️ STIKER JADI FOTO', () => [`Balas stiker diam: ${p}toimg`])),
  topik('mp3', 'Mengambil suara video menjadi MP3', 'mp3|ambil suara video|video jadi suara|tomp3',
    'mp3 video suara jadi ambil tomp3', K('🎧 JADI MP3', () => [`Balas video/voice note: ${p}tomp3`])),
  topik('tiktok', 'Unduh video TikTok atau menjadikannya stiker', 'tiktok|unduh tiktok|link tiktok',
    'tiktok unduh video link stiker jadi gerak', K('📥 TIKTOK', () => [
      `Jadi stiker: ${p}ttgif link`,
      config.otomatisStikerTiktok && 'Atau kirim linknya saja.',
      'Unduh video + audio: tt link',
      config.khususPremium.includes('tt') && 'Unduh video khusus premium 💎',
    ])),
  topik('stiker_gerak', 'Membuat stiker bergerak dari video/GIF', 'stiker gerak|video stiker|stiker video|sgif',
    'stiker gerak video jadi gif sgif', K('🎞️ STIKER GERAK', () => [
      `Kirim/balas video atau GIF: ${p}sgif`,
      `Ambil sebagian: ${p}sgif 0:05 0:15`,
    ])),
  topik('stiker_borongan', 'Membuat banyak stiker sekaligus',
    'borong|borongan|banyak stiker|stiker sekaligus',
    'stiker borong borongan banyak sekaligus foto video buat cara satu', K('🧺 STIKER BORONGAN', () => [
      `1. Ketik ${p}borong`,
      '2. Kirim semua foto/videonya',
      `3. Ketik ${p}selesai`,
      `Maksimal ${config.maksBorong} file sekali jalan.`,
    ])),
  topik('riwayat', 'Melihat riwayat pembelian premium', 'riwayat',
    'riwayat pembelian beli premium transaksi saya aku cek lihat daftar cara', K('🧾 RIWAYAT', () => [
      `Ketik ${p}riwayat di chat pribadi.`,
      'Terlihat paket yang pernah aktif',
      'dan total belanjamu.',
    ])),
  topik('stiker', 'Membuat stiker dari foto', 'cara stiker|buat stiker|stiker foto|foto stiker|jadi stiker',
    'stiker foto jadi', K('🖼️ BUAT STIKER', () => [
      `Kirim foto dengan keterangan ${p}s`,
      `atau balas fotonya dengan ${p}s`,
      `Video/GIF: pakai ${p}sgif`,
    ])),
  topik('bentuk', 'Stiker kotak penuh atau bulat', 'stiker bulat|stiker kotak|scrop|sbulat',
    'stiker bulat kotak foto video penuh', K('⭕ BENTUK STIKER', () => [
      `Kotak penuh: ${p}scrop`,
      `Bulat (foto): ${p}sbulat`,
    ])),
  topik('saluran', 'Link saluran WhatsApp', 'saluran', 'saluran link follow ikuti', () => ({
    teks: config.saluran ? tampilan.kakiSaluran() : 'Saluran belum tersedia.',
  })),
  topik('owner', 'Ingin bicara dengan owner/admin atau minta nomornya', 'owner|kontak owner',
    'owner kontak chat siapa bicara ngomong dengan minta', () => ({ teks: admin(), teruskan: true })),
  topik('fitur', 'Daftar fitur dan cara memakai bot', 'fitur|cara pakai bot|cara pakai|apa bot',
    'fitur bot daftar cek semua', K('📖 FITUR BOT', () => [
      'Ketik menu untuk daftar fitur.',
      `Cara pakai lengkap: ${p}panduan`,
    ])),
]

// angka boleh muncul di topik pembelian kalau memang angka salah satu paket
const tercakup = (kata, dipilih) => kata.every((k) => dipilih.some((t) =>
  t.kosakata.has(k) || (t.paket && config.harga.some((h) => String(h.hari) === k.replace(/h$/, '')))))

function topikCocok(kata) {
  const inti = bermakna(kata)
  const calon = TOPIK.map((t) => ({
    t, n: Math.max(0, ...t.aturan.filter((a) => a.every((x) => kata.includes(x))).map((a) => a.length)),
  })).filter((c) => c.n).sort((a, b) => b.n - a.n).map((c) => c.t)

  const satu = calon.find((t) => tercakup(inti, [t]))
  if (satu) return [satu]
  // dua pertanyaan sekaligus, misalnya harga dan cara beli
  for (const [i, a] of calon.entries()) {
    const b = calon.slice(i + 1).find((x) => tercakup(inti, [a, x]))
    if (b) return [a, b]
  }
  return []
}

// ---------- FAQ tulisan owner ----------
export const idFaq = (i) => `faq-${i + 1}`

function faqCocok(kata, faq) {
  const inti = bermakna(kata)
  if (!inti.length) return null
  let hasil = null
  let terbaik = 0
  for (const [i, f] of faq.entries()) {
    const variasi = f.tanya.map((t) => bermakna(bakukan(t))).filter((v) => v.length)
    const kosakata = new Set(variasi.flat())
    if (!inti.every((k) => kosakata.has(k))) continue
    for (const v of variasi) {
      if (v.length > terbaik && v.every((k) => inti.includes(k))) [hasil, terbaik] = [idFaq(i), v.length]
    }
  }
  return hasil
}

// ---------- basa-basi ----------
// urutannya menentukan: "halo kak, makasih" dianggap ucapan terima kasih
const OBROLAN = Object.entries({
  terima_kasih: 'makasih makasi mksh mksih mks trimakasih trims kasih thanks thank thx tks tq ty tengkyu suwun nuhun',
  salam: 'assalamualaikum asalamualaikum assalamu alaikum alaikum askum samlekom',
  mau_tanya: 'tanya nanya bertanya',
  minta_bantu: 'bantu bantuin dibantu bantuan help tolong',
  oke: 'oke ok okey okay okeh okee oki sip siip siap baik noted mantap mantab mantul keren bagus good nice yoi iya iyaa ya y',
  sapaan: 'p halo hai hi hy hey hello hallo helo permisi punten misi pagi siang sore malam min mimin kak kaka kakak kk '
    + 'bang bg gan bro sis om mas mbak bos',
}).map(([id, kata]) => [id, new Set(kata.split(' '))])
// boleh menyertai basa-basi tanpa mengubah maksudnya
const RINGAN = new Set(('kak kaka kakak kk bang bg min mimin gan bro sis om mas mbak bos bosku ya iya yah yaa dong deh nih '
  + 'sih banget bgt banyak sebelumnya semua dulu lagi mau boleh numpang izin ijin aku saya gue gw selamat terima '
  + 'warahmatullahi wabarakatuh wr wb').split(' '))
const TAWA = /^(?:(?:wk)+w?|(?:ha){2,}h?|(?:he){2,}h?|(?:hi){2,}h?|(?:xi){2,}|(?:awok)+)$/

const OBROLAN_TANYA = new Set(['tanya', 'nanya', 'bertanya'])
const IZIN = new Set(['bisa', 'boleh', 'bole', 'ga', 'gak', 'nggak', 'kah', 'apa', 'halo', 'hai', 'permisi', 'p'])

/** Id balasan untuk pesan yang cuma basa-basi, null kalau ada isi lainnya. */
export function basaBasi(teks) {
  const mentah = String(teks || '').toLowerCase().replace(/([a-z])\1{2,}/g, '$1')
  if (/https?:|\d/.test(mentah)) return null
  const kata = mentah.split(/[^\p{L}]+/u).filter(Boolean)
  if (!kata.length) return 'emoji'
  if (kata.every((k) => TAWA.test(k) || RINGAN.has(k)) && kata.some((k) => TAWA.test(k))) return 'emoji'
  // "boleh nanya ga?" masih sekadar membuka obrolan
  if (kata.some((k) => OBROLAN_TANYA.has(k)) && kata.every((k) => OBROLAN_TANYA.has(k) || RINGAN.has(k) || IZIN.has(k))) {
    return 'mau_tanya'
  }
  const dikenali = (k) => RINGAN.has(k) || TAWA.test(k) || OBROLAN.some(([, set]) => set.has(k))
  if (!kata.every(dikenali)) return null
  // "kasih" sendirian bukan terima kasih
  const punya = (id, set) => kata.some((k) => set.has(k) && !(k === 'kasih' && !kata.includes('terima')))
  const hasil = OBROLAN.find(([id, set]) => punya(id, set))?.[0]
  if (hasil) return hasil
  return kata.includes('selamat') ? 'sapaan' : null
}

const contoh = () => [
  'Contoh pertanyaan:',
  '• harga premium',
  '• cara beli',
  '• stiker tidak bergerak',
  'Ketik menu untuk daftar fitur.',
].join('\n')

const BALASAN = {
  sapaan: () => `Halo kak 👋 Ini balasan otomatis.\nMau tanya apa?\n\n${contoh()}`,
  salam: () => `Waalaikumsalam kak 👋 Ini balasan otomatis.\nMau tanya apa?\n\n${contoh()}`,
  mau_tanya: () => `Silakan kak, tulis pertanyaannya 😊\n\n${contoh()}`,
  minta_bantu: () => 'Siap kak. Tulis kendalanya, misalnya "stiker gagal" atau "premium belum aktif".',
  terima_kasih: () => 'Sama-sama kak 😊 Kalau ada yang mau ditanyakan lagi, tulis saja.',
  oke: () => 'Siap kak 👌 Kalau masih ada pertanyaan, tulis saja.',
  emoji: () => '😊 Ada yang bisa dibantu? Tulis pertanyaannya ya, atau ketik menu.',
}

/** Id jawaban yang pasti cocok. Kosong kalau tidak yakin. */
export function cocokkan(teks, faq = []) {
  const kata = bakukan(teks)
  if (!kata.length || bermakna(kata).length > 14) return []
  const milikOwner = faqCocok(kata, faq)
  if (milikOwner) return [milikOwner]
  return topikCocok(kata).map((t) => t.id)
}

/** Jawaban untuk satu id: { teks, teruskan }. null kalau id tidak dikenal. */
export function isiJawaban(id, ctx, faq = []) {
  const nomor = /^faq-(\d+)$/.exec(id)?.[1]
  if (nomor) return faq[nomor - 1] ? { teks: faq[nomor - 1].jawab } : null
  if (Object.hasOwn(BALASAN, id)) return { teks: BALASAN[id]() }
  return TOPIK.find((t) => t.id === id)?.jawab(ctx) || null
}

export const kontakAdmin = admin

// Semua tulisan menu dan pesan panjang. Ubah di sini kalau mau ganti gaya.
// Baris sengaja pendek supaya tidak terlipat di bawah animasi menu.
import config from './config.js'
import { barisHarga, waktuPromo } from './promo.js'

const p = config.prefix

/** Judul tebal diikuti isi dalam blok kutipan WhatsApp. */
export const kotak = (judul, baris) =>
  [`*${judul}*`, ...baris.filter(Boolean).map((b) => `> ${b}`)].join('\n')

/** Judul kategori, lalu tiap perintah diikuti penjelasannya: [perintah, ...baris]. */
const bagian = (judul, isi) => [
  `*${judul}*`,
  ...isi.map(([perintah, ...arti]) => [`\`${perintah}\`${tanda(perintah)}`, ...arti.map((a) => `> ${a}`)].join('\n')),
].join('\n\n')

/** 💎 mengikuti daftar fitur khusus premium di config.js */
const tanda = (perintah) => {
  const nama = perintah.replace(p, '').split(' ')[0]
  return config.khususPremium.includes(nama === 'saudio' ? 'audiosticker' : nama) ? ' 💎' : ''
}

const infoGerak = () => (config.maksDetikStiker > 0
  ? [`Lewat ${config.maksDetikStiker} detik jadi dipercepat.`]
  : ['Diputar penuh, tidak dipercepat.', 'Makin panjang, makin patah-patah.'])

/** Satu fitur di panduan: nama, perintah, lalu cara pakai. */
const fitur = (nama, perintah, cara) =>
  [`*${nama}*${tanda(perintah)}`, `\`${perintah}\``, ...cara.filter(Boolean).map((c) => `> ${c}`)].join('\n')

export const kakiSaluran = () => `📢 *Saluran lenzzt*\n${config.saluran}`

const daftarHarga = () => kotak('HARGA PREMIUM 💎', config.harga.map(barisHarga))

const caraBeli = () => [
  `🛒 Ketik \`${p}premium\` untuk bayar.`,
  config.kontakPremium ? `👤 Admin: https://wa.me/${config.kontakPremium}` : '👤 Hubungi owner bot.',
].join('\n')

/** Jalan gratis untuk yang kehabisan limit atau mau coba premium. */
const cobaPremium = () => config.trialHari > 0 && `🎁 Coba premium gratis: \`${p}trial\``
const gratisan = () => [cobaPremium(), `🤝 Tambah limit: \`${p}referral\``].filter(Boolean).join('\n')

/** status: 'owner' | 'premium' | 'gratis' */
export function menu({ nama, status, sisa, bonus }) {
  const bersih = String(nama || '').replace(/[*_~`\n]/g, '').trim().slice(0, 18) || 'Kak'
  const label = { owner: 'Owner 👑', premium: 'Premium 💎', gratis: 'Gratis' }[status]

  return [
    kotak('✨ LENZZT BOT ✨', [
      `Nama : ${bersih}`,
      `Status : ${label}`,
      status === 'gratis' && `Limit : ${sisa}/${config.limitGratis} hari ini`,
      status === 'gratis' && bonus > 0 && `Bonus : ${bonus}`,
    ]),
    bagian('🖼️ BUAT STIKER', [
      [`${p}s`, 'Foto/video jadi stiker'],
      [`${p}sgif`, 'Video/GIF jadi stiker gerak'],
      [`${p}borong`, 'Banyak foto jadi stiker'],
      [`${p}ttp teks`, 'Tulisan jadi stiker'],
      [`${p}ttp merah teks`, 'Tulisan berwarna'],
      [`${p}qc teks`, 'Stiker gelembung chat'],
      [`${p}kata teks`, 'Stiker kartu kata'],
      [`${p}katagerak teks`, 'Kata muncul satu-satu'],
      [`${p}smeme atas|bawah`, 'Meme dari foto/video/GIF'],
      [`${p}scrop`, 'Stiker kotak penuh'],
      [`${p}sbulat`, 'Stiker bulat dari foto'],
      [`${p}nobg`, 'Hapus latar polos'],
    ]),
    bagian('📷 FOTO', [
      [`${p}hd`, 'Foto buram diperjelas'],
    ]),
    bagian('✂️ OLAH STIKER', [
      [`${p}take Nama|Pembuat`, 'Ganti nama stiker'],
      [`${p}toimg`, 'Stiker diam jadi foto'],
      [`${p}tovideo`, 'Stiker gerak jadi video'],
      [`${p}sgif 0:05 0:15`, 'Ambil sebagian video'],
    ]),
    bagian('🎵 AUDIO', [
      [`${p}tomp3`, 'Video jadi MP3'],
      [`${p}saudio`, 'Video jadi stiker bersuara'],
      [`${p}audiosticker`, 'Suara + gambar pilihan'],
    ]),
    bagian('📥 TIKTOK', [
      [`${p}ttgif link`, 'TikTok jadi stiker'],
      ['tt link', 'Unduh video dan audio'],
    ]),
    bagian('👤 AKUN', [
      [`${p}premium`, 'Harga dan QRIS'],
      [`${p}bukti 3`, 'Kirim bukti bayar'],
      [`${p}cekprem`, 'Status dan sisa limit'],
      [`${p}riwayat`, 'Riwayat pembelian'],
      [`${p}redeem KODE`, 'Tukar kode voucher'],
      ...(config.trialHari > 0 ? [[`${p}trial`, 'Coba premium gratis']] : []),
      [`${p}referral`, 'Ajak teman, dapat bonus'],
      [`${p}testi teks`, 'Kirim testimoni (pembeli)'],
    ]),
    bagian('👥 GRUP', [
      [`${p}list`, 'Daftar produk grup'],
      [`${p}afk alasan`, 'Tandai kamu lagi pergi'],
    ]),
    bagian('ℹ️ LAINNYA', [
      [`${p}tanya pertanyaan`, 'Tanya apa saja soal bot'],
      [`${p}panduan`, 'Cara pakai semua fitur'],
      [`${p}saluran`, 'Saluran resmi'],
      [`${p}ping`, 'Cek bot aktif'],
    ]),
    `_💎 = khusus premium_\n_Gratis ${config.limitGratis} kali sehari_`,
    kakiSaluran(),
  ].join('\n\n')
}

/** Penjelasan lengkap untuk pengguna. Perintah owner tidak boleh ada di sini. */
export const panduan = () => {
  let n = 0 // nomor fitur dibuat otomatis
  const nomor = (nama, perintah, cara) => fitur(`${++n}. ${nama}`, perintah, cara)
  return [
  kotak('📖 PANDUAN LENGKAP', [
    'Tulis perintah di keterangan',
    'foto/video, atau balas pesannya.',
  ]),

  '━━ *🖼️ BUAT STIKER* ━━',
  nomor('Stiker biasa', `${p}s`, [
    'Foto atau video jadi stiker.',
    `Beri nama: ${p}s Nama|Pembuat`,
  ]),
  nomor('Stiker gerak', `${p}sgif`, [
    'Untuk video atau GIF.',
    'Durasi video bebas.',
    ...infoGerak(),
  ]),
  nomor('Stiker borongan', `${p}borong`, [
    'Ketik dulu, lalu kirim banyak',
    'foto/video sekaligus.',
    `Selesai: ${p}selesai`,
    `Maksimal ${config.maksBorong} file sekali jalan.`,
    `Berhenti sendiri setelah ${config.menitBorong}`,
    'menit tanpa kiriman.',
    'Tiap stiker memakai 1 limit.',
  ]),
  nomor('Stiker tulisan', `${p}ttp halo`, [
    'Bisa juga balas pesan teks.',
    `Berwarna: ${p}ttp merah halo`,
    'merah biru hijau kuning',
    'oranye ungu pink hitam putih',
    'Maksimal 100 huruf.',
  ]),
  nomor('Stiker chat', `${p}qc halo`, [
    'Tulisanmu jadi gelembung chat',
    'dengan nama dan foto profil.',
    `Balas pesan + ${p}qc juga bisa.`,
    'Maksimal 300 huruf, tanpa emoji.',
  ]),
  nomor('Stiker kata', `${p}kata halo semua`, [
    'Tulisan di kartu gelap.',
    `Bergerak: ${p}katagerak teks`,
    'Kata muncul satu per satu.',
    'Maksimal 100 huruf, 20 kata.',
  ]),
  nomor('Stiker meme', `${p}smeme atas|bawah`, [
    'Balas foto, video, GIF,',
    'atau stiker (diam/gerak).',
    'Tanda | memisahkan teks.',
    `Bawah saja: ${p}smeme |teks`,
  ]),
  nomor('Stiker kotak', `${p}scrop`, [
    'Foto/video dipotong jadi kotak.',
  ]),
  nomor('Stiker bulat', `${p}sbulat`, [
    'Khusus foto.',
  ]),
  nomor('Hapus latar', `${p}nobg`, [
    'Balas foto berlatar satu warna.',
    'Latar ramai belum bisa.',
  ]),

  '━━ *✂️ OLAH STIKER* ━━',
  nomor('Ganti nama stiker', `${p}take Nama|Pembuat`, [
    'Balas stiker, diam atau gerak.',
  ]),
  nomor('Stiker jadi foto', `${p}toimg`, [
    'Balas stiker diam.',
  ]),
  nomor('Stiker jadi video', `${p}tovideo`, [
    'Balas stiker bergerak.',
    'Latar transparan jadi putih.',
  ]),
  nomor('Ambil sebagian', `${p}sgif 0:05 0:15`, [
    'Waktu awal lalu waktu akhir.',
    `Untuk video: ${p}s ${p}sgif ${p}scrop`,
    `Suara: ${p}saudio ${p}tomp3`,
    `${p}audiosticker`,
    'Satu waktu (0:05) = sampai habis.',
  ]),

  '━━ *📷 FOTO* ━━',
  nomor('Foto jadi HD', `${p}hd`, [
    'Kirim/balas foto.',
    'Foto diperbesar, dipertajam,',
    'dan bintik halusnya dikurangi.',
    'Foto yang sangat buram tidak',
    'bisa jadi jernih sempurna.',
  ]),

  '━━ *🎵 AUDIO* ━━',
  nomor('Ambil suara', `${p}tomp3`, [
    'Balas video atau voice note.',
    'Hasilnya file MP3.',
  ]),
  nomor('Video bersuara', `${p}saudio`, [
    'Balas video, langsung jadi',
    'stiker bersuara.',
    config.maksDurasiAudio ? `Suara maksimal ${config.maksDurasiAudio} detik.` : 'Suara diambil seluruhnya.',
    config.maksDetikStiker > 0
      ? `Gerak maksimal ${config.maksDetikStiker} detik.`
      : 'Video diputar penuh, pas suara.',
  ]),
  nomor('Gabung suara dan gambar', `${p}audiosticker`, [
    'Langkah 1: balas audio/video.',
    'Langkah 2: balas stiker/gambar.',
    `Jarak langkah maksimal ${config.menitSimpanSuara} menit.`,
    config.maksDurasiAudio ? `Suara maksimal ${config.maksDurasiAudio} detik.` : 'Panjang suara bebas.',
    'Video/stiker gerak diputar',
    'satu kali sepanjang suaranya.',
  ]),

  '━━ *📥 TIKTOK* ━━',
  nomor('TikTok jadi stiker', `${p}ttgif link`, [
    'Durasi video bebas.',
    ...infoGerak(),
    'Postingan foto jadi stiker diam.',
    config.otomatisStikerTiktok && 'Kirim link saja juga bisa.',
  ]),
  nomor('Unduh TikTok', 'tt link', [
    'Dapat info, video, dan audio.',
  ]),

  '━━ *👤 AKUN* ━━',
  nomor('Beli premium', `${p}premium`, [
    'Tampilkan harga dan QRIS.',
    'Bot mengingatkan sebelum habis.',
  ]),
  nomor('Kirim bukti bayar', `${p}bukti 3`, [
    'Foto bukti, beri keterangan ini.',
    'Angka = jumlah hari paket.',
    `Selamanya: ${p}bukti permanen`,
    'Hanya di chat pribadi bot.',
  ]),
  nomor('Cek status', `${p}cekprem`, [
    'Masa aktif atau sisa limit.',
  ]),
  nomor('Riwayat pembelian', `${p}riwayat`, [
    'Paket yang pernah aktif, total',
    'belanja, dan masa aktifmu.',
    'Hanya di chat pribadi bot.',
  ]),
  nomor('Tukar voucher', `${p}redeem KODE`, [
    'Satu kode sekali per orang.',
  ]),
  config.trialHari > 0 && nomor('Coba premium', `${p}trial`, [
    `Premium ${config.trialHari} hari gratis.`,
    'Sekali per orang, untuk yang',
    'belum pernah premium.',
  ]),
  nomor('Ajak teman', `${p}referral`, [
    'Lihat kode ajakan kamu.',
    `Teman baru: ${p}referral KODE`,
    'Bonus cair setelah dia berhasil',
    'memakai satu fitur.',
    `Kamu +${config.referral.bonusPengajak}, dia +${config.referral.bonusDiajak} limit.`,
    config.referral.targetPremium > 0
      && `Tiap ${config.referral.targetPremium} teman: premium ${config.referral.hariPremium} hari.`,
  ]),

  nomor('Testimoni', `${p}testi teks`, [
    'Khusus yang pernah membeli.',
    'Kalau disetujui owner, tulisan',
    'dan nama depanmu tampil',
    'di saluran.',
  ]),

  '━━ *👥 GRUP* ━━',
  nomor('Daftar produk', `${p}list`, [
    'Lihat produk yang dijual di grup.',
    'Ketik nama produknya saja',
    'untuk melihat detailnya.',
  ]),
  nomor('Mode AFK', `${p}afk lagi makan`, [
    'Yang tag atau balas pesanmu',
    'diberi tahu kamu lagi pergi.',
    'Selesai sendiri saat kamu',
    'mengirim pesan lagi di grup itu.',
  ]),

  '━━ *ℹ️ LAINNYA* ━━',
  nomor('Tanya bot', `${p}tanya pertanyaan`, [
    'Soal harga, pembayaran, fitur,',
    'atau kendala memakai bot.',
    'Yang belum terjawab diteruskan',
    'ke owner.',
  ]),
  nomor('Daftar perintah', 'menu', ['Tampilkan menu singkat.']),
  nomor('Saluran', `${p}saluran`, ['Link saluran resmi.']),
  nomor('Cek bot', `${p}ping`, ['Respons dan lama bot aktif.']),

  kotak('📌 ATURAN', [
    `Gratis ${config.limitGratis} kali sehari.`,
    'Reset jam 00.00 WIB.',
    'Gagal diproses, limit tidak hilang.',
    `Jeda antar fitur ${config.jedaDetik} detik.`,
    `File maksimal ${config.maksUkuranFileMB} MB.`,
    '💎 hanya untuk premium.',
    'Premium bebas limit harian.',
    'Limit bonus tidak hangus.',
  ]),
  kakiSaluran(),
  ].filter(Boolean).join('\n\n')
}

export const menuOwner = (perbaikan = false) => [
  kotak('👑 MENU OWNER', [
    'Hanya terlihat oleh owner.',
    perbaikan && '🛠️ Mode perbaikan AKTIF.',
  ]),
  bagian('💳 PEMBAYARAN', [
    [`${p}pesanan`, 'Bukti yang menunggu dicek.'],
    [`${p}acc 1`, 'Terima pesanan nomor 1.', `Ganti paket: ${p}acc 1 5`],
    [`${p}tolak 1 alasan`, 'Tolak pesanan nomor 1.'],
    [`${p}omset`, 'Laporan penjualan.'],
  ]),
  bagian('🛍️ JUALAN', [
    [`${p}promo 3 2k 2hari`, 'Paket 3 hari jadi Rp2.000', 'selama 2 hari. Bisa: 12jam'],
    [`${p}promo`, 'Promo yang berjalan.', `Hapus: ${p}promo hapus 3`],
    [`${p}setqris`, 'Kirim/balas foto QRIS baru.', `Bawaan: ${p}setqris reset`],
    [`${p}rekap`, 'Rekap hari ini sekarang.', `Otomatis jam ${config.jamRekap} WIB.`],
    [`${p}listtesti`, 'Testimoni menunggu.'],
    [`${p}acctesti 1`, 'Tampilkan di saluran.'],
    [`${p}tolaktesti 1`, 'Jangan ditampilkan.'],
  ]),
  bagian('💎 PREMIUM', [
    [`${p}addprem 628xx 3`, 'Aktifkan premium 3 hari.', 'Atau tulis permanen.', 'Hadiah: tambah kata gratis.'],
    [`${p}delprem 628xx`, 'Cabut premium.'],
    [`${p}listprem`, 'Daftar pengguna premium.'],
  ]),
  bagian('🔎 CEK & BONUS', [
    [`${p}cekuser 628xx`, 'Premium, belanja, limit, ban,', 'dan peringatan satu orang.'],
    [`${p}bonushari 1`, 'Tambah masa aktif semua', 'premium (kecuali permanen).', 'Boleh tambah alasan.'],
    [`${p}bonushari ya`, 'Setujui. Batal: ketik batal.'],
  ]),
  bagian('🎟️ VOUCHER', [
    [`${p}buatkode KODE 3 5`, 'KODE bebas kamu tentukan.', 'Berlaku 3 hari, untuk 5 orang.', 'Ketik di chat pribadi.'],
    [`${p}listkode`, 'Daftar kode dan pemakaian.'],
    [`${p}hapuskode KODE`, 'Hapus kode.'],
  ]),
  bagian('👥 PENGGUNA & GRUP', [
    [`${p}ban 628xx`, 'Tutup semua fitur untuknya.', 'Dia diberi tahu saat mencoba.'],
    [`${p}unban 628xx`, 'Buka blokir.'],
    [`${p}listban`, 'Daftar yang diblokir.'],
    [`${p}bot off`, 'Matikan bot di grup itu.'],
    [`${p}bot on`, 'Nyalakan bot di grup itu.', 'Grupnya ikut dapat pengumuman.'],
    [`${p}antilink on`, 'Hapus link grup lain.', 'Bot harus admin grup.', 'Matikan: off'],
    [`${p}tagall pesan`, 'Tag semua anggota grup.'],
    [`${p}adminmenu`, 'Menu untuk admin grup.'],
  ]),
  bagian('🧾 TOKO GRUP', [
    [`${p}addlist nama | isi`, 'Tambah produk di grup itu.', 'Boleh dengan foto.', 'Nama sama = diganti.'],
    [`${p}dellist nama`, 'Hapus produk.'],
    [`${p}proses`, 'Balas pesan pembeli:', 'kirim status diproses.'],
    [`${p}done`, 'Balas pesan pembeli:', 'kirim status selesai.'],
  ]),
  bagian('👋 WELCOME & LEAVE', [
    [`${p}welcome off`, 'Matikan sambutan di grup itu.', 'Nyalakan lagi: on'],
    [`${p}leave off`, 'Matikan pesan keluar.', 'Nyalakan lagi: on'],
    [`${p}welcome tes`, 'Lihat contohnya.', `Bisa juga ${p}leave tes`],
    [`${p}setwelcome teks`, 'Ganti teks sambutan.', 'Kirim/balas foto atau video', 'untuk ganti gambarnya.'],
    [`${p}setleave teks`, 'Sama, untuk pesan keluar.'],
    [`${p}setwelcome reset`, 'Kembali ke sebelumnya.'],
  ]),
  bagian('🤖 JAWAB OTOMATIS', [
    [`${p}autobalas`, 'Lihat status.', 'Chat pribadi: semua pesan', 'buyer dibalas otomatis.'],
    [`${p}autobalas off`, 'Di chat pribadi: matikan.', 'Nyalakan lagi: on'],
    [`${p}autobalas on`, 'Di grup: nyalakan di grup itu.'],
    [`${p}tambahbalasan kata | isi`, 'Balasan kalau pesan berisi', 'kata kunci itu.'],
    [`${p}listbalasan`, 'Daftar balasan.', `Hapus: ${p}hapusbalasan 1`],
    [`${p}tambahfaq tanya | jawab`, 'Ajari jawaban sendiri.', 'Beberapa cara tanya dipisah ;'],
    [`${p}listfaq`, 'Daftar FAQ.', `Hapus: ${p}hapusfaq 1`],
    [`${p}pertanyaan`, 'Yang belum terjawab.'],
    [`${p}jawab 1 teks`, 'Balas penanya lewat bot.'],
    [`${p}lewati 1`, 'Tutup tanpa balasan.'],
    [`${p}kecuali 628xx`, 'Orang itu tidak dibalas', 'otomatis (teman/keluarga).', `Batal: ${p}kecuali hapus 628xx`],
    [`${p}listkecuali`, 'Daftar pengecualian.'],
  ]),
  bagian('📣 PENGUMUMAN & JADWAL', [
    [`${p}umumkan teks`, 'Kirim ke saluran dan grup.', 'Bisa balas pesan teks.'],
    [`${p}umumkan batal`, 'Hentikan pengiriman.'],
    [`${p}new`, 'Umumkan fitur terbaru ke', 'saluran dan grup.', `Lihat dulu: ${p}new cek`],
    [`${p}new teks`, 'Info update tulisan sendiri.'],
    [`${p}jadwal 22:00 06:00`, 'Ketik di grupnya.', 'Tutup jam 22.00, buka 06.00', 'WIB. Bot harus admin.', 'Matikan: off'],
  ]),
  bagian('🛡️ MODERASI', [
    [`${p}warn @user alasan`, 'Beri peringatan.', `Ke-${config.maksPeringatan}: dikeluarkan.`],
    [`${p}unwarn @user`, 'Kurangi satu.', 'Hapus semua: tambah semua'],
    [`${p}listwarn`, 'Daftar peringatan grup.'],
    [`${p}tambahkasar kata1, kata2`, 'Isi daftar kata kasar.', 'Ketik di chat pribadi.'],
    [`${p}hapuskasar kata`, 'Buang dari daftar.'],
    [`${p}listkasar`, 'Lihat daftarnya.'],
    [`${p}antikasar on`, 'Nyalakan di grup itu.', 'Bot harus admin.'],
    [`${p}antispam on`, 'Pesan beruntun diberi', 'peringatan. Matikan: off'],
  ]),
  bagian('⚙️ PENGATURAN', [
    [`${p}pengaturan`, 'Semua pengaturan.', 'Tidak hilang saat update.'],
    [`${p}set limit 10`, 'Contoh ubah limit gratis.'],
    [`${p}set harga 3 Rp3.500`, 'Ubah atau tambah paket.', `Hapus: ${p}set harga 3 hapus`],
    [`${p}set limit reset`, 'Kembali ke bawaan.'],
  ]),
  bagian('🛠️ SISTEM', [
    [`${p}maintenance on`, 'Tutup bot untuk perbaikan.', 'Diumumkan ke saluran dan grup.'],
    [`${p}maintenance off`, 'Buka lagi dan umumkan.'],
    [`${p}cekbot`, 'Cek memori, ffmpeg, backup,', 'saluran, dan error terakhir.'],
    [`${p}stats`, 'Statistik pemakaian.'],
    [`${p}backup`, 'Cadangkan semua data.'],
    [`${p}restore`, 'Balas file backup dengan ini.'],
  ]),
  kotak('⚙️ OTOMATIS', [
    'Backup tiap jam 12 malam.',
    'Info backup masuk saluran.',
    'Pembeli diingatkan sebelum habis.',
    config.pengingatPesananMenit > 0 && `Bukti belum dicek ${config.pengingatPesananMenit} menit:`,
    config.pengingatPesananMenit > 0 && 'kamu diingatkan.',
    config.rekapHarian && `Rekap harian jam ${config.jamRekap} WIB.`,
    'Error fitur dilaporkan ke owner.',
    'Peringatan kalau memori hampir',
    'penuh, ffmpeg atau backup',
    'bermasalah, data rusak.',
    'Welcome dan leave di grup.',
  ]),
  kotak('⚠️ PENTING', ['Cek mutasi QRIS dulu,', `baru ketik ${p}acc.`]),
  daftarHarga(),
].join('\n\n')

const FITUR_PREMIUM = { tt: 'Unduh video TikTok', audiosticker: 'Stiker bersuara', hd: 'Foto jadi HD' }

/** Fitur yang hanya untuk premium, mengikuti pengaturan sekarang. */
export const namaFiturPremium = () => config.khususPremium.map((f) => FITUR_PREMIUM[f] || `Fitur ${p}${f}`)

export const infoPremium = () => [
  daftarHarga(),
  kotak('✅ KEUNTUNGAN', ['Tanpa limit harian', ...namaFiturPremium()]),
  kotak('💳 CARA BAYAR', [
    '1. Scan QRIS di atas',
    '2. Isi nominal sesuai paket',
    '3. Kirim foto bukti ke chat bot',
    `4. Keterangan foto: ${p}bukti 3`,
    '5. Premium aktif setelah dicek',
    '',
  ]),
  kotak('ℹ️ ANGKA PAKET', [
    config.harga.map((h) => h.hari ?? 'permanen').join(' / '),
  ]),
  config.kontakPremium ? `👤 Admin: https://wa.me/${config.kontakPremium}` : '👤 Hubungi owner bot.',
  kakiSaluran(),
].join('\n\n')

export const caraSaudio = () => kotak('🎵 STIKER BERSUARA', [
  `Balas video dengan ${p}saudio`,
  'atau tulis di keterangannya.',
  `Gabung suara + gambar lain:`,
  `${p}audiosticker`,
  'Ambil sebagian:',
  `${p}saudio 0:05 0:15`,
])

export const khususPremium = () => [
  '🔒 *Fitur khusus premium.*', daftarHarga(), caraBeli(), cobaPremium(), kakiSaluran(),
].filter(Boolean).join('\n\n')

export const diblokir = () => [
  kotak('🚫 KAMU SEDANG DIBLOKIR', [
    'Semua fitur bot ditutup',
    'untuk nomor kamu.',
    'Merasa keliru? Hubungi admin.',
  ]),
  config.kontakPremium ? `👤 Admin: https://wa.me/${config.kontakPremium}` : '👤 Hubungi owner bot.',
].join('\n\n')

export const limitHabis = () => [
  kotak('LIMIT HABIS ⏳', [
    `Jatah ${config.limitGratis} kali hari ini habis.`,
    'Reset jam 00.00 WIB.',
  ]),
  daftarHarga(), caraBeli(), gratisan(), kakiSaluran(),
].join('\n\n')

export const pengingat = (masa) => [
  kotak('PREMIUM HAMPIR HABIS ⏰', ['Premium kamu berlaku', masa]),
  daftarHarga(), caraBeli(), kakiSaluran(),
].join('\n\n')

export const statistik = ({ sejak, fitur, pengguna, hari }, premiumAktif) => {
  const urut = Object.entries(fitur).sort((a, b) => b[1] - a[1])
  return [
    kotak('STATISTIK 📊', [
      `Sejak : ${sejak}`,
      `Pengguna : ${pengguna.length}`,
      `Premium aktif : ${premiumAktif}`,
      `Hari ini : ${hari.n} kali`,
      `Total : ${urut.reduce((n, [, x]) => n + x, 0)} kali`,
    ]),
    kotak('FITUR TERLARIS', urut.length ? urut.map(([f, n], i) => `${i + 1}. ${f} : ${n}`) : ['Belum ada data.']),
  ].join('\n\n')
}

export const infoTiktokTeks = ({ judul, pembuat, durasi, tayang }) => kotak('TIKTOK DOWNLOADER', [
  `Judul : ${String(judul).replace(/\s*\n\s*/g, ' ')}`,
  `Uploader : ${pembuat}`,
  `Durasi : ${durasi}`,
  `Dilihat : ${tayang}`,
])

export const audioTersimpan = () => kotak('AUDIO TERSIMPAN ✅', [
  'Sekarang balas stiker atau',
  `gambar dengan *${p}audiosticker*`,
  `_Berlaku ${config.menitSimpanSuara} menit._`,
])

export const caraBuatKode = () => kotak('BUAT KODE 🎟️', [
  `${p}buatkode KODE hari orang`,
  '',
  'Contoh:',
  `${p}buatkode LENZZT77 3 5`,
  `${p}buatkode VIPALLENO permanen`,
])

export const daftarVoucher = (isi) => kotak(`KODE VOUCHER (${isi.length})`, isi.length
  ? isi.flatMap(([kode, v]) => [
    `*${kode}*`,
    `${v.hari ?? 'Permanen'}${v.hari ? ' hari' : ''}, terpakai ${v.dipakai.length}/${v.kuota}`,
  ])
  : ['Belum ada kode.'])

export const ping = (jeda, aktif) => {
  const j = Math.floor(aktif / 3600), m = Math.floor((aktif % 3600) / 60), d = Math.floor(aktif % 60)
  return kotak('PONG 🏓', [
    jeda !== null && `Respons : ${jeda} detik`,
    `Aktif : ${j} jam ${m} menit ${d} detik`,
  ])
}

const rupiah = (n) => `Rp${n.toLocaleString('id-ID')}`
const bersihNama = (nama) => String(nama || '').replace(/[*_~`\n]/g, '').trim().slice(0, 30) || 'Tanpa nama'
const namaPaket = (hari) => config.harga.find((h) => h.hari === hari)?.nama || (hari === null ? 'Permanen' : `${hari} Hari`)

export const perbaikan = () => [
  kotak('🛠️ BOT SEDANG DIPERBAIKI', ['Semua fitur ditutup sementara.', 'Coba lagi nanti ya.']),
].join('\n\n')

export const caraPerbaikan = (aktif) => kotak('🛠️ MODE PERBAIKAN', [
  `Sekarang : ${aktif ? 'AKTIF' : 'mati'}`,
  `${p}maintenance on`,
  `${p}maintenance off`,
])

const jamWib = () => new Date().toLocaleString('id-ID', {
  timeZone: 'Asia/Jakarta', dateStyle: 'long', timeStyle: 'short',
})

export const pengumumanPerbaikan = (aktif) => aktif
  ? kotak('🛠️ INFO PERBAIKAN', [
    'Bot sedang diperbaiki.',
    'Semua fitur ditutup sementara.',
    'Mohon tunggu ya 🙏',
    `🕛 ${jamWib()} WIB`,
  ])
  : kotak('✅ BOT SUDAH NORMAL', [
    'Perbaikan sudah selesai.',
    'Semua fitur bisa dipakai lagi.',
    'Ketik menu untuk mulai.',
    `🕛 ${jamWib()} WIB`,
  ])

export const hasilPengumuman = (h) => kotak('📣 HASIL PENGUMUMAN', [
  h.saluran ? 'Saluran : dikirim' : 'Saluran : gagal (bot harus admin)',
  `Grup : ${h.terkirim} dari ${h.total} terkirim`,
  h.gagal > 0 && `Gagal : ${h.gagal} grup`,
  h.dibatalkan && 'Pengiriman dihentikan sebelum selesai.',
  !h.total && `Belum ada grup. Ketik ${p}bot on`,
  !h.total && 'di grup yang mau dikabari.',
])

export const sambutan = (jenis, { sebutan, grup, anggota }) => {
  const namaGrup = String(grup || '').replace(/[*_~`\n]/g, '').trim()
  return kotak(jenis === 'welcome' ? '👋 SELAMAT DATANG' : '🚪 SELAMAT TINGGAL', [
    jenis === 'welcome' ? `Halo ${sebutan}` : `Sampai jumpa ${sebutan}`,
    namaGrup && `Grup : ${namaGrup}`,
    anggota && `Anggota : ${anggota} orang`,
    jenis === 'welcome' ? 'Ketik menu untuk lihat fitur.' : 'Semoga sukses selalu 🙏',
  ])
}

export const caraSambutan = (jenis, aktif) => kotak(`👋 PESAN ${jenis.toUpperCase()}`, [
  `Sekarang : ${aktif ? 'menyala' : 'mati'}`,
  `${p}${jenis} on`,
  `${p}${jenis} off`,
  `${p}${jenis} tes`,
])

export const caraBukti = () => kotak('💳 KIRIM BUKTI BAYAR', [
  'Kirim foto bukti, lalu tulis',
  'di keterangan fotonya:',
  ...config.harga.map((h) => `${p}bukti ${h.hari ?? 'permanen'}  (${h.nama}, ${h.harga})`),
])

export const buktiTerkirim = (d) => kotak('BUKTI TERKIRIM ✅', [
  `Pesanan : #${d.id}`,
  `Paket : ${namaPaket(d.hari)}`,
  'Tunggu dicek admin ya.',
])

export const buktiDitolak = (d, alasan) => [
  kotak('PEMBAYARAN DITOLAK ❌', [`Pesanan : #${d.id}`, alasan && `Alasan : ${alasan}`]),
  config.kontakPremium ? `👤 Admin: https://wa.me/${config.kontakPremium}` : '👤 Hubungi owner bot.',
].join('\n\n')

export const pesananMasuk = (d, { ganti, kembar }) => [
  kotak(`💳 PESANAN #${d.id}${ganti ? ' (bukti baru)' : ''}`, [
    `Nama : ${bersihNama(d.nama)}`,
    `Nomor : ${d.ids.join(' / ')}`,
    `Paket : ${namaPaket(d.hari)}`,
    `Harga : ${rupiah(d.nominal)}`,
  ]),
  kembar !== null && `🚨 *AWAS:* foto ini sama persis dengan bukti pesanan #${kembar}.`,
  kotak('⚠️ CEK MUTASI DULU', ['Foto bukti bisa dipalsukan.']),
  `✅ \`${p}acc ${d.id}\`\n❌ \`${p}tolak ${d.id} alasan\``,
].filter(Boolean).join('\n\n')

export const daftarPesanan = (daftar) => daftar.length
  ? [
    kotak(`💳 MENUNGGU DICEK (${daftar.length})`, [`${p}acc nomor / ${p}tolak nomor`]),
    ...daftar.slice(0, 20).map((d) => kotak(`#${d.id} ${bersihNama(d.nama)}`, [
      d.ids[0], `${namaPaket(d.hari)} - ${rupiah(d.nominal)}`,
    ])),
    daftar.length > 20 && `_dan ${daftar.length - 20} lainnya_`,
  ].filter(Boolean).join('\n\n')
  : kotak('💳 PESANAN', ['Tidak ada yang menunggu.'])

export const caraAcc = (id) => kotak('⚠️ PAKET TIDAK ADA', [
  `${p}acc ${id}`,
  `${p}acc ${id} 3`,
  `Paket: ${config.harga.map((h) => h.hari ?? 'permanen').join(' / ')}`,
])

export const pesananDiterima = (d, paket, masa, status) => kotak(`✅ PESANAN #${d.id} DITERIMA`, [
  `Nomor : ${d.ids[0]}`,
  `Paket : ${paket.nama} - ${rupiah(paket.nominal)}`,
  `Masa : ${masa}`,
  status,
])

export const omset = (r) => {
  const baris = (x) => `${x.n} penjualan  •  *${rupiah(x.total)}*`
  return [
    kotak('📈 LAPORAN PENJUALAN', ['Waktu memakai zona WIB.']),
    kotak('HARI INI', [baris(r.hari)]),
    kotak('7 HARI TERAKHIR', [baris(r.minggu)]),
    kotak('BULAN INI', [baris(r.bulan)]),
    kotak('SEMUA', [baris(r.semua)]),
    r.paket.length && kotak('PAKET BULAN INI', r.paket.map((x) => `${x.nama} : ${x.n} (${rupiah(x.total)})`)),
    r.menunggu && `⏳ ${r.menunggu} pesanan menunggu: \`${p}pesanan\``,
  ].filter(Boolean).join('\n\n')
}

export const listBlokir = (daftar) => kotak(`🚫 DAFTAR BLOKIR (${daftar.length})`, daftar.length
  ? [...daftar.slice(0, 100).map((ids, i) => `${i + 1}. ${ids.join(' / ')}`), `Buka: ${p}unban nomor`]
  : ['Tidak ada yang diblokir.'])

export const laporanError = (namaFitur, sebab, ditahan) => kotak('⚠️ ADA ERROR', [
  `Fitur : ${namaFitur}`,
  `Sebab : ${sebab.replace(/\s+/g, ' ')}`,
  `Jam : ${new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`,
  ditahan > 0 && `Terulang ${ditahan} kali sebelumnya.`,
])

export const caraRestore = () => kotak('♻️ PULIHKAN DATA', [
  'Di chat nomor sendiri,',
  `balas file backup dengan ${p}restore`,
  'Data sekarang akan diganti.',
])

export const hasilRestore = (h) => kotak('DATA DIPULIHKAN ✅', [
  h.dibuat && `Backup : ${new Date(h.dibuat).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`,
  `Premium : ${h.premium}`,
  h.voucher !== null && `Voucher : ${h.voucher}`,
  h.blokir !== null && `Blokir : ${h.blokir}`,
  h.penjualan !== null && `Penjualan : ${h.penjualan}`,
  h.voucher === null && 'File versi lama: hanya premium.',
  `Salinan data lama: ${h.salinan}`,
])


// ---------- foto HD ----------
export const caraHd = () => kotak('📷 FOTO HD', [`Kirim foto dengan keterangan ${p}hd`, `atau balas foto dengan ${p}hd`])
export const hasilHd = (asal, hasil) => `✨ Foto sudah diperjelas\n${asal.join('×')} → ${hasil.join('×')}`

// ---------- AFK ----------
const selama = (sejak) => {
  const menit = Math.floor((Date.now() - sejak) / 60_000)
  if (menit < 1) return 'kurang dari 1 menit'
  const jam = Math.floor(menit / 60)
  if (!jam) return `${menit} menit`
  return jam < 24 ? `${jam} jam ${menit % 60} menit` : `${Math.floor(jam / 24)} hari ${jam % 24} jam`
}
export const afkAktif = (d) => kotak('💤 AFK', [`${d.nama} sekarang AFK.`, d.alasan && `Alasan : ${d.alasan}`])
export const afkKembali = (d) => kotak('👋 SUDAH KEMBALI', [`${d.nama} tidak AFK lagi.`, `Lama : ${selama(d.sejak)}`])
export const afkDipanggil = (d) => kotak('💤 SEDANG AFK', [
  `${d.nama} lagi tidak ada.`,
  d.alasan && `Alasan : ${d.alasan}`,
  `Sejak : ${selama(d.sejak)} lalu`,
])

// ---------- toko di grup ----------
export const caraAddList = () => kotak('🧾 TAMBAH PRODUK', [
  `${p}addlist nama | isi`,
  'Contoh:',
  `${p}addlist netflix | 1 bulan 25k`,
  'Boleh dikirim sebagai keterangan',
  'foto, atau balas pesan teks',
  `dengan ${p}addlist nama`,
])
export const daftarProdukTeks = (daftar, admin) => (daftar.length
  ? [
    kotak(`🛍️ DAFTAR PRODUK (${daftar.length})`, daftar.map((x) => `• ${x.judul}`).sort((a, b) => a.localeCompare(b, 'id'))),
    '_Ketik nama produknya untuk lihat detail._',
  ].join('\n\n')
  : [kotak('🛍️ DAFTAR PRODUK', ['Belum ada produk di grup ini.']), admin && caraAddList()].filter(Boolean).join('\n\n'))
export const produkTersimpan = (nama, hasil, foto) => kotak(hasil === 'baru' ? 'PRODUK DITAMBAHKAN ✅' : 'PRODUK DIGANTI ✅', [
  `Nama : ${nama}`,
  foto && 'Foto : tersimpan',
  'Pembeli cukup mengetik namanya.',
])
export const caraPesanan = (cmd) => kotak('🧾 STATUS PESANAN', [`Balas pesan pembeli dengan ${p}${cmd}`, 'Boleh tambah catatan.'])
export const statusPesanan = (cmd, { pembeli, pesanan, catatan }) => [
  kotak(cmd === 'done' ? '✅ PESANAN SELESAI' : '⏳ PESANAN DIPROSES', [
    pembeli && `Pembeli : @${pembeli}`,
    `Waktu : ${jamWib()} WIB`,
    catatan && `Catatan : ${catatan.replace(/\s+/g, ' ')}`,
  ]),
  pesanan && kotak('Pesanan', pesanan.split('\n')),
  cmd === 'done' ? 'Terima kasih sudah order 🙏' : 'Mohon ditunggu ya 🙏',
].filter(Boolean).join('\n\n')

export const saranPerintah = (mirip) => kotak('🤔 PERINTAH TIDAK ADA', [
  `Maksud kamu \`${p}${mirip}\` ?`,
  'Ketik menu untuk daftar lengkap.',
])

export const trialAktif = (masa) => kotak('PREMIUM GRATIS AKTIF 🎁', [`Masa : ${masa}`, 'Selamat mencoba!'])

export const referral = (d) => [
  kotak('🤝 AJAK TEMAN', [
    `Kode kamu : *${d.kode}*`,
    `Berhasil diajak : ${d.ajakan} orang`,
    `Sisa bonus limit : ${d.bonus}`,
  ]),
  kotak('CARANYA', [
    'Minta teman yang belum pernah',
    'pakai bot ini mengetik:',
    `${p}referral ${d.kode}`,
    'lalu memakai satu fitur.',
  ]),
  kotak('HADIAH 🎁', [
    `Kamu +${config.referral.bonusPengajak} limit`,
    `Teman +${config.referral.bonusDiajak} limit`,
    config.referral.targetPremium > 0
      && `Tiap ${config.referral.targetPremium} teman: premium ${config.referral.hariPremium} hari`,
  ]),
].join('\n\n')

export const ajakanTerpasang = () => kotak('KODE AJAKAN DIPAKAI ✅', [
  'Sekarang coba satu fitur,',
  'misalnya buat stiker.',
  `Bonus +${config.referral.bonusDiajak} limit cair setelahnya.`,
])

export const bonusDiajak = (h) => kotak('🎁 BONUS CAIR', [`Kamu dapat +${h.bonusDiajak} limit.`])

export const bonusPengajak = (h, masa) => kotak('🎁 TEMANMU BERGABUNG', [
  `Kamu dapat +${h.bonusPengajak} limit.`,
  `Total diajak : ${h.pengajak.ajakan} orang`,
  h.hari > 0 && `Hadiah premium ${h.hari} hari!`,
  masa && `Premium ${masa}`,
])

export const menuAdmin = () => [
  kotak('🛡️ MENU ADMIN GRUP', ['Untuk admin grup.']),
  bagian('🧾 TOKO GRUP', [
    [`${p}addlist nama | isi`, 'Tambah produk. Boleh', 'dengan foto. Nama sama = diganti.'],
    [`${p}dellist nama`, 'Hapus produk.'],
    [`${p}proses`, 'Balas pesan pembeli.', 'Boleh tambah catatan.'],
    [`${p}done`, 'Balas pesan pembeli saat', 'pesanannya selesai.'],
  ]),
  bagian('PERINTAH', [
    [`${p}antilink on`, 'Hapus link grup lain.', 'Bot harus admin grup.', 'Matikan: off'],
    [`${p}tagall pesan`, 'Tag semua anggota.', `Jeda ${config.jedaTagallDetik} detik.`],
    [`${p}warn @user alasan`, 'Beri peringatan.', 'Bisa balas pesannya.', `Ke-${config.maksPeringatan}: dikeluarkan.`],
    [`${p}unwarn @user`, 'Kurangi satu.', 'Hapus semua: tambah semua'],
    [`${p}listwarn`, 'Daftar peringatan grup.'],
    [`${p}antikasar on`, 'Hapus pesan kata kasar.', 'Bot harus admin grup.', 'Matikan: off'],
    [`${p}antispam on`, 'Pesan beruntun diberi', 'peringatan. Matikan: off'],
  ]),
].join('\n\n')

export const caraAntilink = (aktif) => kotak('🔗 ANTI-LINK', [
  `Sekarang : ${aktif ? 'menyala' : 'mati'}`,
  `${p}antilink on`,
  `${p}antilink off`,
  'Link grup lain dari anggota',
  'akan dihapus. Admin bebas.',
])

export const tagall = (isi, orang) => [
  kotak('📢 TAG SEMUA', isi ? isi.split('\n') : ['Perhatian semuanya!']),
  orang.map((jid) => `@${String(jid).split('@')[0].split(':')[0]}`).join(' '),
].join('\n\n')

export const caraSetSambutan = (jenis, isi, grup) => kotak(`✏️ ATUR ${jenis.toUpperCase()}`, [
  grup ? 'Berlaku untuk grup ini.' : 'Berlaku untuk semua grup.',
  `Teks : ${isi.teks ? 'buatanmu' : 'bawaan'}`,
  `Gambar/video : ${isi.gambarSendiri ? 'buatanmu' : 'bawaan'}`,
  ' ',
  '*Ganti teks:*',
  `${p}set${jenis} Halo @user`,
  ' ',
  '*Ganti gambar/video:*',
  'kirim atau balas filenya',
  `dengan ${p}set${jenis}`,
  ' ',
  '@user = anggotanya',
  '@grup = nama grup',
  '@anggota = jumlah anggota',
  ' ',
  `Batal: ${p}set${jenis} reset`,
])

export const caraQc = () => kotak('💬 STIKER CHAT', [
  `${p}qc tulisanmu`,
  `atau balas pesan dengan ${p}qc`,
])

export const gantiJadwal = (tutup, j) => (tutup
  ? kotak('🌙 GRUP DITUTUP', ['Sekarang hanya admin yang', 'bisa mengirim pesan.', `Dibuka lagi jam ${j.buka} WIB.`])
  : kotak('☀️ GRUP DIBUKA', ['Semua anggota bisa mengirim', 'pesan lagi.', `Ditutup jam ${j.tutup} WIB.`]))

export const kakiOtomatis = () => [
  '_🤖 Jawaban otomatis._',
  config.kontakPremium ? `_Masih bingung? Admin: https://wa.me/${config.kontakPremium}_` : '_Masih bingung? Hubungi owner._',
].join('\n')

export const diteruskan = (sampai, admin) => [
  kotak('📨 PERTANYAAN DITERUSKAN', sampai
    ? ['Aku belum punya jawaban pastinya,', 'jadi sudah aku teruskan ke owner.', 'Tunggu balasannya ya.']
    : ['Aku belum punya jawaban pastinya,', 'dan gagal meneruskan ke owner.', 'Hubungi admin langsung ya.']),
  admin,
].join('\n\n')

export const diteruskanLagi = () => '📨 Sudah aku tambahkan ke pesan untuk owner ya. Tunggu balasannya.'

export const disampaikan = (sampai, sebagian) => {
  if (!sampai) return '⚠️ Pesanmu belum berhasil disampaikan ke owner. Hubungi admin ya.'
  return sebagian
    ? '📨 Bagian lain dari pesanmu belum ada jawaban pastinya, jadi sudah aku teruskan ke owner.'
    : '📨 Pesanmu juga sudah aku sampaikan ke owner.'
}

/** Balasan untuk kiriman tanpa tulisan: bot tidak bisa membaca isinya. */
export const terimaKiriman = (jenis) => {
  if (jenis === 'gambar') {
    return kotak('📷 FOTO DITERIMA', [
      'Aku tidak bisa membaca isi foto.',
      'Bukti bayar? Kirim ulang dengan',
      `keterangan ${p}bukti ${config.harga.find((h) => h.hari !== null)?.hari ?? 'permanen'}`,
      '(angka = hari paket, atau permanen)',
      `Mau jadi stiker? Keterangan ${p}s`,
      'Ada kendala? Tulis pertanyaanmu.',
    ])
  }
  if (jenis === 'video') {
    return kotak('🎬 VIDEO DITERIMA', [
      'Aku tidak bisa membaca isi video.',
      `Mau jadi stiker gerak? Balas ${p}sgif`,
      'Ada kendala? Tulis pertanyaanmu.',
    ])
  }
  if (jenis === 'audio') {
    return kotak('🎤 AUDIO DITERIMA', [
      'Aku belum bisa mendengarkan audio.',
      'Tulis pertanyaanmu ya.',
      `Mau jadi stiker suara? ${p}audiosticker`,
    ])
  }
  return kotak('📎 KIRIMAN DITERIMA', ['Aku belum bisa membacanya.', 'Tulis pertanyaanmu ya.'])
}

export const belumAdaJawaban = (teks) => [
  kotak('🤷 BELUM ADA JAWABAN', ['Pembeli yang bertanya ini akan', 'diteruskan ke kamu. Tambahkan', 'jawabannya supaya otomatis:']),
  `\`${p}tambahfaq ${teks.replace(/[|;\n`]/g, ' ').slice(0, 100)} | jawabanmu\``,
].join('\n\n')

export const pertanyaanMasuk = (q) => [
  kotak(`❓ PERTANYAAN #${q.id}`, [
    `Dari : ${bersihNama(q.nama)}`,
    `Nomor : ${q.ids.join(' / ')}`,
    q.jid.endsWith('@g.us') && 'Ditanyakan di grup.',
  ]),
  q.teks,
  `💬 \`${p}jawab ${q.id} jawabanmu\`\n🗑️ \`${p}lewati ${q.id}\``,
].join('\n\n')

export const daftarPertanyaan = (daftar) => daftar.length
  ? [
    kotak(`❓ MENUNGGU JAWABAN (${daftar.length})`, [`${p}jawab nomor teks`, `${p}lewati nomor`]),
    ...daftar.slice(-15).map((q) => kotak(`#${q.id} ${bersihNama(q.nama)}`, q.teks.split('\n').slice(-4))),
    daftar.length > 15 && `_dan ${daftar.length - 15} yang lebih lama_`,
  ].filter(Boolean).join('\n\n')
  : kotak('❓ PERTANYAAN', ['Tidak ada yang menunggu.'])

export const balasanOwner = (q, jawab) => [
  kotak('💬 BALASAN ADMIN', ['Pertanyaan kamu:', ...q.teks.split('\n').slice(-4)]),
  jawab,
].join('\n\n')

export const terjawab = (q, jawab) => [
  `✅ Balasan #${q.id} terkirim.`,
  'Mau dijawab otomatis lain kali? Salin:',
  `\`${p}tambahfaq ${q.teks.split('\n').at(-1).replace(/[|;`]/g, ' ').slice(0, 100)} | ${jawab.replace(/`/g, "'").slice(0, 300)}\``,
].join('\n\n')

export const caraTanya = () => kotak('❓ TANYA BOT', [
  `${p}tanya pertanyaanmu`,
  'Contoh:',
  `${p}tanya cara beli premium`,
  'Yang belum bisa dijawab bot',
  'diteruskan ke owner.',
])

export const statusOtomatis = (d) => kotak('🤖 JAWAB OTOMATIS', [
  `Chat pribadi : ${d.pribadi ? 'menyala' : 'mati'}`,
  d.grupIni !== null && `Grup ini : ${d.grupIni ? 'menyala' : 'mati'}`,
  `Grup menyala : ${d.jumlahGrup}`,
  `Balasan kata kunci : ${d.balasan}`,
  `FAQ buatanmu : ${d.faq}`,
  `Menunggu jawaban : ${d.menunggu}`,
  ' ',
  `${p}autobalas on / off`,
  'di grup = untuk grup itu,',
  'di chat pribadi = semua chat pribadi.',
])

export const caraBalasan = () => kotak('💬 BALASAN KATA KUNCI', [
  `${p}tambahbalasan kata | balasan`,
  'Beberapa kata kunci dipisah ;',
  'Contoh:',
  `${p}tambahbalasan jam buka; buka jam berapa | Admin aktif 08.00-21.00 ya.`,
  `Lihat: ${p}listbalasan`,
  `Hapus: ${p}hapusbalasan 1`,
])

export const daftarBalasanTeks = (daftar) => (daftar.length
  ? [
    kotak(`💬 BALASAN (${daftar.length})`, [`Hapus: ${p}hapusbalasan nomor`]),
    ...daftar.map((b, i) => kotak(`${i + 1}. ${b.kata.join(' / ')}`, b.jawab.split('\n'))),
  ].join('\n\n')
  : caraBalasan())

export const daftarFaqTeks = (faq) => faq.length
  ? [
    kotak(`📚 FAQ (${faq.length})`, [`Hapus: ${p}hapusfaq nomor`]),
    ...faq.map((f, i) => kotak(`${i + 1}. ${f.tanya.join(' / ')}`, f.jawab.split('\n'))),
  ].join('\n\n')
  : kotak('📚 FAQ', ['Belum ada.', ...caraFaqBaris()])

const caraFaqBaris = () => [
  `${p}tambahfaq pertanyaan | jawaban`,
  'Beberapa cara tanya dipisah ;',
  'Contoh:',
  `${p}tambahfaq bisa refund; uang kembali | Maaf, tidak bisa.`,
]
export const caraFaq = () => kotak('📚 TAMBAH FAQ', caraFaqBaris())

export const caraPotong = () => kotak('✂️ AMBIL SEBAGIAN', [
  'Waktu akhir harus setelah awal.',
  `${p}sgif 0:05 0:15`,
  `${p}saudio 1:00 1:20`,
])

export const caraKata = () => kotak('🔤 STIKER KATA', [
  `${p}kata halo semua`,
  `${p}katagerak halo semua`,
  'Bisa juga balas pesan teks.',
  'Tanpa emoji.',
])

export const caraWarn = () => kotak('⚠️ PERINGATAN', [
  'Tag orangnya atau balas pesannya:',
  `${p}warn @user alasan`,
  `${p}unwarn @user`,
  `${p}listwarn`,
])

export const warn = (siapa, n, maks, alasan) => kotak(`⚠️ PERINGATAN ${n}/${maks}`, [
  `Untuk : @${siapa}`,
  alasan && `Alasan : ${alasan.replace(/\n/g, ' ')}`,
  `Kalau sampai ${maks}, dikeluarkan.`,
])

export const warnPenuh = (siapa, n, akibat) => kotak(`🚫 PERINGATAN KE-${n}`, [`Untuk : @${siapa}`, akibat])

export const daftarWarn = (daftar) => kotak('⚠️ DAFTAR PERINGATAN', daftar.length
  ? daftar.map(([siapa, n]) => `@${siapa} : ${n}/${config.maksPeringatan}`)
  : ['Belum ada.'])

export const caraAntikasar = (aktif) => kotak('🙊 ANTI KATA KASAR', [
  `Sekarang : ${aktif ? 'menyala' : 'mati'}`,
  `${p}antikasar on`,
  `${p}antikasar off`,
  'Pesan berisi kata terlarang dari',
  'anggota dihapus. Admin bebas.',
])

export const daftarKataKasar = (daftar) => daftar.length
  ? kotak(`🙊 KATA TERLARANG (${daftar.length})`, [daftar.join(', ')])
  : kotak('🙊 KATA TERLARANG', ['Masih kosong.', `${p}tambahkasar kata1, kata2`])

export const caraKataKasar = () => kotak('🙊 ATUR KATA', [
  `${p}tambahkasar kata1, kata2`,
  `${p}hapuskasar kata1`,
  `${p}listkasar`,
  'Ketik di chat pribadi.',
])

export const caraJadwal = (j) => kotak('🕙 JADWAL GRUP', [
  j ? `Sekarang : tutup ${j.tutup}, buka ${j.buka} WIB` : 'Sekarang : belum diatur',
  `${p}jadwal 22:00 06:00`,
  '(jam tutup lalu jam buka)',
  `${p}jadwal off`,
])

export const jadwalDisimpan = (j, admin) => [
  kotak('🕙 JADWAL DISIMPAN ✅', [
    `Ditutup : ${j.tutup} WIB`,
    `Dibuka : ${j.buka} WIB`,
    'Berlaku mulai pergantian berikutnya.',
  ]),
  !admin && '⚠️ Jadikan bot *admin* grup, kalau tidak grup tidak bisa ditutup/dibuka.',
].filter(Boolean).join('\n\n')

export const caraUmumkan = () => kotak('📣 UMUMKAN', [
  `${p}umumkan teks pengumuman`,
  'atau balas pesan teks.',
  'Dikirim ke saluran dan grup.',
])

export const pengumuman = (teks) => `📣 *PENGUMUMAN*\n\n${teks}`

const JUDUL_UPDATE = '🆕 *UPDATE LENZZT BOT*'

/** Daftar fitur terbaru dari pembaruan.js */
export const pembaruan = ({ tanggal, fitur: daftar }, { otomatis }) => {
  const boleh = { otomatis }
  const isi = daftar.filter(([, , , syarat]) => !syarat || boleh[syarat])
  return [
    `${JUDUL_UPDATE}\n${tanggalPanjang(Date.parse(`${tanggal}T12:00:00+07:00`))}`,
    'Ada fitur baru nih! 🎉',
    ...isi.map(([nama, perintah, arti], i) => [
      `*${i + 1}. ${nama}*${perintah ? tanda(`${p}${perintah}`) : ''}`,
      perintah && `\`${p}${perintah}\``,
      `> ${arti}`,
    ].filter(Boolean).join('\n')),
    `Daftar lengkap: ketik *menu*\nCara pakai: *${p}panduan*`,
  ].join('\n\n')
}
export const pembaruanSendiri = (teks) => `${JUDUL_UPDATE}\n\n${teks}`
export const contohPembaruan = (teks) => [
  kotak('👀 CONTOH (belum dikirim)', [`Kirim: ${p}new`, `Tulisan sendiri: ${p}new teks`]),
  teks,
].join('\n\n')
export const sudahDiumumkan = (waktu) => kotak('ℹ️ SUDAH DIUMUMKAN', [
  `Update ini dikirim ${new Date(waktu).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'long', timeStyle: 'short' })} WIB.`,
  `Kirim lagi: ${p}new ulang`,
])

export const daftarPengaturan = (daftar) => [
  kotak('⚙️ PENGATURAN', [
    `Ubah: ${p}set nama nilai`,
    `Bantuan: ${p}set nama`,
    `Bawaan: ${p}set nama reset`,
  ]),
  ...daftar.map(([nama, label, nilai]) => `*${nama}* — ${label}\n> ${nilai.replace(/\n/g, '\n> ')}`),
].join('\n\n')

export const caraSet = (nama, petunjuk, nilai) => [
  kotak(`⚙️ ${nama.toUpperCase()}`, [`Isian : ${petunjuk}`, `Contoh : ${p}set ${nama} ...`]),
  `*Sekarang:*\n${nilai}`,
].join('\n\n')

export const caraSetKhusus = (nama, nilai) => [
  nama === 'harga'
    ? kotak('⚙️ HARGA', [
      `${p}set harga 3 Rp3.500`,
      `${p}set harga permanen 10000`,
      `${p}set harga 7 hapus`,
    ])
    : kotak('⚙️ OWNER', [`${p}set owner tambah 628xx`, `${p}set owner hapus 628xx`]),
  `*Sekarang:*\n${nilai}`,
].join('\n\n')

const tanggalPanjang = (waktu) => new Date(waktu).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'long' })

/** Nota untuk pembeli setelah owner menerima pembayarannya. */
export const nota = (d, sekarang = Date.now()) => [
  kotak('🧾 NOTA PEMBELIAN', [
    `No : LZ-${String(d.nomor).padStart(4, '0')}`,
    `Tanggal : ${tanggalPanjang(sekarang)}`,
    `Nama : ${bersihNama(d.nama)}`,
    `Paket : Premium ${d.paket}`,
    `Harga : ${rupiah(d.nominal)}`,
    'Status : LUNAS ✅',
  ]),
  kotak('PREMIUM AKTIF ✅', [`Masa : ${d.masa}`, 'Terima kasih sudah membeli 🙏']),
  `⭐ Puas? Kirim \`${p}testi\` diikuti ceritamu.`,
].join('\n\n')

export const pengingatPesanan = (daftar, sekarang) => [
  kotak(`⏰ ${daftar.length} BUKTI BELUM DICEK`, ['Pembelinya sedang menunggu.']),
  ...daftar.slice(0, 10).map((d) => kotak(`#${d.id} ${bersihNama(d.nama)}`, [
    `${namaPaket(d.hari)} - ${rupiah(d.nominal)}`,
    `Menunggu ${Math.round((sekarang - d.waktu) / 60_000)} menit`,
  ])),
  `Cek mutasi dulu, lalu:\n\`${p}acc ${daftar[0].id}\`  /  \`${p}tolak ${daftar[0].id} alasan\``,
].join('\n\n')

export const rekap = (r) => [
  kotak('📊 REKAP HARIAN', [tanggalPanjang(r.tanggal)]),
  kotak('💰 PENJUALAN HARI INI', [
    `${r.omset.hari.n} penjualan  •  *${rupiah(r.omset.hari.total)}*`,
    `Bulan ini : ${rupiah(r.omset.bulan.total)}`,
  ]),
  kotak('🤖 BOT', [
    `Fitur dipakai hari ini : ${r.fitur}`,
    `Total pengguna : ${r.pengguna}`,
    `Premium aktif : ${r.premium}`,
    r.promo > 0 && `Promo berjalan : ${r.promo}`,
  ]),
  kotak('📌 PERLU DICEK', [
    `Bukti bayar : ${r.pesanan}${r.pesanan ? `  (${p}pesanan)` : ''}`,
    `Pertanyaan : ${r.pertanyaan.length}${r.pertanyaan.length ? `  (${p}pertanyaan)` : ''}`,
    `Testimoni : ${r.testimoni}${r.testimoni ? `  (${p}listtesti)` : ''}`,
  ]),
  r.pertanyaan.length > 0 && kotak('❓ PERTANYAAN TERBARU',
    r.pertanyaan.slice(-5).map((q) => `#${q.id} ${q.teks.split('\n').at(-1).slice(0, 60)}`)),
].filter(Boolean).join('\n\n')

export const caraSetqris = () => kotak('🔁 GANTI QRIS', [
  'Kirim foto QRIS baru dengan',
  `keterangan ${p}setqris`,
  `atau balas fotonya dengan ${p}setqris`,
  ' ',
  `Kembali ke bawaan: ${p}setqris reset`,
])
export const qrisDisimpan = () => kotak('✅ QRIS DIGANTI', [
  'Ini yang dilihat pembeli.',
  'Coba scan dulu, pastikan nama',
  'penerimanya benar.',
])
export const qrisDiganti = () => kotak('⚠️ QRIS BARU SAJA DIGANTI', [
  'Diganti oleh owner tambahan.',
  `Kalau bukan kamu yang minta: ${p}setqris reset`,
])

export const daftarPromoTeks = (promo, harga) => [
  kotak('🔥 PROMO', promo.length
    ? promo.map((x) => `${namaPaket(x.hari)} : ${x.harga} s/d ${waktuPromo(x.sampai)}`)
    : ['Tidak ada promo berjalan.']),
  kotak('CARA PAKAI', [
    `${p}promo 3 2k 2hari`,
    '(paket, harga promo, lamanya)',
    `${p}promo permanen 8k 12jam`,
    `${p}promo hapus 3`,
    `${p}promo hapus  (semua)`,
  ]),
  kotak('HARGA NORMAL', harga.map((h) => `${h.hari ?? 'permanen'} : ${h.harga}`)),
].join('\n\n')

export const promoDisimpan = (paket, harga, sampai) => [
  kotak('🔥 PROMO AKTIF', [
    `Paket : ${paket.nama}`,
    `Harga : ~${paket.harga}~ *${harga}*`,
    `Sampai : ${waktuPromo(sampai)}`,
  ]),
  'Harga kembali normal sendiri. Mau diumumkan?',
  `\`${p}umumkan Promo premium ${paket.nama} cuma ${harga} sampai ${waktuPromo(sampai)}! Ketik ${p}premium\``,
].join('\n\n')

export const caraTesti = () => kotak('⭐ TESTIMONI', [
  `${p}testi ceritamu`,
  'Contoh:',
  `${p}testi bot nya cepat dan gampang`,
  'Kalau disetujui owner, tulisan',
  'dan nama depanmu tampil di saluran.',
])
export const testiTerkirim = () => kotak('⭐ TESTIMONI TERKIRIM', [
  'Terima kasih! Menunggu disetujui.',
  'Kalau disetujui, tulisan dan nama',
  'depanmu tampil di saluran.',
])
export const testiTampil = () => '⭐ Testimonimu sudah tampil di saluran. Terima kasih ya 🙏'
export const testiMasuk = (t) => [
  kotak(`⭐ TESTIMONI #${t.id}`, [`Dari : ${bersihNama(t.nama)}`, `Nomor : ${t.ids.join(' / ')}`]),
  t.teks,
  `✅ \`${p}acctesti ${t.id}\`\n🗑️ \`${p}tolaktesti ${t.id}\``,
].join('\n\n')
export const daftarTesti = (daftar) => daftar.length
  ? [
    kotak(`⭐ MENUNGGU (${daftar.length})`, [`${p}acctesti nomor`, `${p}tolaktesti nomor`]),
    ...daftar.slice(-10).map((t) => kotak(`#${t.id} ${bersihNama(t.nama)}`, t.teks.split('\n'))),
  ].join('\n\n')
  : kotak('⭐ TESTIMONI', ['Tidak ada yang menunggu.'])

// yang dipublikasikan hanya nama depan, tanpa nomor
const namaDepan = (nama) => {
  const depan = bersihNama(nama).split(/\s+/)[0].slice(0, 15)
  return /\d{5,}|https?:|\.com|^Tanpa$/i.test(depan) ? 'Pembeli' : depan
}
export const postingTesti = (t) => [
  '⭐ *TESTIMONI PEMBELI*',
  t.teks.split('\n').map((b) => `> ${b}`).join('\n'),
  `— ${namaDepan(t.nama)}`,
].join('\n\n')

export const daftarKecualiTeks = (daftar) => kotak(`🔕 TIDAK DIBALAS OTOMATIS (${daftar.length})`, daftar.length
  ? [...daftar.slice(0, 100).map((ids, i) => `${i + 1}. ${ids.join(' / ')}`), `Batal: ${p}kecuali hapus nomor`]
  : ['Belum ada.', `Tambah: ${p}kecuali 628xxx`])
export const caraKecuali = () => kotak('🔕 PENGECUALIAN', [
  `${p}kecuali 628123456789`,
  'Orang itu tidak dibalas otomatis.',
  `${p}kecuali hapus 628123456789`,
  `${p}listkecuali`,
])

export const caraAntispam = (aktif, batas, detik) => kotak('🚯 ANTI SPAM', [
  `Sekarang : ${aktif ? 'menyala' : 'mati'}`,
  `Batas : ${batas} pesan dalam ${detik} detik`,
  `${p}antispam on / ${p}antispam off`,
])

export const caraTtp = (warna) => kotak('🔤 STIKER TULISAN', [
  `${p}ttp halo dunia`,
  `${p}ttp merah halo dunia`,
  `Warna: ${warna.join(', ')}`,
])

// ---------- stiker borongan ----------
export const borongMulai = (pakaiLimit) => kotak('🧺 STIKER BORONGAN', [
  'Kirim foto/video sekarang,',
  'boleh banyak sekaligus.',
  `Selesai: ketik ${p}selesai`,
  `Maksimal ${config.maksBorong} file.`,
  pakaiLimit && 'Tiap stiker memakai 1 limit.',
])

const ALASAN_BORONG = {
  selesai: 'Borongan selesai.',
  penuh: 'Borongan penuh, jadi diselesaikan.',
  diam: 'Borongan ditutup karena lama tidak ada kiriman.',
  limit: 'Borongan berhenti karena limit habis.',
}
export const borongSelesai = (alasan, { jadi, gagal }) => [
  `✅ ${ALASAN_BORONG[alasan]}`,
  `Stiker jadi: *${jadi}*${gagal ? `\nTidak diproses: ${gagal}` : ''}`,
  alasan !== 'limit' && `Lagi? Ketik *${p}borong*`,
].filter(Boolean).join('\n')

// ---------- riwayat, cek pengguna, bonus ----------
const tanggalPendek = (waktu) => new Date(waktu)
  .toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' })
const ASAL = { voucher: 'voucher', coba: 'coba gratis', ajak: 'bonus ajak teman', bonus: 'bonus owner', hadiah: 'hadiah', owner: 'dari owner' }

const barisAktivasi = (daftar, maks) => daftar.slice(0, maks).map((r) => {
  const lama = r.hari === 'selamanya' ? 'Permanen' : `${r.hari} hari`
  const asal = r.sumber === 'beli' ? `beli${r.nominal ? ` ${rupiah(r.nominal)}` : ''}` : ASAL[r.sumber]
  return `${tanggalPendek(r.tanggal)} · ${lama}${asal ? ` · ${asal}` : ''}`
})

const statusPremium = (premium) => (premium ? `Premium aktif 💎 ${masaTeks(premium)}` : 'Tidak premium')
const masaTeks = (d) => (d.sampai === null
  ? 'selamanya'
  : `sampai ${new Date(d.sampai).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'long', timeStyle: 'short' })} WIB`)

export const riwayat = ({ premium, daftar, belanja, pesanan }) => {
  const bukti = pesanan && { menunggu: 'menunggu dicek', ditolak: 'ditolak' }[pesanan.status]
  return [
    kotak('🧾 RIWAYAT KAMU', [
      statusPremium(premium),
      belanja.n > 0 && `Total belanja : ${rupiah(belanja.total)} (${belanja.n}x)`,
      bukti && `Bukti #${pesanan.id} : ${bukti}`,
    ]),
    daftar.length
      ? kotak('PREMIUM YANG PERNAH AKTIF', [...barisAktivasi(daftar, 10), daftar.length > 10 && `dan ${daftar.length - 10} sebelumnya`])
      : `Belum pernah premium. Lihat paket: *${p}premium*`,
  ].join('\n\n')
}

export const caraCekUser = () => kotak('🔎 CEK PENGGUNA', [
  `${p}cekuser 628123456789`,
  'Bisa juga tag/balas pesannya,',
  'atau ketik di chat orangnya.',
])

export const cekUser = (d) => [
  kotak('🔎 DATA PENGGUNA', [
    `Nama : ${bersihNama(d.nama)}`,
    `Nomor : ${d.nomor}`,
    statusPremium(d.premium),
    `Belanja : ${rupiah(d.belanja.total)} (${d.belanja.n}x)`,
    d.pesanan && `Bukti menunggu : #${d.pesanan.id}`,
    `Limit hari ini : ${d.sisa}/${config.limitGratis}`,
    d.bonus > 0 && `Bonus limit : ${d.bonus}`,
    `Coba gratis : ${d.cobaGratis ? 'sudah dipakai' : 'belum'}`,
    d.diblokir && '🚫 Sedang diblokir',
    d.dikecualikan && '🔕 Tidak dibalas otomatis',
    d.peringatan.length > 0 && `⚠️ Peringatan : ${d.peringatan.join(', ')} (${d.peringatan.length} grup)`,
  ]),
  d.daftar.length > 0 && kotak('RIWAYAT PREMIUM', barisAktivasi(d.daftar, 5)),
].filter(Boolean).join('\n\n')

export const caraBonusHari = (maks) => kotak('🎁 BONUS HARI PREMIUM', [
  `${p}bonushari 1`,
  `${p}bonushari 2 maaf bot sempat mati`,
  `Jumlah hari 1-${maks}.`,
  'Alasan maksimal 200 huruf.',
])

export const konfirmasiBonus = ({ hari, alasan }, jumlah, menit) => kotak('🎁 CEK DULU', [
  `Tambah : ${hari} hari`,
  `Untuk : ${jumlah} pengguna premium`,
  '(permanen tidak perlu ditambah)',
  alasan && `Alasan : ${alasan}`,
  'Mereka akan diberi tahu.',
  `Setuju: ${p}bonushari ya`,
  `Batal: ${p}bonushari batal`,
  `Berlaku ${menit} menit.`,
])

export const bonusDiterima = (d, { hari, alasan }) => kotak('🎁 BONUS PREMIUM', [
  `Masa aktifmu ditambah ${hari} hari.`,
  alasan && `Alasan: ${alasan}`,
  `Sekarang aktif ${masaTeks(d)}.`,
])

// ---------- kesehatan bot ----------
const tanda2 = (baik) => (baik ? '✅' : '⚠️')
const lama = (detik) => {
  const menit = Math.floor(detik / 60)
  return `${Math.floor(menit / 1440)} hari ${Math.floor(menit / 60) % 24} jam ${menit % 60} menit`
}

export const cekBot = (h, daftarMasalah, minMb) => [
  kotak('🩺 KESEHATAN BOT', [
    daftarMasalah.length ? `⚠️ ${daftarMasalah.length} hal perlu dicek.` : '✅ Semua pemeriksaan baik.',
    `Aktif : ${lama(h.lamaAktif)}`,
    `Script : ${h.versi}`,
    `Node : ${h.node}`,
  ]),
  kotak('PERANGKAT', [
    `${tanda2(h.ffmpeg)} ffmpeg`,
    h.panel && 'Penyimpanan : lihat di panel',
    !h.panel && (h.sisaMb === null ? 'Penyimpanan : tidak terbaca' : `${tanda2(h.sisaMb >= minMb)} Penyimpanan : sisa ${h.sisaMb} MB`),
    `${h.panel ? 'RAM dipakai bot' : 'RAM kosong'} : ${h.ramMb} MB`,
    h.panel ? 'Nyala/mati : diatur panel' : h.otomatis ? '✅ Nyala otomatis terpasang' : 'Nyala otomatis : belum (npm run otomatis)',
  ]),
  kotak('DATA', [
    h.rusak.length ? `⚠️ Rusak : ${h.rusak.join(', ')}` : '✅ File data terbaca',
    `${tanda2(!h.backupBasi)} Backup : ${h.backup || 'belum ada'}`,
    h.premium !== null && `Premium aktif : ${h.premium}`,
    h.pesanan !== null && `Bukti menunggu : ${h.pesanan}`,
    h.pertanyaan !== null && `Pertanyaan menunggu : ${h.pertanyaan}`,
  ]),
  kotak('SALURAN', [
    h.saluranSiap ? '✅ ID saluran didapat' : '⚠️ ID saluran belum didapat',
    !h.saluranKirim ? 'Belum ada kiriman sejak menyala'
      : h.saluranKirim.berhasil ? '✅ Kiriman terakhir berhasil' : '⚠️ Kiriman terakhir gagal',
  ]),
  kotak('ERROR TERAKHIR', h.error.length
    ? h.error.map((e) => `${new Date(e.waktu).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} ${e.fitur}: ${e.sebab}`)
    : ['Tidak ada sejak bot menyala.']),
  daftarMasalah.length > 0 && daftarMasalah.map(([, apa, saran]) => `⚠️ ${apa}\n> ${saran}`).join('\n\n'),
].filter(Boolean).join('\n\n')

export const peringatanSehat = (daftar) => [
  '🩺 *BOT PERLU DICEK*',
  ...daftar.map(([, apa, saran]) => `⚠️ ${apa}\n> ${saran}`),
  `Lengkapnya: ${p}cekbot`,
].join('\n\n')

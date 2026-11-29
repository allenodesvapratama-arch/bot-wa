// Pengaturan bawaan. Lebih mudah diubah dari chat dengan .set (lihat .pengaturan).
// Yang diubah lewat .set disimpan di data/, tidak hilang saat script diperbarui,
// dan nilainya dipakai menggantikan isi file ini.
import { terapkan } from './pengaturan.js'

export default terapkan({
  prefix: '.',
  // nomor owner tambahan (awali 62). Nomor bot sendiri otomatis jadi owner.
  owner: [],
  // nomor yang dihubungi untuk beli premium (awali 62), boleh dikosongkan
  kontakPremium: '628895453404',

  // pengguna gratis: jatah per hari, reset jam 00.00 WIB
  limitGratis: 6,
  // fitur yang hanya untuk premium: 'tt' (unduh TikTok), 'audiosticker', 'hd'
  khususPremium: ['tt', 'audiosticker', 'hd'],
  // jeda antar perintah untuk selain owner (detik)
  jedaDetik: 10,
  // coba premium gratis (.trial), sekali per orang. 0 = dimatikan
  trialHari: 1,
  // bonus ajak teman (.referral). Bonus limit tidak hangus saat ganti hari.
  // targetPremium: setiap sekian teman, pengajak dapat premium hariPremium hari
  referral: { bonusPengajak: 5, bonusDiajak: 3, targetPremium: 5, hariPremium: 1 },
  // .tagall oleh admin grup (bukan owner) diberi jeda segini
  jedaTagallDetik: 60,
  // true = perintah yang salah ketik dibalas "maksud kamu ...?"
  saranSalahKetik: true,
  // hari: null = permanen
  harga: [
    { nama: '1 Hari', hari: 1, harga: 'Rp2.000' },
    { nama: '3 Hari', hari: 3, harga: 'Rp3.500' },
    { nama: '5 Hari', hari: 5, harga: 'Rp5.500' },
    { nama: 'Permanen', hari: null, harga: 'Rp10.000' },
  ],
  saluran: 'https://whatsapp.com/channel/0029VbDzUyiDDmFOvYi0wT3p',
  namaSaluran: 'lenzzt',
  // diisi hanya kalau bot gagal mengambil ID saluran sendiri (...@newsletter)
  idSaluran: '',
  // pengumuman maintenance: 'terpakai' = hanya grup tempat bot pernah dipakai,
  // 'semua' = semua grup yang diikuti nomor bot (termasuk grup pribadimu)
  pengumumanGrup: 'terpakai',
  jedaPengumumanDetik: 3,
  // welcome & leave menyala otomatis; matikan per grup dengan .welcome off / .leave off
  // true = video leave dikirim dengan suara (tidak berputar otomatis)
  videoLeaveBersuara: false,
  // true = file backup juga dikirim ke chat nomor bot sendiri (privat)
  kirimFileBackup: true,
  // keterangan yang muncul saat stiker diketuk lama
  namaPack: [
    'pembuat : lenzzt',
    'wa : 08895453404',
    'grup : nyusul', // ganti dengan link grup kalau sudah ada
    'saluran : https://whatsapp.com/channel/0029VbDzUyiDDmFOvYi0wT3p',
  ].join('\n'),
  // tulisan kedua setelah tanda titik; sengaja dikosongkan
  author: '',
  // true = di chat pribadi, foto/video langsung jadi stiker tanpa perintah
  otomatisDiPribadi: false,
  // true = link TikTok yang dikirim tanpa perintah langsung jadi stiker GIF
  otomatisStikerTiktok: true,
  // video durasi berapa pun diterima; yang dibatasi hanya ukuran file supaya
  // HP tidak kehabisan memori
  maksUkuranFileMB: 100,
  maksDurasiAudio: 0,     // detik, untuk stiker bersuara. 0 = tanpa batas
  // lama maksimal gerak stiker (detik). 0 = mengikuti video/suara seutuhnya.
  // Kalau di HP penerima stiker panjang tidak mau bergerak, isi 10 di sini
  // DAN di maksDurasiAudio, supaya gambar dan suara tetap sama panjang
  maksDetikStiker: 0,
  // jarak maksimal antara langkah 1 dan 2 stiker bersuara
  menitSimpanSuara: 15,
  // anggota yang diberi .warn sebanyak ini dikeluarkan dari grup
  maksPeringatan: 3,
  // setelah owner mengetik sendiri di sebuah chat, jawab otomatis diam segini (menit)
  jedaAiOwnerMenit: 30,
  tundaJawabDetik: 3, // pesan beruntun dikumpulkan dulu sebelum dibalas
  // owner diingatkan kalau bukti bayar belum dicek selama ini (menit, 0 = mati)
  pengingatPesananMenit: 15,
  // rekap harian ke owner
  rekapHarian: true,
  jamRekap: '21:00', // WIB
  // stiker borongan (.borong): paling banyak segini sekali jalan, dan berhenti
  // sendiri kalau tidak ada kiriman selama menitBorong
  maksBorong: 20,
  menitBorong: 2,
  // anti spam grup: sebanyak ini dalam 10 detik dianggap spam
  batasSpam: 8,
})

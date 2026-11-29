// Menerima ejaan lain dan menebak perintah yang salah ketik.

/** Ejaan lain yang langsung dianggap sama. */
const ALIAS = {
  audiostiker: 'audiosticker', audiostick: 'audiosticker', audiostik: 'audiosticker',
  stikeraudio: 'audiosticker', stickeraudio: 'audiosticker', audiostickers: 'audiosticker',
  stickergif: 'sgif', gifstiker: 'sgif', toimage: 'toimg', tofoto: 'toimg', mp3: 'tomp3',
  meme: 'smeme', removebg: 'nobg', tiktok: 'tt', harga: 'premium', cekpremium: 'cekprem',
  tomp4: 'tovideo', tovid: 'tovideo', katagif: 'katagerak', katanimasi: 'katagerak', ask: 'tanya',
  setting: 'pengaturan', antikatakasar: 'antikasar', testimoni: 'testi', rekaphari: 'rekap', kecualikan: 'kecuali',
  borongan: 'borong', history: 'riwayat', kesehatan: 'cekbot',
  menuadmin: 'adminmenu', claim: 'redeem', quotly: 'qc', quote: 'qc', ref: 'referral', reff: 'referral', reffer: 'referral',
}

export const luruskan = (kata) => (Object.hasOwn(ALIAS, kata) ? ALIAS[kata] : kata)

// yang disarankan ke semua orang; perintah owner tidak boleh masuk daftar ini
const UMUM = [
  'menu', 'sgif', 'stiker', 'ttp', 'qc', 'smeme', 'scrop', 'sbulat', 'nobg', 'take', 'toimg', 'tomp3',
  'saudio', 'audiosticker', 'ttgif', 'tt', 'premium', 'bukti', 'cekprem', 'redeem', 'trial', 'referral',
  'panduan', 'saluran', 'ping', 'tovideo', 'kata', 'katagerak', 'tanya', 'testi', 'borong', 'selesai', 'riwayat',
  'hd', 'afk', 'list',
]
const KHUSUS_OWNER = [
  'ownermenu', 'adminmenu', 'tagall', 'antilink', 'setwelcome', 'setleave', 'welcome', 'leave',
  'pesanan', 'acc', 'tolak', 'omset', 'addprem', 'delprem', 'listprem', 'buatkode', 'listkode',
  'hapuskode', 'ban', 'unban', 'listban', 'bot', 'maintenance', 'stats', 'backup', 'restore',
  'warn', 'unwarn', 'listwarn', 'antikasar', 'tambahkasar', 'hapuskasar', 'listkasar', 'jadwal', 'umumkan', 'new',
  'pengaturan', 'set', 'pertanyaan', 'jawab', 'lewati', 'tambahfaq', 'listfaq', 'hapusfaq',
  'cekuser', 'bonushari', 'cekbot', 'tambahbalasan', 'listbalasan', 'hapusbalasan', 'autobalas', 'antispam', 'rekap', 'setqris', 'promo', 'listtesti', 'acctesti', 'tolaktesti', 'kecuali', 'listkecuali',
  'addlist', 'dellist', 'proses', 'done',
]

/** Jumlah huruf yang beda; dua huruf tertukar dihitung satu. */
function jarak(a, b) {
  const t = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  t[0] = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const beda = a[i - 1] === b[j - 1] ? 0 : 1
      t[i][j] = Math.min(t[i - 1][j] + 1, t[i][j - 1] + 1, t[i - 1][j - 1] + beda)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        t[i][j] = Math.min(t[i][j], t[i - 2][j - 2] + 1)
      }
    }
  }
  return t[a.length][b.length]
}

/** Perintah yang paling mirip, atau null kalau tidak ada yang cukup dekat. */
export function sarankan(kata, owner = false) {
  if (!/^[a-z]{3,20}$/.test(kata)) return null
  const batas = kata.length >= 6 ? 2 : 1
  let pilihan = null
  let terdekat = batas + 1
  for (const calon of owner ? [...UMUM, ...KHUSUS_OWNER] : UMUM) {
    const n = jarak(kata, calon)
    if (n > 0 && n < terdekat) [pilihan, terdekat] = [calon, n]
  }
  return pilihan
}

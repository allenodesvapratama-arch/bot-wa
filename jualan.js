// Perintah penjualan: testimoni (pembeli), serta promo, QRIS, rekap, dan
// pengecualian jawab otomatis (owner).
import { readFileSync } from 'node:fs'
import config from './config.js'
import { daftarKecuali, hapusKecuali, tambahKecuali } from './cs.js'
import { lapor, tujuanOwner } from './lapor.js'
import { bacaRupiah, hargaNormal, muatUlang } from './pengaturan.js'
import { identitas } from './premium.js'
import { MAKS_HARI_PROMO, daftarPromo, hapusPromo, simpanPromo } from './promo.js'
import { berkasQris, kembalikanQris, simpanQris } from './qris.js'
import { susunRekap } from './rekap.js'
import { postingKeSaluran } from './saluran.js'
import * as tampilan from './tampilan.js'
import { ambilTesti, pernahBeli, salahTesti, simpanTesti, testiMenunggu, ubahTesti } from './testi.js'

const p = config.prefix

// ---------- testimoni dari pembeli ----------
export async function kirimTesti(sock, pesan, { jid, ekor, balas, owner, pengirim }) {
  if (jid.endsWith('@g.us')) return balas(`Kirim *${p}testi* di *chat pribadi* bot ya.`)
  if (await owner()) return balas(`*${p}testi* diisi pembeli. Owner pakai *${p}listtesti*.`)
  const ids = await pengirim()
  if (!pernahBeli(ids)) return balas('Testimoni khusus yang sudah pernah membeli premium ya 🙏')
  if (!ekor) return balas(tampilan.caraTesti())
  const salah = salahTesti(ekor)
  if (salah) return balas(salah)
  const t = simpanTesti({ ids, jid, nama: pesan.pushName || '', teks: ekor })
  if (!t) return balas('Kamu sudah kirim testimoni hari ini. Terima kasih 🙏')
  const text = tampilan.testiMasuk(t)
  await Promise.allSettled(tujuanOwner(sock).map((tujuan) => sock.sendMessage(tujuan, { text })))
  return balas(tampilan.testiTerkirim())
}

async function perintahTesti(sock, cmd, { args, rahasia }) {
  const id = Number(String(args[0] || '').replace('#', ''))
  if (cmd === 'listtesti' || !Number.isInteger(id) || id < 1) return rahasia(tampilan.daftarTesti(testiMenunggu()))
  const t = ambilTesti(id)
  if (!t || t.status !== 'menunggu') return rahasia(`Testimoni #${id} tidak ada atau sudah selesai.`)
  if (cmd === 'tolaktesti') {
    ubahTesti(id, 'ditolak')
    return rahasia(`🗑️ Testimoni #${id} tidak ditampilkan.`)
  }
  ubahTesti(id, 'diproses') // supaya tidak terposting dua kali
  try {
    await postingKeSaluran(sock, tampilan.postingTesti(t))
  } catch (err) {
    ubahTesti(id, 'menunggu')
    console.error('Testimoni gagal diposting:', err.message)
    await lapor('testimoni ke saluran', err)
    return rahasia(`⚠️ Testimoni #${id} gagal diposting. Pastikan nomor bot *admin saluran*, lalu coba lagi.`)
  }
  ubahTesti(id, 'tampil')
  await sock.sendMessage(t.jid, { text: tampilan.testiTampil() })
    .catch((err) => console.error('Gagal mengabari pembeli:', err.message))
  return rahasia(`✅ Testimoni #${id} sudah tampil di saluran.`)
}

// ---------- promo ----------
const bacaPaket = (teks) => {
  if (/^(permanen|selamanya)$/i.test(teks)) return null
  const angka = /^(\d{1,4})h?$/i.exec(teks)?.[1]
  return angka ? Number(angka) : undefined
}

/** "2hari", "2 hari", "12jam" menjadi milidetik. */
function bacaLama(teks) {
  const [, angka, satuan] = /^(\d{1,3})\s*(hari|h|jam|j)$/i.exec(teks.trim()) || []
  if (!angka) return 0
  const lama = Number(angka) * (satuan.toLowerCase().startsWith('h') ? 24 : 1) * 60 * 60 * 1000
  return lama <= MAKS_HARI_PROMO * 24 * 60 * 60 * 1000 ? lama : 0
}

async function perintahPromo({ args, balas, rahasia }) {
  const daftar = () => rahasia(tampilan.daftarPromoTeks(daftarPromo(), hargaNormal()))
  if (!args.length) return daftar()
  if (args[0].toLowerCase() === 'hapus') {
    const hari = args[1] ? bacaPaket(args[1]) : undefined
    if (args[1] && hari === undefined) return daftar()
    const n = hapusPromo(hari)
    muatUlang()
    return balas(n ? `✅ ${n} promo dihapus. Harga kembali normal.` : 'Tidak ada promo itu.')
  }
  const hari = bacaPaket(args[0])
  const paket = hargaNormal().find((h) => h.hari === hari)
  const nilai = bacaRupiah(args[1] || '')
  const lama = bacaLama(args.slice(2).join(''))
  if (args.length < 3 || !lama) return daftar()
  if (!paket) return balas(`Paket itu tidak ada. Lihat *${p}promo*`)
  if (!(nilai >= 100 && nilai < Number(paket.harga.replace(/\D/g, '')))) {
    return balas(`Harga promo harus di bawah harga normal (${paket.harga}).`)
  }
  const harga = `Rp${nilai.toLocaleString('id-ID')}`
  const sampai = Date.now() + lama
  simpanPromo(hari, harga, sampai)
  muatUlang()
  return balas(tampilan.promoDisimpan(paket, harga, sampai))
}

// ---------- QRIS ----------
async function perintahQris(sock, pesan, { args, balas, ambilFoto }) {
  if (args[0]?.toLowerCase() === 'reset') {
    return balas(kembalikanQris() ? '✅ QRIS kembali ke bawaan.' : 'Kamu belum mengganti QRIS.')
  }
  const foto = await ambilFoto()
  if (foto === 'besar') return balas(`File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.`)
  if (!foto) return balas(tampilan.caraSetqris())
  try {
    await simpanQris(foto)
  } catch (err) {
    console.error('QRIS gagal disimpan:', err.message)
    await lapor('ganti QRIS', err)
    return balas('⚠️ Foto itu gagal disimpan. Coba foto lain.')
  }
  await sock.sendMessage(pesan.key.remoteJid, {
    image: readFileSync(berkasQris()), caption: tampilan.qrisDisimpan(),
  }, { quoted: pesan })
  if (pesan.key.fromMe) return
  // pemilik nomor bot selalu tahu kalau tujuan pembayaran diganti owner lain
  const diriSendiri = `${sock.user.id.split('@')[0].split(':')[0]}@s.whatsapp.net`
  await sock.sendMessage(diriSendiri, { image: readFileSync(berkasQris()), caption: tampilan.qrisDiganti() })
}

// ---------- pengecualian jawab otomatis ----------
async function perintahKecuali(sock, cmd, { args, balas, rahasia, target }) {
  if (cmd === 'listkecuali') return rahasia(tampilan.daftarKecualiTeks(daftarKecuali()))
  const hapus = args[0]?.toLowerCase() === 'hapus'
  const dicari = target(hapus ? args.slice(1) : args)
  const ids = dicari ? await identitas(sock, dicari) : []
  if (!ids.length) return rahasia(tampilan.caraKecuali())
  if (hapus) {
    return rahasia(hapusKecuali(ids)
      ? `✅ ${ids[0]} dibalas otomatis lagi.` : 'Nomor itu tidak ada di daftar pengecualian.')
  }
  tambahKecuali(ids)
  return rahasia(`🔕 ${ids[0]} tidak akan dibalas otomatis.\nBatal: ${p}kecuali hapus ${ids[0]}`)
}

export const PERINTAH_JUALAN = [
  'rekap', 'setqris', 'promo', 'listtesti', 'acctesti', 'tolaktesti', 'kecuali', 'listkecuali',
]

export function perintahJualan(sock, pesan, cmd, alat) {
  if (cmd === 'rekap') return alat.rahasia(susunRekap())
  if (cmd === 'setqris') return perintahQris(sock, pesan, alat)
  if (cmd === 'promo') return perintahPromo(alat)
  if (cmd.endsWith('testi')) return perintahTesti(sock, cmd, alat)
  return perintahKecuali(sock, cmd, alat)
}

// Riwayat pembelian (.riwayat), data satu pengguna (.cekuser), dan bonus masa
// aktif untuk semua premium (.bonushari).
import { saldoBonus } from './bonus.js'
import { sisaLimit } from './akses.js'
import config from './config.js'
import { dikecualikan } from './cs.js'
import { diblokir } from './kelola.js'
import { daftarPeringatanOrang } from './peringatan.js'
import { cekPremium, daftarPremium, dataOrang, identitas, tambahHari } from './premium.js'
import { baca } from './simpan.js'
import * as tampilan from './tampilan.js'
import { pesananOrang, pesananTerakhir } from './toko.js'

const p = config.prefix
const cocok = (a, b) => a.some((id) => b.includes(id))
const penjualan = (ids) => baca('penjualan.json', []).filter((x) => cocok(x.ids, ids))

/** Semua aktivasi premium seseorang, yang terbaru dulu. */
export function aktivasi(ids) {
  const jual = penjualan(ids)
  return dataOrang(ids).flatMap((d) => d.riwayat || []).map((r) => {
    if (r.sumber) return r
    // catatan lama belum menyimpan asalnya, jadi dicocokkan dengan penjualan
    const hari = r.hari === 'selamanya' ? null : r.hari
    const beli = jual.find((j) => j.hari === hari && Math.abs(j.tanggal - r.tanggal) < 10_000)
    return beli ? { ...r, sumber: 'beli', nominal: beli.nominal } : r
  }).sort((a, b) => b.tanggal - a.tanggal)
}

const belanja = (ids) => {
  const daftar = penjualan(ids)
  return { n: daftar.length, total: daftar.reduce((t, x) => t + x.nominal, 0) }
}

export async function perintahRiwayat({ jid, balas, owner, pengirim }) {
  if (jid.endsWith('@g.us')) return balas(`Ketik *${p}riwayat* di *chat pribadi* bot ya.`)
  if (await owner()) return balas(`*${p}riwayat* untuk pembeli. Owner pakai *${p}cekuser 628xx*.`)
  const ids = await pengirim()
  return balas(tampilan.riwayat({
    premium: cekPremium(ids),
    daftar: aktivasi(ids),
    belanja: belanja(ids),
    pesanan: pesananTerakhir(ids),
  }))
}

export async function perintahCekUser(sock, { args, rahasia, target }) {
  const dicari = target(args)
  const ids = dicari ? await identitas(sock, dicari) : []
  if (!ids.length) return rahasia(tampilan.caraCekUser())
  const data = dataOrang(ids)
  const beli = penjualan(ids)
  const tertunda = pesananOrang(ids)
  return rahasia(tampilan.cekUser({
    nomor: ids[0],
    nama: data.find((d) => d.nama)?.nama || beli.findLast((x) => x.nama)?.nama || pesananTerakhir(ids)?.nama || '',
    premium: cekPremium(ids),
    daftar: aktivasi(ids),
    belanja: belanja(ids),
    pesanan: tertunda,
    sisa: sisaLimit(ids),
    bonus: saldoBonus(ids),
    cobaGratis: baca('trial.json', []).some((d) => cocok(d, ids)),
    diblokir: diblokir(ids),
    dikecualikan: dikecualikan(ids),
    peringatan: daftarPeringatanOrang(ids),
  }))
}

// ---------- bonus masa aktif ----------
export const MAKS_HARI_BONUS = 30
const MENIT_KONFIRMASI = 5
let tertunda = null

const penerima = () => daftarPremium().filter((d) => d.sampai !== null)
const tunggu = (ms) => new Promise((selesai) => setTimeout(selesai, ms))

/** Dua langkah supaya tidak salah tambah: lihat dulu, baru ".bonushari ya". */
export async function perintahBonusHari(sock, { args, ekor, rahasia }) {
  const awal = args[0]?.toLowerCase() || ''
  if (awal === 'batal') {
    tertunda = null
    return rahasia('Bonus dibatalkan. Tidak ada yang diubah.')
  }
  if (awal === 'ya') {
    const pilihan = tertunda
    tertunda = null // sekali pakai, "ya" kedua tidak menambah lagi
    if (!pilihan || Date.now() - pilihan.waktu > MENIT_KONFIRMASI * 60_000) {
      return rahasia(`Tidak ada bonus yang menunggu. Mulai lagi: *${p}bonushari 1*`)
    }
    const daftar = tambahHari(pilihan.hari)
    if (!daftar.length) return rahasia('Tidak ada pengguna premium yang perlu ditambah.')
    await rahasia(`✅ ${daftar.length} pengguna ditambah ${pilihan.hari} hari.\nSedang memberi tahu mereka...`)
    let terkirim = 0
    const tujuan = daftar.filter((d) => d.jid && !d.jid.endsWith('@g.us'))
    for (const [i, d] of tujuan.entries()) {
      // diberi jarak supaya tidak dianggap spam oleh WhatsApp
      if (i) await tunggu(config.jedaPengumumanDetik * 1000)
      try {
        await sock.sendMessage(d.jid, { text: tampilan.bonusDiterima(d, pilihan) })
        terkirim++
      } catch (err) {
        console.error('Gagal mengabari bonus:', err.message)
      }
    }
    return rahasia(`📬 Pemberitahuan bonus: ${terkirim} dari ${daftar.length} terkirim.`)
  }

  const hari = Number(/^(\d{1,2})h?$/i.exec(awal)?.[1])
  const alasan = ekor.slice(args[0]?.length || 0).trim()
  if (!(hari >= 1 && hari <= MAKS_HARI_BONUS) || alasan.length > 200) return rahasia(tampilan.caraBonusHari(MAKS_HARI_BONUS))
  const jumlah = penerima().length
  if (!jumlah) return rahasia('Belum ada pengguna premium berjangka yang aktif.')
  tertunda = { hari, alasan, waktu: Date.now() }
  return rahasia(tampilan.konfirmasiBonus(tertunda, jumlah, MENIT_KONFIRMASI))
}

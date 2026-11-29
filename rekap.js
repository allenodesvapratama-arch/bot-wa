// Tugas berkala untuk owner: pengingat bukti bayar, rekap harian, dan promo
// yang masa berlakunya habis.
import { bacaStatistik } from './akses.js'
import config from './config.js'
import { menungguJawaban } from './cs.js'
import { lapor, tujuanOwner } from './lapor.js'
import { muatUlang } from './pengaturan.js'
import { adaPromoLewat, buangPromoLewat, daftarPromo } from './promo.js'
import { daftarPremium } from './premium.js'
import { baca, tulis } from './simpan.js'
import * as tampilan from './tampilan.js'
import { testiMenunggu } from './testi.js'
import { menunggu, perluDiingatkan, ringkasanOmset, tandaiPesananDiingatkan } from './toko.js'
import { tanggalWib } from './waktu.js'

const jamWib = (waktu) => new Date(waktu + 7 * 60 * 60 * 1000).toISOString().slice(11, 16)

export function susunRekap(sekarang = Date.now()) {
  const omset = ringkasanOmset(sekarang)
  const s = bacaStatistik()
  return tampilan.rekap({
    tanggal: sekarang,
    omset,
    fitur: s.hari.tanggal === tanggalWib(sekarang) ? s.hari.n : 0,
    pengguna: s.pengguna.length,
    premium: daftarPremium().length,
    pesanan: menunggu().length,
    pertanyaan: menungguJawaban(),
    testimoni: testiMenunggu().length,
    promo: daftarPromo(sekarang).length,
  })
}

const kirimOwner = async (sock, text) => {
  const hasil = await Promise.allSettled(tujuanOwner(sock).map((jid) => sock.sendMessage(jid, { text })))
  if (hasil.every((h) => h.status === 'rejected')) throw hasil[0].reason
}

export async function ingatkanPesanan(sock, sekarang = Date.now()) {
  const daftar = perluDiingatkan(sekarang)
  if (!daftar.length) return
  await kirimOwner(sock, tampilan.pengingatPesanan(daftar, sekarang))
  tandaiPesananDiingatkan(daftar.map((p) => p.id), sekarang)
}

/** Sekali sehari setelah jamnya; kalau bot sempat mati, dikirim begitu menyala di hari itu. */
export async function kirimRekap(sock, sekarang = Date.now()) {
  if (!config.rekapHarian || jamWib(sekarang) < config.jamRekap) return
  const hari = tanggalWib(sekarang)
  if (baca('rekap.json', {}).terkirim === hari) return
  await kirimOwner(sock, susunRekap(sekarang))
  tulis('rekap.json', { terkirim: hari })
}

export function periksaPromo() {
  if (!adaPromoLewat()) return
  buangPromoLewat()
  muatUlang()
}

export function jadwalkanTugasOwner(ambilSock, jeda = 20_000) {
  let sibuk = false
  return setInterval(async () => {
    if (sibuk) return
    sibuk = true
    try {
      periksaPromo()
      const sock = ambilSock()
      if (sock) {
        await ingatkanPesanan(sock)
        await kirimRekap(sock)
      }
    } catch (err) {
      console.error('Tugas berkala gagal:', err.message)
      await lapor('rekap dan pengingat', err)
    } finally {
      sibuk = false
    }
  }, jeda)
}

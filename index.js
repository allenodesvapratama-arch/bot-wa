// panel.js harus paling atas: menyiapkan folder sementara dan ffmpeg di panel
import { PANEL, cekFfmpeg, siapkanLogin, tandaiKeluar } from './panel.js'
import { existsSync, readFileSync } from 'node:fs'
import * as baileys from '@whiskeysockets/baileys'
import makeWASocket, {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys'
import pino from 'pino'
import qrcode from 'qrcode-terminal'
import config from './config.js'
import {
  batasi, buatStiker, infoAnimasi, paskanDurasi, stikerKeGambar, tambahInfo,
} from './sticker.js'
import { siapkanSuara, kirimStikerSuara } from './suara.js'
import { cariLinkTiktok, infoTiktok, unduh } from './tiktok.js'
import {
  adalahOwner, catatNama, cekPremium, daftarPremium, hapusPremium, identitas, masaBerlaku, tambahPremium,
} from './premium.js'
import { akhiriBorong, mulaiBorong, sedangBorong, tambahBorong } from './borong.js'
import { cadangkan, jadwalkanBackup, kirimBackup, kirimInfo, pulihkan } from './backup.js'
import { lapor, pasangLapor, tujuanOwner } from './lapor.js'
import {
  ambilPesanan, cariPaket, catatPenjualan, menunggu, pesananOrang, ringkasanOmset, simpanPesanan, ubahPesanan,
} from './toko.js'
import { pasangSaluran, siapkanSaluran } from './saluran.js'
import * as tampilan from './tampilan.js'
import { umumkan } from './pengumuman.js'
import { aturIsi, isiSambutan, kirimSambutan, resetIsi, sambut } from './sambutan.js'
import {
  bacaStatistik, catatPemakaian, cekJeda, kembalikanLimit, pakaiLimit, sisaLimit, sudahPernahPakai,
} from './akses.js'
import { WARNA, bersihkan, filterMeme, gambarMeme, gambarTeks } from './teks.js'
import { berkasQris } from './qris.js'
import { jadwalkanTugasOwner } from './rekap.js'
import { jadwalkanKesehatan } from './sehat.js'
import { antispamAktif, cegahSpam } from './spam.js'
import { cairkanAjakan, cobaGratis, kodeSaya, pasangAjakan, saldoBonus } from './bonus.js'
import { luruskan, sarankan } from './ejaan.js'
import { animasiKeVideo, stikerKeVideo } from './gerak.js'
import {
  catatKetikanOwner, dariBot, dikecualikan, layaniPertanyaan, otomatisAktif, pasangPencatat, pesanLama,
} from './cs.js'
import { jadwalkanGrup } from './jadwal.js'
import { MAKS_HURUF_KATA, MAKS_JUMLAH_KATA, gambarKata, teksKata } from './kata.js'
import { PERINTAH_TAMBAHAN, perintahTambahan } from './perintah.js'
import { urusAfk } from './afk.js'
import { perjelas } from './hd.js'
import { layaniProduk } from './produk.js'
import { antikasarAktif, cegahKasar } from './peringatan.js'
import { ambilRentang, potong, tulisWaktu } from './potong.js'
import { kirimRahasia } from './rahasia.js'
import {
  adalahAdmin, anggotaGrup, antilinkAktif, aturAntilink, botAdmin, cegahLink, selainBot,
} from './grup.js'
import { MAKS_HURUF, gambarQc, teksQc } from './qc.js'
import { hapusLatar } from './hapusbg.js'
import { jadwalkanPengingat } from './pengingat.js'
import { keMp3 } from './audio.js'
import {
  aturGrup, aturPerbaikan, aturSambutan, blokir, bukaBlokir, buatKode, catatGrup, daftarBlokir, daftarKode, diblokir, grupAktif, hapusKode,
  kodeSah, pakaiKode, sambutanAktif, sedangPerbaikan,
} from './kelola.js'

const logger = pino({ level: 'silent' })
let NOMOR = process.env.NOMOR?.replace(/\D/g, '') // opsional: login pakai kode

// ganti file ini kalau mau animasi menu yang lain
const ANIMASI_MENU = new URL('./media/menu.mp4', import.meta.url)

/** Orang yang dimaksud: nomor diketik, tag/balasan di grup, atau lawan chat. */
function cariTarget(pesan, args) {
  const jid = pesan.key.remoteJid
  const diketik = args.join('')
  if (diketik) {
    const nomor = diketik.replace(/\D/g, '').replace(/^0/, '62')
    if (nomor.length < 8 || nomor.length > 20) return null
    // tag di grup bisa berupa LID, jadi pakai JID aslinya
    const tag = pesan.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    return [tag || `${nomor}@s.whatsapp.net`]
  }
  if (jid.endsWith('@g.us')) return [pesan.message?.extendedTextMessage?.contextInfo?.participant]
  return pesan.key.fromMe ? [jid, pesan.key.remoteJidAlt] : []
}

async function perintahKelola(sock, pesan, cmd, args) {
  const jid = pesan.key.remoteJid
  const balas = (text) => sock.sendMessage(jid, { text }, { quoted: pesan })

  if (cmd === 'bot') {
    const mode = args[0]?.toLowerCase()
    if (!jid.endsWith('@g.us') || !['on', 'off'].includes(mode)) {
      return balas(`Ketik *${config.prefix}bot on* atau *${config.prefix}bot off* di dalam grup.`)
    }
    aturGrup(jid, mode === 'on')
    if (mode === 'on') catatGrup(jid)
    return balas(mode === 'on' ? '✅ Bot aktif di grup ini.' : '🔕 Bot dimatikan di grup ini.')
  }

  if (cmd === 'welcome' || cmd === 'leave') {
    const mode = args[0]?.toLowerCase()
    if (!jid.endsWith('@g.us')) return balas(`Ketik *${config.prefix}${cmd}* di dalam grup.`)
    // contoh tampilan, menyebut pengirim perintah
    if (mode === 'tes') {
      const saya = pesan.key.participant || `${sock.user.id.split('@')[0].split(':')[0]}@s.whatsapp.net`
      return kirimSambutan(sock, jid, cmd, [saya])
    }
    if (mode !== 'on' && mode !== 'off') return balas(tampilan.caraSambutan(cmd, sambutanAktif(jid, cmd)))
    aturSambutan(jid, cmd, mode === 'on')
    return balas(`${mode === 'on' ? '✅' : '🔕'} Pesan *${cmd}* ${mode === 'on' ? 'menyala' : 'dimatikan'} di grup ini.`)
  }

  if (cmd === 'listban') return kirimRahasia(sock, pesan, tampilan.listBlokir(daftarBlokir()))
  if (cmd === 'maintenance' || cmd === 'perbaikan') {
    const mode = args[0]?.toLowerCase()
    if (!['on', 'off'].includes(mode)) return balas(tampilan.caraPerbaikan(sedangPerbaikan()))
    const aktif = mode === 'on'
    if (sedangPerbaikan() === aktif) return balas(`Mode perbaikan memang sudah *${aktif ? 'aktif' : 'mati'}*.`)
    aturPerbaikan(aktif)
    await balas(`${aktif
      ? '🛠️ Mode perbaikan *aktif*. Hanya owner yang bisa memakai bot.'
      : '✅ Mode perbaikan *mati*. Bot kembali normal.'}\n📣 Mengirim pengumuman...`)
    return kirimRahasia(sock, pesan, tampilan.hasilPengumuman(await umumkan(sock, tampilan.pengumumanPerbaikan(aktif))))
  }
  if (cmd === 'restore') return restore(sock, pesan)

  if (cmd === 'ban' || cmd === 'unban') {
    const ids = await identitas(sock, cariTarget(pesan, args) || [])
    if (!ids.length) return balas(`Contoh: *${config.prefix}${cmd} 628123456789*`)
    if (cmd === 'unban') return balas(bukaBlokir(ids) ? '✅ Blokir dibuka.' : 'Orang itu tidak diblokir.')
    const diriSendiri = await identitas(sock, [sock.user.id, sock.user.lid])
    if (adalahOwner(ids) || ids.some((i) => diriSendiri.includes(i))) return balas('Owner tidak bisa diblokir.')
    blokir(ids)
    return balas('🚫 Pengguna diblokir.')
  }

  if (cmd === 'listkode') return kirimRahasia(sock, pesan, tampilan.daftarVoucher(daftarKode()))
  if (cmd === 'hapuskode') {
    return balas(hapusKode(args[0]?.toUpperCase()) ? '✅ Kode dihapus.' : 'Kode tidak ditemukan.')
  }

  // buatkode <KODE> <hari|permanen> [jumlah orang]
  // kode yang diketik di grup sudah terbaca anggota, jadi tidak boleh dipakai
  if (jid.endsWith('@g.us')) {
    return kirimRahasia(sock, pesan, `⚠️ Kode tidak dibuat karena diketik di grup. Ketik *${config.prefix}buatkode* di chat pribadi, pakai kode lain.`)
  }
  const [teksKode = '', lama = '', jumlah = '1'] = args
  const kode = teksKode.toUpperCase()
  const hari = /^(permanen|selamanya)$/i.test(lama) ? null : Number(/^(\d{1,4})h?$/i.exec(lama)?.[1])
  const kuota = Number(jumlah)
  if (args.length < 2 || args.length > 3 || hari === 0 || Number.isNaN(hari)
    || !Number.isInteger(kuota) || kuota < 1 || kuota > 1000) {
    return balas(tampilan.caraBuatKode())
  }
  if (!kodeSah(kode)) {
    return balas('⚠️ Kode harus 4-20 huruf/angka tanpa spasi dan simbol, minimal ada satu huruf.')
  }
  if (!buatKode(kode, hari, kuota)) {
    return balas(`⚠️ Kode *${kode}* sudah ada. Pakai kode lain atau hapus dulu: ${config.prefix}hapuskode ${kode}`)
  }
  return kirimRahasia(sock, pesan, tampilan.kotak('KODE DIBUAT 🎟️', [
    `*${kode}*`,
    `Masa : ${hari === null ? 'permanen' : `${hari} hari`}`,
    `Untuk : ${kuota} orang`,
    `Cara pakai: ${config.prefix}redeem ${kode}`,
  ]))
}

async function restore(sock, pesan) {
  const rahasia = (text) => kirimRahasia(sock, pesan, text)
  if (pesan.key.remoteJid.endsWith('@g.us')) return rahasia('⚠️ Restore dilakukan di chat nomor sendiri, bukan di grup.')
  const isi = buka(pesan.message)
  const dokumen = isi?.documentMessage
    || buka(isi?.extendedTextMessage?.contextInfo?.quotedMessage)?.documentMessage
  if (!dokumen) return rahasia(tampilan.caraRestore())
  if (Number(dokumen.fileLength || 0) > 5 * 1024 * 1024) return rahasia('File terlalu besar untuk file backup.')
  try {
    const file = await unduhMedia(sock, pesan, { isi: { documentMessage: dokumen } })
    const hasil = pulihkan(file.toString('utf8'), { dariBot: Boolean(pesan.key.fromMe) })
    return await rahasia(tampilan.hasilRestore(hasil))
  } catch (err) {
    console.error('Restore gagal:', err.message)
    return rahasia(err.message === 'FILE_TIDAK_SAH'
      ? '⚠️ Itu bukan file backup yang sah. Data tidak diubah.'
      : '⚠️ Restore gagal. Coba kirim ulang file backupnya.')
  }
}

/** Bukti bayar dari pembeli diteruskan ke owner untuk dicek. */
async function kirimBukti(sock, pesan, { ids, media, paketDiminta, grup }) {
  const jid = pesan.key.remoteJid
  const balas = (text) => sock.sendMessage(jid, { text }, { quoted: pesan })
  if (grup) return balas('🔒 Kirim bukti bayar di *chat pribadi* bot, jangan di grup.')
  if (pesan.key.fromMe) return balas(`*${config.prefix}bukti* dipakai pembeli. Owner pakai *${config.prefix}pesanan*.`)
  if (cekPremium(ids)?.sampai === null) return balas('Premium kamu sudah permanen 💎')
  const paket = cariPaket(paketDiminta)
  if (!paket || media?.jenis !== 'gambar') return balas(tampilan.caraBukti())
  if (Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) {
    return balas(`File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.`)
  }
  if (Date.now() - (pesananOrang(ids)?.waktu || 0) < 60_000) {
    return balas('⏳ Bukti kamu baru saja dikirim. Tunggu 1 menit.')
  }

  const sidik = media.info.fileSha256 ? Buffer.from(media.info.fileSha256).toString('base64') : ''
  const { pesanan, ganti, kembar } = simpanPesanan({
    ids, jid, nama: pesan.pushName || '', hari: paket.hari, nominal: paket.nominal, sidik,
  })
  try {
    await antre(async () => {
      const foto = await unduhMedia(sock, pesan, media)
      const caption = tampilan.pesananMasuk(pesanan, { ganti, kembar })
      const hasil = await Promise.allSettled(
        tujuanOwner(sock).map((tujuan) => sock.sendMessage(tujuan, { image: foto, caption })),
      )
      if (hasil.every((h) => h.status === 'rejected')) throw hasil[0].reason
    })
  } catch (err) {
    console.error('Gagal meneruskan bukti:', err.message)
    // bukti sebelumnya sudah sampai ke owner, jadi pesanannya tetap menunggu
    if (!ganti) ubahPesanan(pesanan.id, 'gagal')
    await lapor('bukti bayar', err)
    return balas('⚠️ Bukti gagal diteruskan. Coba lagi atau hubungi admin.')
  }
  return balas(tampilan.buktiTerkirim(pesanan))
}

/** Perintah owner untuk pesanan dan omset. Balasannya selalu rahasia. */
async function perintahToko(sock, pesan, cmd, args) {
  const rahasia = (text) => kirimRahasia(sock, pesan, text)
  if (cmd === 'omset') return rahasia(tampilan.omset(ringkasanOmset()))
  const id = Number(String(args[0] || '').replace('#', ''))
  if (cmd === 'pesanan' || !Number.isInteger(id) || id < 1) return rahasia(tampilan.daftarPesanan(menunggu()))
  const p = ambilPesanan(id)
  if (!p) return rahasia(`Pesanan #${id} tidak ditemukan.`)
  if (p.status !== 'menunggu') return rahasia(`Pesanan #${id} sudah *${p.status}*.`)

  const kabari = (text) => sock.sendMessage(p.jid, { text }).then(
    () => 'Pembeli sudah diberi tahu.',
    () => '⚠️ Pembeli gagal diberi tahu, kabari manual.',
  )
  if (cmd === 'tolak') {
    ubahPesanan(id, 'ditolak')
    const status = await kabari(tampilan.buktiDitolak(p, args.slice(1).join(' ').slice(0, 200)))
    return rahasia(`❌ Pesanan #${id} ditolak.\n${status}`)
  }

  // angka kedua mengganti paket kalau pembeli salah pilih
  const paket = cariPaket(args[1] ?? p.hari ?? 'permanen')
  if (!paket || args.length > 2) return rahasia(tampilan.caraAcc(id))
  // tanpa ganti paket, harganya yang berlaku saat bukti dikirim (misalnya harga promo)
  const nominal = paket.hari === p.hari ? p.nominal : paket.nominal
  ubahPesanan(id, 'diterima')
  const data = tambahPremium(p.ids, paket.hari, p.jid, p.nama, { sumber: 'beli', nominal })
  catatPenjualan({ ids: p.ids, nama: p.nama, hari: paket.hari, nominal, sumber: 'bukti' })
  const status = await kabari(tampilan.nota({
    nomor: p.id, nama: p.nama, paket: paket.nama, nominal, masa: masaBerlaku(data),
  }))
  return rahasia(tampilan.pesananDiterima(p, { nama: paket.nama, nominal }, masaBerlaku(data), status))
}

async function perintahOwner(sock, pesan, cmd, args) {
  const jid = pesan.key.remoteJid
  const balas = (text) => sock.sendMessage(jid, { text }, { quoted: pesan })

  if (cmd === 'listprem') {
    const daftar = daftarPremium()
    if (!daftar.length) return balas('Belum ada pengguna premium.')
    return kirimRahasia(sock, pesan, tampilan.kotak(`PENGGUNA PREMIUM (${daftar.length})`, daftar.flatMap(
      (d, i) => [`*${i + 1}. ${d.nama || 'Tanpa nama'}*`, d.ids[0], masaBerlaku(d)],
    )))
  }

  const sisa = [...args]
  const contoh = `Contoh: *${config.prefix}${cmd} 628123456789${cmd === 'addprem' ? ' 3' : ''}*`
  let hari
  // "gratis" di akhir = hadiah, tidak dihitung sebagai penjualan
  const gratis = cmd === 'addprem' && sisa.at(-1)?.toLowerCase() === 'gratis'
  if (gratis) sisa.pop()
  if (cmd === 'addprem') {
    const akhir = /^(selamanya|permanen|\d{1,4}h?)$/i.exec(sisa.at(-1) || '')?.[1]
    if (!akhir) return balas(`${contoh}\nAngka terakhir = jumlah hari (1, 3, 5) atau *permanen*.`)
    sisa.pop()
    hari = /^\d/.test(akhir) ? parseInt(akhir, 10) : null
    if (hari === 0) return balas('Jumlah hari minimal 1.')
  }

  const target = cariTarget(pesan, sisa)
  if (!target) return balas('Nomornya tidak valid. Contoh: 628123456789')
  const ids = await identitas(sock, target)
  if (!ids.length) return balas(contoh)

  if (cmd === 'delprem') {
    return balas(hapusPremium(ids) ? '✅ Premium dihapus.' : 'Orang itu belum premium.')
  }
  const paket = cariPaket(hari ?? 'permanen')
  const asal = gratis ? { sumber: 'hadiah' }
    : paket ? { sumber: 'beli', nominal: paket.nominal } : { sumber: 'owner' }
  const data = tambahPremium(ids, hari, target.find(Boolean), '', asal)
  const tertunda = pesananOrang(ids)
  if (tertunda) ubahPesanan(tertunda.id, 'diterima')
  if (paket && !gratis) catatPenjualan({ ids, nama: data.nama, hari, nominal: paket.nominal, sumber: 'addprem' })
  return balas(tampilan.kotak('PREMIUM AKTIF ✅', [`Nomor : ${ids[0]}`, `Masa : ${masaBerlaku(data)}`]))
}

// audio hasil langkah 1, disimpan sementara per orang per chat
const simpananSuara = new Map()
function simpan(kunci, suara) {
  clearTimeout(simpananSuara.get(kunci)?.waktu)
  const waktu = setTimeout(() => simpananSuara.delete(kunci), config.menitSimpanSuara * 60_000)
  simpananSuara.set(kunci, { suara, waktu })
}

const unduhMedia = (sock, pesan, media) => downloadMediaMessage(
  { key: pesan.key, message: media.isi },
  'buffer',
  {},
  { logger, reuploadRequest: sock.updateMediaMessage },
)

/**
 * Foto/video diubah jadi stiker, lalu dikirim bersama suaranya. Animasinya
 * dibuat sepanjang suara supaya tidak terulang. sumberSama: gambar dan suara
 * berasal dari video yang sama.
 */
async function gabungDanKirim(sock, pesan, file, jenis, suara, sumberSama = false) {
  const opsi = {
    bergerak: true, lamaTujuan: suara.durasi, pack: config.namaPack, author: config.author,
  }
  // stiker kiriman orang ikut diberi keterangan bot
  let stiker = jenis === 'stiker' ? tambahInfo(file, config.namaPack, config.author) : file
  if (jenis !== 'stiker') {
    stiker = await buatStiker(file, { ...opsi, bergerak: jenis === 'video', ulur: !sumberSama })
  } else {
    const { bingkai } = infoAnimasi(file)
    // bingkainya terlalu rapat untuk dipadatkan sependek suaranya, jadi dibuat ulang
    if (bingkai && batasi(suara.durasi) / bingkai < 0.04) {
      stiker = await buatStiker(await animasiKeVideo(file), { ...opsi, ulur: true })
    }
  }
  await kirimStikerSuara({
    sock, baileys, logger, jid: pesan.key.remoteJid,
    webp: paskanDurasi(stiker, suara.durasi), suara, dikutip: pesan,
  })
}

const pesanDiLuar = (err) =>
  `Waktu awalnya melewati panjang file (cuma ${tulisWaktu(err.lama || 0)}).`

const pesanGagalSuara = (err) => ({
  DI_LUAR: pesanDiLuar(err),
  TANPA_SUARA: 'File itu tidak ada suaranya.',
  TERLALU_BESAR: 'Videonya terlalu berat untuk dijadikan stiker. Coba yang lebih pendek.',
}[err.message] || 'Maaf, stiker bersuara gagal dibuat. Coba lagi ya.')

/** .saudio: satu langkah, gambar dan suara diambil dari video yang sama. */
async function suaraLangsung(sock, pesan, media, rentang) {
  const jid = pesan.key.remoteJid
  const balas = (text) => sock.sendMessage(jid, { text }, { quoted: pesan })
  const reaksi = (text) => sock.sendMessage(jid, { react: { text, key: pesan.key } })

  if (media?.jenis !== 'video') return balas(tampilan.caraSaudio())
  if (Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) {
    return balas(`File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.`)
  }
  try {
    await reaksi('⏳')
    await antre(async () => {
      let file = await unduhMedia(sock, pesan, media)
      if (rentang) file = await potong(file, rentang)
      const suara = await siapkanSuara(file, config.maksDurasiAudio)
      await gabungDanKirim(sock, pesan, file, 'video', suara, true)
    })
    await reaksi('✅')
    return true
  } catch (err) {
    console.error('Gagal membuat stiker suara:', err.message)
    await lapor('saudio', err)
    await balas(pesanGagalSuara(err))
    return false
  }
}

async function audioStiker(sock, pesan, media, rentang) {
  const jid = pesan.key.remoteJid
  const kunci = kunciSuara(pesan)
  const balas = (text) => sock.sendMessage(jid, { text }, { quoted: pesan })
  const reaksi = (text) => sock.sendMessage(jid, { react: { text, key: pesan.key } })
  const perintah = `${config.prefix}audiosticker`

  if (!media) return balas(`🎵 *Langkah 1:* balas audio/video dengan *${perintah}*`)
  if (Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) {
    return balas(`File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.`)
  }
  const tersimpan = simpananSuara.get(kunci)
  const langkah1 = media.jenis === 'audio' || (media.jenis === 'video' && !tersimpan)
  if (!langkah1 && !tersimpan) {
    return balas(`⚠️ Belum ada audio.\n\n🎵 *Langkah 1:* balas audio/video dengan *${perintah}* dulu.`)
  }

  let berhasil = false
  try {
    await reaksi(langkah1 ? '🎵' : '⏳')
    await antre(async () => {
      let file = await unduhMedia(sock, pesan, media)
      if (rentang && (langkah1 || media.jenis === 'video')) {
        file = await potong(file, rentang, { tanpaGambar: media.jenis === 'audio' })
      }
      if (langkah1) {
        simpan(kunci, await siapkanSuara(file, config.maksDurasiAudio))
        await balas(tampilan.audioTersimpan())
        berhasil = true
        return
      }
      await gabungDanKirim(sock, pesan, file, media.jenis, tersimpan.suara)
      clearTimeout(tersimpan.waktu)
      simpananSuara.delete(kunci)
      await reaksi('✅')
      berhasil = true
    })
  } catch (err) {
    console.error('Gagal membuat stiker suara:', err.message)
    await lapor('stiker suara', err)
    await balas(pesanGagalSuara(err))
  }
  return berhasil
}

const kunciSuara = (pesan) => {
  const jid = pesan.key.remoteJid
  return `${jid}|${pesan.key.fromMe ? 'saya' : pesan.key.participant || jid}`
}

async function stikerTiktok(sock, pesan, teks) {
  const jid = pesan.key.remoteJid
  const kirim = (konten) => sock.sendMessage(jid, konten, { quoted: pesan })
  const reaksi = (text) => sock.sendMessage(jid, { react: { text, key: pesan.key } })
  const link = cariLinkTiktok(teks)
  if (!link) return kirim({ text: `Contoh: *${config.prefix}ttgif https://vt.tiktok.com/xxxx/*` })

  try {
    await reaksi('⏳')
    await antre(async () => {
      const d = await infoTiktok(link)
      // postingan foto: foto pertama jadi stiker diam
      const foto = d.images?.[0]
      const file = await unduh(foto || d.play, config.maksUkuranFileMB)
      const stiker = await buatStiker(file, {
        bergerak: !foto,
        pack: config.namaPack,
        author: config.author,
      })
      await kirim({ sticker: stiker })
    })
    await reaksi('✅')
    return true
  } catch (err) {
    console.error('Gagal membuat stiker TikTok:', err.message)
    await lapor('ttgif', err)
    await kirim({
      text: err.message === 'TERLALU_BESAR'
        ? 'Video itu terlalu berat untuk dijadikan stiker.'
        : 'Gagal membuat stiker dari link itu. Coba lagi nanti ya.',
    })
  }
}

async function tiktok(sock, pesan, teks) {
  const jid = pesan.key.remoteJid
  const kirim = (konten) => sock.sendMessage(jid, konten, { quoted: pesan })
  const link = cariLinkTiktok(teks)
  if (!link) return kirim({ text: 'Contoh: *tt https://vt.tiktok.com/xxxx/*' })

  try {
    await sock.sendMessage(jid, { react: { text: '⏳', key: pesan.key } })
    const d = await infoTiktok(link)
    const detik = Number(d.duration || 0)
    const caption = tampilan.infoTiktokTeks({
      judul: d.title || '-',
      pembuat: d.author?.nickname || '-',
      durasi: `${Math.floor(detik / 60)}:${String(detik % 60).padStart(2, '0')}`,
      tayang: Number(d.play_count || 0).toLocaleString('id-ID'),
    })

    // postingan foto tidak punya video, jadi hanya audionya yang dikirim
    if (d.play && !d.images?.length) await kirim({ video: await unduh(d.play, config.maksUkuranFileMB), caption })
    else await kirim({ text: caption })
    if (d.music) await kirim({ audio: await unduh(d.music, config.maksUkuranFileMB), mimetype: 'audio/mpeg' })
    await sock.sendMessage(jid, { react: { text: '✅', key: pesan.key } })
    return true
  } catch (err) {
    console.error('Gagal unduh TikTok:', err.message)
    await lapor('unduh TikTok', err)
    await kirim({ text: 'Gagal mengunduh video TikTok itu. Coba lagi nanti ya.' })
  }
}

// konversi dikerjakan satu per satu supaya HP/server tidak kewalahan
let antrean = Promise.resolve()
const antre = (tugas) => {
  const hasil = antrean.then(tugas)
  antrean = hasil.catch(() => {})
  return hasil
}

// buka pembungkus pesan sementara & dokumen; "sekali lihat" sengaja tidak diproses
const buka = (m) =>
  m?.ephemeralMessage ? buka(m.ephemeralMessage.message)
    : m?.documentWithCaptionMessage ? buka(m.documentWithCaptionMessage.message)
      : m

function cariMedia(isi) {
  if (!isi) return null
  const { imageMessage, videoMessage, stickerMessage, audioMessage, documentMessage } = isi
  const dok = documentMessage?.mimetype || ''
  let media = null
  if (imageMessage) media = { jenis: 'gambar', info: imageMessage }
  else if (videoMessage) media = { jenis: 'video', info: videoMessage }
  else if (stickerMessage) media = { jenis: 'stiker', info: stickerMessage }
  else if (audioMessage) media = { jenis: 'audio', info: audioMessage }
  else if (dok.startsWith('audio/')) media = { jenis: 'audio', info: documentMessage }
  else if (dok === 'image/gif' || dok.startsWith('video/')) media = { jenis: 'video', info: documentMessage }
  else if (dok.startsWith('image/')) media = { jenis: 'gambar', info: documentMessage }
  if (!media || media.info.viewOnce) return null
  return { ...media, isi }
}

const PERINTAH = new Set([
  's', 'stiker', 'sticker', 'sgif', 'stikergif', 'gif', 'toimg', 'ttp', 'smeme', 'nobg', 'scrop', 'sbulat',
  'take', 'tomp3', 'tt', 'ttgif', 'audiosticker', 'saudio', 'premium', 'qris', 'cekprem', 'redeem', 'saluran', 'ping',
  'runtime', 'menu', 'help', 'panduan', 'fitur', 'bantuan', 'owner', 'ownermenu', 'bot', 'ban', 'unban',
  'buatkode', 'listkode', 'hapuskode', 'addprem', 'delprem', 'listprem', 'stats', 'backup',
  'bukti', 'pesanan', 'acc', 'tolak', 'omset', 'restore', 'listban', 'maintenance', 'perbaikan', 'welcome', 'leave',
  'setwelcome', 'setleave', 'antilink', 'tagall', 'adminmenu', 'qc', 'trial', 'referral',
  'tovideo', 'kata', 'katagerak', 'borong', 'selesai', 'hd', ...PERINTAH_TAMBAHAN,
])

/** Kata pertama pesan tanpa titik. Ejaan lain hanya diterima untuk audiosticker. */
function kataPertama(teks) {
  const kata = teks.split(/\s+/)[0]?.toLowerCase() || ''
  return luruskan(kata) === 'audiosticker' ? 'audiosticker' : kata
}

const nomorSaja = (jid) => String(jid).split('@')[0].split(':')[0]
const jidBot = (sock) => `${nomorSaja(sock.user.id)}@s.whatsapp.net`

const teksPesan = (isi) => (
  isi?.conversation ||
  isi?.extendedTextMessage?.text ||
  isi?.imageMessage?.caption ||
  isi?.videoMessage?.caption ||
  isi?.documentMessage?.caption ||
  ''
).trim()

/** Jenis kiriman tanpa tulisan yang perlu dibalas. Stiker dan reaksi tidak. */
function jenisKiriman(isi) {
  const jenis = cariMedia(isi)?.jenis
  if (jenis) return jenis === 'stiker' ? '' : jenis
  if (isi?.documentMessage) return 'dokumen'
  return isi?.locationMessage || isi?.contactMessage || isi?.contactsArrayMessage || isi?.ptvMessage ? 'lain' : ''
}

// nama profil dari pesan yang lewat, untuk .qc pada pesan yang dibalas
const namaDikenal = new Map()
function ingatNama(pesan) {
  if (pesan.key.fromMe || !pesan.pushName) return
  const { remoteJid, remoteJidAlt, participant, participantAlt } = pesan.key
  const milik = remoteJid.endsWith('@g.us') ? [participant, participantAlt] : [remoteJid, remoteJidAlt]
  for (const jid of milik.filter(Boolean)) namaDikenal.set(nomorSaja(jid), pesan.pushName)
  while (namaDikenal.size > 5000) namaDikenal.delete(namaDikenal.keys().next().value)
}

/** Foto profil, atau null kalau disembunyikan / tidak ada. */
async function fotoProfil(sock, jid) {
  try {
    const alamat = await Promise.race([
      sock.profilePictureUrl(jid, 'image'),
      new Promise((resolve) => setTimeout(resolve, 8000).unref()),
    ])
    if (!alamat) return null
    const hasil = await fetch(alamat, { signal: AbortSignal.timeout(10_000) })
    if (!hasil.ok || Number(hasil.headers.get('content-length') || 0) > 5 * 1024 * 1024) return null
    return Buffer.from(await hasil.arrayBuffer())
  } catch {
    return null
  }
}

/** .antilink, .tagall, .adminmenu: untuk owner dan admin grup. */
async function perintahAdmin(sock, pesan, cmd, { args, ekor, dibalas, owner, pengirim }) {
  const jid = pesan.key.remoteJid
  const grup = jid.endsWith('@g.us')
  const balas = (text) => sock.sendMessage(jid, { text }, { quoted: pesan })
  const pemilik = await owner()
  const peserta = grup ? await anggotaGrup(sock, jid) : []
  if (!pemilik && !adalahAdmin(peserta, await pengirim())) return balas('Perintah ini khusus admin grup.')
  if (cmd === 'adminmenu') return balas(tampilan.menuAdmin())
  if (!grup) return balas(`Ketik *${config.prefix}${cmd}* di dalam grup.`)

  if (cmd === 'antilink') {
    const mode = args[0]?.toLowerCase()
    if (mode !== 'on' && mode !== 'off') return balas(tampilan.caraAntilink(antilinkAktif(jid)))
    aturAntilink(jid, mode === 'on')
    if (mode === 'off') return balas('🔕 Anti-link dimatikan di grup ini.')
    return balas(botAdmin(sock, peserta)
      ? '✅ Anti-link menyala. Link grup lain dari anggota akan dihapus.'
      : '✅ Anti-link menyala.\n⚠️ Jadikan bot *admin* dulu, kalau tidak link tidak bisa dihapus.')
  }

  if (!pemilik && !bolehKabari(['tagall', jid], config.jedaTagallDetik)) {
    return balas(`⏳ Tunggu ${config.jedaTagallDetik} detik sebelum tag semua lagi.`)
  }
  const isiPesan = ekor || teksPesan(buka(dibalas))
  const orang = selainBot(sock, peserta)
  return sock.sendMessage(jid, {
    text: tampilan.tagall(isiPesan.slice(0, 1000), orang),
    mentions: orang,
    contextInfo: { mentionedJid: orang },
  })
}

/** .setwelcome / .setleave: di grup untuk grup itu, di chat pribadi untuk semua grup. */
async function aturTampilanSambutan(sock, pesan, jenis, ekor, media) {
  const jid = pesan.key.remoteJid
  const grup = jid.endsWith('@g.us')
  const kunci = grup ? jid : '*'
  const balas = (text) => sock.sendMessage(jid, { text }, { quoted: pesan })

  if (ekor.toLowerCase() === 'reset') {
    return balas(resetIsi(kunci, jenis)
      ? `✅ Pengaturan *${jenis}* ${grup ? 'grup ini' : 'untuk semua grup'} dihapus.`
      : `Belum ada yang diubah ${grup ? 'di grup ini' : 'untuk semua grup'}.`)
  }
  // supaya salah ketik tidak tersimpan sebagai teks sambutan
  if (/^(on|off)$/i.test(ekor)) return balas(`Untuk menyalakan/mematikan, pakai *${config.prefix}${jenis} ${ekor.toLowerCase()}*`)
  if (/^tes$/i.test(ekor)) return kirimSambutan(sock, jid, jenis, [pesan.key.participant || jidBot(sock)])
  const adaMedia = ['gambar', 'video'].includes(media?.jenis)
  if (!ekor && !adaMedia) return balas(tampilan.caraSetSambutan(jenis, isiSambutan(kunci, jenis), grup))
  if (ekor.length > 1000) return balas('Teksnya kepanjangan, maksimal 1000 huruf.')
  if (adaMedia && Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) {
    return balas(`File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.`)
  }
  try {
    await antre(async () => {
      const file = adaMedia ? await unduhMedia(sock, pesan, media) : null
      await aturIsi(kunci, jenis, { teks: ekor, file, tipe: media?.jenis === 'video' ? 'video' : 'image' })
    })
  } catch (err) {
    console.error(`Gagal mengatur ${jenis}:`, err.message)
    await lapor(`set${jenis}`, err)
    return balas('⚠️ Gagal menyimpan. Coba foto atau video lain.')
  }
  await balas(`✅ Pesan *${jenis}* disimpan untuk ${grup ? 'grup ini' : 'semua grup'}. Contohnya:`)
  return kirimSambutan(sock, jid, jenis, [pesan.key.participant || jidBot(sock)])
}

/** Apakah pesan ini mencoba memakai bot (dengan atau tanpa titik)? */
function memakaiBot(teks, cmd, isi, grup) {
  const kata = kataPertama(teks)
  if (PERINTAH.has(cmd) || ['tt', 'ttgif', 'audiosticker', 'saudio'].includes(kata)) return true
  if (['menu', 'ownermenu'].includes(teks.toLowerCase())) return true
  // fitur otomatis: di grup dibiarkan diam, karena orang bisa saja cuma berbagi link
  if (grup) return false
  if (config.otomatisStikerTiktok && !/\s/.test(teks) && cariLinkTiktok(teks)) return true
  return config.otomatisDiPribadi && ['gambar', 'video'].includes(cariMedia(isi)?.jenis)
}

// pemberitahuan blokir diberi jeda supaya bot tidak ikut spam
const dikabari = new Map()
function bolehKabari(ids, detik = config.jedaDetik) {
  const kunci = ids.join('|')
  if (Date.now() - (dikabari.get(kunci) || 0) < detik * 1000) return false
  dikabari.set(kunci, Date.now())
  if (dikabari.size > 5000) dikabari.delete(dikabari.keys().next().value)
  return true
}

async function tangani(sock, pesan) {
  const jid = pesan.key.remoteJid
  // status, siaran, saluran, dan akun resmi WhatsApp tidak pernah ditanggapi
  if (!pesan.message || !jid || jid.endsWith('@broadcast') || jid.endsWith('@newsletter') || jid === '0@s.whatsapp.net') return

  const isi = buka(pesan.message)
  const teks = teksPesan(isi)
  ingatNama(pesan)

  const adaPerintah = teks.startsWith(config.prefix)
  const [perintah = '', ...sisa] = adaPerintah ? teks.slice(config.prefix.length).split(/\s+/) : []
  const cmd = luruskan(perintah.toLowerCase())
  // sisa pesan apa adanya, baris barunya tidak hilang
  const ekor = adaPerintah ? teks.slice(config.prefix.length + perintah.length).trim() : ''
  const balas = (konten) => sock.sendMessage(jid, konten, { quoted: pesan })

  const grup = jid.endsWith('@g.us')
  // identitas pengirim (bukan lawan chat kalau pesannya dari nomor bot sendiri)
  const pengirim = () => identitas(sock, pesan.key.fromMe ? [] : grup
    ? [pesan.key.participant, pesan.key.participantAlt]
    : [jid, pesan.key.remoteJidAlt])
  const owner = async () => pesan.key.fromMe || adalahOwner(await pengirim())
  /**
   * Menjalankan fitur sesuai hak pengirim. kerja() mengembalikan true kalau
   * berhasil; kalau tidak, jatah gratisnya dikembalikan.
   */
  const jalankanFitur = async (fitur, kerja, { otomatis = false, tanpaJeda = false, habis } = {}) => {
    const diam = otomatis && grup
    const beriTahu = (text) => (diam ? null : balas({ text }))
    if (await owner()) {
      const berhasil = await kerja() === true
      if (berhasil) catatPemakaian(fitur)
      return berhasil
    }
    const ids = await pengirim()
    const premium = cekPremium(ids)
    if (!premium && config.khususPremium.includes(fitur)) return beriTahu(tampilan.khususPremium())
    const jeda = cekJeda(ids, tanpaJeda)
    if (jeda.sisa) return jeda.beriTahu && beriTahu(`⏳ Tunggu ${jeda.sisa} detik lagi ya.`)
    let jatah = null // 'harian' atau 'bonus' untuk pengguna gratis
    if (premium) catatNama(ids, pesan.pushName)
    else if (!(jatah = pakaiLimit(ids))) return habis ? habis() : beriTahu(tampilan.limitHabis())

    let berhasil = false
    try {
      berhasil = await kerja() === true
    } finally {
      if (!berhasil && jatah) kembalikanLimit(ids, jatah)
    }
    if (!berhasil) return false
    catatPemakaian(fitur, ids[0])
    await kabariBonus(ids)
    return true
  }

  /** Bonus ajakan diberikan setelah pengguna baru berhasil memakai satu fitur. */
  const kabariBonus = async (ids) => {
    const hasil = cairkanAjakan(ids, diblokir)
    if (!hasil) return
    await balas({ text: tampilan.bonusDiajak(hasil) })
    if (!hasil.pengajak.jid) return
    const masa = hasil.premium ? masaBerlaku(hasil.premium) : ''
    await sock.sendMessage(hasil.pengajak.jid, { text: tampilan.bonusPengajak(hasil, masa) })
      .catch((err) => console.error('Gagal mengabari pengajak:', err.message))
  }

  if (grup && !pesan.key.fromMe && grupAktif(jid) && antispamAktif(jid) && !(await owner())) {
    try {
      await cegahSpam(sock, pesan, isi, await pengirim())
    } catch (err) {
      console.error('Anti spam gagal:', err.message)
      await lapor('anti spam', err)
    }
  }

  // anti-link berlaku untuk semua anggota biasa, termasuk yang diblokir
  if (grup && !pesan.key.fromMe && grupAktif(jid) && antilinkAktif(jid) && !(await owner())) {
    try {
      if (await cegahLink(sock, pesan, await pengirim())) return
    } catch (err) {
      console.error('Anti-link gagal:', err.message)
      await lapor('anti-link', err)
    }
  }

  if (grup && !pesan.key.fromMe && grupAktif(jid) && antikasarAktif(jid) && !(await owner())) {
    try {
      if (await cegahKasar(sock, pesan, teks, await pengirim())) return
    } catch (err) {
      console.error('Anti kata kasar gagal:', err.message)
      await lapor('anti kata kasar', err)
    }
  }

  // owner yang sedang mengobrol sendiri tidak disela jawab otomatis
  if (!adaPerintah) catatKetikanOwner(sock, pesan, isi)

  // grup yang dimatikan diabaikan; pengguna diblokir dan mode perbaikan menutup semua fitur
  if (!(await owner())) {
    if (grup && !grupAktif(jid)) return
    const ids = await pengirim()
    const tolak = diblokir(ids) ? tampilan.diblokir : sedangPerbaikan() ? tampilan.perbaikan : null
    if (tolak) {
      // obrolan biasa tidak dibalas, hanya saat dia mencoba memakai bot
      if (memakaiBot(teks, cmd, isi, grup)) {
        if (bolehKabari(ids)) await balas({ text: tolak() })
        return
      }
      // saat perbaikan, buyer yang bertanya di chat pribadi tetap diberi tahu
      const bertanya = !grup && !diblokir(ids) && !dikecualikan(ids) && (teks || jenisKiriman(isi))
        && otomatisAktif(jid) && !pesanLama(pesan)
      if (bertanya && bolehKabari(['perbaikan', ...ids], 600)) await balas({ text: tolak() })
      return
    }
  }

  if (grup && memakaiBot(teks, cmd, isi, grup) && grupAktif(jid)) catatGrup(jid)

  // penulis pesan, termasuk owner yang mengetik dari nomor bot sendiri
  const penulisPesan = () => (pesan.key.fromMe ? identitas(sock, [sock.user.id, sock.user.lid]) : pengirim())
  if (grup && grupAktif(jid) && !dariBot(pesan.key.id)) {
    // tidak ditunggu, supaya perintah di pesan yang sama tidak tertahan
    urusAfk(sock, pesan, isi, { cmd, pengirim: penulisPesan }).catch(async (err) => {
      console.error('AFK gagal:', err.message)
      await lapor('afk', err)
    })
    // nama produk diketik persis: langsung dikirim detailnya
    if (!adaPerintah && !dariBot(pesan.key.id) && !pesanLama(pesan) && await layaniProduk(sock, pesan, teks)) return
  }

  // stiker borongan: setelah .borong, tiap foto/video orang itu langsung diproses
  const kunciBorong = kunciSuara(pesan)
  /** Satu foto/video borongan. Tiap stiker memakai satu limit seperti biasa. */
  const itemBorong = (media) => tambahBorong(kunciBorong, async () => {
    if (Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) {
      await balas({ text: `File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.` })
      return false
    }
    const gerak = media.jenis === 'video'
    const habis = async () => {
      // diberi tahu sekali saja, walaupun masih banyak foto yang menunggu
      const s = akhiriBorong(kunciBorong)
      if (!s) return false
      await balas({ text: tampilan.limitHabis() })
      s.laporkan('limit').catch((err) => console.error('Laporan borongan gagal:', err.message))
      return false
    }
    return jalankanFitur(gerak ? 'sgif' : 's', async () => {
      try {
        await antre(async () => {
          const file = await unduhMedia(sock, pesan, media)
          await balas({ sticker: await buatStiker(file, { bergerak: gerak, pack: config.namaPack, author: config.author }) })
        })
        return true
      } catch (err) {
        console.error('Gagal stiker borongan:', err.message)
        await lapor('stiker borongan', err)
        await balas({ text: 'Maaf, yang ini gagal dijadikan stiker.' })
        return false
      }
    }, { tanpaJeda: true, habis })
  })

  if (cmd === 'borong') {
    const media = cariMedia(isi)
    const bisa = ['gambar', 'video'].includes(media?.jenis)
    // sesi dibuat sebelum menunggu apa pun, supaya foto lain di album yang sama ikut
    const baru = mulaiBorong(kunciBorong, (alasan, hasil) => balas({ text: tampilan.borongSelesai(alasan, hasil) }))
    const proses = bisa ? itemBorong(media) : null
    if (baru) {
      const bebas = await owner() || cekPremium(await pengirim())
      if (!bebas && !sisaLimit(await pengirim()) && !saldoBonus(await pengirim())) {
        if (akhiriBorong(kunciBorong)) await balas({ text: tampilan.limitHabis() })
      } else {
        await balas({ text: tampilan.borongMulai(!bebas) })
      }
    } else if (!bisa) {
      await balas({ text: `Borongan masih berjalan. Kirim fotonya, atau ketik *${config.prefix}selesai*` })
    }
    return proses
  }
  if (cmd === 'selesai') {
    const s = akhiriBorong(kunciBorong)
    if (!s) return balas({ text: `Tidak ada borongan yang berjalan. Mulai: *${config.prefix}borong*` })
    return s.laporkan('selesai')
  }
  if (!adaPerintah && sedangBorong(kunciBorong)) {
    const media = cariMedia(isi)
    if (['gambar', 'video'].includes(media?.jenis)) return itemBorong(media)
  }

  if (cmd === 'ping' || cmd === 'runtime') {
    const waktu = Number(pesan.messageTimestamp || 0)
    const jeda = waktu ? Math.max(0, Math.round(Date.now() / 1000 - waktu)) : null
    return balas({ text: tampilan.ping(jeda, process.uptime()) })
  }
  if (cmd === 'redeem') {
    if (pesan.key.fromMe) return balas({ text: 'Redeem dipakai oleh pembeli, bukan owner.' })
    const kode = sisa[0]?.toUpperCase()
    if (!kode) return balas({ text: `Contoh: *${config.prefix}redeem KODEKAMU*` })
    const ids = await pengirim()
    const jeda = cekJeda(ids)
    if (jeda.sisa) return jeda.beriTahu && balas({ text: `⏳ Tunggu ${jeda.sisa} detik lagi ya.` })
    if (cekPremium(ids)?.sampai === null) return balas({ text: 'Premium kamu sudah permanen 💎' })
    const hasil = pakaiKode(kode, ids)
    if (hasil.gagal) return balas({ text: `⚠️ ${hasil.gagal}` })
    const data = tambahPremium(
      ids, hasil.hari, grup ? pesan.key.participant : jid, pesan.pushName, { sumber: 'voucher' },
    )
    return balas({ text: tampilan.kotak('PREMIUM AKTIF ✅', [`Masa : ${masaBerlaku(data)}`]) })
  }
  if (cmd === 'trial' || cmd === 'referral') {
    if (await owner()) return balas({ text: `*${config.prefix}${cmd}* untuk pengguna. Owner sudah bebas limit 👑` })
    const ids = await pengirim()
    const jeda = cekJeda(ids)
    if (jeda.sisa) return jeda.beriTahu && balas({ text: `⏳ Tunggu ${jeda.sisa} detik lagi ya.` })
    const tujuan = grup ? pesan.key.participant : jid
    if (cmd === 'trial') {
      const hasil = cobaGratis(ids, tujuan, pesan.pushName)
      return balas({ text: hasil.gagal ? `⚠️ ${hasil.gagal}` : tampilan.trialAktif(masaBerlaku(hasil.data)) })
    }
    const kode = sisa[0]?.toUpperCase()
    if (!kode) return balas({ text: tampilan.referral(kodeSaya(ids, tujuan)) })
    const hasil = pasangAjakan(kode, ids, tujuan, sudahPernahPakai(ids))
    return balas({ text: hasil.gagal ? `⚠️ ${hasil.gagal}` : tampilan.ajakanTerpasang() })
  }
  if (cmd === 'antilink' || cmd === 'tagall' || cmd === 'adminmenu') {
    const dikutip = isi?.extendedTextMessage?.contextInfo?.quotedMessage
    return perintahAdmin(sock, pesan, cmd, { args: sisa, ekor, dibalas: dikutip, owner, pengirim })
  }
  if (cmd === 'setwelcome' || cmd === 'setleave') {
    if (!(await owner())) return balas({ text: 'Perintah ini khusus owner.' })
    const media = cariMedia(isi) || cariMedia(buka(isi?.extendedTextMessage?.contextInfo?.quotedMessage))
    return aturTampilanSambutan(sock, pesan, cmd.slice(3), ekor, media)
  }
  if (cmd === 'bukti') {
    const media = cariMedia(isi) || cariMedia(buka(isi?.extendedTextMessage?.contextInfo?.quotedMessage))
    return kirimBukti(sock, pesan, { ids: await pengirim(), media, paketDiminta: sisa[0], grup })
  }
  if (['pesanan', 'acc', 'tolak', 'omset'].includes(cmd)) {
    if (!(await owner())) return balas({ text: 'Perintah ini khusus owner.' })
    return perintahToko(sock, pesan, cmd, sisa)
  }
  if (['bot', 'ban', 'unban', 'listban', 'maintenance', 'perbaikan', 'restore', 'buatkode', 'listkode', 'hapuskode', 'welcome', 'leave'].includes(cmd)) {
    if (!(await owner())) return balas({ text: 'Perintah ini khusus owner.' })
    return perintahKelola(sock, pesan, cmd, sisa)
  }

  if (PERINTAH_TAMBAHAN.includes(cmd)) {
    const info = isi?.extendedTextMessage?.contextInfo
    // foto di pesan ini atau di pesan yang dibalas; 'besar' kalau melewati batas ukuran
    const ambilFoto = async () => {
      const media = [cariMedia(isi), cariMedia(buka(info?.quotedMessage))].find((m) => m?.jenis === 'gambar')
      if (!media) return null
      if (Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) return 'besar'
      return antre(() => unduhMedia(sock, pesan, media))
    }
    return perintahTambahan(sock, pesan, cmd, {
      args: sisa, ekor, info, teksDibalas: teksPesan(buka(info?.quotedMessage)), owner, pengirim, penulisPesan,
      target: (args) => cariTarget(pesan, args), ambilFoto,
    })
  }

  // menu boleh tanpa titik, asal pesannya hanya kata itu
  if (cmd === 'menu' || cmd === 'help' || teks.toLowerCase() === 'menu') {
    const status = await owner() ? 'owner' : cekPremium(await pengirim()) ? 'premium' : 'gratis'
    const sisaHari = status === 'gratis' ? sisaLimit(await pengirim()) : null
    const bonus = status === 'gratis' ? saldoBonus(await pengirim()) : 0
    const daftar = tampilan.menu({ nama: pesan.pushName, status, sisa: sisaHari, bonus })
    if (existsSync(ANIMASI_MENU)) {
      try {
        return await balas({ video: readFileSync(ANIMASI_MENU), gifPlayback: true, caption: daftar })
      } catch (err) {
        console.error('Animasi menu gagal dikirim:', err.message)
        await lapor('animasi menu', err)
      }
    }
    return balas({ text: daftar })
  }
  if (['panduan', 'fitur', 'bantuan'].includes(cmd)) return balas({ text: tampilan.panduan() })
  if (cmd === 'ownermenu' || cmd === 'owner' || teks.toLowerCase() === 'ownermenu') {
    if (!(await owner())) return balas({ text: 'Perintah ini khusus owner.' })
    return kirimRahasia(sock, pesan, tampilan.menuOwner(sedangPerbaikan()))
  }
  if (cmd === 'saluran') return balas({ text: tampilan.kotak('SALURAN 📢', ['Ikuti saluran kami', 'untuk info terbaru ✨']) })
  if (cmd === 'premium' || cmd === 'qris') {
    const info = tampilan.infoPremium()
    if (existsSync(berkasQris())) {
      try {
        return await balas({ image: readFileSync(berkasQris()), caption: info })
      } catch (err) {
        console.error('QRIS gagal dikirim:', err.message)
        await lapor('kirim QRIS', err)
      }
    }
    return balas({ text: info })
  }
  if (cmd === 'cekprem') {
    if (await owner()) return balas({ text: tampilan.kotak('STATUS KAMU', ['Owner 👑']) })
    const ids = await pengirim()
    const data = cekPremium(ids)
    return balas({
      text: tampilan.kotak('STATUS KAMU', data
        ? ['Premium aktif 💎', masaBerlaku(data)]
        : [
          'Belum premium 🔒',
          `Sisa limit : ${sisaLimit(ids)}/${config.limitGratis}`,
          saldoBonus(ids) > 0 && `Bonus limit : ${saldoBonus(ids)}`,
          `ID : ${ids.join(' / ')}`,
          `Ketik *${config.prefix}premium* untuk beli.`,
        ]),
    })
  }
  if (cmd === 'stats') {
    if (!(await owner())) return balas({ text: 'Perintah ini khusus owner.' })
    return kirimRahasia(sock, pesan, tampilan.statistik(bacaStatistik(), daftarPremium().length))
  }
  if (cmd === 'backup') {
    if (!(await owner())) return balas({ text: 'Perintah ini khusus owner.' })
    // file dikirim ke chat nomor bot sendiri agar data tidak bocor ke chat lain
    const berkas = cadangkan()
    if (config.kirimFileBackup) await kirimBackup(sock, berkas)
    const info = await kirimInfo(sock).then(
      () => 'Info dikirim ke saluran.',
      (err) => `Info gagal dikirim ke saluran: ${err.message}`,
    )
    return balas({ text: `✅ Backup dibuat.\n${info}` })
  }
  if (['addprem', 'delprem', 'listprem'].includes(cmd)) {
    if (!(await owner())) return balas({ text: 'Perintah ini khusus owner.' })
    return perintahOwner(sock, pesan, cmd, sisa)
  }

  // "tt", "audiosticker", dan "saudio" boleh diketik tanpa titik
  const polos = adaPerintah ? cmd : kataPertama(teks)
  if (polos === 'tt') return jalankanFitur('tt', () => tiktok(sock, pesan, teks))
  if (polos === 'ttgif') return jalankanFitur('ttgif', () => stikerTiktok(sock, pesan, teks))
  // otomatis hanya untuk pesan dari orang lain yang isinya cuma link
  if (config.otomatisStikerTiktok && !pesan.key.fromMe && !/\s/.test(teks) && cariLinkTiktok(teks)) {
    return jalankanFitur('ttgif', () => stikerTiktok(sock, pesan, teks), { otomatis: true })
  }

  const fiturMedia = (nama, media) => {
    const jenis = media?.jenis
    const diam = jenis === 'stiker' && !media.info.isAnimated
    const aturan = {
      take: [jenis === 'stiker' && media.info.mimetype !== 'application/was', `Balas stiker dengan *${config.prefix}take Nama|Pembuat*`],
      tomp3: [jenis === 'video' || jenis === 'audio', `Balas video/audio dengan *${config.prefix}tomp3*`],
      scrop: [jenis === 'gambar' || jenis === 'video' || diam, `Kirim/balas foto atau video dengan *${config.prefix}scrop*`],
      sbulat: [jenis === 'gambar' || diam, `Kirim/balas foto dengan *${config.prefix}sbulat*`],
    }
    const [bisa, petunjuk] = aturan[nama]
    if (!bisa) return balas({ text: petunjuk })
    if (Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) {
      return balas({ text: `File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.` })
    }
    const [pack, author] = sisa.join(' ').split('|').map((x) => x.trim())
    const bisaDipotong = jenis === 'video' || jenis === 'audio'
    const { rentang, salah } = bisaDipotong ? ambilRentang(sisa) : {}
    if (salah) return balas({ text: tampilan.caraPotong() })

    return jalankanFitur(nama, async () => {
      try {
        await antre(async () => {
          let file = await unduhMedia(sock, pesan, media)
          if (rentang) file = await potong(file, rentang, { tanpaGambar: jenis === 'audio' })
          if (nama === 'take') {
            return balas({ sticker: tambahInfo(file, pack || pesan.pushName || config.namaPack, author || '') })
          }
          if (nama === 'tomp3') return balas({ audio: await keMp3(file), mimetype: 'audio/mpeg' })
          return balas({
            sticker: await buatStiker(file, {
              bentuk: nama === 'sbulat' ? 'bulat' : 'kotak',
              bergerak: jenis === 'video',
              pack: config.namaPack,
              author: config.author,
            }),
          })
        })
        return true
      } catch (err) {
        console.error(`Gagal ${nama}:`, err.message)
        await lapor(nama, err)
        await balas({
          text: err.message === 'DI_LUAR' ? pesanDiLuar(err)
            : err.message === 'TANPA_SUARA' ? 'File itu tidak ada suaranya.'
            : err.message === 'TERLALU_BESAR' ? 'Hasil stikernya terlalu besar. Coba video yang lebih pendek.'
              : 'Maaf, gagal memproses file itu. Coba lagi ya.',
        })
        return false
      }
    })
  }

  const langsung = cariMedia(isi)
  const dibalas = isi?.extendedTextMessage?.contextInfo?.quotedMessage
  if (polos === 'saudio' || polos === 'audiosticker') {
    // bagian yang diambil, misalnya "0:05 0:15"
    const { rentang, salah } = ambilRentang(teks.split(/\s+/).slice(1))
    if (salah) return balas({ text: tampilan.caraPotong() })
    const media = langsung || cariMedia(buka(dibalas))
    // aturan premium saudio sama dengan audiosticker
    if (polos === 'saudio') {
      return jalankanFitur('audiosticker', () => suaraLangsung(sock, pesan, media, rentang))
    }

    // langkah 2 tidak kena jeda supaya alurnya tidak terputus
    return jalankanFitur(
      'audiosticker',
      () => audioStiker(sock, pesan, media, rentang),
      { tanpaJeda: simpananSuara.has(kunciSuara(pesan)) },
    )
  }

  if (cmd === 'kata' || cmd === 'katagerak') {
    const isiBalasan = buka(dibalas)
    const tulisan = teksKata(ekor || teksPesan(isiBalasan))
    if (!tulisan) return balas({ text: tampilan.caraKata() })
    if (tulisan.length > MAKS_HURUF_KATA || tulisan.split(' ').length > MAKS_JUMLAH_KATA) {
      return balas({ text: `Maksimal ${MAKS_HURUF_KATA} huruf dan ${MAKS_JUMLAH_KATA} kata.` })
    }
    const gerak = cmd === 'katagerak'
    return jalankanFitur(cmd, () => kirimStiker(
      sock, pesan, cmd, () => gambarKata(tulisan, { gerak }), { bergerak: gerak },
    ))
  }

  if (cmd === 'tovideo') {
    const media = langsung || cariMedia(buka(dibalas))
    if (media?.jenis !== 'stiker' || !media.info.isAnimated || media.info.mimetype === 'application/was') {
      return balas({ text: `Balas stiker *bergerak* dengan *${config.prefix}tovideo*\nStiker diam pakai *${config.prefix}toimg*` })
    }
    if (Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) {
      return balas({ text: `File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.` })
    }
    return jalankanFitur('tovideo', async () => {
      try {
        await antre(async () => {
          const file = await unduhMedia(sock, pesan, media)
          await balas({ video: await stikerKeVideo(file), mimetype: 'video/mp4' })
        })
        return true
      } catch (err) {
        console.error('Gagal tovideo:', err.message)
        await lapor('tovideo', err)
        await balas({ text: 'Maaf, stiker itu gagal diubah jadi video.' })
        return false
      }
    })
  }

  if (cmd === 'hd') {
    const media = langsung || cariMedia(buka(dibalas))
    const fotoDiam = media?.jenis === 'gambar'
      || (media?.jenis === 'stiker' && !media.info.isAnimated && media.info.mimetype !== 'application/was')
    if (!fotoDiam) return balas({ text: tampilan.caraHd() })
    if (Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) {
      return balas({ text: `File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.` })
    }
    return jalankanFitur('hd', async () => {
      try {
        await antre(async () => {
          const { gambar, asal, hasil } = await perjelas(await unduhMedia(sock, pesan, media))
          await balas({ image: gambar, caption: tampilan.hasilHd(asal, hasil) })
        })
        return true
      } catch (err) {
        console.error('Gagal hd:', err.message)
        await lapor('hd', err)
        await balas({ text: 'Maaf, foto itu gagal diperjelas. Coba foto lain ya.' })
        return false
      }
    })
  }

  if (cmd === 'ttp') {
    const isiBalasan = buka(dibalas)
    const dikutip = isiBalasan?.conversation || isiBalasan?.extendedTextMessage?.text
    // kata pertama dianggap warna hanya kalau masih ada tulisan lain
    const awal = sisa[0]?.toLowerCase() || ''
    const warna = Object.hasOwn(WARNA, awal) && (sisa.length > 1 || dikutip) ? awal : ''
    const tulisan = bersihkan((warna ? sisa.slice(1) : sisa).join(' ') || dikutip)
    if (!tulisan) return balas({ text: tampilan.caraTtp(Object.keys(WARNA)) })
    if (tulisan.length > 100) return balas({ text: 'Teksnya kepanjangan, maksimal 100 huruf.' })
    return jalankanFitur('ttp', () => kirimStiker(sock, pesan, 'ttp', () => gambarTeks(tulisan, warna || 'putih')))
  }

  if (cmd === 'qc') {
    // teks yang diketik selalu memakai nama pengetiknya; nama orang lain hanya
    // dipakai untuk pesan asli miliknya yang dibalas
    const konteks = isi?.extendedTextMessage?.contextInfo
    const tulisan = teksQc(ekor || teksPesan(buka(dibalas)))
    if (!tulisan) return balas({ text: tampilan.caraQc() })
    if (tulisan.length > MAKS_HURUF) return balas({ text: `Teksnya kepanjangan, maksimal ${MAKS_HURUF} huruf.` })
    const sendiri = pesan.key.fromMe ? jidBot(sock) : grup ? pesan.key.participant : jid
    const penulis = ekor ? sendiri : konteks?.participant || sendiri
    const punyaBot = [sock.user.id, sock.user.lid].filter(Boolean).map(nomorSaja).includes(nomorSaja(penulis))
    const nama = punyaBot ? sock.user.name || 'lenzzt'
      : penulis === sendiri ? pesan.pushName : namaDikenal.get(nomorSaja(penulis))
    return jalankanFitur('qc', () => kirimStiker(sock, pesan, 'qc', async () =>
      gambarQc({ nama, teks: tulisan, foto: await fotoProfil(sock, penulis) })))
  }

  if (cmd === 'smeme' || cmd === 'nobg') {
    const media = langsung || cariMedia(buka(dibalas))
    const stiker = media?.jenis === 'stiker'
    const diam = media?.jenis === 'gambar' || (stiker && !media.info.isAnimated)
    // meme juga bisa untuk video, GIF, dan stiker bergerak
    const gerak = cmd === 'smeme' && (media?.jenis === 'video'
      || (stiker && media.info.isAnimated && media.info.mimetype !== 'application/was'))
    const [atas = '', bawah = ''] = sisa.join(' ').split('|').map(bersihkan)
    if (!(diam || gerak) || (cmd === 'smeme' && !atas && !bawah)) {
      return balas({ text: cmd === 'smeme'
        ? `Kirim/balas foto, video, atau stiker dengan *${config.prefix}smeme atas|bawah*`
        : `Kirim/balas foto berlatar polos dengan *${config.prefix}nobg*` })
    }
    if (atas.length > 60 || bawah.length > 60) return balas({ text: 'Teksnya kepanjangan, maksimal 60 huruf per bagian.' })
    if (Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) {
      return balas({ text: `File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.` })
    }
    const opsi = gerak
      ? { bergerak: true, bentuk: stiker ? '' : 'kotak', lapisan: (dir) => filterMeme(dir, atas, bawah) }
      : {}
    return jalankanFitur(cmd, () => kirimStiker(sock, pesan, cmd, async () => {
      const file = await unduhMedia(sock, pesan, media)
      if (gerak) return stiker ? animasiKeVideo(file) : file
      return cmd === 'smeme' ? gambarMeme(file, atas, bawah) : hapusLatar(file)
    }, opsi))
  }

  if (['take', 'tomp3', 'scrop', 'sbulat'].includes(cmd)) {
    return fiturMedia(cmd, langsung || cariMedia(buka(dibalas)))
  }

  const otomatis =
    config.otomatisDiPribadi && !adaPerintah && !pesan.key.fromMe && !jid.endsWith('@g.us') &&
    ['gambar', 'video'].includes(langsung?.jenis)
  const mauGif = ['sgif', 'stikergif', 'gif'].includes(cmd)
  const mauStiker = ['s', 'stiker', 'sticker'].includes(cmd) || mauGif || otomatis
  const mauGambar = cmd === 'toimg'
  if (!mauStiker && !mauGambar) {
    const jawabOtomatis = async (tulisan) => layaniPertanyaan(sock, pesan, tulisan, {
      ids: await pengirim(), owner: await owner(), jenis: jenisKiriman(isi),
    })
    // obrolan biasa (termasuk "..."): diurus jawab otomatis
    if (!adaPerintah || !/^[a-z]/.test(cmd)) {
      if (pesan.key.fromMe || (!teks && (grup || !jenisKiriman(isi)))) return
      return jawabOtomatis(teks)
    }
    if (PERINTAH.has(cmd)) return
    const mirip = config.saranSalahKetik ? sarankan(cmd, await owner()) : null
    if (mirip) {
      if (bolehKabari(['saran', ...await pengirim()])) await balas({ text: tampilan.saranPerintah(mirip) })
      return
    }
    // titik di depan kalimat biasa, misalnya ".min mau nanya"
    if (!grup && !pesan.key.fromMe) return jawabOtomatis(teks.slice(config.prefix.length).trim())
    return
  }

  const dikutip = buka(isi?.extendedTextMessage?.contextInfo?.quotedMessage)
  const media = langsung || cariMedia(dikutip)

  if (mauGif && media?.jenis !== 'video') {
    return balas({ text: `Kirim atau balas GIF/video dengan *${config.prefix}sgif*` })
  }
  if (mauStiker && !['gambar', 'video'].includes(media?.jenis)) {
    return balas({ text: `Kirim atau balas foto/video/GIF dengan *${config.prefix}s*` })
  }
  if (mauGambar && media?.jenis !== 'stiker') {
    return balas({ text: `Balas sebuah stiker dengan *${config.prefix}toimg*` })
  }
  if (mauGambar && media.info.isAnimated) {
    return balas({ text: `Stiker bergerak diubah jadi video pakai *${config.prefix}tovideo*` })
  }
  if (Number(media.info.fileLength || 0) > config.maksUkuranFileMB * 1024 * 1024) {
    return balas({ text: `File terlalu besar, maksimal ${config.maksUkuranFileMB} MB.` })
  }

  // video boleh diambil sebagian: ".sgif 0:05 0:15 Nama|Pembuat"
  const argumen = otomatis ? [] : sisa
  const potongan = mauStiker && media.jenis === 'video' ? ambilRentang(argumen) : { sisa: argumen }
  if (potongan.salah) return balas({ text: tampilan.caraPotong() })

  return jalankanFitur(mauGambar ? 'toimg' : mauGif ? 'sgif' : 's', async () => {
    try {
      await antre(async () => {
        let file = await unduhMedia(sock, pesan, media)
        if (mauGambar) return balas({ image: await stikerKeGambar(file) })
        if (potongan.rentang) file = await potong(file, potongan.rentang)

        const [pack, author] = potongan.sisa.join(' ').split('|').map((x) => x.trim())
        const stiker = await buatStiker(file, {
          bergerak: media.jenis === 'video',
          pack: pack || config.namaPack,
          author: author || config.author,
        })
        return balas({ sticker: stiker })
      })
      return true
    } catch (err) {
      console.error('Gagal memproses:', err.message)
      await lapor('stiker', err)
      await balas({
        text: err.message === 'DI_LUAR' ? pesanDiLuar(err)
          : err.message === 'TERLALU_BESAR' ? 'Hasil stikernya terlalu besar. Coba video yang lebih pendek.'
            : 'Maaf, gagal memproses file itu. Coba lagi ya.',
      })
      return false
    }
  }, { otomatis })
}

/** Membuat gambar atau video (ttp, qc, meme, nobg) lalu mengirimnya sebagai stiker. */
async function kirimStiker(sock, pesan, fitur, buatGambar, opsi = {}) {
  const kirim = (konten) => sock.sendMessage(pesan.key.remoteJid, konten, { quoted: pesan })
  try {
    await antre(async () => {
      const stiker = await buatStiker(await buatGambar(), { ...opsi, pack: config.namaPack, author: config.author })
      await kirim({ sticker: stiker })
    })
    return true
  } catch (err) {
    console.error('Gagal membuat stiker:', err.message)
    await lapor(fitur, err)
    await kirim({
      text: err.message === 'LATAR_RUMIT'
        ? 'Latarnya tidak polos. Pakai foto dengan latar satu warna ya.'
        : err.message === 'TERLALU_BESAR' ? 'Hasil stikernya terlalu besar. Coba video yang lebih pendek.'
          : 'Maaf, stikernya gagal dibuat. Coba lagi ya.',
    })
    return false
  }
}

let sockAktif = null

async function mulai() {
  const { state, saveCreds } = await useMultiFileAuthState('sesi')
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    browser: Browsers.ubuntu('Chrome'),
    markOnlineOnConnect: false,
  })
  pasangSaluran(sock)
  pasangPencatat(sock)
  let sudahMintaKode = false

  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('group-participants.update', (perubahan) => {
    sambut(sock, perubahan).catch((err) => {
      console.error('Welcome/leave gagal:', err.message)
      lapor('welcome/leave', err)
    })
  })

  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      if (!NOMOR) {
        console.log('Scan QR ini lewat WhatsApp > Perangkat tertaut:')
        qrcode.generate(qr, { small: true })
      } else if (!sudahMintaKode) {
        sudahMintaKode = true
        try {
          console.log('Kode pairing:', await sock.requestPairingCode(NOMOR))
          console.log('Di HP: WhatsApp > Perangkat tertaut > Tautkan perangkat > Tautkan dengan nomor telepon.')
        } catch (err) {
          sudahMintaKode = false
          console.error('Gagal meminta kode:', err.message)
        }
      }
    }
    if (connection === 'open') {
      console.log('✅ lenzzt Bot aktif!')
      sockAktif = sock
      await siapkanSaluran(sock)
    }
    if (connection === 'close') {
      sockAktif = null
      if (lastDisconnect?.error?.output?.statusCode === DisconnectReason.loggedOut) {
        if (PANEL) {
          tandaiKeluar()
          console.log('Sesi keluar atau kode pairing kedaluwarsa. Klik Restart untuk login ulang.')
        } else {
          console.log('Sesi keluar. Hapus folder "sesi", lalu jalankan lagi.')
        }
      } else {
        console.log('Koneksi terputus, menyambung ulang...')
        setTimeout(jalankan, 3000)
      }
    }
  })

  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (type !== 'notify') return
    for (const pesan of messages) {
      tangani(sock, pesan).catch((err) => {
        console.error('Error:', err.message)
        lapor('pesan masuk', err)
      })
    }
  })
}

function jalankan() {
  mulai().catch((err) => {
    console.error('Gagal memulai:', err.message)
    setTimeout(jalankan, 5000)
  })
}



pasangLapor(() => sockAktif)
jadwalkanBackup(() => sockAktif)
jadwalkanPengingat(() => sockAktif)
jadwalkanGrup(() => sockAktif)
jadwalkanTugasOwner(() => sockAktif)
jadwalkanKesehatan(() => sockAktif)

async function nyalakan() {
  if (PANEL) {
    // tidak perlu ditunggu sebelum bot menyambung
    cekFfmpeg().catch((err) => console.error('Cek ffmpeg gagal:', err.message))
    NOMOR = await siapkanLogin({ nomorEnv: NOMOR })
  }
  jalankan()
}

nyalakan().catch((err) => {
  console.error('Gagal menyiapkan panel:', err.message)
  jalankan()
})

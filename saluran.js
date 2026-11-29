// Menampilkan saluran secara otomatis di balasan bot.
import config from './config.js'
import { kakiSaluran } from './tampilan.js'

let idSaluran = config.idSaluran
let namaSaluran = config.namaSaluran

/** Dipanggil setelah link atau nama saluran diganti lewat .set */
export async function gantiSaluran(sock) {
  idSaluran = ''
  namaSaluran = config.namaSaluran
  await siapkanSaluran(sock)
}

/** Mengambil ID saluran dari link undangan (sekali saja). */
export async function siapkanSaluran(sock) {
  if (idSaluran || !config.saluran) return
  try {
    const kode = config.saluran.split('/channel/')[1]?.split(/[/?]/)[0]
    const info = await sock.newsletterMetadata('invite', kode)
    if (!info?.id) throw new Error('ID tidak ditemukan')
    idSaluran = info.id
    namaSaluran = info.name || info.thread_metadata?.name?.text || namaSaluran
    console.log('📢 Label saluran aktif:', namaSaluran)
  } catch (err) {
    console.log('Label saluran tidak tersedia, hanya link yang ditampilkan:', err.message)
  }
}

function hiasi(konten) {
  // reaksi dan file backup tidak diberi apa-apa
  const kunci = ['text', 'image', 'video', 'audio', 'sticker'].find((k) => konten[k])
  if (!kunci || !config.saluran) return konten
  const hasil = { ...konten }

  const bagian = kunci === 'text' ? 'text' : ['image', 'video'].includes(kunci) ? 'caption' : null
  if (bagian && !hasil[bagian]?.includes(config.saluran)) {
    hasil[bagian] = [hasil[bagian], kakiSaluran()].filter(Boolean).join('\n\n')
  }
  if (idSaluran) {
    hasil.contextInfo = {
      ...hasil.contextInfo,
      isForwarded: true,
      forwardingScore: 1,
      forwardedNewsletterMessageInfo: {
        newsletterJid: idSaluran,
        newsletterName: namaSaluran,
        serverMessageId: 1,
      },
    }
  }
  return hasil
}

/** Memposting teks ke saluran. Nomor bot harus admin/pemilik saluran. */
export async function postingKeSaluran(sock, text) {
  try {
    await siapkanSaluran(sock)
    if (!idSaluran) throw new Error('ID saluran belum didapat')
    await sock.sendMessage(idSaluran, { text })
    terakhirKirim = { waktu: Date.now(), berhasil: true }
  } catch (err) {
    terakhirKirim = { waktu: Date.now(), berhasil: false }
    throw err
  }
}

let terakhirKirim = null
/** Hasil kiriman ke saluran terakhir sejak bot menyala, null kalau belum ada. */
export const kirimSaluranTerakhir = () => terakhirKirim
export const saluranSiap = () => Boolean(idSaluran)

export function pasangSaluran(sock) {
  const asli = sock.sendMessage.bind(sock)
  // postingan ke saluran sendiri tidak perlu dihiasi
  sock.sendMessage = (jid, konten, opsi) =>
    asli(jid, jid.endsWith('@newsletter') ? konten : hiasi(konten), opsi)
}

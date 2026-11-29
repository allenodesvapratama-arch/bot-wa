// Anti spam grup: anggota yang mengirim pesan beruntun diberi peringatan.
import config from './config.js'
import { adalahAdmin, anggotaGrup, orangIni } from './grup.js'
import { beriPeringatan } from './peringatan.js'
import { baca, tulis } from './simpan.js'

export const DETIK_SPAM = 10
const JEDA_TEGUR = 30_000

// mati secara bawaan di setiap grup
export const antispamAktif = (jid) => baca('antispam.json', []).includes(jid)
export function aturAntispam(jid, aktif) {
  const lain = baca('antispam.json', []).filter((g) => g !== jid)
  tulis('antispam.json', aktif ? [...lain, jid] : lain)
}

// yang dihitung hanya kiriman yang terlihat; reaksi, edit, dan hapus tidak
const JENIS = [
  'conversation', 'extendedTextMessage', 'imageMessage', 'videoMessage', 'stickerMessage', 'audioMessage',
  'documentMessage', 'contactMessage', 'locationMessage', 'ptvMessage',
]
const riwayat = new Map()
const ditegur = new Map()

/** true kalau pesan ini membuat pengirimnya melewati batas. */
function lewatBatas(kunci, waktu) {
  const lalu = [...(riwayat.get(kunci) || []), waktu].filter((t) => Math.abs(waktu - t) < DETIK_SPAM * 1000)
  riwayat.set(kunci, lalu)
  if (riwayat.size > 3000) riwayat.delete(riwayat.keys().next().value)
  if (lalu.length < config.batasSpam) return false
  riwayat.delete(kunci)
  return true
}

export async function cegahSpam(sock, pesan, isi, ids) {
  const jid = pesan.key.remoteJid
  if (!isi || !JENIS.some((j) => isi[j])) return
  // foto atau video yang dikirim sekaligus sebagai album tidak dihitung
  if (pesan.message?.messageContextInfo?.messageAssociation) return
  // memakai waktu kirim, supaya pesan yang menumpuk saat bot mati tidak dikira spam
  const kirim = Number(pesan.messageTimestamp || 0) * 1000
  const waktu = kirim || Date.now()
  if (Date.now() - waktu > 60_000) return
  const kunci = `${jid}|${pesan.key.participant}`
  if (!lewatBatas(kunci, waktu)) return
  if (Date.now() - (ditegur.get(kunci) || 0) < JEDA_TEGUR) return

  const peserta = await anggotaGrup(sock, jid)
  if (adalahAdmin(peserta, ids)) return
  const anggota = peserta.find((x) => orangIni(x, ids))
  if (!anggota) return
  ditegur.set(kunci, Date.now())
  const hasil = await beriPeringatan(sock, jid, peserta, anggota, ids, 'Kirim pesan beruntun (spam)')
  await sock.sendMessage(jid, { text: hasil.text, mentions: [anggota.id], contextInfo: { mentionedJid: [anggota.id] } })
}

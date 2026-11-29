// Alat untuk admin grup: hapus link grup lain dan tag semua anggota.
import { baca, tulis } from './simpan.js'

const nomor = (jid) => String(jid).split('@')[0].split(':')[0]
const nomorBot = (sock) => [sock.user.id, sock.user.lid].filter(Boolean).map(nomor)
// satu anggota bisa tercatat dengan LID dan nomor HP sekaligus
export const orangIni = (p, ids) => [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean).some((j) => ids.includes(nomor(j)))

export const anggotaGrup = async (sock, jid) => (await sock.groupMetadata(jid)).participants || []
export const adalahAdmin = (peserta, ids) => peserta.some((p) => p.admin && orangIni(p, ids))
export const botAdmin = (sock, peserta) => adalahAdmin(peserta, nomorBot(sock))
export const selainBot = (sock, peserta) => peserta.filter((p) => !orangIni(p, nomorBot(sock))).map((p) => p.id)

// ---------- anti-link ----------
// mati secara bawaan karena menghapus pesan orang
export const antilinkAktif = (jid) => baca('antilink.json', []).includes(jid)
export function aturAntilink(jid, aktif) {
  const lain = baca('antilink.json', []).filter((g) => g !== jid)
  tulis('antilink.json', aktif ? [...lain, jid] : lain)
}

const UNDANGAN = /(?:chat\.whatsapp\.com\/(?:invite\/)?|whatsapp\.com\/invite\/)([A-Za-z0-9_-]{10,})/gi

// khusus pemeriksaan link, pesan sekali lihat ikut dibuka
const bongkar = (m) => {
  const dalam = m?.viewOnceMessage || m?.viewOnceMessageV2 || m?.ephemeralMessage || m?.documentWithCaptionMessage
  return dalam ? bongkar(dalam.message) : m
}

/** Kode undangan grup lain yang ada di pesan. */
export function cariUndangan(pesan, grup) {
  const isi = bongkar(pesan)
  if (!isi) return []
  const teks = [
    isi.conversation, isi.extendedTextMessage?.text, isi.imageMessage?.caption,
    isi.videoMessage?.caption, isi.documentMessage?.caption,
  ].filter(Boolean).join(' ')
  const kode = [...teks.matchAll(UNDANGAN)].map((c) => c[1])
  // kartu undangan bawaan WhatsApp
  const kartu = isi.groupInviteMessage
  if (kartu && kartu.groupJid !== grup) kode.push(kartu.inviteCode || 'kartu')
  return kode
}

const diperingatkan = new Map()

/**
 * Menghapus pesan berisi undangan grup lain dari anggota biasa.
 * Mengembalikan true kalau pesannya dihapus.
 */
export async function cegahLink(sock, pesan, ids) {
  const jid = pesan.key.remoteJid
  const kode = cariUndangan(pesan.message, jid)
  if (!kode.length) return false
  const peserta = await anggotaGrup(sock, jid)
  if (adalahAdmin(peserta, ids) || !botAdmin(sock, peserta)) return false
  // link grup ini sendiri boleh dibagikan
  const sendiri = await sock.groupInviteCode(jid).catch(() => null)
  if (kode.every((k) => k === sendiri)) return false

  await sock.sendMessage(jid, { delete: pesan.key })
  // peringatan diberi jeda supaya bot tidak ikut spam
  if (Date.now() - (diperingatkan.get(jid) || 0) > 10_000) {
    diperingatkan.set(jid, Date.now())
    const siapa = pesan.key.participant
    await sock.sendMessage(jid, {
      text: `🚫 ${siapa ? `@${nomor(siapa)} ` : ''}dilarang kirim link grup lain di sini.`,
      mentions: siapa ? [siapa] : [],
    })
  }
  return true
}

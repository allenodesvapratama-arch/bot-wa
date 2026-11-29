// Mode AFK per grup: kalau orang yang AFK di-tag atau pesannya dibalas, bot
// memberi tahu. AFK selesai begitu orangnya mengirim pesan lagi di grup itu.
import { dariBot, pesanLama } from './cs.js'
import { identitas } from './premium.js'
import { baca, tulis } from './simpan.js'
import * as tampilan from './tampilan.js'

const BERKAS = 'afk.json'
const semua = () => baca(BERKAS, [])
const orangSama = (d, ids) => d.ids.some((i) => ids.includes(i))

export const rapikanAlasan = (teks) => String(teks || '')
  .replace(/(?:https?:\/\/|chat\.whatsapp\.com\/|wa\.me\/)\S+/gi, '[link]')
  .replace(/[*_~`]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 100)

export function pasangAfk(grup, ids, nama, alasan) {
  const lain = semua().filter((d) => d.grup !== grup || !orangSama(d, ids))
  const baru = { grup, ids, nama, alasan: rapikanAlasan(alasan), sejak: Date.now() }
  tulis(BERKAS, [...lain, baru].slice(-1000))
  return baru
}

// hanya isi pesan sungguhan; reaksi dan hapus pesan tidak dihitung "kembali"
const ISI = [
  'conversation', 'extendedTextMessage', 'imageMessage', 'videoMessage', 'stickerMessage', 'audioMessage',
  'documentMessage', 'contactMessage', 'contactsArrayMessage', 'locationMessage', 'liveLocationMessage',
  'ptvMessage', 'pollCreationMessage', 'pollCreationMessageV3',
]

const dikabari = new Map()

/** pengirim() harus mengembalikan identitas penulis pesan, termasuk owner. */
export async function urusAfk(sock, pesan, isi, { cmd, pengirim }) {
  const jid = pesan.key.remoteJid
  if (!semua().some((d) => d.grup === jid) || !ISI.some((k) => isi?.[k])) return
  const ids = await pengirim()
  const diGrup = semua().filter((d) => d.grup === jid)
  const saya = diGrup.find((d) => orangSama(d, ids))
  const baris = []

  const waktu = Number(pesan.messageTimestamp || 0) * 1000
  // pesan lama yang baru masuk tidak membatalkan AFK
  if (saya && cmd !== 'afk' && (!waktu || waktu >= saya.sejak - 5000)) {
    tulis(BERKAS, semua().filter((d) => d.grup !== jid || !orangSama(d, ids)))
    baris.push(tampilan.afkKembali(saya))
  }

  const konteks = Object.values(isi).find((v) => v?.contextInfo)?.contextInfo
  // membalas kiriman bot (misalnya stiker) bukan berarti memanggil owner
  const dibalas = konteks?.stanzaId && dariBot(konteks.stanzaId) ? null : konteks?.participant
  const dituju = [...(konteks?.mentionedJid || []), dibalas].filter(Boolean).slice(0, 20)
  const dipanggil = new Set()
  if (!pesanLama(pesan)) {
    for (const tujuan of dituju) {
      const idTujuan = await identitas(sock, [tujuan])
      const d = diGrup.find((x) => x !== saya && orangSama(x, idTujuan))
      if (!d || dipanggil.has(d) || dipanggil.size >= 5) continue
      // diberi jeda supaya bot tidak ikut spam
      const kunci = `${jid}|${d.ids[0]}|${d.sejak}`
      if (Date.now() - (dikabari.get(kunci) || 0) < 60_000) continue
      dikabari.set(kunci, Date.now())
      if (dikabari.size > 2000) dikabari.delete(dikabari.keys().next().value)
      dipanggil.add(d)
      baris.push(tampilan.afkDipanggil(d))
    }
  }
  if (baris.length) await sock.sendMessage(jid, { text: baris.join('\n\n') }, { quoted: pesan })
}

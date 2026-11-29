// Memberi tahu owner kalau ada fitur yang gagal.
import config from './config.js'
import * as tampilan from './tampilan.js'

// kegagalan wajar akibat file pengguna, bukan kerusakan bot
const BIASA = ['TERLALU_BESAR', 'TANPA_SUARA', 'LATAR_RUMIT', 'DI_LUAR']
const terakhir = new Map()
const catatan = [] // error terakhir, untuk .cekbot
export const daftarError = () => [...catatan]
let ambilSock = () => null

export const pasangLapor = (ambil) => { ambilSock = ambil }

/** Nomor di `owner` pada config.js; kalau kosong, chat nomor bot sendiri. */
export function tujuanOwner(sock) {
  const nomor = config.owner.map((n) => String(n).replace(/\D/g, '')).filter(Boolean)
  return (nomor.length ? nomor : [sock.user.id.split('@')[0].split(':')[0]])
    .map((n) => `${n}@s.whatsapp.net`)
}

/** Tiap fitur paling sering dilaporkan sekali per jedaMenit. Tidak pernah melempar error. */
export async function lapor(fitur, err, jedaMenit = 60) {
  try {
    const sebab = String(err?.message || err)
    const sock = ambilSock()
    if (BIASA.includes(sebab)) return
    catatan.unshift({ waktu: Date.now(), fitur, sebab: sebab.slice(0, 80) })
    catatan.length = Math.min(catatan.length, 5)
    if (!sock) return
    const lalu = terakhir.get(fitur)
    if (lalu && Date.now() - lalu.waktu < jedaMenit * 60_000) {
      lalu.ditahan++
      return
    }
    terakhir.set(fitur, { waktu: Date.now(), ditahan: 0 })
    const text = tampilan.laporanError(fitur, sebab.slice(0, 200), lalu?.ditahan || 0)
    for (const jid of tujuanOwner(sock)) await sock.sendMessage(jid, { text })
  } catch (gagal) {
    console.error('Gagal melapor ke owner:', gagal.message)
  }
}

// Mengingatkan pembeli menjelang premium habis.
import { daftarPremium, masaBerlaku, tandaiDiingatkan } from './premium.js'
import { lapor } from './lapor.js'
import * as tampilan from './tampilan.js'

const JAM = 60 * 60 * 1000

// paket 1 hari diingatkan 3 jam sebelumnya, paket lain 1 hari sebelumnya
export function perluDiingatkan(d, sekarang = Date.now()) {
  if (d.sampai === null || d.diingatkan === d.sampai) return false
  const batas = d.sampai - d.diperbarui <= 26 * JAM ? 3 * JAM : 24 * JAM
  return d.sampai > sekarang && d.sampai - sekarang <= batas
}

export function jadwalkanPengingat(ambilSock, jeda = 60_000) {
  let sibuk = false
  return setInterval(async () => {
    const sock = ambilSock()
    if (!sock || sibuk) return
    sibuk = true
    try {
      // satu orang per putaran supaya tidak terkesan mengirim massal
      const d = daftarPremium().find((x) => perluDiingatkan(x))
      if (!d) return
      const jid = d.jid || (d.ids[0].startsWith('62') ? `${d.ids[0]}@s.whatsapp.net` : null)
      if (jid) await sock.sendMessage(jid, { text: tampilan.pengingat(masaBerlaku(d)) })
      tandaiDiingatkan(d.ids, d.sampai)
    } catch (err) {
      console.error('Pengingat gagal:', err.message)
      await lapor('pengingat', err)
    } finally {
      sibuk = false
    }
  }, jeda)
}

// Peringatan anggota (.warn) dan anti kata kasar.
import config from './config.js'
import { adalahAdmin, anggotaGrup, botAdmin } from './grup.js'
import { baca, tulis } from './simpan.js'
import * as tampilan from './tampilan.js'

const cocok = (a, b) => a.some((id) => b.includes(id))
const nomor = (jid) => String(jid).split('@')[0].split(':')[0]

// ---------- peringatan, dicatat per grup ----------
const semua = () => baca('peringatan.json', {})
export const daftarPeringatan = (grup) => semua()[grup] || []

function aturOrang(grup, ids, jumlah) {
  const isi = semua()
  const lama = (isi[grup] || []).filter((d) => cocok(d.ids, ids))
  const lain = (isi[grup] || []).filter((d) => !lama.includes(d))
  const n = Math.max(0, jumlah(lama.reduce((t, d) => Math.max(t, d.n), 0)))
  isi[grup] = n ? [...lain, { ids: [...new Set([...ids, ...lama.flatMap((d) => d.ids)])], n }] : lain
  if (!isi[grup].length) delete isi[grup]
  tulis('peringatan.json', isi)
  return n
}

/** Menambah satu peringatan. Mengembalikan jumlahnya sekarang. */
/** Jumlah peringatan seseorang di tiap grup. */
export const daftarPeringatanOrang = (ids) => Object.values(semua())
  .flatMap((g) => g.filter((d) => cocok(d.ids, ids)).map((d) => d.n)).filter(Boolean)
export const tambahPeringatan = (grup, ids) => aturOrang(grup, ids, (n) => n + 1)
export const kurangiPeringatan = (grup, ids) => aturOrang(grup, ids, (n) => n - 1)
export const hapusPeringatan = (grup, ids) => aturOrang(grup, ids, () => 0)
export const jumlahPeringatan = (grup, ids) => daftarPeringatan(grup).find((d) => cocok(d.ids, ids))?.n || 0

/**
 * Menambah peringatan untuk anggota biasa; yang sudah mencapai batas
 * dikeluarkan (bot harus admin). Mengembalikan tulisan untuk dikirim.
 */
export async function beriPeringatan(sock, grup, peserta, anggota, ids, alasan = '') {
  const n = tambahPeringatan(grup, ids)
  const siapa = nomor(anggota.id)
  if (n < config.maksPeringatan) return { n, text: tampilan.warn(siapa, n, config.maksPeringatan, alasan) }
  const akibat = (teks) => ({ n, text: tampilan.warnPenuh(siapa, n, teks) })
  if (!botAdmin(sock, peserta)) return akibat('Bot belum admin, jadi belum bisa mengeluarkan.')
  const hasil = await sock.groupParticipantsUpdate(grup, [anggota.id], 'remove').catch((err) => {
    console.error('Gagal mengeluarkan anggota:', err.message)
    return null
  })
  if (!hasil || hasil.some((h) => h.status && String(h.status) !== '200')) {
    return akibat('Gagal mengeluarkan. Keluarkan manual ya.')
  }
  hapusPeringatan(grup, ids)
  return akibat('Dikeluarkan dari grup.')
}

// ---------- anti kata kasar ----------
// mati secara bawaan di setiap grup; daftar katanya diisi owner
export const antikasarAktif = (jid) => baca('antikasar.json', []).includes(jid)
export function aturAntikasar(jid, aktif) {
  const lain = baca('antikasar.json', []).filter((g) => g !== jid)
  tulis('antikasar.json', aktif ? [...lain, jid] : lain)
}

const GANTI = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' }

/** Memecah teks jadi kata: huruf kecil, tanpa aksen dan karakter tersembunyi. */
const pecah = (teks) => String(teks || '')
  .normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase()
  .split(/[^\p{L}\p{N}@$]+/u)
  .map((k) => k.replace(/^@+|@+$/g, ''))
  .filter(Boolean)

// angka pengganti huruf: "4njing" -> "anjing" (angka biasa dibiarkan)
const baku = (k) => (/\p{L}/u.test(k) ? k.replace(/[013457@$]/g, (h) => GANTI[h]) : k)
const padat = (k) => k.replace(/(.)\1+/gu, '$1')
// huruf yang dipanjangkan ("anjiiing") baru dipadatkan, supaya kata biasa tidak ikut kena
const sama = (kata, dicari) => kata === dicari || baku(kata) === dicari
  || (/(.)\1\1/u.test(kata) && padat(baku(kata)) === padat(dicari))

export const daftarKasar = () => baca('kata-kasar.json', [])
const MAKS_KATA = 500

/** Menyimpan kata atau frasa baru. Mengembalikan yang benar-benar ditambahkan. */
export function tambahKasar(isian) {
  const lama = daftarKasar()
  const baru = [...new Set(isian.map((x) => pecah(x).join(' ')))]
    .filter((x) => x.length >= 2 && x.length <= 40 && !lama.includes(x))
    .slice(0, MAKS_KATA - lama.length)
  if (baru.length) tulis('kata-kasar.json', [...lama, ...baru])
  return baru
}

export function hapusKasar(isian) {
  const buang = isian.map((x) => pecah(x).join(' '))
  const lama = daftarKasar()
  const sisa = lama.filter((x) => !buang.includes(x))
  tulis('kata-kasar.json', sisa)
  return lama.length - sisa.length
}

/** true kalau teks memuat salah satu kata terlarang sebagai kata utuh. */
export function adaKataKasar(teks, daftar = daftarKasar()) {
  if (!daftar.length) return false
  const kata = pecah(teks)
  return daftar.some((terlarang) => {
    const bagian = terlarang.split(' ')
    return kata.some((_, i) => bagian.every((b, k) => kata[i + k] !== undefined && sama(kata[i + k], b)))
  })
}

const ditegur = new Map()

/**
 * Menghapus pesan berisi kata kasar dari anggota biasa (bot harus admin).
 * Mengembalikan true kalau pesannya dihapus.
 */
export async function cegahKasar(sock, pesan, teks, ids) {
  const jid = pesan.key.remoteJid
  if (!adaKataKasar(teks)) return false
  const peserta = await anggotaGrup(sock, jid)
  if (adalahAdmin(peserta, ids) || !botAdmin(sock, peserta)) return false
  await sock.sendMessage(jid, { delete: pesan.key })
  // teguran diberi jeda supaya bot tidak ikut spam
  if (Date.now() - (ditegur.get(jid) || 0) > 10_000) {
    ditegur.set(jid, Date.now())
    const siapa = pesan.key.participant
    await sock.sendMessage(jid, {
      text: `🙊 ${siapa ? `@${nomor(siapa)} ` : ''}tolong jaga kata-kata di sini.`,
      mentions: siapa ? [siapa] : [],
    })
  }
  return true
}

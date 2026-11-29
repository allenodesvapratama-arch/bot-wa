// Pesan otomatis saat anggota masuk (welcome) atau keluar (leave) grup.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import config from './config.js'
import { baca, tulis } from './simpan.js'
import { diFolderSementara, ffmpeg } from './sticker.js'
import { grupAktif, sambutanAktif, sedangPerbaikan } from './kelola.js'
import * as tampilan from './tampilan.js'

// tampilan bawaan; bisa diganti dari chat dengan .setwelcome / .setleave
const MEDIA = {
  welcome: new URL('./media/welcome.jpg', import.meta.url),
  leave: new URL('./media/leave.mp4', import.meta.url),
}
const JEDA_MS = 1500 // supaya tidak membanjiri grup saat banyak yang masuk/keluar
const MAKS_ANTRE = 20

const tunggu = (ms) => new Promise((selesai) => setTimeout(selesai, ms))
const nomor = (jid) => String(jid).split('@')[0].split(':')[0]
let antrean = Promise.resolve()
let menunggu = 0

// ---------- isi buatan owner ----------
// disimpan di data/ supaya tidak tertimpa saat update. Kunci '*' = semua grup
const FOLDER = fileURLToPath(new URL('./data/sambutan/', import.meta.url))
const CATATAN = 'sambutan-isi.json'

const berkasAda = (x) => Boolean(x?.berkas) && existsSync(join(FOLDER, x.berkas))

/** Isi yang berlaku: milik grup itu, lalu milik semua grup, lalu bawaan. */
export function isiSambutan(grup, jenis) {
  const semua = baca(CATATAN, {})
  const khusus = semua[grup]?.[jenis]
  const umum = semua['*']?.[jenis]
  const sumber = [khusus, umum].find(berkasAda)
  return {
    teks: khusus?.teks || umum?.teks || '',
    berkas: sumber ? join(FOLDER, sumber.berkas) : MEDIA[jenis],
    tipe: sumber ? sumber.tipe : jenis === 'welcome' ? 'image' : 'video',
    gambarSendiri: Boolean(sumber),
  }
}

/** Foto jadi JPG, video/GIF jadi MP4 ringan (maksimal 30 detik). */
function olahMedia(file, tipe) {
  return diFolderSementara(file, async (masuk, dir) => {
    const keluar = join(dir, tipe === 'image' ? 'hasil.jpg' : 'hasil.mp4')
    await ffmpeg([
      '-protocol_whitelist', 'file', '-i', masuk,
      ...(tipe === 'image'
        ? ['-vf', "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease",
          '-frames:v', '1', '-q:v', '3']
        : ['-t', '30', '-vf', "scale='trunc(min(480,iw)/2)*2':-2", '-c:v', 'libx264', '-preset', 'veryfast',
          '-crf', '28', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart']),
      keluar,
    ])
    return readFileSync(keluar)
  })
}

const hapusBerkas = (x) => { if (x?.berkas) rmSync(join(FOLDER, x.berkas), { force: true }) }

/** Menyimpan teks dan/atau media. Yang tidak diisi tetap seperti sebelumnya. */
export async function aturIsi(grup, jenis, { teks, file, tipe }) {
  const hasil = file ? await olahMedia(file, tipe) : null
  const semua = baca(CATATAN, {})
  const baru = { ...semua[grup]?.[jenis] }
  if (teks) baru.teks = teks
  if (hasil) {
    const sidik = createHash('sha1').update(grup).digest('hex').slice(0, 12)
    const nama = `${sidik}-${jenis}-${Date.now()}.${tipe === 'image' ? 'jpg' : 'mp4'}`
    mkdirSync(FOLDER, { recursive: true })
    writeFileSync(join(FOLDER, nama), hasil)
    hapusBerkas(baru)
    Object.assign(baru, { berkas: nama, tipe })
  }
  tulis(CATATAN, { ...semua, [grup]: { ...semua[grup], [jenis]: baru } })
}

/** Kembali ke bawaan. false kalau memang belum pernah diubah. */
export function resetIsi(grup, jenis) {
  const semua = baca(CATATAN, {})
  if (!semua[grup]?.[jenis]) return false
  hapusBerkas(semua[grup][jenis])
  delete semua[grup][jenis]
  tulis(CATATAN, semua)
  return true
}

// ---------- pengiriman ----------
/** Mengirim satu pesan welcome/leave. \`orang\` berisi JID anggota yang disebut. */
export async function kirimSambutan(sock, grup, jenis, orang) {
  const info = await sock.groupMetadata(grup).catch(() => null)
  const isi = isiSambutan(grup, jenis)
  const data = {
    sebutan: orang.map((jid) => `@${nomor(jid)}`).join(' '),
    grup: info?.subject,
    anggota: info?.participants?.length,
  }
  // diganti sekaligus, jadi nama grup berisi "@user" tidak ikut diubah lagi
  const nilai = { user: data.sebutan, grup: data.grup || 'grup ini', anggota: String(data.anggota || '-') }
  const caption = isi.teks
    ? isi.teks.replace(/@(user|grup|anggota)\b/gi, (_, k) => nilai[k.toLowerCase()])
    : tampilan.sambutan(jenis, data)
  const sebut = { mentions: orang, contextInfo: { mentionedJid: orang } }

  if (existsSync(isi.berkas)) {
    const media = isi.tipe === 'image'
      ? { image: readFileSync(isi.berkas) }
      // gifPlayback = berputar sendiri tanpa suara
      : { video: readFileSync(isi.berkas), gifPlayback: !config.videoLeaveBersuara }
    try {
      return await sock.sendMessage(grup, { ...media, caption, ...sebut })
    } catch (err) {
      console.error(`Media ${jenis} gagal dikirim:`, err.message)
    }
  }
  return sock.sendMessage(grup, { text: caption, ...sebut })
}

/** Menangani event anggota grup dari Baileys. */
export function sambut(sock, { id: grup, participants = [], action }) {
  const jenis = action === 'add' ? 'welcome' : ['remove', 'leave'].includes(action) ? 'leave' : null
  if (!jenis || !grup?.endsWith('@g.us')) return Promise.resolve()
  if (!grupAktif(grup) || !sambutanAktif(grup, jenis) || sedangPerbaikan()) return Promise.resolve()

  // Baileys 7 mengirim objek {id, phoneNumber, lid}; versi lama hanya teks JID
  const semua = participants.map((p) => (typeof p === 'string' ? { id: p } : p)).filter((p) => p?.id)
  const saya = [sock.user.id, sock.user.lid].filter(Boolean).map(nomor)
  const botSendiri = (p) => [p.id, p.phoneNumber, p.lid].filter(Boolean).some((j) => saya.includes(nomor(j)))
  // bot yang dikeluarkan tidak bisa lagi mengirim pesan; bot yang masuk tidak menyambut diri sendiri
  if (jenis === 'leave' && semua.some(botSendiri)) return Promise.resolve()
  const orang = semua.filter((p) => !botSendiri(p)).map((p) => p.id)
  if (!orang.length || menunggu >= MAKS_ANTRE) return Promise.resolve()

  menunggu++
  const kerja = antrean.then(() => kirimSambutan(sock, grup, jenis, orang))
  antrean = kerja.catch(() => {}).then(() => tunggu(JEDA_MS)).then(() => { menunggu-- })
  return kerja
}

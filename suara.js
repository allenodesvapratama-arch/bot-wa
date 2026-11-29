// Stiker bersuara. Fitur WhatsApp ini masih baru dan belum didukung resmi oleh
// Baileys; nomor field di bawah berasal dari rekayasa balik komunitas.
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ffmpeg, diFolderSementara } from './sticker.js'

const TAG_AUDIO_DI_STIKER = (26 << 3) | 2   // StickerMessage.audioMessage
const TAG_STIKER_SUARA = (134 << 3) | 2     // Message.audioStickerMessage

/** Mengajari encoder protobuf Baileys dua field yang belum ia kenal. */
export function pasangPatch(proto) {
  const { Message } = proto
  const { StickerMessage, AudioMessage, FutureProofMessage } = Message
  if (Message.sudahDipatch) return

  const tambah = (Tipe, field, tag, TipeAnak) => {
    const asli = Tipe.encode
    const panjang = (isi) => asli.call(Tipe, isi).finish().length
    // lewati kalau versi Baileys yang terpasang ternyata sudah mendukungnya
    if (panjang({ [field]: {} }) > panjang({})) return
    Tipe.encode = function (pesan, writer, ...lain) {
      const w = asli.call(this, pesan, writer, ...lain)
      if (pesan[field]) TipeAnak.encode(pesan[field], w.uint32(tag).fork()).ldelim()
      return w
    }
  }

  tambah(StickerMessage, 'audioMessage', TAG_AUDIO_DI_STIKER, AudioMessage)
  tambah(Message, 'audioStickerMessage', TAG_STIKER_SUARA, FutureProofMessage)
  Message.sudahDipatch = true
}

/** Audio/video apa pun -> Ogg Opus mono + durasi + waveform. */
export function siapkanSuara(input, maksDetik = 0) { // 0 = seluruh suara
  return diFolderSementara(input, async (masuk, dir) => {
    const tahap1 = join(dir, 'tahap1.ogg')
    const hasil = join(dir, 'suara.ogg')
    const mentah = join(dir, 'suara.pcm')
    const opus = ['-c:a', 'libopus', '-ar', '48000', '-f', 'ogg']

    try {
      await ffmpeg(['-protocol_whitelist', 'file', '-i', masuk, '-map', '0:a:0',
        ...(maksDetik ? ['-t', String(maksDetik)] : []), '-ac', '2', '-b:a', '64k', ...opus, tahap1])
    } catch (err) {
      if (/matches no streams/i.test(err.message)) throw new Error('TANPA_SUARA')
      throw err
    }
    // dua tahap: stiker sering gagal diputar kalau di-encode sekali jalan
    await ffmpeg(['-i', tahap1, '-ac', '1', '-b:a', '32k',
      '-avoid_negative_ts', 'make_zero', ...opus, hasil])
    await ffmpeg(['-i', hasil, '-ac', '1', '-ar', '8000', '-f', 's16le', mentah])

    const pcm = await readFile(mentah)
    const jumlah = Math.floor(pcm.length / 2)
    if (!jumlah) throw new Error('TANPA_SUARA')

    const rata = Array.from({ length: 64 }, (_, i) => {
      const awal = Math.floor((i * jumlah) / 64)
      const akhir = Math.max(awal + 1, Math.floor(((i + 1) * jumlah) / 64))
      let total = 0
      for (let j = awal; j < akhir && j < jumlah; j++) total += Math.abs(pcm.readInt16LE(j * 2))
      return total / (akhir - awal)
    })
    const puncak = Math.max(...rata, 1)

    return {
      audio: await readFile(hasil),
      detik: Math.max(1, Math.round(jumlah / 8000)),
      durasi: jumlah / 8000, // tidak dibulatkan, untuk mengepaskan animasi stiker
      waveform: Uint8Array.from(rata, (v) => Math.round((v / puncak) * 100)),
    }
  })
}

export async function kirimStikerSuara({ sock, baileys, logger, jid, webp, suara, dikutip }) {
  const { proto, prepareWAMessageMedia } = baileys
  pasangPatch(proto)
  const opsi = { upload: sock.waUploadToServer, logger }

  const { stickerMessage } = await prepareWAMessageMedia({ sticker: webp }, opsi)
  const { audioMessage } = await prepareWAMessageMedia(
    { audio: suara.audio, mimetype: 'audio/ogg; codecs=opus', ptt: true, seconds: suara.detik },
    opsi,
  )
  audioMessage.seconds = suara.detik
  audioMessage.waveform = suara.waveform

  Object.assign(stickerMessage, {
    mimetype: 'image/webp',
    width: 512,
    height: 512,
    isAnimated: webp.includes('ANIM'),
    audioMessage,
    contextInfo: {
      stanzaId: dikutip.key.id,
      participant: dikutip.key.participant || (dikutip.key.fromMe ? undefined : jid),
      quotedMessage: dikutip.message,
    },
  })

  await sock.relayMessage(jid, {
    audioStickerMessage: { message: { stickerMessage } },
    messageContextInfo: { messageSecret: randomBytes(32) },
  }, {})
}

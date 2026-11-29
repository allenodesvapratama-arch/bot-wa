import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ffmpeg, diFolderSementara } from './sticker.js'

/** Mengambil suara dari video/voice note menjadi MP3. */
export function keMp3(input) {
  return diFolderSementara(input, async (masuk, dir) => {
    const keluar = join(dir, 'audio.mp3')
    try {
      await ffmpeg(['-protocol_whitelist', 'file', '-i', masuk, '-map', '0:a:0',
        '-c:a', 'libmp3lame', '-q:a', '4', keluar])
    } catch (err) {
      if (/matches no streams/i.test(err.message)) throw new Error('TANPA_SUARA')
      throw err
    }
    return readFile(keluar)
  })
}

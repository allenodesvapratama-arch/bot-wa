// Gambar QRIS. Yang diganti lewat .setqris disimpan di data/, jadi tidak
// tertimpa saat script diperbarui.
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { diFolderSementara, ffmpeg } from './sticker.js'

const FOLDER = fileURLToPath(new URL('./data/', import.meta.url))
const SENDIRI = join(FOLDER, 'qris.jpg')
const BAWAAN = fileURLToPath(new URL('./media/qris.jpg', import.meta.url))

export const berkasQris = () => (existsSync(SENDIRI) ? SENDIRI : BAWAAN)

/** Foto dirapikan jadi JPG berlatar putih supaya tetap bisa discan. */
export async function simpanQris(foto) {
  const jpg = await diFolderSementara(foto, async (masuk, dir) => {
    const keluar = join(dir, 'qris.jpg')
    await ffmpeg(['-protocol_whitelist', 'file', '-i', masuk, '-filter_complex',
      '[0:v]format=rgba,split[a][b];[a]drawbox=c=white:t=fill:replace=1[w];[w][b]overlay=format=auto,'
      + "scale='min(1600,iw)':'min(1600,ih)':force_original_aspect_ratio=decrease",
      '-frames:v', '1', '-q:v', '2', keluar])
    return readFile(keluar)
  })
  mkdirSync(FOLDER, { recursive: true })
  writeFileSync(SENDIRI, jpg)
  return jpg
}

/** true kalau ada QRIS pengganti yang dihapus. */
export function kembalikanQris() {
  const ada = existsSync(SENDIRI)
  rmSync(SENDIRI, { force: true })
  return ada
}

// Menghapus latar POLOS (satu warna) langsung di HP, tanpa layanan luar.
// Caranya: warna dari tepi gambar dirambatkan ke dalam sampai bertemu objek.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ffmpeg, diFolderSementara } from './sticker.js'

const TOLERANSI = 48

export function hapusLatar(input) {
  return diFolderSementara(input, async (masuk, dir) => {
    const mentah = join(dir, 'asli.pam')
    await ffmpeg(['-protocol_whitelist', 'file', '-i', masuk,
      '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba',
      '-frames:v', '1', '-c:v', 'pam', '-f', 'image2', mentah])
    const pam = await readFile(mentah)
    const awal = pam.indexOf('ENDHDR\n') + 7
    const kepala = pam.toString('ascii', 0, awal)
    const w = Number(/WIDTH (\d+)/.exec(kepala)[1])
    const h = Number(/HEIGHT (\d+)/.exec(kepala)[1])
    olah(pam.subarray(awal), w, h)
    const hasil = join(dir, 'hasil.pam')
    await writeFile(hasil, pam)
    const png = join(dir, 'hasil.png')
    await ffmpeg(['-i', hasil, '-frames:v', '1', png])
    return readFile(png)
  })
}

function olah(px, w, h) {
  const tepi = []
  for (let x = 0; x < w; x++) tepi.push(x, (h - 1) * w + x)
  for (let y = 1; y < h - 1; y++) tepi.push(y * w, y * w + w - 1)

  const tengah = (c) => tepi.map((i) => px[i * 4 + c]).sort((a, b) => a - b)[tepi.length >> 1]
  const latar = [tengah(0), tengah(1), tengah(2)]
  const jarak = (i) => Math.hypot(px[i * 4] - latar[0], px[i * 4 + 1] - latar[1], px[i * 4 + 2] - latar[2])
  if (tepi.filter((i) => jarak(i) <= TOLERANSI).length < tepi.length * 0.6) {
    throw new Error('LATAR_RUMIT')
  }

  const hapus = new Uint8Array(w * h)
  const tumpukan = []
  const coba = (i) => {
    if (!hapus[i] && jarak(i) <= TOLERANSI) { hapus[i] = 1; tumpukan.push(i) }
  }
  tepi.forEach(coba)
  let jumlah = 0
  while (tumpukan.length) {
    const i = tumpukan.pop()
    jumlah++
    const x = i % w
    if (x > 0) coba(i - 1)
    if (x < w - 1) coba(i + 1)
    if (i >= w) coba(i - w)
    if (i < w * (h - 1)) coba(i + w)
  }
  if (jumlah > w * h * 0.98) throw new Error('LATAR_RUMIT')

  for (let i = 0; i < w * h; i++) {
    if (hapus[i]) { px[i * 4 + 3] = 0; continue }
    // haluskan piksel pinggir objek yang masih bercampur warna latar
    const x = i % w
    const dekat = (x > 0 && hapus[i - 1]) || (x < w - 1 && hapus[i + 1]) || hapus[i - w] || hapus[i + w]
    const d = jarak(i)
    if (dekat && d < TOLERANSI * 2) px[i * 4 + 3] = Math.round(px[i * 4 + 3] * (d - TOLERANSI) / TOLERANSI)
  }
}

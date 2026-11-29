// Baca dan tulis file di folder data/ (tidak ikut tertimpa saat update).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FOLDER = fileURLToPath(new URL('./data/', import.meta.url))

export function baca(nama, awal) {
  const berkas = join(FOLDER, nama)
  return existsSync(berkas) ? JSON.parse(readFileSync(berkas, 'utf8')) : awal
}

/** Ditulis ke file sementara dulu supaya data tidak rusak kalau HP mati mendadak. */
export function tulis(nama, isi) {
  mkdirSync(FOLDER, { recursive: true })
  const berkas = join(FOLDER, nama)
  writeFileSync(`${berkas}.tmp`, JSON.stringify(isi, null, 2))
  renameSync(`${berkas}.tmp`, berkas)
}

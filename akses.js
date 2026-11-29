// Limit gratis harian, jeda anti-spam, dan statistik.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import config from './config.js'
import { kembalikanBonus, pakaiBonus } from './bonus.js'
import { tanggalWib } from './waktu.js'

const FOLDER = fileURLToPath(new URL('./data/', import.meta.url))
const baca = (nama, awal) => {
  const berkas = join(FOLDER, nama)
  return existsSync(berkas) ? JSON.parse(readFileSync(berkas, 'utf8')) : awal
}
function tulis(nama, isi) {
  mkdirSync(FOLDER, { recursive: true })
  const berkas = join(FOLDER, nama)
  writeFileSync(`${berkas}.tmp`, JSON.stringify(isi))
  renameSync(`${berkas}.tmp`, berkas)
}
const cocok = (d, ids) => d.ids.some((id) => ids.includes(id))

// ---------- limit harian (reset jam 00.00 WIB) ----------
function pemakaian() {
  const data = baca('pemakaian.json', null)
  return data?.tanggal === tanggalWib() ? data : { tanggal: tanggalWib(), daftar: [] }
}

export const sisaLimit = (ids) =>
  Math.max(0, config.limitGratis - (pemakaian().daftar.find((d) => cocok(d, ids))?.n || 0))

/**
 * Memakai satu jatah: 'harian' dulu, lalu 'bonus' dari ajakan teman.
 * false kalau dua-duanya habis.
 */
export function pakaiLimit(ids) {
  const data = pemakaian()
  let orang = data.daftar.find((d) => cocok(d, ids))
  if (!orang) data.daftar.push(orang = { ids, n: 0 })
  orang.ids = [...new Set([...orang.ids, ...ids])]
  if (orang.n >= config.limitGratis) return pakaiBonus(ids) ? 'bonus' : false
  orang.n++
  tulis('pemakaian.json', data)
  return 'harian'
}

export function kembalikanLimit(ids, jatah = 'harian') {
  if (jatah === 'bonus') return kembalikanBonus(ids)
  const data = pemakaian()
  const orang = data.daftar.find((d) => cocok(d, ids))
  if (!orang?.n) return
  orang.n--
  tulis('pemakaian.json', data)
}

// ---------- jeda anti-spam ----------
const terakhir = new Map()

/** 0 = boleh jalan. Selain itu: sisa detik, dan apakah perlu diberi tahu. */
export function cekJeda(ids, lewati = false) {
  const kunci = ids.join('|')
  const catatan = terakhir.get(kunci)
  const sisa = catatan ? Math.ceil((catatan.waktu + config.jedaDetik * 1000 - Date.now()) / 1000) : 0
  if (sisa > 0 && !lewati) {
    const beriTahu = !catatan.diberiTahu // cukup sekali supaya bot tidak ikut spam
    catatan.diberiTahu = true
    return { sisa, beriTahu }
  }
  terakhir.set(kunci, { waktu: Date.now() })
  if (terakhir.size > 5000) terakhir.delete(terakhir.keys().next().value)
  return { sisa: 0 }
}

// ---------- statistik ----------
function statistik() {
  const s = baca('statistik.json', { sejak: tanggalWib(), fitur: {}, pengguna: [], hari: {} })
  if (s.hari.tanggal !== tanggalWib()) s.hari = { tanggal: tanggalWib(), n: 0 }
  return s
}

export function catatPemakaian(fitur, id) {
  const s = statistik()
  s.fitur[fitur] = (s.fitur[fitur] || 0) + 1
  s.hari.n++
  if (id && !s.pengguna.includes(id)) s.pengguna.push(id)
  tulis('statistik.json', s)
}

export const bacaStatistik = statistik
/** Pernah berhasil memakai fitur apa pun. */
export const sudahPernahPakai = (ids) => statistik().pengguna.some((id) => ids.includes(id))

// Alur jawab otomatis: kapan bot menjawab, kapan meneruskan ke owner, dan
// kapan diam. Di chat pribadi setiap pesan dibalas; di grup hanya pertanyaan
// tentang bot yang jawabannya diketahui. Urutan jawaban: balasan kata kunci
// owner, lalu FAQ dan jawaban bawaan yang pasti cocok.
import config from './config.js'
import { lapor, tujuanOwner } from './lapor.js'
import { cariBalasan } from './obrolan.js'
import { baca, tulis } from './simpan.js'
import * as tampilan from './tampilan.js'
import { bakukan, basaBasi, cocokkan, isiJawaban, kontakAdmin, terdengarTanya } from './tanya.js'

const MENIT = 60_000
const MAKS_PERTANYAAN = 100

// ---------- saklar ----------
const saklar = () => ({ pribadi: true, grup: [], ...baca('jawab-otomatis.json', {}) })
/** Chat pribadi menyala bawaan; grup harus dinyalakan sendiri dengan .autobalas on */
export const otomatisAktif = (jid) =>
  (jid.endsWith('@g.us') ? saklar().grup.includes(jid) : saklar().pribadi)
export function aturOtomatis(jid, aktif) {
  const s = saklar()
  if (!jid.endsWith('@g.us')) return tulis('jawab-otomatis.json', { ...s, pribadi: aktif })
  const lain = s.grup.filter((g) => g !== jid)
  tulis('jawab-otomatis.json', { ...s, grup: aktif ? [...lain, jid] : lain })
}
export const grupOtomatis = () => saklar().grup

// ---------- pengecualian: orang yang tidak dibalas otomatis ----------
const cocokId = (d, ids) => d.some((id) => ids.includes(id))
export const daftarKecuali = () => baca('kecuali.json', [])
export const dikecualikan = (ids) => daftarKecuali().some((d) => cocokId(d, ids))
export function tambahKecuali(ids) {
  const lama = daftarKecuali()
  const sama = lama.filter((d) => cocokId(d, ids))
  tulis('kecuali.json', [...lama.filter((d) => !sama.includes(d)), [...new Set([...ids, ...sama.flat()])]])
}
export function hapusKecuali(ids) {
  const lama = daftarKecuali()
  const sisa = lama.filter((d) => !cocokId(d, ids))
  tulis('kecuali.json', sisa)
  return sisa.length < lama.length
}

// ---------- FAQ ----------
export const daftarFaq = () => baca('faq.json', [])
export function tambahFaq(tanya, jawab) {
  const semua = daftarFaq()
  if (semua.length >= 50) return false
  tulis('faq.json', [...semua, { tanya, jawab }])
  return true
}
export function hapusFaq(nomor) {
  const semua = daftarFaq()
  if (!semua[nomor - 1]) return false
  tulis('faq.json', semua.filter((_, i) => i !== nomor - 1))
  return true
}

// ---------- jeda saat owner mengobrol sendiri ----------
const kirimanBot = new Set()
const dijeda = new Map()

export const dariBot = (id) => kirimanBot.has(id)

/** Mencatat ID pesan kiriman bot, supaya tidak dikira ketikan owner. */
export function pasangPencatat(sock) {
  const asli = sock.sendMessage.bind(sock)
  sock.sendMessage = async (...argumen) => {
    const hasil = await asli(...argumen)
    if (hasil?.key?.id) kirimanBot.add(hasil.key.id)
    if (kirimanBot.size > 3000) kirimanBot.delete(kirimanBot.values().next().value)
    return hasil
  }
}

export const jedaChat = (jid) => {
  dijeda.set(jid, Date.now() + config.jedaAiOwnerMenit * MENIT)
}
const sedangDijeda = (jid) => (dijeda.get(jid) || 0) > Date.now()

/** Owner mengetik sendiri di chat orang lain: bot berhenti ikut menjawab dulu. */
export function catatKetikanOwner(sock, pesan, isi) {
  const { remoteJid: jid, fromMe, id } = pesan.key
  if (!fromMe || jid.endsWith('@g.us') || kirimanBot.has(id)) return
  if (isi?.conversation || isi?.extendedTextMessage || isi?.audioMessage) jedaChat(jid)
}

// ---------- pertanyaan yang menunggu owner ----------
const kotakMasuk = () => baca('pertanyaan.json', { nomor: 0, daftar: [] })
export const menungguJawaban = () => kotakMasuk().daftar.filter((q) => q.status === 'menunggu')
export const ambilPertanyaan = (id) => kotakMasuk().daftar.find((q) => q.id === id) || null

export function tutupPertanyaan(id, status) {
  const s = kotakMasuk()
  const q = s.daftar.find((x) => x.id === id)
  if (!q) return
  q.status = status
  tulis('pertanyaan.json', s)
}

/** Satu orang satu antrean per chat; pesan susulan digabung. */
function catatPertanyaan({ ids, jid, pengirimJid, nama, teks }) {
  const s = kotakMasuk()
  const sekarang = Date.now()
  let q = s.daftar.find((x) => x.status === 'menunggu' && x.jid === jid && x.ids.some((i) => ids.includes(i)))
  const baru = !q
  if (!q) s.daftar.push(q = { id: ++s.nomor, ids, jid, pengirimJid, nama, teks: '', status: 'menunggu', dikabari: 0, ownerDikabari: 0 })
  if (!q.teks.split('\n').includes(teks)) q.teks = [q.teks, teks].filter(Boolean).join('\n').slice(-700)
  q.waktu = sekarang
  // tidak memberi tahu terus-menerus untuk orang yang sama
  const kabariOwner = baru || sekarang - q.ownerDikabari > 5 * MENIT
  const kabariPenanya = baru || sekarang - q.dikabari > 30 * MENIT
  if (kabariOwner) q.ownerDikabari = sekarang
  if (kabariPenanya) q.dikabari = sekarang
  s.daftar = s.daftar.slice(-MAKS_PERTANYAAN)
  tulis('pertanyaan.json', s)
  return { q, kabariOwner, kabariPenanya }
}

async function kabariOwner(sock, q) {
  const text = tampilan.pertanyaanMasuk(q)
  const hasil = await Promise.allSettled(tujuanOwner(sock).map((jid) => sock.sendMessage(jid, { text })))
  return hasil.some((h) => h.status === 'fulfilled')
}

// ---------- pembatas ----------
const riwayat = new Map()
/** Mencegah spam dan saling-balas dengan bot lain. */
function kebanyakan(kunci, maks = 10, jarak = 3000) {
  const sekarang = Date.now()
  const lalu = (riwayat.get(kunci) || []).filter((t) => sekarang - t < 10 * MENIT)
  const lewat = lalu.length >= maks || sekarang - (lalu.at(-1) || 0) < jarak
  if (!lewat) lalu.push(sekarang)
  riwayat.set(kunci, lalu)
  if (riwayat.size > 3000) riwayat.delete(riwayat.keys().next().value)
  return lewat
}

const terkirim = new Map()
/** Jawaban yang sama baru saja dikirim ke chat ini. */
function baruDikirim(kunci) {
  const ada = Date.now() - (terkirim.get(kunci) || 0) < 2 * MENIT
  if (!ada) terkirim.set(kunci, Date.now())
  if (terkirim.size > 3000) terkirim.delete(terkirim.keys().next().value)
  return ada
}

// ---------- chat pribadi: setiap pesan dibalas ----------
const MAKS_TUNGGU = 12_000
const tumpukan = new Map()
const giliran = new Map()

/**
 * Pesan beruntun ("kak" / "mau tanya" / "harganya?") dikumpulkan sebentar lalu
 * dibalas sekali. jenis diisi untuk kiriman foto, video, audio, dan sejenisnya.
 */
function tampung(sock, pesan, teks, jenis, ids) {
  const jid = pesan.key.remoteJid
  let t = tumpukan.get(jid)
  if (!t) tumpukan.set(jid, t = { bagian: [], media: '', mulai: Date.now() })
  clearTimeout(t.jam)
  if (teks) t.bagian.push(teks)
  t.media ||= jenis
  // yang dikutip saat membalas: pesan bertulisan yang terakhir
  if (teks || !t.bagian.length) t.pesan = pesan
  Object.assign(t, { sock, ids })
  const tunda = Math.min(config.tundaJawabDetik * 1000, t.mulai + MAKS_TUNGGU - Date.now())
  t.jam = setTimeout(() => {
    tumpukan.delete(jid)
    // balasan untuk satu chat dikirim berurutan
    const kerja = (giliran.get(jid) || Promise.resolve())
      .then(() => jawabPribadi(jid, t))
      .catch(async (err) => {
        console.error('Jawab otomatis gagal:', err.message)
        await lapor('jawab otomatis', err)
      })
      .finally(() => giliran.get(jid) === kerja && giliran.delete(jid))
    giliran.set(jid, kerja)
  }, Math.max(0, tunda))
}

async function jawabPribadi(jid, { sock, pesan, ids, bagian, media }) {
  // pembatas ini hanya untuk mencegah saling-balas tanpa henti dengan bot lain
  if (!otomatisAktif(jid) || sedangDijeda(jid) || dikecualikan(ids)) return
  if (kebanyakan(`pribadi|${jid}`, 20, 0)) return
  const balas = (text) => sock.sendMessage(jid, { text }, { quoted: pesan })
  const konteks = { ids, grup: false }

  const khusus = bagian.length ? cariBalasan(bagian.join('\n')) : null
  if (khusus) return balas(khusus)

  const berisi = bagian.filter((b) => !basaBasi(b))
  if (!berisi.length) {
    if (media) return balas(tampilan.terimaKiriman(media))
    return balas(isiJawaban(basaBasi(bagian.join(' ')) || 'sapaan', konteks).teks)
  }

  const faq = daftarFaq()
  const gabung = berisi.join('\n')
  let id = cocokkan(gabung, faq)
  const belum = []
  if (!id.length) {
    // tidak terjawab sekaligus: jawab bagian yang pasti, sisanya diteruskan
    for (const b of berisi) {
      const cocok = cocokkan(b, faq)
      if (cocok.length) id.push(...cocok)
      else belum.push(b)
    }
    id = [...new Set(id)]
  }

  const jawaban = id.map((x) => isiJawaban(x, konteks, faq)).filter(Boolean)
  if (!jawaban.length && !belum.length) belum.push(...berisi)
  let catatan = null
  let sampai = false
  if (belum.length || jawaban.some((j) => j.teruskan)) {
    catatan = catatPertanyaan(data(pesan, ids, (belum.length ? belum : berisi).join('\n')))
    sampai = catatan.kabariOwner ? await kabariOwner(sock, catatan.q) : true
  }

  if (!jawaban.length) {
    return balas(catatan.kabariPenanya || !sampai
      ? tampilan.diteruskan(sampai, kontakAdmin())
      : tampilan.diteruskanLagi())
  }
  return balas([
    ...jawaban.map((j) => j.teks),
    catatan && tampilan.disampaikan(sampai, belum.length > 0),
    tampilan.kakiOtomatis(),
  ].filter(Boolean).join('\n\n'))
}

/**
 * diminta: penanya mengetik .tanya. Tanpa itu, chat pribadi dibalas semua,
 * sedangkan di grup bot hanya bereaksi pada pertanyaan tentang bot.
 */
export async function layaniPertanyaan(sock, pesan, teks, { ids, owner = false, diminta = false, jenis = '' }) {
  const jid = pesan.key.remoteJid
  const grup = jid.endsWith('@g.us')
  const balas = (text) => sock.sendMessage(jid, { text }, { quoted: pesan })
  const isi = teks.trim()
  const kata = bakukan(isi)

  if (!diminta) {
    if (pesan.key.fromMe || owner || !otomatisAktif(jid) || sedangDijeda(jid) || dikecualikan(ids)) return
    // pesan lama yang baru masuk setelah bot sempat mati tidak dijawab otomatis
    if (pesanLama(pesan)) return
    if (!grup) return tampung(sock, pesan, isi, jenis, ids)
    if (!isi || isi.length > 600) return
  }
  // di grup, balasan kata kunci owner berlaku walau bukan kalimat tanya
  const khusus = isi ? cariBalasan(isi) : null
  if (!diminta && !khusus && !terdengarTanya(isi, kata)) return
  const siapa = `${jid}|${ids.join('|')}`
  if (!owner && kebanyakan(siapa)) return

  if (khusus) {
    if (!diminta && baruDikirim(`${siapa}|${khusus}`)) return
    return balas(khusus)
  }

  const faq = daftarFaq()
  const id = cocokkan(isi, faq)
  if (id.length) {
    const jawaban = id.map((x) => isiJawaban(x, { ids, grup }, faq)).filter(Boolean)
    if (!diminta && baruDikirim(`${siapa}|${id.join(',')}`)) return
    const perluOwner = !owner && jawaban.some((j) => j.teruskan)
    const catatan = perluOwner ? catatPertanyaan(data(pesan, ids, isi)) : null
    const sampai = catatan?.kabariOwner ? await kabariOwner(sock, catatan.q) : Boolean(catatan)
    return balas([
      ...jawaban.map((j) => j.teks),
      sampai && '📨 Pesanmu juga sudah aku sampaikan ke owner.',
      tampilan.kakiOtomatis(),
    ].filter(Boolean).join('\n\n'))
  }

  // di grup, yang tidak diketahui dibiarkan supaya tidak berisik
  if (!diminta) return
  if (owner) return balas(tampilan.belumAdaJawaban(isi))

  const { q, kabariOwner: perlu } = catatPertanyaan(data(pesan, ids, isi))
  const sampai = perlu ? await kabariOwner(sock, q) : true
  return balas(tampilan.diteruskan(sampai, kontakAdmin()))
}

export const pesanLama = (pesan) => {
  const waktu = Number(pesan.messageTimestamp || 0)
  return Boolean(waktu) && Date.now() / 1000 - waktu > 600
}

const data = (pesan, ids, teks) => ({
  ids,
  jid: pesan.key.remoteJid,
  pengirimJid: pesan.key.participant || pesan.key.remoteJid,
  nama: pesan.pushName || '',
  teks: teks.slice(0, 500),
})

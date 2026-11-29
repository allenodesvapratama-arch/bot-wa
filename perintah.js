// Perintah untuk admin grup dan owner: peringatan, anti kata kasar, jadwal grup,
// pengumuman, pengaturan, dan jawab otomatis.
import config from './config.js'
import {
  ambilPertanyaan, aturOtomatis, daftarFaq, grupOtomatis, hapusFaq, jedaChat, layaniPertanyaan,
  menungguJawaban, otomatisAktif, tambahFaq, tutupPertanyaan,
} from './cs.js'
import { adalahAdmin, anggotaGrup, botAdmin, orangIni } from './grup.js'
import { pasangAfk } from './afk.js'
import { MAKS_NAMA, MAKS_PRODUK, daftarProduk, hapusProduk, namaSah, simpanProduk } from './produk.js'
import { aturJadwal, bacaJam, hapusJadwal, jadwalGrup } from './jadwal.js'
import { PERINTAH_JUALAN, kirimTesti, perintahJualan } from './jualan.js'
import { catatGrup } from './kelola.js'
import * as pengaturan from './pengaturan.js'
import { PEMBARUAN } from './pembaruan.js'
import { perintahBonusHari, perintahCekUser, perintahRiwayat } from './pelanggan.js'
import { batalkanPengumuman, umumkan } from './pengumuman.js'
import {
  adaKataKasar, antikasarAktif, aturAntikasar, beriPeringatan, daftarKasar, daftarPeringatan, hapusKasar,
  hapusPeringatan, jumlahPeringatan, kurangiPeringatan, tambahKasar,
} from './peringatan.js'
import { adalahOwner, identitas } from './premium.js'
import { kirimRahasia } from './rahasia.js'
import { gantiSaluran } from './saluran.js'
import { laporanSehat } from './sehat.js'
import { DETIK_SPAM, antispamAktif, aturAntispam } from './spam.js'
import { daftarBalasan, hapusBalasan, tambahBalasan } from './obrolan.js'
import { baca, tulis } from './simpan.js'
import * as tampilan from './tampilan.js'

const p = config.prefix
const nomor = (jid) => String(jid).split('@')[0].split(':')[0]

const ADMIN = ['warn', 'unwarn', 'listwarn', 'antikasar', 'antispam']
// toko di grup: diatur admin, daftarnya dibaca semua orang
const TOKO = ['addlist', 'dellist', 'proses', 'done']
const OWNER = [
  'tambahkasar', 'hapuskasar', 'listkasar', 'jadwal', 'umumkan', 'new', 'pengaturan', 'set',
  'autobalas', 'pertanyaan', 'jawab', 'lewati', 'tambahfaq', 'listfaq', 'hapusfaq', ...PERINTAH_JUALAN,
  'cekuser', 'bonushari', 'cekbot', 'tambahbalasan', 'listbalasan', 'hapusbalasan',
]
export const PERINTAH_TAMBAHAN = [...ADMIN, ...TOKO, ...OWNER, 'tanya', 'testi', 'riwayat', 'afk', 'list']

/** konteks: { args, ekor, teksDibalas, info, owner(), pengirim(), target(), ambilFoto() } */
export async function perintahTambahan(sock, pesan, cmd, konteks) {
  const jid = pesan.key.remoteJid
  const balas = (text, mentions) => sock.sendMessage(jid,
    mentions ? { text, mentions, contextInfo: { mentionedJid: mentions } } : { text }, { quoted: pesan })

  if (cmd === 'tanya') {
    const tulisan = konteks.ekor || konteks.teksDibalas
    if (!tulisan) return balas(tampilan.caraTanya())
    return layaniPertanyaan(sock, pesan, tulisan.slice(0, 600), {
      ids: await konteks.pengirim(), owner: await konteks.owner(), diminta: true,
    })
  }

  const alat = { ...konteks, jid, balas, rahasia: (text) => kirimRahasia(sock, pesan, text) }
  if (cmd === 'testi') return kirimTesti(sock, pesan, alat)
  if (cmd === 'riwayat') return perintahRiwayat(alat)
  if (cmd === 'afk') return perintahAfk(pesan, alat)
  if (cmd === 'list') return perintahList(sock, alat)
  if (TOKO.includes(cmd)) return perintahTokoGrup(sock, cmd, alat)
  if (ADMIN.includes(cmd)) return perintahModerasi(sock, pesan, cmd, alat)
  if (!(await konteks.owner())) return balas('Perintah ini khusus owner.')
  if (PERINTAH_JUALAN.includes(cmd)) return perintahJualan(sock, pesan, cmd, alat)
  if (cmd === 'jadwal') return perintahJadwal(sock, cmd, alat)
  if (cmd === 'umumkan') return perintahUmumkan(sock, alat)
  if (cmd === 'new') return perintahBaru(sock, alat)
  if (cmd === 'cekuser') return perintahCekUser(sock, alat)
  if (cmd === 'bonushari') return perintahBonusHari(sock, alat)
  if (cmd === 'cekbot') return alat.rahasia(await laporanSehat())
  if (cmd === 'pengaturan' || cmd === 'set') return perintahSet(sock, pesan, cmd, alat)
  if (cmd.endsWith('kasar')) return perintahKata(cmd, alat)
  return perintahOtomatis(sock, cmd, alat)
}

// ---------- moderasi grup ----------
async function perintahModerasi(sock, pesan, cmd, { jid, balas, args, info, owner, pengirim }) {
  const grup = jid.endsWith('@g.us')
  const peserta = grup ? await anggotaGrup(sock, jid) : []
  if (!(await owner()) && !adalahAdmin(peserta, await pengirim())) return balas('Perintah ini khusus admin grup.')
  if (!grup) return balas(`Ketik *${p}${cmd}* di dalam grup.`)

  if (cmd === 'antikasar') {
    const mode = args[0]?.toLowerCase()
    if (mode !== 'on' && mode !== 'off') return balas(tampilan.caraAntikasar(antikasarAktif(jid)))
    aturAntikasar(jid, mode === 'on')
    if (mode === 'off') return balas('🔕 Anti kata kasar dimatikan di grup ini.')
    catatGrup(jid)
    return balas([
      '✅ Anti kata kasar menyala di grup ini.',
      !botAdmin(sock, peserta) && '⚠️ Jadikan bot *admin* dulu, kalau tidak pesan tidak bisa dihapus.',
      !daftarKasar().length && '⚠️ Daftar katanya masih kosong. Owner perlu mengisinya dulu.',
    ].filter(Boolean).join('\n'))
  }

  if (cmd === 'antispam') {
    const mode = args[0]?.toLowerCase()
    if (mode !== 'on' && mode !== 'off') {
      return balas(tampilan.caraAntispam(antispamAktif(jid), config.batasSpam, DETIK_SPAM))
    }
    aturAntispam(jid, mode === 'on')
    if (mode === 'off') return balas('🔕 Anti spam dimatikan di grup ini.')
    catatGrup(jid)
    return balas([
      `✅ Anti spam menyala: ${config.batasSpam} pesan dalam ${DETIK_SPAM} detik diberi peringatan.`,
      !botAdmin(sock, peserta) && `⚠️ Jadikan bot *admin* supaya peringatan ke-${config.maksPeringatan} bisa mengeluarkan.`,
    ].filter(Boolean).join('\n'))
  }

  if (cmd === 'listwarn') {
    const daftar = daftarPeringatan(jid).map((d) => ({ ...d, p: peserta.find((x) => orangIni(x, d.ids)) }))
    const orang = daftar.filter((d) => d.p).map((d) => d.p.id)
    return balas(tampilan.daftarWarn(daftar.map((d) => [nomor(d.p?.id || d.ids[0]), d.n])), orang)
  }

  // sasaran: yang di-tag, yang pesannya dibalas, atau nomor yang diketik
  const tag = info?.mentionedJid?.[0]
  const sisa = [...args]
  let sasaran = tag
  if (tag) {
    const i = sisa.findIndex((a) => a.startsWith('@'))
    if (i >= 0) sisa.splice(i, 1)
  } else if (info?.participant) {
    sasaran = info.participant
  } else if (/^\+?\d[\d-]{7,}$/.test(sisa[0] || '')) {
    sasaran = `${sisa.shift().replace(/\D/g, '').replace(/^0/, '62')}@s.whatsapp.net`
  }
  if (!sasaran) return balas(tampilan.caraWarn())
  const dicari = await identitas(sock, [sasaran])
  const anggota = peserta.find((x) => orangIni(x, dicari))
  const ids = anggota
    ? await identitas(sock, [anggota.id, anggota.phoneNumber, anggota.lid, sasaran].filter(Boolean))
    : dicari

  if (cmd === 'unwarn') {
    if (!jumlahPeringatan(jid, ids)) return balas('Orang itu tidak punya peringatan.')
    if (sisa[0]?.toLowerCase() === 'semua') {
      hapusPeringatan(jid, ids)
      return balas('✅ Semua peringatannya dihapus.')
    }
    return balas(`✅ Satu peringatan dikurangi. Sisa ${kurangiPeringatan(jid, ids)}.`)
  }

  if (!anggota) return balas('Orang itu tidak ada di grup ini.')
  if (anggota.admin || adalahOwner(ids) || orangIni(anggota, [nomor(sock.user.id), nomor(sock.user.lid || sock.user.id)])) {
    return balas('Admin, owner, dan bot tidak bisa diberi peringatan.')
  }
  const { text } = await beriPeringatan(sock, jid, peserta, anggota, ids, sisa.join(' ').slice(0, 200))
  return balas(text, [anggota.id])
}

// ---------- AFK ----------
async function perintahAfk(pesan, { jid, ekor, balas, penulisPesan }) {
  if (!jid.endsWith('@g.us')) return balas(`Ketik *${p}afk alasan* di dalam grup.`)
  const nama = String(pesan.pushName || '').replace(/[*_~`\n]/g, '').trim().slice(0, 25) || 'Seseorang'
  return balas(tampilan.afkAktif(pasangAfk(jid, await penulisPesan(), nama, ekor)))
}

// ---------- toko di grup ----------
const adminAtauOwner = async (sock, { jid, owner, pengirim }) => await owner()
  || (jid.endsWith('@g.us') && adalahAdmin(await anggotaGrup(sock, jid), await pengirim()))

async function perintahList(sock, alat) {
  const { jid, balas } = alat
  if (!jid.endsWith('@g.us')) return balas(`Ketik *${p}list* di dalam grup.`)
  const daftar = daftarProduk(jid)
  // petunjuk mengisi hanya untuk admin
  const admin = !daftar.length && await adminAtauOwner(sock, alat)
  return balas(tampilan.daftarProdukTeks(daftar, admin))
}

async function perintahTokoGrup(sock, cmd, alat) {
  const { jid, ekor, teksDibalas, info, balas, ambilFoto } = alat
  if (!(await adminAtauOwner(sock, alat))) return balas('Perintah ini khusus admin grup.')
  const grup = jid.endsWith('@g.us')

  if (cmd === 'proses' || cmd === 'done') {
    // di grup pembelinya yang dibalas atau di-tag; di chat pribadi lawan chatnya
    const pembeli = grup ? info?.participant || info?.mentionedJid?.[0] : jid
    if (!pembeli) return balas(tampilan.caraPesanan(cmd))
    const catatan = ekor.replace(/@\d{5,}/g, '').trim().slice(0, 300)
    const text = tampilan.statusPesanan(cmd, {
      pembeli: grup ? nomor(pembeli) : '', pesanan: String(teksDibalas || '').slice(0, 400), catatan,
    })
    return balas(text, grup ? [pembeli] : undefined)
  }

  if (!grup) return balas(`Ketik *${p}${cmd}* di dalam grup.`)
  if (cmd === 'dellist') {
    if (!ekor) return balas(`Contoh: *${p}dellist nama produk*`)
    return balas(hapusProduk(jid, ekor) ? '✅ Produk dihapus dari daftar.' : `Nama itu tidak ada. Lihat *${p}list*`)
  }

  const batas = ekor.indexOf('|')
  const nama = (batas < 0 ? ekor : ekor.slice(0, batas)).trim()
  // tanpa tanda |, isinya diambil dari pesan yang dibalas
  const isi = (batas < 0 ? String(teksDibalas || '') : ekor.slice(batas + 1)).trim()
  if (!nama) return balas(tampilan.caraAddList())
  if (!namaSah(nama)) {
    return balas(`Nama itu tidak bisa dipakai. Maksimal ${MAKS_NAMA} huruf, satu baris, dan bukan nama perintah.`)
  }
  const foto = await ambilFoto()
  if (foto === 'besar') return balas(`Foto terlalu besar, maksimal ${config.maksUkuranFileMB} MB.`)
  if (!isi && !foto) return balas(tampilan.caraAddList())
  if (isi.length > 3000) return balas('Isinya kepanjangan, maksimal 3000 huruf.')
  const hasil = simpanProduk(jid, nama, isi, foto)
  if (hasil === 'penuh') return balas(`Daftar sudah penuh (${MAKS_PRODUK}). Hapus yang tidak dipakai.`)
  catatGrup(jid)
  return balas(tampilan.produkTersimpan(nama, hasil, Boolean(foto)))
}

// ---------- daftar kata kasar (owner) ----------
async function perintahKata(cmd, { ekor, balas, rahasia }) {
  if (cmd === 'listkasar') return rahasia(tampilan.daftarKataKasar(daftarKasar()))
  const isian = ekor.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)
  if (!isian.length) return balas(tampilan.caraKataKasar())
  if (cmd === 'tambahkasar') {
    const baru = tambahKasar(isian)
    return rahasia(baru.length
      ? `✅ ${baru.length} kata ditambahkan.${adaKataKasar(isian.join(' ')) ? `\nNyalakan di grup: ${p}antikasar on` : ''}`
      : 'Tidak ada yang ditambahkan (sudah ada, atau terlalu pendek).')
  }
  return rahasia(`✅ ${hapusKasar(isian)} kata dihapus.`)
}

// ---------- jadwal tutup buka grup (owner) ----------
async function perintahJadwal(sock, cmd, { jid, args, balas }) {
  if (!jid.endsWith('@g.us')) return balas(`Ketik *${p}${cmd}* di dalam grup yang mau dijadwalkan.`)
  if (args[0]?.toLowerCase() === 'off') {
    return balas(hapusJadwal(jid)
      ? '🔕 Jadwal grup ini dimatikan. Keadaan grup sekarang tidak diubah.'
      : 'Grup ini belum punya jadwal.')
  }
  const jam = args.flatMap((a) => a.split(/[-–]/)).filter(Boolean)
  const [tutup, buka] = jam.map(bacaJam)
  if (jam.length !== 2 || !tutup || !buka || tutup === buka) {
    return balas(tampilan.caraJadwal(jadwalGrup(jid)))
  }
  aturJadwal(jid, tutup, buka)
  catatGrup(jid)
  const admin = botAdmin(sock, await anggotaGrup(sock, jid))
  return balas(tampilan.jadwalDisimpan({ tutup, buka }, admin))
}

// ---------- pengumuman (owner) ----------
async function perintahUmumkan(sock, { ekor, teksDibalas, balas, rahasia }) {
  if (ekor.toLowerCase() === 'batal') {
    batalkanPengumuman()
    return balas('🛑 Pengiriman pengumuman dihentikan.')
  }
  const tulisan = ekor || teksDibalas
  if (!tulisan) return balas(tampilan.caraUmumkan())
  if (tulisan.length > 3000) return balas('Teksnya kepanjangan, maksimal 3000 huruf.')
  await balas(`📣 Mengirim pengumuman...\nHentikan: ${p}umumkan batal`)
  return rahasia(tampilan.hasilPengumuman(await umumkan(sock, tampilan.pengumuman(tulisan))))
}

// ---------- pengumuman fitur baru (owner) ----------
async function perintahBaru(sock, { ekor, rahasia }) {
  const kata = ekor.toLowerCase()
  if (kata === 'batal') {
    batalkanPengumuman()
    return rahasia('🛑 Pengiriman pengumuman dihentikan.')
  }
  const otomatis = otomatisAktif('x@s.whatsapp.net')
  const bawaan = () => tampilan.pembaruan(PEMBARUAN, { otomatis })
  if (kata === 'cek') return rahasia(tampilan.contohPembaruan(bawaan()))
  // semua jawaban lewat chat pribadi: perintah owner tidak terlihat di grup
  // tulisan sendiri menggantikan daftar bawaan
  const sendiri = kata === 'ulang' ? '' : ekor
  if (sendiri.length > 3000) return rahasia('Teksnya kepanjangan, maksimal 3000 huruf.')
  const lama = baca('pembaruan.json', {})
  if (!sendiri) {
    if (kata !== 'ulang' && lama.versi === PEMBARUAN.versi) return rahasia(tampilan.sudahDiumumkan(lama.waktu))
    // dicatat sebelum mengirim supaya perintah ganda tidak mengirim dua kali
    tulis('pembaruan.json', { versi: PEMBARUAN.versi, waktu: Date.now() })
  }
  await rahasia(`📣 Mengirim info update...\nHentikan: ${p}new batal`)
  const hasil = await umumkan(sock, sendiri ? tampilan.pembaruanSendiri(sendiri) : bawaan())
  // tidak sampai ke mana pun: boleh dicoba lagi dengan .new biasa
  if (!sendiri && !hasil.saluran && !hasil.terkirim) tulis('pembaruan.json', lama)
  return rahasia(tampilan.hasilPengumuman(hasil))
}

// ---------- pengaturan (owner) ----------
async function perintahSet(sock, pesan, cmd, { ekor, balas, rahasia }) {
  const [, nama = '', nilai = ''] = /^(\S*)\s*([\s\S]*)$/.exec(cmd === 'set' ? ekor : '') || []
  const kunci = nama.toLowerCase()
  const semua = () => tampilan.daftarPengaturan(
    pengaturan.DAFTAR.map(([n, , , label]) => [n, label, pengaturan.tampilNilai(n)]))
  if (!kunci) return rahasia(semua())
  if (!pengaturan.adaPengaturan(kunci)) {
    return balas(`Pengaturan *${kunci.slice(0, 30)}* tidak ada. Lihat daftarnya: *${p}pengaturan*`)
  }
  // daftar owner hanya boleh diubah dari nomor bot sendiri
  if (kunci === 'owner' && !pesan.key.fromMe) return balas('Daftar owner hanya bisa diubah dari nomor bot sendiri.')
  const isian = nilai.trim()
  const tersimpan = () => rahasia(`✅ Tersimpan.\n*${kunci}* : ${pengaturan.tampilNilai(kunci)}`)

  if (isian.toLowerCase() === 'reset') {
    pengaturan.kembalikanBawaan(kunci)
  } else if (kunci === 'harga' || kunci === 'owner') {
    const [a = '', ...b] = isian.split(/\s+/)
    if (!a || !b.length) return rahasia(tampilan.caraSetKhusus(kunci, pengaturan.tampilNilai(kunci)))
    if (kunci === 'owner' && !['tambah', 'hapus'].includes(a.toLowerCase())) {
      return rahasia(tampilan.caraSetKhusus(kunci, pengaturan.tampilNilai(kunci)))
    }
    const gagal = kunci === 'harga'
      ? pengaturan.ubahHarga(a, b.join(''))
      : pengaturan.ubahOwner(a.toLowerCase(), b.join(''))
    if (gagal) return balas(`⚠️ ${gagal}`)
  } else if (!isian || !pengaturan.ubah(kunci, isian)) {
    return rahasia(tampilan.caraSet(kunci, pengaturan.petunjuk(kunci), pengaturan.tampilNilai(kunci)))
  }
  if (kunci === 'saluran' || kunci === 'namasaluran') await gantiSaluran(sock)
  return tersimpan()
}

// ---------- jawab otomatis (owner) ----------
async function perintahOtomatis(sock, cmd, { jid, args, ekor, balas, rahasia }) {
  if (cmd === 'autobalas') {
    const mode = args[0]?.toLowerCase()
    const grup = jid.endsWith('@g.us')
    if (mode === 'on' || mode === 'off') {
      aturOtomatis(jid, mode === 'on')
      if (grup && mode === 'on') catatGrup(jid)
      return balas(`${mode === 'on' ? '✅' : '🔕'} Jawab otomatis ${mode === 'on' ? 'menyala' : 'dimatikan'} ${
        grup ? 'di grup ini' : 'di semua chat pribadi'}.`)
    }
    return rahasia(tampilan.statusOtomatis({
      pribadi: otomatisAktif('x@s.whatsapp.net'),
      grupIni: grup ? otomatisAktif(jid) : null,
      jumlahGrup: grupOtomatis().length,
      balasan: daftarBalasan().length,
      faq: daftarFaq().length,
      menunggu: menungguJawaban().length,
    }))
  }
  if (cmd === 'listbalasan') return rahasia(tampilan.daftarBalasanTeks(daftarBalasan()))
  if (cmd === 'hapusbalasan') {
    return rahasia(hapusBalasan(Number(args[0])) ? '✅ Balasan dihapus.' : `Nomornya tidak ada. Lihat *${p}listbalasan*`)
  }
  if (cmd === 'tambahbalasan') {
    const batas = ekor.indexOf('|')
    const kata = ekor.slice(0, Math.max(0, batas)).split(';').map((x) => x.trim()).filter(Boolean)
    const jawab = batas < 0 ? '' : ekor.slice(batas + 1).trim()
    if (!kata.length || !jawab) return rahasia(tampilan.caraBalasan())
    if (jawab.length > 1500 || kata.join('').length > 300) return rahasia('Kepanjangan. Persingkat ya.')
    const tersimpan = tambahBalasan(kata, jawab)
    if (!tersimpan) return rahasia('Balasan sudah penuh (100). Hapus yang tidak dipakai.')
    if (!tersimpan.length) return rahasia('Kata kuncinya harus berisi huruf atau angka.')
    return rahasia(`✅ Balasan disimpan untuk: ${tersimpan.join(', ')}`)
  }
  if (cmd === 'listfaq') return rahasia(tampilan.daftarFaqTeks(daftarFaq()))
  if (cmd === 'hapusfaq') {
    return balas(hapusFaq(Number(args[0])) ? '✅ FAQ dihapus.' : `Nomor FAQ tidak ada. Lihat *${p}listfaq*`)
  }
  if (cmd === 'tambahfaq') {
    const batas = ekor.indexOf('|')
    const tanya = ekor.slice(0, Math.max(0, batas)).split(';').map((x) => x.trim()).filter(Boolean)
    const jawab = batas < 0 ? '' : ekor.slice(batas + 1).trim()
    if (!tanya.length || !jawab) return balas(tampilan.caraFaq())
    if (jawab.length > 1500 || tanya.join('').length > 400) return balas('Kepanjangan. Persingkat ya.')
    if (!tambahFaq(tanya, jawab)) return balas('FAQ sudah penuh (50). Hapus yang tidak dipakai.')
    return balas(`✅ FAQ disimpan. Coba: *${p}tanya ${tanya[0]}*`)
  }

  const id = Number(String(args[0] || '').replace('#', ''))
  if (cmd === 'pertanyaan' || !Number.isInteger(id) || id < 1) {
    return rahasia(tampilan.daftarPertanyaan(menungguJawaban()))
  }
  const q = ambilPertanyaan(id)
  if (!q || q.status !== 'menunggu') return rahasia(`Pertanyaan #${id} tidak ada atau sudah selesai.`)
  if (cmd === 'lewati') {
    tutupPertanyaan(id, 'dilewati')
    return rahasia(`🗑️ Pertanyaan #${id} ditutup tanpa balasan.`)
  }
  const jawab = ekor.replace(/^\S+\s*/, '')
  if (!jawab) return rahasia(`Tulis jawabannya: *${p}jawab ${id} jawabanmu*`)
  const diGrup = q.jid.endsWith('@g.us')
  const teks = tampilan.balasanOwner(q, jawab)
  try {
    await sock.sendMessage(q.jid, diGrup
      ? { text: `@${nomor(q.pengirimJid)}\n${teks}`, mentions: [q.pengirimJid] }
      : { text: teks })
  } catch (err) {
    console.error('Balasan gagal dikirim:', err.message)
    return rahasia(`⚠️ Balasan #${id} gagal dikirim. Coba lagi.`)
  }
  if (!diGrup) jedaChat(q.jid)
  tutupPertanyaan(id, 'terjawab')
  return rahasia(tampilan.terjawab(q, jawab))
}

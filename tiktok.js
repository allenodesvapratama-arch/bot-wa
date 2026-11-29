// Memakai layanan pihak ketiga tikwm.com (tidak resmi, bisa berubah/mati).
const API = 'https://www.tikwm.com/api/'

export function cariLinkTiktok(teks) {
  for (const kata of teks.split(/\s+/)) {
    try {
      const url = new URL(kata)
      if (url.protocol === 'https:' && /(^|\.)tiktok\.com$/.test(url.hostname)) return url.href
    } catch { /* bukan URL */ }
  }
  return null
}

export async function infoTiktok(link) {
  const res = await fetch(`${API}?url=${encodeURIComponent(link)}`, {
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) throw new Error(`API TikTok ${res.status}`)
  const json = await res.json()
  if (json.code !== 0 || !json.data) throw new Error(json.msg || 'Video tidak ditemukan')
  return json.data
}

export async function unduh(alamat, maksMB = 100) {
  const res = await fetch(new URL(alamat, API), { signal: AbortSignal.timeout(10 * 60_000) })
  if (!res.ok) throw new Error(`Unduhan gagal ${res.status}`)
  const potongan = []
  let total = 0
  for await (const p of res.body) {
    total += p.length
    if (total > maksMB * 1024 * 1024) throw new Error('File TikTok terlalu besar')
    potongan.push(p)
  }
  return Buffer.concat(potongan)
}

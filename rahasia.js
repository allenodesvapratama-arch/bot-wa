// Info khusus owner tidak boleh terbaca orang lain. Kalau diminta dari grup atau
// chat orang lain, hasilnya dikirim ke chat pribadi owner.
export async function kirimRahasia(sock, pesan, text) {
  const jid = pesan.key.remoteJid
  const diriSendiri = `${sock.user.id.split('@')[0].split(':')[0]}@s.whatsapp.net`
  const tujuan = pesan.key.fromMe ? diriSendiri
    : jid.endsWith('@g.us') ? pesan.key.participant : jid
  if (tujuan === jid) return sock.sendMessage(jid, { text }, { quoted: pesan })
  await sock.sendMessage(tujuan, { text })
  return sock.sendMessage(jid, { react: { text: '📩', key: pesan.key } })
}

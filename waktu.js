// WIB = UTC+7, jadi tanggalnya berganti tepat jam 00.00 WIB
export const tanggalWib = (waktu = Date.now()) =>
  new Date(waktu + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)

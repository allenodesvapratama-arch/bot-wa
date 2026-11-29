# lenzzt bot untuk panel Pterodactyl

## Yang dibutuhkan
- Server dengan egg **Node.js**.
- Docker image **Node.js 20 atau lebih baru** (versi 18 ke bawah tidak bisa).
- ffmpeg di server (dicek otomatis saat bot menyala, lihat bagian "Kalau ada masalah").

## Pasang
1. Buka server di panel, menu **Files**.
2. **Upload** `panel-lenzzt.zip`, lalu klik titik tiga di file itu > **Unarchive**.
   File `index.js` harus langsung terlihat di folder utama (`/home/container`).
3. Menu **Startup**: **Main file** diisi `index.js`. Pilih Docker image Node.js 20 atau lebih baru.
4. (Boleh dilewati) buka `pengaturan-panel.txt`, isi `nomor=`, lalu Save.
5. Menu **Console** > **Start**. Pertama kali butuh beberapa menit untuk memasang paket.

## Login WhatsApp
1. Kalau console meminta nomor, ketik nomor bot (contoh `628123456789`) lalu Enter.
2. Tunggu sampai muncul **Kode pairing**.
3. Di HP: WhatsApp > **Perangkat tertaut** > **Tautkan perangkat** >
   **Tautkan dengan nomor telepon**, lalu masukkan kodenya.
4. Tunggu tulisan **lenzzt Bot aktif!** lalu coba ketik `.menu`.

Login cukup sekali. Sesi tersimpan di folder `sesi` (jangan dibagikan ke siapa pun).

## Jawab otomatis
Chat pribadi dibalas otomatis. Di grup, nyalakan dengan `.autobalas on`.

## Pindah dari Termux (supaya data premium tidak hilang)
1. Di bot lama ketik `.backup`. File backup masuk ke chat nomor bot sendiri.
2. **Matikan bot di Termux** (`npm stop`). Kalau dua-duanya menyala, pesan dibalas dobel.
   Kalau pernah memasang nyala otomatis, hapus juga: `rm ~/.termux/boot/lenzzt-bot.sh`
3. Nyalakan bot di panel dan login.
4. Di chat nomor bot sendiri, balas file backup tadi dengan `.restore`.
5. Yang tidak ikut backup: gambar QRIS buatanmu, gambar/video welcome, dan foto produk.
   Pasang ulang lewat menu masing-masing.

## Update script
Upload zip yang baru > Unarchive (timpa file lama) > Restart.
Folder `data`, `sesi`, dan `backup` tidak tersentuh.
`pengaturan-panel.txt` kembali kosong, tidak apa-apa karena sesi sudah tersimpan.
Pengaturan dari `.set` tetap ada. Kalau pernah mengedit `config.js` sendiri, salin dulu.

## Kalau ada masalah
- **ffmpeg tidak ada**: minta admin panel memakai image yang berisi ffmpeg, atau upload
  file `ffmpeg` dan `ffprobe` (Linux static, sesuai prosesor server) ke folder `bin`, lalu Restart.
- **Sesi keluar / kode pairing kedaluwarsa**: klik **Restart**, nanti diminta login lagi.
- **Tombol Start tidak meminta nomor dan tidak ada kode**: isi `nomor=` di
  `pengaturan-panel.txt`, lalu Restart.
- **Server mati sendiri saat mengolah video**: RAM server kurang. Pakai video lebih pendek
  atau naikkan RAM.
- **Error lain** (misalnya menyebut `ts-node`): kirim foto tulisan di console.

# Solace untuk laptop (Windows 10 dan 11, 64-bit)

**Pasang:** klik dua kali `dist/Solace Setup 7.0.1.exe`, lalu ikuti langkahnya. Ikon Solace muncul di Desktop dan Start Menu. Tidak butuh internet.

- `F11`: layar penuh atau jendela. Keluar: Esc, lalu **Exit the game** (atau `Alt+F4`). Game tersimpan otomatis.
- Save aplikasi terpisah dari save di browser. Pindahkan lewat Menu, Settings, Copy or load a save.
- Mencopot atau memperbarui aplikasi tidak menghapus save.

**Kalau game di `solace-remake` berubah:** jalankan `npm run single` di sana, lalu klik dua kali `BUILD-APP.bat` di sini. Nomor versinya ikut `package.json` di `solace-remake`; naikkan dulu nomornya di sana.

## Main bareng (server)

1. Klik dua kali `JALANKAN-SERVER.bat`. Muncul jendela **Solace Server** berisi kode.
2. Di game (laptop, HP, atau browser): **Join a friend**, ketik kode dan nama, lalu **Knock**.
3. Di jendela server, tekan **Izinkan**. Pemain yang sudah diizinkan boleh masuk lagi kapan saja.

- Halaman **Dunia**: buat, buka, salin, dan hapus dunia. **Pengaturan**: semua aturan. **Perintah**: ketik perintah seperti admin.
- Dunianya survival mulai dari hari 1. Ketik perintah di kotak **Perintah**, misalnya `/give Evarick wood 20`, `/gamemode creative all`, `/time day`. Daftarnya: `/help`.
- **Jadikan admin** membuat pemain bisa mengetik perintah dari dalam game (Enter atau `/`, di HP tombol Chat).
- Biarkan jendela server terbuka dan laptop tersambung internet. Menutupnya mematikan server.
- Semua dunia ada di folder `dunia-server`. Folder itu juga berisi tanda pengenal pemain, jadi jangan dibagikan ke umum.
- Kode bocor? Tekan **Ganti kode** di halaman Pengaturan. Semua pemain harus minta izin lagi. Tasnya kembali kalau mereka memakai nama yang sama.

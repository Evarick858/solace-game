# Solace untuk laptop (Windows 10 dan 11, 64-bit)

**Pasang:** klik dua kali `dist/Solace Setup 6.15.0.exe`, lalu ikuti langkahnya. Ikon Solace muncul di Desktop dan Start Menu. Tidak butuh internet.

- `F11`: layar penuh atau jendela. Keluar: Esc, lalu **Exit the game** (atau `Alt+F4`). Game tersimpan otomatis.
- Save aplikasi terpisah dari save di browser. Pindahkan lewat Menu, Settings, Copy or load a save.
- Mencopot atau memperbarui aplikasi tidak menghapus save.

**Kalau game di `solace-remake` berubah:** jalankan `npm run single` di sana, lalu klik dua kali `BUILD-APP.bat` di sini. Nomor versinya ikut `package.json` di `solace-remake`; naikkan dulu nomornya di sana.

## Main bareng (server)

1. Klik dua kali `JALANKAN-SERVER.bat`. Muncul jendela **Solace Server** berisi kode.
2. Di game (laptop, HP, atau browser): **Join a friend**, ketik kode dan nama, lalu **Knock**.
3. Di jendela server, tekan **Izinkan**. Pemain yang sudah diizinkan boleh masuk lagi kapan saja.

- Biarkan jendela server terbuka dan laptop tersambung internet. Menutupnya mematikan server.
- Dunianya ada di folder `dunia-server`. Folder itu juga berisi tanda pengenal pemain, jadi jangan dibagikan ke umum.
- Kode bocor? Tekan **Ganti kode** dua kali. Semua pemain harus minta izin lagi, dan tempat berdiri mereka direset.

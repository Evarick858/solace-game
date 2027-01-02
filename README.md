# Solace 6.12: Good Ground

Satu cahaya kecil melawan kegelapan yang sangat besar. Dunia balok 3D yang terlihat seperti pixel art, dilihat dari atas.

**Main paling gampang:** klik dua kali `Solace.html` (tanpa instal, tanpa internet).

**Versi untuk mengubah kode:** pasang Node.js, lalu klik dua kali `Mainkan Solace.bat`, atau `npm install` lalu `npm run dev` dan buka http://localhost:3118.
Buat ulang `Solace.html` setelah mengubah kode: `npm run single`.
Game tersimpan otomatis di browser. Bisa punya banyak dunia; save 2.0 muncul sebagai dunia "First light". Dunia tertentu: isi seed di layar New world.
Pindah save ke HP atau laptop lain: Menu, Settings, Copy or load a save.

| Tombol | Fungsi |
|---|---|
| WASD / panah | jalan |
| W dua kali, lalu tahan | lari cepat (energi berkurang perlahan) |
| Klik kiri / J | serang, tebang, gali, pasang, lempar kail (tahan untuk serangan kuat) |
| Shift / K | menghindar (sekali, lalu tunggu sekitar 4 detik) |
| F / klik kanan sekali | bicara, buka, nyalakan, baca papan, elus |
| Spasi | lompat |
| Arahkan mouse | pilih balok yang digali atau dipasang |
| Q | kekuatan Lumi (T untuk ganti kekuatan) |
| F di dekat perahu | naik, turun ke darat; sambil pegang kapak: bongkar perahu |
| Jalan ke arah tangga / menjauh | naik / turun tangga (Spasi: lepas) |
| N | langit bintang (skill) |
| L | jurnal |
| V | panggil rusa (butuh Whistle) |
| X | pasang obor di kakimu (mode cerita) |
| Tahan klik kanan + geser (atau , dan .) | putar kamera ke segala arah |
| Roda mouse | zoom; paling dekat = first person |
| 1-8 / Alt + roda mouse | ganti item |
| E, C, M, Esc | tas, crafting, peta, jeda |
| G | ganti kuas bangun |
| + / - | zoom |
| X, Z, Y, spasi 2x, klik tengah | khusus creative: katalog, undo, redo, terbang, salin balok |

Di HP, tombol sentuh muncul sendiri. Separuh kiri layar untuk jalan (ketuk sekali, lalu tekan lagi dan dorong untuk lari cepat), geser bagian layar lain untuk memutar kamera, cubit untuk zoom (cubit terus sampai first person). Ketuk angka level untuk skill, ketuk gambar Lumi untuk kekuatannya (tahan untuk ganti).

Gali tanpa tombol: diamkan jari di balok atau pohon selama 1 detik; alat yang cocok dipilih sendiri. Ketuk layar untuk menyerang ke arah itu; tombol besar menyerang ke arah stik.

Gali dan pasang di HP: tahan tombol aksi, muncul tanda "+", geser jari yang sama untuk memindahkannya. Posisi dan ukuran tombol bisa diatur: Menu, Settings, Move the buttons.

## Yang baru di 7.0.1: jendela server baru dengan banyak dunia

- **Banyak dunia dalam satu server:** buat, buka, ubah nama, salin, dan hapus. Kodenya tetap sama, pemain di dalam ikut pindah, dan tas terpisah di tiap dunia. Dunia yang dihapus masuk tempat sampah dulu.
- **Cadangan:** otomatis (lima terbaru untuk tiap dunia) atau manual, dan bisa dijadikan dunia lagi.
- **Dunia dari main sendiri:** tombol kotak di kartu dunia pada layar judul (laptop dan web) menyimpannya ke file; di server pilih **Ambil dari file**. Hewan, perahu, dan kereta belum ikut.
- **Pengaturan:** cara main, tas aman saat mati, panjang hari, waktu berhenti, cuaca, aturan tidur, siapa yang boleh masuk, jumlah pemain, dan daftar orang yang dikenal.
- Semua pemain dan server harus versi 7.0.1. Kode: `Solace Laptop/server` (`main.js` penyimpanan, `server.js` aturan, `ui.js` tampilan, `scene.js` lukisan dunia).

## Yang baru di 7.0: survival bareng dan perintah admin

- **Satu dunia, survival dari hari 1:** menebang, menambang, membangun, crafting, peti, berkebun, dan beacon berlaku untuk semua pemain. Tas, baju, nyawa, dan level milik masing-masing, disimpan di server.
- **Mati:** barang tertinggal di tubuh selama 20 menit, dan teman juga bisa mengambilnya. **Tidur:** pagi datang kalau semua yang ada di dalam tidur.
- **Perintah di jendela server:** `/gamemode`, `/give`, `/tp`, `/time`, `/weather`, `/heal`, `/kick`, `/ban`, `/op`, `/backup`, `/newworld`, dan lainnya (`/help`). Pemain yang dijadikan admin bisa mengetiknya di dalam game (Enter atau `/`, di HP tombol Chat).
- **Belum ada saat bareng (menyusul di 7.1):** monster, boss, dungeon, hewan, tunggangan, perahu, kereta, dan menara terakhir. Main sendiri tetap lengkap.
- Semua pemain dan server harus versi 7.0. Kode: `src/party.ts`, `src/share.ts`, `World.onOp` dan `World.carry` di `src/world.ts`, dan `Solace Laptop/server`.

## Yang baru di 6.15: main bareng, versi kecil

- **Server di laptop:** `JALANKAN-SERVER.bat` di folder `Solace Laptop` membuka jendela server dengan kode masuk, misalnya `LUMI-4827`. Dunia server disimpan di `Solace Laptop/dunia-server`, terpisah dari semua save.
- **Masuk:** di layar judul pilih **Join a friend**, ketik kode dan nama, lalu **Knock**. Pemilik server menekan **Izinkan**; setelah itu pemain diingat. Maksimal 4 pemain.
- Pemain saling melihat: gerakan, baju, senjata, nama di atas kepala, dan jarak kalau jauh. Jam sama untuk semua. Kalau sambungan putus, game mencoba masuk lagi sendiri.
- **Belum bisa:** membangun, menambang, peti, monster, hewan. Cuaca masih berbeda di tiap perangkat.
- Perangkat saling menemukan lewat server publik PeerJS dan STUN Google, lalu tersambung langsung (WebRTC). Tidak ada server penerus (TURN), jadi sebagian jaringan bisa menolak. Kode: `src/party.ts` dan `Solace Laptop/server`.

## Yang baru di 6.14

- **4 tunggangan:** kuda, beruang, gajah, dan Mosshorn (baru, langka, di Underlight Grove). Angka dan makanannya di `steeds.ts`.
- **Sistem jinak baru** untuk keempatnya: 30% marah tiap disuapi, sisanya jinak atau belum mau, dan tiap gagal menambah peluang 5%. Mereka tidak lari, tapi menyerang balik kalau dipukul (mengentak dulu 1 detik).
- **3 saddle:** kulit, besi, dan cahaya.
- **Memberontak** saat pertama dinaiki: tahan keseimbangan. Kalau terlempar, ada peluang harus dijinakkan ulang.
- **Keahlian** di tombol serang: kuda berlari kencang, beruang mencakar, gajah merobohkan pohon dan membawa tas 24 kotak, Mosshorn menerobos batu. Kode: `mount.ts`.

## Yang baru di 6.13

- **19 tanaman baru** (total 26): padi, jagung, wortel, kentang, tomat, bawang, kol, stroberi, terong, tebu, kapas, anggur, nanas, kopi, dan 5 tanaman fantasi. Datanya di `crops.ts`, bentuk dan ikonnya di `cropshapes.ts`.
- **Tanaman liar** tumbuh di semua biome dan memberi bibit, juga di dunia lama (hanya di tanah yang belum disentuh). Kode: `garden` di `world.ts`.
- **Tumbuh 2 hari** menurut kalender game, tidur ikut dihitung. Musim favorit memberi hasil lebih banyak.
- **19 makanan baru** dan beberapa resep lama berubah.
- **Pupuk** dari ternak yang diberi makan: tanaman siap 1,5x lebih cepat dan hasilnya bertambah.

## Yang baru di 6.12.1

- **Semua jenis tempat pasti ada.** Dunia baru selalu punya minimal 5 dari setiap bangunan (desa, kamp, reruntuhan, gua, oasis, kuil, kapal karam, dan lainnya), 5 kota bertembok, tepat 1 sarang untuk tiap boss, dan semua biome. Yang pertama lebih dekat rumah, sisanya makin jauh. Kode: `promises` di `structures.ts`.
- **Teleport Creative** selalu menemukan tempatnya, juga di dunia lama (dicari lebih jauh). Tekan tempat yang sama lagi untuk pindah ke yang berikutnya.
- Dunia lama tidak berubah.

## Yang baru di 6.12

- **Cangkul.** Benih cuma bisa ditanam di lahan yang sudah dicangkul. Batu dan tembaga: 1 kotak; besi dan obsidian: 3; berlian: 9.
- **Parit.** Gali tanah dari tepi danau atau sungai, airnya ikut mengalir sampai 12 balok. Lahan sampai 3 balok dari air selalu basah.
- **Lahan kering.** Tanaman berhenti tumbuh tapi tidak mati. Lahan kosong yang kering 2 hari kembali jadi tanah. Hujan dan watering can tetap menyiram.
- **Bucket.** Ambil air, tuang ke lubang untuk kolam kecil, atau siram lahan 3x3.
- **Sabit.** Memanen yang matang di depanmu (3x3 sampai 5x5) dan menanamnya lagi. Bisa menyerang, tapi lambat dan lemah.
- **Pagar** saling nyambung: lurus, sudut, miring, gerbang, naik turun satu balok, dan ke tembok. Hewan tidak bisa menyelinap lewat sudutnya.
- Kebun yang sudah ditanam sebelum 6.12 tetap tumbuh dengan aturan lama.

## Yang baru di 6.11

- Musuh harus melihat atau mendengar kamu dulu. Tanah, tembok, dan atap menghalangi pandangan mereka.
- Suara terdengar lebih jauh kalau kamu lari, menggali, atau bertarung. Dari balik tembok, suara keras yang dekat hanya memberi mereka perkiraan tempat (tanda "?").
- Kalau kehilangan kamu, mereka memeriksa tempat terakhir kamu terlihat, melihat sekeliling, lalu pergi.
- Mereka mencari jalan memutari tembok atau lewat pintu. Kalau tidak ada jalan, mereka menyerah.

## Yang baru di 6.10

- **Semua senjata Extreme dilemahkan 20%**: damage serangan biasa dan ulti, perlindungan saat mengayun dan saat ulti, lama beku Skyreach, dan seberapa sering Ashura memulihkan nyawa. Kecepatan serang dan jangkauan tetap.

## Yang baru di 6.9

- **Ashura jadi ungu**: blade, rantai, jejak, ledakan, bar, ikon dan ulti (`arms.ts`, `hue` 3 di `pixel.ts`). Blade-nya dibentuk ulang: lebih besar, lebih melengkung, bergerigi, dengan celah yang menyala.
- **Api ungu di serangan biasa** (`FireLine` dan `Embers` di `extreme-ult.ts`): rantai terbakar, makin cepat makin tinggi; tanah bekas lintasan blade ikut terbakar; musuh yang kena terbelah garis cahaya; apinya membesar dari gerakan pertama sampai keempat. Damage tidak berubah.
- Lingkaran peringatan musuh tetap merah saat dunia menggelap di semua ulti.

## Yang baru di 6.8

- **Energi senjata Extreme terisi 3x lebih lambat lagi** (`PACE` di `extreme-core.ts`): sekitar satu seperempat menit bertarung terus-menerus sampai penuh.
- **Energi juga bertambah sendiri** selama senjatanya dipegang, diam atau di jalan (`TRICKLE`): lima menit dari kosong sampai penuh. Energi tidak pernah turun lagi dan ikut tersimpan.
- Damage Heatstrike tidak lagi terlalu bergantung pada Heat, karena Heat sekarang naik pelan.

## Yang baru di 6.7

- **Tiga ulti dibuat ulang** supaya sekelas dengan All Six. Dunia menggelap dan hanya satu warna yang tersisa (emas, es, atau api; `Arm.hue`), kamera ikut bergerak (`Arm.lens`). Lukisannya ada di `extreme-ult.ts`.
- **Dawnpiercer: Daybreak.** Lingkaran sihir besar di langit, lima belas lingkaran kecil di sekelilingnya, sekitar 450 anak panah ke musuh dan tanah sejauh 13 blok. Lalu hening, semua lingkaran jadi satu, dan satu panah raksasa jatuh ke bos atau musuh terkuat. Pemain bebas bergerak sesudah panah pertama.
- **Skyreach: Deep Winter.** Lantai kotak diganti satu lapisan es alami (retak, keruh, tepi berjari; `IceSheet`). Sesudah semua membeku, duri es kurus sampai 6 blok tumbuh satu per satu, di bawah musuh dan di antaranya, lalu pecah bersama esnya. Efek damage dua kali lipat dipendekkan jadi 5 detik untuk mengimbangi duri.
- **Heatstrike: Small Volcano**, pengganti Molten Slam. Palu api raksasa jatuh, tanah terbelah ke delapan arah, gunung berapi tumbuh dan melempar batu lava ke musuh 2,6 detik, lalu meletus.

## Yang baru di 6.6

- **Empat senjata Extreme disetarakan** berdasarkan ukuran, bukan perasaan. Kira-kira 65 sampai 75 damage per detik ke satu musuh; tiap senjata paling unggul di satu hal dan kartu barangnya menyebutkan itu ("Best at").
- **Ashura**: damage saat dikepung dan damage All Six ke banyak musuh diturunkan; ledakan depan diperkuat. All Six lebih besar kalau yang terkait hanya sedikit, atau bos.
- **Heatstrike**: menerima damage 45% lebih sedikit selama mengayun, melangkah ke arah musuh, pantulan dikurangi, dan tidak lagi memukul ke belakang kalau di sana tidak ada siapa-siapa.
- **Skyreach**: selama 6 detik setelah Deep Winter, semua yang terkena (bos juga) menerima damage dua kali lipat dari pukulan biasa.
- **Dawnpiercer**: jangkauan panah, bidikan, pecahan dan hujan cahaya 21 blok (dulu 10 sampai 15), dengan damage yang sama di semua jarak.

## Yang baru di 6.5

- **Serangan Ashura jadi empat gerakan berurutan**, semua setinggi badan musuh (`extreme-ashura.ts`, fungsi `way`): (1) kedua blade menyapu dari belakang ke depan, masing-masing di sisinya; (2) satu putaran penuh; (3) putaran tahap kedua, lebih lebar dan cepat; (4) seperti yang pertama, tapi kedua blade bertabrakan di depan dan meledak, terlempar lagi ke belakang lewat kedua sisi, bertabrakan dan meledak lagi, lalu ulang. Satu ketukan = satu gerakan; ditahan = berurutan terus. Lemparan ke depan yang lama dihapus.
- **All Six**, pengganti Unchained. Dunia menggelap dan hanya merah yang tersisa (`uRage` di `pixel.ts`), kamera mendekat, empat rantai merah keluar dari punggung. Enam rantai mengait semua musuh sampai 10,5 blok, satu tarikan, enam tebasan makin cepat, hening, satu putaran enam blade. Musuh berat dan bos tidak terseret; pemain yang tertarik ke mereka. Kalau terputus di tengah, 40% Wrath kembali.

## Yang baru di 6.4

- **Ulti dengan menahan tombol serang.** Semua senjata Extreme: bar energi penuh, lepas tombol, lalu tekan dan tahan 0,65 detik (tombol aksi di HP; klik kiri atau J di laptop). Cincin di tombol menunjukkan berapa lama lagi. Ketukan biasa tetap serangan biasa dan tidak memakan energi. Tombol R dan ketukan di bar dihapus.
- **Energi terisi 3x lebih lambat** di Ashura dan Heatstrike; Skyreach dan Dawnpiercer dapat bar baru (Frost, Light) dengan tempo yang sama. Bar yang sudah penuh tidak turun lagi.
- **Skyreach: Deep Winter.** Tongkat diputar di atas kepala sambil memanjang; tanah membeku dari tempat pemain sejauh ujung tongkat (11 blok). Musuh di atas es melambat, lalu semuanya membeku 3,6 detik. Damage kecil. Bos tidak pernah membeku, hanya melambat.
- **Dawnpiercer: Lighthouse.** Satu anak panah naik dan jadi lampu mercusuar di atas pemain; dua sorot cahaya menyapu 1,5 putaran, lalu lampunya jatuh ke musuh yang nyawanya paling besar.

## Yang baru di 6.3

- **Ashura dirancang ulang** (`extreme-ashura.ts`). Serangan biasa: tahan tombol dan kedua blade melayang di ujung rantai ke segala arah tanpa pola (datar, miring, lewat atas kepala), makin lama makin lebar. Lepas setelah sekitar satu detik: keduanya melesat ke depan dan menyeret musuh ringan. Tidak ada lagi yang menancap ke tanah. Rantainya simulasi tali sungguhan (`Chain`), jejaknya mengikuti blade (`Ribbon`). Kecepatan damage sama seperti dulu.
- **Unchained**, pengganti ulti lama (iblis dan tulisannya dihapus). Rantai putus, kedua blade berburu sendiri sampai 4 detik dan melilit musuh dengan benang merah; musuh ringan tertahan di tempat. Blade pulang, hening setengah detik, lalu semua benang menegang dan memotong yang terlilit.

## Yang baru di 6.2

- **Biome baru: The Unburied.** Tanah para undead: rumput pucat, barisan makam, jalan tua, pohon putih, lampu dan lilin sian, dan bunga merah (spider lily). Satu tempat per dunia, sekitar 650 sampai 1.500 langkah dari rumah, dijauhkan dari desa, sarang bos dan laut. Di dunia lama, biome ini mencari tempat yang belum pernah dijelajahi atau dibangun.
- **Undead.** Nyawa 3, serangan seperempat hati, jalannya sangat pelan. Selalu sekitar 80 sampai 88 sekaligus, siang atau malam, beacon menyala atau tidak (turun sampai paling sedikit 48 kalau perangkat mulai berat). Keluar dari tanah, tidak pernah habis.
- **Undead Knight.** Pedang dan zirah, nyawa 26, serangan 1 hati, 10% lebih cepat dari undead. Paling banyak 4 sekaligus. Zirahnya menahan 25% pukulan ringan.
- **Giant Undead.** Nyawa 95, serangan 2 hati, paling lambat. Menghantam tanah, menyapu dengan lengan, dan melempar batu nisan. Jarang: satu saja, kira-kira tiap 4 sampai 6,5 menit. Saat tumbang, beberapa undead merangkak keluar.
- **Kamera (6.2.2).** Batas zoom menjauh dikurangi 20% (`ZOOM_MAX` di `ui.ts`, 1,7 menjadi 1,36).
- **Joystick dan cubit (6.2.3).** Joystick dimulai di pojok kiri bawah (42% lebar, dua pertiga tinggi layar; `walkSide` di `game.ts`) dan tetap mengikuti ibu jari ke mana pun. Di atasnya untuk kamera dan cubit. Dua jari yang mendarat bersamaan lalu saling mendekat dibaca sebagai zoom menjauh, walaupun satu jari ada di pojok joystick (`closing`).
- **Kecepatan senjata (6.2.4).** Pedang, belati dan tombak dulu memakai tempo kerja (sekitar 4 tebasan per detik) begitu ada rumput atau pohon di depan dan tidak ada musuh dekat; itu dihapus. Semua jeda biasa diperpanjang (`beat` di `STEPS`) dan pukulannya dikuatkan sebanding. Mengetuk cepat dengan kapak atau beliung tidak lagi mengulang ayunan tanpa hasil. Senjata Extreme tidak disentuh.
- Tally menjual peta ke sana (18 koin dan 4 tulang). Di mode kreatif: Catalogue > World > The Unburied.
- Skull post mencegah mereka bangkit di sekitarnya.

## Yang baru di 6.1
- **Serangan mengarah sendiri (6.1.4).** Di HP (dan tombol J) pukulan, panah, dan senjata besar menuju musuh terdekat yang terlihat; empat sudut pucat di kakinya menunjukkan siapa. Ketuk musuh dua kali (di komputer: klik dua kali) untuk mengunci; tandanya cahaya biru Lumi dan panah. Kunci lepas saat musuh mati, lari jauh, atau diketuk dua kali lagi. Bisa dimatikan: Settings, Fighting, "Aim at the nearest foe". Kode: `lockmark.ts`, `pick`/`lock` di `enemies.ts`, `autoFoe` di `game.ts`.
- **Kecepatan senjata (6.1.6).** Tiap jenis punya irama dan jeda sendiri (`beat` di `STEPS`, `weapons.ts`): belati rentetan cepat, pedang stabil, tombak terukur, kapak sekali berat per detik, busur perlu ditarik dulu. Tiap pukulan lebih kuat sebagai gantinya. Kerja (menebang, menambang) tetap secepat dulu, senjata Extreme tidak disentuh. Jedanya terlihat di tombol serang, dan menghindar memotongnya.
- **Joystick lebih luas.** Lingkarannya ikut ibu jari (areanya diatur ulang di 6.2.3). Zoom hanya kalau dua jari berdekatan benar-benar merenggang atau merapat.
- **Crafting 3D, menggantikan jendela daftar resep.** Kamera melihat ke meja dari atas, tas terbuka di kiri, bahan digeser ke tempatnya, dan cahaya Lumi yang mengerjakan alatnya. Semua 233 resep bisa dibuat. Bahan baru diambil saat barang selesai, jadi keluar di tengah jalan tidak merugikan.
  - **Handcraft** dan **Workbench:** susun bahan di kain. Alat dan senjata mengikuti bentuknya (kepala di atas, gagang di bawah); untuk yang lain cukup jenis bahannya. Kalau bisa jadi beberapa barang, game bertanya yang mana.
  - **Forge:** lebur di api, pompa, lalu pukul di landasan (senjata), di cetakan kayu (baju), atau tuang ke pasir (lainnya). Celup air, lalu pasang kayu atau kain.
  - **Campfire:** dua bahan atau lebih ke panci lalu diaduk; satu bahan ke wajan lalu dibalik dua kali.
- **Buku resep** di setiap meja (ketuk bukunya, atau tekan R). "Show me" menunjukkan tempat tiap bahan. Barang yang sudah pernah dibuat bisa dibuat lagi langsung dari buku: 1, 5, atau sebanyak mungkin.
- **Pelajaran pertama** dari Lumi, sekali untuk tiap jenis meja, dengan bahan pinjaman. Hasilnya boleh disimpan.
- **Mode creative:** semua bahan tersedia di tiap meja dan tidak pernah habis.
- **Alas mengikuti tempat.** Rumput, pasir, salju, batu, jalan, papan lantai: alas di semua meja sama dengan yang kamu injak, ikut musim, kegelapan, dan gua (`bench-floor.ts`).
- Kode: `benches.ts` (keempat meja), `bench-kit.ts` (alat dan model), `bench-recipes.ts` (aturan), `bench-ui.ts` (buku, pelajaran, tulisan). Suara khusus belum dibuat.

## Yang baru di 6.0
Tentang menjelajah. Tata letak baru (bos jauh, tempat langka, pintu) hanya ada di **dunia baru**. Dunia lama tetap seperti semula, tapi dapat semua yang lain.
- **Misi hanya perkenalan:** kayu, bengkel, slime, beacon pertama, desa, alat tembaga. Setelah itu bebas; tidak ada lagi panah ke bos. Save lama dipindahkan otomatis. Beacon terakhir tetap terbuka sendiri setelah ketiga bos kalah.
- **Bos jauh:** Hollow Keep 1.500-2.000 m, Drowned Galleon 2.500-3.200 m, Dragon Nest 3.500-4.500 m. Bangunan besar lain jauh lebih jarang.
- **Tally, penjual peta** (`peddler.ts`): di desa pertama tiap hari ganjil, di desa lain kadang-kadang. Petanya dibayar koin dan barang temuan, dan hanya menunjukkan lingkaran, bukan titik. Peta Dragon Nest butuh sobekan peta yang hanya ada di Yesterday.
- **Dimensi baru, Yesterday** (`yesterday.ts`, `evening.ts`, `evening-life.ts`): malam sebelum semua beacon padam. Masuk lewat pintu yang berdiri sendiri di padang, atau pintu buatan sendiri. Tidak ada monster. Sekitar 7 menit terang, 3 menit gelap merayap dari cakrawala, lalu terlempar pulang tanpa kehilangan barang. Satu langkah di sana sama dengan empat langkah di dunia nyata, jadi bisa dipakai sebagai jalan pintas.
- **Lilin Mimpi:** tiap masuk Deep Dream memakai satu Dream candle, malam hari, di beacon menyala mana pun atau di kasur. Yang pertama hadiah dari Lumi. Resep di api unggun: 2 madu, 1 stardust, 1 light shard; Tally juga menjualnya.
- **Monster diatur ulang:** siang tiap 12-20 detik paling banyak 3, malam tiap 6-9 detik paling banyak 6, muncul 22-28 m darimu. Setelah tiga dikalahkan, daerah itu tenang setengah hari. Kekuatan naik dalam lima lingkar jarak (600, 1.500, 2.500, 3.500 m), dan tidak lagi naik tanpa batas.
- **Hal kecil di jalan** (`trails.ts`): asap, jejak kaki, tumpukan batu, tenda kosong, batu berukir, pedagang tersesat, burung berputar, nyanyian malam.

## Yang baru di 5.9
- **Intro cerita baru:** film 3D 30 detik dari mesin game sendiri. Planet voxel penuh cahaya, yang paling terang mati, kegelapan merambat, lalu kamera turun ke Lumi di padang tempat kamu mulai. Menggantikan intro malam badai. Kodenya: `src/planet.ts` (planet) dan `src/prologue.ts` (kamera, waktu, teks).
- **Lumi yang bercerita:** tiga kalimat sebelum film dan tiga sesudahnya, di `BEFORE` dan `AFTER` dalam `src/prologue.ts`. Ketuk atau tekan Spasi untuk lanjut, Skip untuk melewati semuanya.
- Musiknya ditulis khusus. Tiga versinya ada di `docs/musik-intro`; yang terpasang `tembang`. Menggantinya: `node scripts/add-clip.mjs music/intro docs/musik-intro/waltz.ogg 33`, lalu `npm run single`.

## Yang baru di 5.8.1
- **Ketuk untuk menyerang (sentuh):** dengan senjata di tangan, serangan mengarah ke titik yang diketuk. Di area stik, ketukan di tanah kosong menunggu 0,2 detik, karena bisa jadi itu awal dari lari.
- **Gali dengan menahan jari** sekarang 1 detik, dulu 2.
- Petunjuk lari di awal cerita dihapus. Cara lari tetap ada di Settings, Controls.

## Yang baru di 5.8
- Intro cerita pertama (malam badai), sejak 5.9 diganti film baru.

## Yang baru di 5.7
- **Kucing hitam** berjalan di layar setiap kali game memuat: saat dibuka, setelah intro, masuk dunia, pindah lewat beacon, bangun setelah mati, dan masuk mimpi. Ia pergi setelah dunianya siap dilihat. Gambarnya ada di awal `index.html`.
- **Semua panel didesain ulang:** permukaan gelap polos, sudut lembut, dan satu warna emas untuk hal yang penting. Tampilannya diatur di bagian akhir `src/ui.css`.

## Yang baru di 5.6
- **Laut jauh lebih luas** (dunia baru): menyeberangi laut utama dengan perahu layar makan waktu lebih dari 4 menit.
- **Jarak pandang:** Settings, View distance. "Full detail" mengatur sejauh apa benda digambar lengkap, dan "Farthest" menambah pemandangan jauh. Pohon dan bangunan jauh juga lebih mirip aslinya.
- **Highmere** sekarang kota bertembok dengan wali kota, bukan kerajaan. Desa dan kota didesain ulang (dunia baru).
- **12 dekorasi baru** yang bisa dibuat: sumur, air mancur, gerobak, tumpukan kayu, jemuran, gapura mawar, orang-orangan sawah, rumah burung, kotak surat, meja piknik, pohon hias, kotak bunga.
- **Minggu pertama aman:** sampai hari ke-7 hanya slime yang muncul di alam terbuka.
- **Darah monster** seperti bellback, orc, dan golem diturunkan.
- Lubang galian tidak lagi tembus pandang. Intro studio diputar saat game dibuka.

## Yang baru di 5.5

- **Rumah perahu (Ship's keel):** pasang di air dalam yang luas. Geladaknya balok biasa: bangun kamar, dapur, kebun, dan kandang di atasnya. F di kemudi untuk angkat jangkar; semua isinya ikut berlayar. F lagi untuk turunkan jangkar. Geladak bisa diperlebar dua kali lewat kemudi.
- **Rel kristal dan kereta:** rel menyambung sendiri, termasuk belokan dan naik/turun satu balok. Pasang Light cart di rel, lalu gerbong penumpang, barang, atau hewan di dekatnya. F untuk naik, W/S untuk maju/mundur. Kereta berhenti sendiri di beacon yang menyala; tekan lagi untuk lanjut. Kapak + F: lepas gerbong terakhir.
- **Laut lebih hidup:** kabut, tiga ikan laut baru, dan peta harta di dalam botol. Bangkai kapal ada di dunia baru.
- **Katrol** di tepi tempat tinggi, dan **mercusuar kecil** yang terlihat dari jauh dan di peta.

## Yang baru di 5.4

- **Laut (dunia baru):** laut seluas beberapa biome, dengan pulau kecil, pohon palem, karang, dan rumput laut. Berenang jauh menguras energi; kalau habis, kamu terluka pelan-pelan.
- **Rakit dan perahu layar:** pegang, lalu serang ke arah air untuk memasangnya (bisa juga sambil berenang). F untuk naik. Perahu layar paling cepat searah angin; bendera kecil menunjukkan arahnya. Perahu yang ditinggal terlihat di peta.
- **Tangga, tangga tali, jembatan tali:** tangga tersusun ke atas di dinding, tangga tali terulur ke bawah dari tepi, jembatan tali dipasang selangkah di depan kaki.
- **Lantern elder (dunia baru):** pohon raksasa dengan dahan datar untuk rumah pohon. Satu selalu ada di sekitar rumah.
- **Menanam pohon:** sapling jadi pohon dalam 2 hari, elder seed jadi pohon raksasa kecil dalam 4 hari (juga di dunia lama). Beri ruang di sekelilingnya.

## Yang baru di 5.3
- **Batu** dinaiki otomatis sambil jalan. Pohon tetap menghalangi.
- **Gua**: pandangan sampai sekitar 46 balok, tapi hanya ruang yang tersambung denganmu.
- **Monster malam**: daerah yang sudah diterangi beacon tetap didatangi monster saat malam (paling banyak 3, hilang pagi hari, tidak di desa atau kota). Daerah yang masih gelap didatangi siang dan malam, dan lebih ramai.
- **Mati**: semua barang dan armor tertinggal di tubuhmu. Buka seperti peti dalam 20 menit waktu bermain. Letaknya ditandai tengkorak di peta.
- **Deep Dream** (tidur di beacon) tidak lagi memberi koin, bijih, atau barang monster. Gantinya efek Well rested (menambang dan menebang 25% lebih cepat, lari lebih ringan) yang makin lama kalau mimpinya makin dalam, dan satu hadiah sekali saja tiap lima lantai.

## Perbaikan di 5.2.2
- Menabrak pohon atau batu: berhenti diam, tidak lagi melompat-lompat di tempat. Batu dan benda rendah bisa dilompati dan dinaiki.
- Di gua, terowongan di bawah atau di atas yang tidak tersambung denganmu disembunyikan.
- Zoom in sampai kamera di bawah langit-langit: langit-langitnya tetap utuh. Zoom out melewatinya: langit-langitnya dibuka.

## Perbaikan di 5.2.1
- Berdiri di bawah tebing, di mulut gua, atau di tangga rumah pohon tidak lagi dianggap masuk gua, jadi pandangan tidak mendadak gelap dan pendek.

## Yang baru di 5.2: lari dan cara memegang senjata
- **Lari cepat**: 45% lebih cepat dari jalan biasa. Energi penuh cukup untuk sekitar 7 detik.
- **Energi** terisi 30% lebih lambat. Setelah lari, masih bisa menghindar sekali selama energi tersisa minimal sepertiga.
- **Pedang dan belati** dibawa dengan sisi tajam ke bawah. **Ashura** punya cara berdiri dan berlari sendiri, satu bilah di tiap sisi.

## Yang baru di 5.1: gerakan, gua, dan hidup dari tanah
- **Gerakan baru untuk semuanya**: tiap jenis senjata punya rangkaian jurus sendiri, tiap alat punya ayunan sendiri, siku dan lutut menekuk, plus gerakan berenang, meluncur, menanam, menyiram, memberi makan, dan lainnya.
- **Gua**: hanya ruang yang tersambung dan dekat denganmu yang terlihat. Peta kecil menggambar lorong yang sudah dilewati dan jalan keluar. X memasang obor, barang jatuh tertarik dari lebih jauh, dan lorong digali setinggi dua balok.
- **Dataran tinggi dan danau** di dunia baru. Pohon 20% lebih tinggi di semua dunia.
- **Kebun**: kaleng siram (tanah basah tumbuh sekitar dua kali lebih cepat), tiap tanaman punya musim kesukaan, tanaman baru Frostkale.
- **Dapur**: 6 makanan baru, hampir semua masakan punya efek sendiri, dan meteran kenyang. Lapar hanya mengurangi bonus, tidak pernah melukai.
- **Ternak**: gerbang pagar, kotak telur, dan palungan yang diisi. Hewan kenyang memberi dua kali lipat dan anaknya lebih cepat besar.
- **Musim dingin**: kompor berbahan kayu (hangat, memasak, dan tanaman di dekatnya tetap tumbuh) dan larder (lemari makanan yang menyiapkan sarapan).

## Yang baru di 5.0: dunia lapang, gaya lebih dewasa
- **Dunia baru lebih luas**: wilayah sekitar dua kali lebih luas dari 4.9, dan kebanyakan berisi 0 sampai 2 bangunan (mercusuar tidak dihitung). Dunia lama tidak berubah.
- **Desa dan kota Highmere dirancang ulang** untuk dunia baru: rumah kayu dan batu dengan halaman, jalan lebar, dan kastil batu dengan tembok pertahanan.
- **Karakter dan warga** berproporsi dewasa, wajahnya lebih tenang, warna kain dan bangunan lebih redup. Ini berlaku di semua dunia.
- **Tutorial baru** berupa daftar kecil yang tercentang saat dilakukan, dan kata-kata Lumi ditulis ulang.
- Lumi 4x lebih kecil. Menghindar hanya sekali sebelum menunggu. Tas pindah ke E, kekuatan Lumi ke Q.
- Menebang dan menambang 50% lebih lama, makin cepat dengan alat yang lebih bagus, dan jauh lebih lama dengan alat yang salah.

## Yang baru di 4.9: semua suara diganti
- Tidak ada lagi suara buatan rumus komputer. Semua suara dan musik sekarang berasal dari rekaman asli (sumbernya di `docs/SOUND-CREDITS.md`, semuanya CC0 atau domain publik).
- **Musik baru**: 32 potongan musik untuk judul, 11 biome, malam, kegelapan, gua, mimpi, pertarungan, keempat boss (tiga babak), dan saat mercusuar menyala. Dimainkan dengan rekaman harpa, strumstick, recorder, ocarina, psaltery, kalimba, biola, cello, horn, gendang, dan lainnya.
- **Alam**: burung, serangga, katak, serigala, angin, dan hujan mengikuti tempat, jam, musim, dan cuaca. Kegelapan membuat alam diam; setelah mercusuar menyala, burung kembali satu per satu.
- **Tiap hewan dan tiap musuh punya suara sendiri**, dan pukulan berbunyi sesuai bahannya: batu, tulang, lendir.
- Suara terdengar dari arahnya, makin jauh makin redup, dan bergema di dalam gua.
- Diperbaiki: pukulan yang kena musuh dulu tidak berbunyi sendiri; putaran kedua serangan berputar dulu terlalu sakit.

## Yang baru di 4.8: semua tentang armor
- Armor sekarang empat bagian: **helm, chestplate, leggings, boots**. Ada **12 set lengkap** (48 bagian), termasuk Bone, Tidal, Spirit, dan Diamond yang diilhami Solace lama. Semua model dan ikon digambar ulang.
- Dua bagian dari set yang sama memberi bonus kecil, empat bagian memberi bonus penuh. Set boleh dicampur. Tombol **Wear all** memakai semuanya sekaligus, dan ikon mata menyembunyikan helm.
- Save lama: satu baju lama otomatis menjadi keempat bagiannya.
- Diperbaiki: item di tangan dan armor yang tidak ikut berganti di mode creative; hujan, salju, dan hujan es yang hilang di depan langit.
- Aplikasi laptop: tombol **Exit the game** di menu jeda dan layar judul.
- Kode: `src/armor.ts` (semua data set), `src/armor-models.ts`, `src/armor-icons.ts`, `src/fall.ts` (hujan). Halaman uji: `dev/armor.html`, `dev/armor-icons.html`.

## Yang baru di 4.7: negeri yang luas
- Di **dunia baru**, tiap biome sekitar 8x lebih luas, dan batasnya berkelok alami. Kesebelas biome tetap selalu ada.
- Desa, mercusuar, dan boss tetap serapat dulu.
- Dunia yang dibuat sebelum 4.7 tidak berubah sama sekali (`save.gen` 1-4; dunia baru memakai 5, lihat `src/world.ts`).

## Yang baru di 4.6: semua tentang senjata
- **Semua senjata dan alat digambar ulang:** ikon, bentuk di tangan, dan efeknya kini memakai warna yang sama (`src/arms.ts`). Inti sihir hanya menambah percikan, tidak lagi mengganti warna senjata.
- **Empat senjata Extreme dari Solace pertama kembali**, dibuat di tempa dari peninggalan boss:

| Senjata | Gaya | Peninggalan |
|---|---|---|
| Ashura | dua blade berantai, ulti All Six | Warden's link |
| Skyreach | tongkat es yang memanjang, ulti Deep Winter | Drowned pearl (Widow) |
| Heatstrike | palu tempa, ulti Small Volcano | Dragon's heart |
| Dawnpiercer | busur cahaya tanpa anak panah, ulti Daybreak | First light (The Dark) |

  Di dunia lama, peninggalan dari boss yang sudah kalah diberikan otomatis. Senjata Extreme tidak bisa dipasangi inti.
- **Shadowbane** (8,8) dan **Widow's cutlass** (10) lebih kuat, dengan jurus baru.

## Yang baru di 4.5

- **Jauh lebih lancar:** gambar akhir dihitung sekali per piksel besar, bukan per piksel layar, dan bayangan digambar setiap dua frame.
- **Boss lebih cepat selesai:** darah Warden 840 > 620, Widow 1200 > 880, Dragon 2100 > 1250, The Dark 2700 > 1700. Pola serangan tidak berubah.
- **HP tegak:** kamera mundur sampai sekitar sepuluh balok muat di lebar layar.

## Yang baru di 4.4
- **Dunia lebih lega** (hanya dunia baru): luas wilayah 4 kali lipat, dan tempat-tempat jauh lebih jarang dengan jarak minimum di antaranya. Dunia lama tidak berubah.
- Nama wilayah baru muncul setelah beberapa detik di sana, bukan saat sekadar melewati ujungnya.
- Damage senjata pemain turun 10%.

## Yang baru di 4.3
- **Tiap bos punya 3 fase** menurut nyawanya (66% dan 33%): 4 jenis serangan di awal, lalu 6, lalu 8. Total nyawa tidak bertambah.
- **Efek piksel baru**: tebasan, ledakan, dinding air, pilar api, petir, retakan, dan puing digambar kotak demi kotak dengan tepi gelap dan inti terang. Efek pedang, kapak, tombak, dan batu inti ikut berubah.
- **Suara buatan khusus** untuk tiap serangan bos dan senjata, dan musik bos makin tegang tiap fase.
- **Cakrawala**: pilihan View distance baru, Horizon. Game mengurangi jarak sendiri kalau perangkat tidak kuat (bisa dimatikan di Settings).

## Yang baru di 4.2
- **Ruang sebelum bos**: Hollow Warden, Salt Widow, Ash Dragon, dan The Dark kini ada di ujung rangkaian ruang berisi teka-teki, jebakan, gelombang monster, dan juara. Arena baru terbuka setelah semuanya selesai.
- **Dinding kegelapan**: begitu bos bangun, arena tertutup sampai bos atau pemain mati. Tidak bisa digali, dibangun, diterbangi, atau ditinggal lewat peta.
- **Where You Were Not**: dunia The Dark di bawah beacon terakhir.
- **Kerajaan Highmere**: kota dengan raja, kapten, tugas, gelar, dan zirah Dawnguard plate.
- **Pemandangan jauh**: bukit, hutan, sungai, dan bangunan terlihat sampai ratusan blok. View distance: Near, Far, Very far.
- **Badai dan kabut** makin tebal menurut jarak dan menyatu dengan langit.

## Yang baru di 4.1
- **Kamera bebas**: putar ke segala arah dengan menggeser layar, dari atas sampai sejajar tanah. Tombol putar kamera dihapus.
- **First person**: zoom sampai paling dekat. Barang yang dipegang terlihat di tangan.
- **Langit**: awan, matahari, bulan, dan bintang kotak, warna berubah sesuai jam, cuaca, dan musim.
- Kamera mendekat sendiri kalau terhalang bukit atau tembok.
- Settings baru: Camera speed, Flip camera drag, View distance (pilih Near kalau berat).

## Yang baru di 4.0
- **5 musim**: Bloomtide (semi), High Sun (panas), Amberfall (gugur), The Long White (dingin), dan Starveil (musim fantasi, 2 hari). Satu tahun = 18 hari. Tanah, pohon, cuaca, hewan, dan kebun ikut berubah.
- **16 cuaca**: hujan, badai, kabut, angin, salju, badai salju, hujan es, badai pasir, panas, kelopak, spora, abu, aurora, hujan bintang, pelangi, cerah. Badai salju bikin kedinginan: cari api atau pakai Fur coat.
- **6 bioma baru**: Tanglewild (hutan rimba), Candle Fen (rawa), Lion's Gold (sabana), Underlight Grove (hutan jamur bercahaya), The Shardlands (kristal), Cinder Reach (abu dan lava). Total 11.
- **12 jenis tempat baru**, semuanya punya fungsi: pemandian air panas, oasis, kuil bulan, kuil rimba, pos panggung, observatorium, cincin peri (teleport), menara kristal, karavan, rumah pohon, kapal karam, tulang raksasa.
- **62 jenis hewan** (44 nyata, 18 fantasi): bisa diburu, diperah, dicukur, diberi makan, dan dijinakkan. Hewan jinak memberi hadiah harian, bisa punya anak, dan sebagian ikut bertarung. Catatannya di jurnal, tab Animals.
- **42 tanaman dan pohon baru**, 25 makanan baru, 2 baju zirah baru, 12 balok baru, 6 perabot baru.
- **Monster ada gunanya**: sutra, sengat, sayap, jantung es, jantung batu, dan tanduk dipakai untuk resep.
- **Gua lebih tenang**: monster jauh lebih jarang, tidak muncul dekat obor, dan area yang sudah dibersihkan sepi sampai besok. Skull post menahan monster di mana saja.
- Dunia lama tetap aman: bioma dan tempat baru baru muncul lebih dari 300 langkah dari awal. Di dunia baru mulai sekitar 80 langkah.

## Yang baru di 3.1
- Karakter, atap, pohon, dan perabot semuanya berbentuk balok kotak.

## Yang baru di 3.0
- **Kursor bangun**: gali dan pasang tepat di titik "+", termasuk lurus ke bawah. Tanah di depan kamera terpotong saat kamu di dalam lubang.
- **Mode creative**: katalog semua barang, terbang, kuas (satu, cat, garis, kotak, salin), undo/redo, atur jam dan cuaca, panggil makhluk, pindah tempat, dunia datar.
- **Editor karakter**: rambut, mata, kulit, wajah, baju, celana, sepatu, punggung, topi. Bisa diubah lagi dari menu.
- **Banyak dunia** dari layar judul.
- **Balok, pohon, dan desa didesain ulang**, bioma baru Blossom Vale, 15 balok bangunan dan 16 perabot baru.
- **Kebun**: 4 tanaman, 4 masakan baru, 3 di antaranya memberi efek sementara.
- **Harapan harian Lumi** (jurnal, tab Today), **mode foto**, **duduk** di kursi dan bangku.
- **Semua panel dan tombol** didesain ulang.

## Yang baru di 2.0
- **Level dan langit bintang**: 29 bintang di 4 cabang, termasuk 3 kekuatan Lumi baru dan lompat ganda.
- **Kekuatan Lumi**: Flare, Lance, Starfall, Hearthglow. Terisi dari bertarung.
- **The Deep Dream**: arena melayang tanpa akhir. Tidur di beacon yang menyala (butuh 2 beacon). Tiap lantai pilih 1 dari 3 hadiah.
- **Boss terakhir: The Dark**, 3 fase, muncul di beacon terakhir.
- **4 musuh baru** (Bat, Mimic, Seer, Husk), **6 jenis elite**, dan jurus baru untuk 3 boss lama.
- **The Long Night**: malam bulan merah tiap 5 hari mulai hari ke-4. **Bintang jatuh** di malam cerah.
- **Mancing** (8 ikan), **rusa tunggangan**, **kasur** yang bisa dibuat, papan yang bisa dibaca.
- **Jurnal**: tantangan berhadiah, daftar musuh, ikan, dan statistik.
- **Tampilan**: cahaya bloom, sinar matahari pagi dan sore, kilau air, karakter lebih jelas di malam hari.

## Isi kode (`src/`)
- `game.ts` menghubungkan semuanya: simpan, gerak, mercusuar, siang-malam. `api.ts` adalah kontrak antarmodul.
- `world.ts`, `structures.ts`, `mesh.ts`: dunia, bangunan, gua, gambar balok
- `actors.ts`, `weapons.ts`, `enemies.ts`: pemain dan pertarungan. `boss.ts` (dasar semua bos), `warden.ts`, `widow.ts`, `dragon.ts`, `dark.ts`
- `vfx.ts` (mesin efek piksel)
- `stars.ts` (level dan skill), `powers.ts` (kekuatan Lumi), `dream.ts` (Deep Dream), `events.ts` (bintang jatuh, Long Night), `journal.ts`
- `rites.ts` (aturan ruang bos), `lairs.ts` (Hollow Keep), `galleon.ts` (Salt Widow), `nest.ts` (Ash Dragon), `abyss.ts` dan `descent.ts` (The Dark), `shroud.ts` (dinding kegelapan)
- `hamlet.ts` dan `citadel.ts` (desa dan Highmere di dunia 5.0), `kingdom.ts` (Highmere di dunia lama), `court.ts` (raja dan istana), `royal.ts` (tugas dan gelar), `far.ts` (pemandangan jauh)
- `build.ts` (kursor bangun), `farm.ts` (kebun), `homestead.ts` (siram, kenyang, ternak, kompor, larder), `cavesight.ts` (kabut gua), `motion.ts` (semua gerakan), `wishes.ts` (harapan harian), `looks.ts` dan `figure.ts` (editor dan bentuk karakter), `props.ts` (pohon, perabot)
- `seasons.ts` (musim), `weather.ts` (cuaca), `fauna.ts` dan `wildlife.ts` (hewan), `flora.ts` dan `plants.ts` (tanaman), `places.ts` dan `visits.ts` (tempat baru)
- `uititle.ts`, `uicatalog.ts`, `uilayout.ts`: layar judul, katalog, atur tombol
- `fishing.ts`, `mount.ts`: mancing dan rusa
- `peddler.ts` (Tally dan petanya), `yesterday.ts` (pintu dan jam Yesterday), `evening.ts` (isi daratannya), `evening-life.ts` (yang bergerak, surat), `trails.ts` (hal kecil di jalan)
- `items.ts`, `icons.ts`, `ui.ts`, `uimap.ts`, `ui.css`: item, resep, tampilan, peta
- `story.ts`, `npcs.ts`: cerita dan warga
- `sound.ts` (mesin suara), `pack.ts` (paket rekaman `public/audio/solace.pack`), `cues.ts`, `cues-action.ts`, `cues-nature.ts` (suara tiap kejadian), `nature.ts` (suara alam), `score.ts` (musik)
- `ambience.ts`, `wildlife.ts`, `beaconfx.ts`: musik, cuaca, hewan, cahaya mercusuar
- `pixel.ts`: tampilan pixel, kegelapan, bloom

Halaman uji ada di `dev/`. Cek kode: `npm run check`. Belum ada: co-op dan APK.

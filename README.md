# Solace 5.9: The Part She Left Out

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

Di HP, tombol sentuh muncul sendiri. Kiri bawah untuk jalan (ketuk sekali, lalu tekan lagi dan dorong untuk lari cepat), geser bagian layar lain untuk memutar kamera, cubit untuk zoom (cubit terus sampai first person). Ketuk angka level untuk skill, ketuk gambar Lumi untuk kekuatannya (tahan untuk ganti).

Gali tanpa tombol: diamkan jari di balok atau pohon selama 1 detik; alat yang cocok dipilih sendiri. Ketuk layar untuk menyerang ke arah itu; tombol besar menyerang ke arah stik.

Gali dan pasang di HP: tahan tombol aksi, muncul tanda "+", geser jari yang sama untuk memindahkannya. Posisi dan ukuran tombol bisa diatur: Menu, Settings, Move the buttons.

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
| Ashura | dua belati berantai, kumpulkan Wrath | Warden's link |
| Skyreach | tongkat es yang memanjang | Drowned pearl (Widow) |
| Heatstrike | palu tempa, kumpulkan Heat | Dragon's heart |
| Dawnpiercer | busur cahaya tanpa anak panah | First light (The Dark) |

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
- `items.ts`, `icons.ts`, `ui.ts`, `uimap.ts`, `ui.css`: item, resep, tampilan, peta
- `story.ts`, `npcs.ts`: cerita dan warga
- `sound.ts` (mesin suara), `pack.ts` (paket rekaman `public/audio/solace.pack`), `cues.ts`, `cues-action.ts`, `cues-nature.ts` (suara tiap kejadian), `nature.ts` (suara alam), `score.ts` (musik)
- `ambience.ts`, `wildlife.ts`, `beaconfx.ts`: musik, cuaca, hewan, cahaya mercusuar
- `pixel.ts`: tampilan pixel, kegelapan, bloom

Halaman uji ada di `dev/`. Cek kode: `npm run check`. Belum ada: co-op dan APK.

import type { ContactCategory, InfoPageSlug } from '../types';

export interface InfoPageSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface InfoPageDefinition {
  slug: InfoPageSlug;
  footerLabel: string;
  title: string;
  englishName: string;
  summary: string;
  updatedAt: string;
  sections: InfoPageSection[];
}

export const CONTACT_CATEGORIES: ContactCategory[] = [
  'Pertanyaan Umum',
  'Bantuan Teknis',
  'Hak Cipta & Lisensi',
  'Laporan Konten Komunitas',
  'Privasi & Penghapusan Data',
  'Masukan Fitur',
];

export const INFO_PAGES: InfoPageDefinition[] = [
  {
    slug: 'tentang-kami',
    footerLabel: 'Tentang Kami',
    title: 'Tentang Kami',
    englishName: 'About Us',
    summary:
      'AI Worksheet Edu adalah ruang kerja penyusunan asesmen, LKPD, kisi-kisi, dan bank soal berbasis AI untuk guru SD, SMP, dan SMA di Indonesia.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: 'Misi Platform',
        paragraphs: [
          'AI Worksheet Edu dirancang untuk membantu pendidik di Indonesia menyusun perangkat evaluasi pembelajaran yang terstruktur, cepat disesuaikan, dan siap cetak dalam format A4, PDF, maupun Word (.docx).',
          'Platform ini mendukung jenjang Sekolah Dasar (Kelas 1–6 / Fase A–C), Sekolah Menengah Pertama (Kelas 7–9 / Fase D), dan Sekolah Menengah Atas (Kelas 10–12 / Fase E–F) dengan penyusunan bobot tingkat kesulitan (Mudah, Sedang, Sulit) serta bobot skor tiap butir soal.',
        ],
      },
      {
        heading: 'Kemampuan Utama',
        paragraphs: [
          'Seluruh alur kerja disatukan dalam satu aplikasi agar guru tidak perlu berpindah-pindah alat saat menyiapkan bahan evaluasi:',
        ],
        bullets: [
          'Generator Soal AI, LKPD, dan Kisi-Kisi otomatis yang menyesuaikan jenjang, kelas, fase, dan kurikulum (Kurikulum Merdeka maupun K13).',
          'Pengaturan komposisi persentase kesulitan dan bobot poin per soal yang sinkron hingga kunci jawaban dan tabel kisi-kisi.',
          'Editor A4 lengkap dengan pratinjau kop surat sekolah, pembuatan ulang butir soal, dan penyimpanan ke Bank Soal pribadi.',
          'Perpustakaan Dokumen Publik dan Forum Komunitas untuk berbagi serta mengadopsi bahan ajar secara kolaboratif antarguru.',
        ],
      },
      {
        heading: 'Pengelola & Pengembangan Berkelanjutan',
        paragraphs: [
          'Aplikasi ini dikelola secara independen dengan fokus pada kepraktisan, kecepatan akses, dan kerapian dokumen cetak sekolah di Indonesia. Masukan dari guru dan kepala sekolah menjadi acuan utama pembaruan fitur kami.',
        ],
      },
    ],
  },
  {
    slug: 'syarat-ketentuan',
    footerLabel: 'Terms of Service',
    title: 'Syarat & Ketentuan Penggunaan',
    englishName: 'Terms of Service (ToS)',
    summary:
      'Ketentuan ini mengatur hak, kewajiban, dan batasan penggunaan layanan AI Worksheet Edu bagi pengunjung tamu maupun pengguna akun guru terdaftar.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: '1. Penerimaan Ketentuan',
        paragraphs: [
          'Dengan mengakses situs web, membaca dokumen publik, membuat akun guru, atau menggunakan alat generator AI pada AI Worksheet Edu, Anda menyatakan telah membaca, memahami, dan menyetujui seluruh Syarat & Ketentuan ini.',
        ],
      },
      {
        heading: '2. Akun Guru & Keamanan Akses',
        paragraphs: [
          'Fitur pembuatan materi AI, penyimpanan dokumen pribadi, Bank Soal, dan penerbitan ke katalog publik memerlukan akun guru terdaftar.',
        ],
        bullets: [
          'Anda bertanggung jawab menjaga kerahasiaan kata sandi serta token akses API sekolah yang Anda hasilkan di pengaturan akun.',
          'Anda wajib memberikan informasi identitas akun yang wajar dan tidak menyamar sebagai pihak sekolah atau instansi lain tanpa wewenang.',
          'Pengelola berhak menangguhkan akun yang terbukti melakukan penyalahgunaan sistem atau pelanggaran pedoman komunitas.',
        ],
      },
      {
        heading: '3. Layanan & Ketersediaan',
        paragraphs: [
          'Kami berupaya menjaga layanan tetap tersedia setiap saat, namun fitur berbasis kecerdasan buatan bergantung pada ketersediaan penyedia model AI eksternal atau konfigurasi kunci API di server. Kami dapat melakukan pemeliharaan atau pembaruan sistem sewaktu-waktu.',
        ],
      },
      {
        heading: '4. Perubahan Ketentuan',
        paragraphs: [
          'Syarat & Ketentuan dapat diperbarui mengikuti perkembangan fitur maupun regulasi yang berlaku. Tanggal pembaruan terbaru selalu dicantumkan di bagian atas halaman ini.',
        ],
      },
    ],
  },
  {
    slug: 'kebijakan-privasi',
    footerLabel: 'Privacy Policy',
    title: 'Kebijakan Privasi',
    englishName: 'Privacy Policy',
    summary:
      'Penjelasan mengenai data yang kami kumpulkan, cara pengolahan data akun serta dokumen ajar, dan kendali privasi yang dimiliki pengguna.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: '1. Informasi yang Kami Kumpulkan',
        paragraphs: [
          'Kami hanya mengumpulkan data yang diperlukan untuk menjalankan fungsi aplikasi secara efektif:',
        ],
        bullets: [
          'Data Akun Guru: nama lengkap, alamat email, nama sekolah (opsional), dan kata sandi yang disimpan dalam bentuk hash terenkripsi.',
          'Data Identitas Sekolah & Kop Surat: nama sekolah, NPSN, alamat, nama kepala sekolah, nama guru, logo unggahan, dan pengaturan margin kertas.',
          'Konten Dokumen & Bank Soal: lembar soal, LKPD, kisi-kisi, butir soal, komentar, dan catatan aktivitas di ruang kerja akun Anda.',
          'Pesan Kontak: nama, email, subjek, dan isi pesan yang dikirimkan melalui halaman Hubungi Kami.',
        ],
      },
      {
        heading: '2. Penggunaan Informasi',
        paragraphs: [
          'Data Anda digunakan semata-mata untuk mengautentikasi sesi masuk, menyimpan serta mengekspor dokumen ajar milik Anda, menampilkan profil penulis apabila Anda menerbitkan dokumen ke Perpustakaan Publik, dan menanggapi permintaan bantuan Anda.',
          'Kami tidak menjual atau menyewakan data pribadi guru maupun data sekolah kepada pihak ketiga untuk keperluan periklanan.',
        ],
      },
      {
        heading: '3. Visibilitas Publik vs Privat',
        paragraphs: [
          'Setiap dokumen yang Anda buat secara default bersifat privat. Dokumen atau butir soal hanya tampil di Perpustakaan Publik atau Forum Komunitas apabila Anda secara sadar memilih opsi publikasi dan mengatur mode kunci jawaban.',
        ],
      },
    ],
  },
  {
    slug: 'kebijakan-cookie',
    footerLabel: 'Cookie Policy',
    title: 'Kebijakan Cookie & Penyimpanan Lokal',
    englishName: 'Cookie Policy',
    summary:
      'Penjelasan mengenai penggunaan cookie teknis, penyimpanan sesi, dan memori peramban untuk menjaga kelancaran pengalaman menggunakan AI Worksheet Edu.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: '1. Pengertian Cookie & Penyimpanan Peramban',
        paragraphs: [
          'Cookie dan penyimpanan lokal peramban adalah berkas atau entri data kecil yang disimpan di perangkat Anda agar aplikasi mengenali status sesi, preferensi antarmuka, dan menjaga keamanan permintaan ke server.',
        ],
      },
      {
        heading: '2. Jenis Data yang Digunakan Aplikasi',
        paragraphs: [
          'AI Worksheet Edu mengutamakan kesederhanaan dan privasi dengan hanya menggunakan mekanisme penyimpanan yang benar-benar diperlukan:',
        ],
        bullets: [
          'Token Sesi Autentikasi: token sesi sementara di memori aplikasi dan header otorisasi untuk memverifikasi identitas guru saat masuk.',
          'Cookie Teknis Infrastruktur: cookie bawaan lingkungan hosting/jaringan yang diperlukan untuk menjaga kestabilan koneksi dan keamanan lalu lintas web.',
          'Tidak Ada Cookie Pelacakan Iklan: kami tidak memasang pelacak perilaku lintas situs maupun jaringan iklan pihak ketiga.',
        ],
      },
      {
        heading: '3. Pengelolaan di Peramban Anda',
        paragraphs: [
          'Anda dapat menghapus atau membatasi cookie melalui pengaturan peramban kapan saja. Harap diperhatikan bahwa menonaktifkan seluruh cookie atau penyimpanan sesi dapat memengaruhi proses masuk akun dan kelancaran pengiriman permintaan ke server.',
        ],
      },
    ],
  },
  {
    slug: 'lisensi',
    footerLabel: 'License',
    title: 'Lisensi Penggunaan',
    englishName: 'License',
    summary:
      'Aturan lisensi perangkat lunak aplikasi serta ketentuan hak pakai-ulang dokumen soal dan materi ajar di Perpustakaan Publik.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: '1. Lisensi Penggunaan Perangkat Lunak',
        paragraphs: [
          'Kode antarmuka, struktur aplikasi, serta komponen sistem AI Worksheet Edu dilindungi ketentuan kepemilikan pengembang. Pengguna diberikan hak akses terbatas dan non-eksklusif untuk memanfaatkan platform guna keperluan pendidikan, pengajaran, serta penyusunan asesmen sekolah.',
        ],
      },
      {
        heading: '2. Lisensi Konten Dokumen Pribadi',
        paragraphs: [
          'Dokumen soal, LKPD, dan kisi-kisi yang Anda buat dan simpan dalam mode privat tetap berada sepenuhnya di bawah kendali Anda untuk dicetak, diekspor ke PDF/Word, maupun dibagikan langsung kepada siswa.',
        ],
      },
      {
        heading: '3. Lisensi Berbagi di Perpustakaan & Forum Komunitas',
        paragraphs: [
          'Saat menerbitkan dokumen atau butir soal ke ruang publik, penulis menentukan salah satu dari dua tingkat izin berikut:',
        ],
        bullets: [
          'Publik · Bisa Salin & Pakai (Public Reuse): pendidik lain diizinkan membaca, menyalin ke Bank Soal atau dokumen pribadi, serta memodifikasinya untuk kebutuhan kelas masing-masing tanpa tujuan komersial massal.',
          'Publik · Baca Saja (View Only): pengguna lain hanya diizinkan meninjau materi secara daring dan tidak berhak menggandakan atau menerbitkan ulang sebagai karya sendiri.',
        ],
      },
    ],
  },
  {
    slug: 'hak-cipta',
    footerLabel: 'Copyright Notice',
    title: 'Pemberitahuan Hak Cipta',
    englishName: 'Copyright Notice',
    summary:
      'Informasi perlindungan hak cipta atas perangkat lunak AI Worksheet Edu serta penghormatan terhadap karya cipta pendidik.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: '1. Hak Cipta Aplikasi',
        paragraphs: [
          '© 2026 AI Worksheet Edu. Seluruh rancangan antarmuka, tata letak cetak, alur pengolahan data, serta aset visual bawaan merupakan karya yang dilindungi oleh ketentuan hak cipta yang berlaku.',
          'Penggandaan ulang struktur aplikasi untuk dijual kembali sebagai layanan komersial tanpa izin tertulis pengelola dilarang.',
        ],
      },
      {
        heading: '2. Hak Cipta Konten Pendidikan Pengguna',
        paragraphs: [
          'Guru atau penulis materi yang mengunggah atau menyusun soal orisinal mempertahankan hak moral atas karyanya. Saat materi dibagikan di katalog publik, nama penulis dan asal sekolah tetap dicantumkan pada informasi dokumen.',
        ],
      },
      {
        heading: '3. Pelaporan Pelanggaran Hak Cipta',
        paragraphs: [
          'Apabila Anda menemukan dokumen atau butir soal publik yang melanggar hak cipta pihak ketiga atau disalin ulang dari penerbit komersial tanpa izin, silakan laporkan melalui halaman Hubungi Kami dengan memilih kategori Hak Cipta & Lisensi beserta tautan dokumen terkait.',
        ],
      },
    ],
  },
  {
    slug: 'penyangkalan',
    footerLabel: 'Disclaimer',
    title: 'Penyangkalan',
    englishName: 'Disclaimer',
    summary:
      'Batas tanggung jawab pengelola atas konten yang dihasilkan kecerdasan buatan (AI), ketepatan materi ajar, dan penggunaan hasil evaluasi.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: '1. Verifikasi Pedagogis atas Keluaran AI',
        paragraphs: [
          'Soal, stimulus bacaan, ilustrasi SVG, kunci jawaban, pembahasan, LKPD, dan kisi-kisi yang dihasilkan oleh fitur AI berfungsi sebagai draf bantu bagi guru. Model AI berpotensi menghasilkan kekeliruan faktual, perhitungan matematika yang kurang tepat, atau ketidaksesuaian konteks lokal.',
          'Pendidik wajib memeriksa, menyunting, dan memvalidasi setiap butir soal serta kunci jawaban sebelum dibagikan kepada peserta didik atau digunakan dalam ujian resmi.',
        ],
      },
      {
        heading: '2. Konten Kontribusi Komunitas',
        paragraphs: [
          'Dokumen dan butir soal yang diterbitkan oleh pengguna lain di Perpustakaan Publik maupun Forum Komunitas merupakan tanggung jawab masing-masing penulis. Pencantuman materi di katalog publik bukan merupakan pengesahan resmi kurikulum dari pengelola.',
        ],
      },
      {
        heading: '3. Batas Tanggung Jawab Teknis',
        paragraphs: [
          'Layanan disediakan sebagaimana adanya (“as is”). Pengelola tidak bertanggung jawab atas kerugian tidak langsung akibat gangguan jaringan, kehilangan draf yang belum disimpan, atau penggunaan materi ajar tanpa peninjauan guru.',
        ],
      },
    ],
  },
  {
    slug: 'aturan-penggunaan',
    footerLabel: 'Acceptable Use',
    title: 'Aturan Penggunaan Layanan',
    englishName: 'Acceptable Use Policy',
    summary:
      'Batasan teknis dan etis untuk memastikan layanan AI Worksheet Edu tetap aman, adil, dan andal bagi seluruh pendidik.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: '1. Penggunaan yang Diperbolehkan',
        paragraphs: [
          'Layanan ini ditujukan untuk mendukung kegiatan belajar mengajar, penyusunan latihan harian, ulangan, asesmen sumatif, LKPD, dan kisi-kisi pada jenjang SD, SMP, dan SMA maupun kegiatan pendampingan belajar.',
        ],
      },
      {
        heading: '2. Aktivitas yang Dilarang',
        paragraphs: [
          'Setiap pengguna dilarang keras melakukan tindakan berikut pada platform:',
        ],
        bullets: [
          'Menghasilkan atau menyebarkan materi yang mengandung ujaran kebencian, kekerasan ekstrem, pornografi, penipuan, atau konten yang membahayakan anak dan pelajar.',
          'Melakukan otomasi permintaan (bot/scraping massal) terhadap endpoint AI, perpustakaan publik, atau API sekolah hingga mengganggu stabilitas server.',
          'Mencoba membobol autentikasi, mengakses dokumen privat milik guru lain, atau menyalahgunakan token API eksternal.',
          'Mengunggah skrip berbahaya atau konten iklan/spam pada kolom komentar dan materi soal.',
        ],
      },
      {
        heading: '3. Penegakan Aturan',
        paragraphs: [
          'Pelanggaran terhadap aturan ini dapat mengakibatkan penghapusan konten, pencabutan token API, hingga penonaktifan akun secara permanen tanpa pemberitahuan terlebih dahulu pada kasus pelanggaran berat.',
        ],
      },
    ],
  },
  {
    slug: 'pedoman-komunitas',
    footerLabel: 'Community Guidelines',
    title: 'Pedoman Komunitas',
    englishName: 'Community Guidelines',
    summary:
      'Standar etika kolaborasi bagi guru dan kontributor saat menerbitkan dokumen, membagikan soal satuan, dan berdiskusi di kolom komentar.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: '1. Berbagi Materi yang Akurat & Bermanfaat',
        paragraphs: [
          'Sebelum menerbitkan dokumen atau soal ke katalog publik, pastikan informasi jenjang (SD/SMP/SMA), kelas, mata pelajaran, materi pokok, dan kunci jawaban sudah sesuai sehingga mudah ditemukan dan langsung bermanfaat bagi rekan guru lain.',
        ],
      },
      {
        heading: '2. Diskusi & Komentar yang Konstruktif',
        paragraphs: [
          'Gunakan fitur komentar untuk memberikan apresiasi, menanyakan konteks pembelajaran, atau memberi koreksi secara santun apabila menemukan kekeliruan soal atau kunci jawaban.',
        ],
        bullets: [
          'Hindari komentar yang merendahkan penulis, mengandung kata-kata kasar, atau bersifat promosi di luar topik pendidikan.',
          'Hormati pilihan izin penulis apabila dokumen disetel sebagai Baca Saja atau Tanpa Kunci.',
        ],
      },
      {
        heading: '3. Penghargaan Terhadap Karya Rekan Guru',
        paragraphs: [
          'Saat menyalin dan memodifikasi soal yang berstatus Bisa Salin & Pakai, gunakan secara bijak untuk pengajaran di kelas serta jangan mengklaim karya orang lain sebagai hasil penerbitan komersial.',
        ],
      },
    ],
  },
  {
    slug: 'perlindungan-data',
    footerLabel: 'Data Protection',
    title: 'Kebijakan Perlindungan Data',
    englishName: 'Data Protection Policy',
    summary:
      'Komitmen teknis dan prosedural kami dalam melindungi keamanan data akun, dokumen sekolah, serta hak pengendalian data pengguna.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: '1. Prinsip Minimalisasi & Keamanan Data',
        paragraphs: [
          'AI Worksheet Edu hanya menyimpan data yang diperlukan untuk operasional penyusunan perangkat ajar. Kata sandi akun guru disimpan menggunakan algoritma hashing kriptografis ber-salt (scrypt), bukan teks biasa.',
          'Token akses API eksternal juga disimpan dalam bentuk hash SHA-256 dan hanya ditampilkan penuh satu kali saat dibuat atau diputar ulang.',
          'Kunci API AI (Gemini / OpenAI dan sejenisnya) yang diisi tiap guru disimpan terenkripsi (AES-256-GCM) per akun, hanya dipakai untuk pembuatan soal akun tersebut, dan tidak pernah ditampilkan utuh di halaman mana pun.',
        ],
      },
      {
        heading: '2. Isolasi Ruang Kerja Pengguna',
        paragraphs: [
          'Setiap dokumen privat, Bank Soal pribadi, pengaturan kop sekolah, dan konfigurasi penyedia AI terisolasi berdasarkan identitas akun pemiliknya sehingga tidak dapat diakses atau diubah oleh pengguna lain.',
        ],
      },
      {
        heading: '3. Hak Pengguna atas Data',
        paragraphs: [
          'Pengguna berhak mengakses, memperbarui, mengunduh, maupun menghapus dokumen dan butir soal yang pernah dibuat melalui antarmuka aplikasi. Untuk permintaan penghapusan akun beserta seluruh jejak data terkait, pengguna dapat mengajukan permohonan melalui halaman Hubungi Kami.',
        ],
      },
    ],
  },
  {
    slug: 'hubungi-kami',
    footerLabel: 'Contact Us',
    title: 'Hubungi Kami',
    englishName: 'Contact Us',
    summary:
      'Kanal resmi untuk menghubungi pengelola AI Worksheet Edu terkait bantuan teknis, masukan fitur, laporan konten, hak cipta, maupun perlindungan data.',
    updatedAt: '2 Desember 2026',
    sections: [
      {
        heading: 'Informasi Pengelola',
        paragraphs: [
          'Tim pengelola siap menerima laporan kendala teknis, saran pengembangan untuk jenjang SD, SMP, maupun SMA, serta permintaan administratif terkait akun dan hak cipta.',
        ],
        bullets: [
          'Email Pengelola: drafsanjani@gmail.com',
          'Jam Respon Layanan: Senin – Jumat, pukul 08.00 – 17.00 WIB',
          'Estimasi Tindak Lanjut: 1–2 hari kerja melalui alamat email balasan yang Anda cantumkan pada formulir.',
        ],
      },
      {
        heading: 'Panduan Pengisian Formulir',
        paragraphs: [
          'Agar pesan dapat ditangani lebih cepat, pilih kategori topik yang paling sesuai dan sertakan informasi yang jelas (misalnya judul dokumen, jenjang/kelas terkait, atau tangkapan langkah kendala yang dialami).',
        ],
      },
    ],
  },
];

export const INFO_PAGE_MAP: Record<InfoPageSlug, InfoPageDefinition> = INFO_PAGES.reduce(
  (acc, item) => {
    acc[item.slug] = item;
    return acc;
  },
  {} as Record<InfoPageSlug, InfoPageDefinition>
);

export function isValidInfoPageSlug(value: string | null | undefined): value is InfoPageSlug {
  if (!value) return false;
  return value in INFO_PAGE_MAP;
}

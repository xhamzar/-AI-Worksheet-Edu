import {
  getDefaultBobotPoin,
  type KisiKisiContent,
  type LKPDContent,
  type QuestionBankItem,
  type SavedDocument,
  type WorksheetContent,
} from '../src/types.ts';

const FRACTION_CIRCLE_SVG = `<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="320" height="150" fill="#ffffff" />
  <circle cx="85" cy="70" r="48" fill="#ffffff" stroke="#0F294A" stroke-width="2" />
  <path d="M85,70 L85,22 A48,48 0 0,1 133,70 Z" fill="#0284C7" fill-opacity="0.35" stroke="#0F294A" stroke-width="1.5" />
  <line x1="85" y1="22" x2="85" y2="118" stroke="#0F294A" stroke-width="1.5" />
  <line x1="37" y1="70" x2="133" y2="70" stroke="#0F294A" stroke-width="1.5" />
  <text x="85" y="138" text-anchor="middle" font-size="12" font-family="Arial, sans-serif" fill="#0F294A">Gambar A</text>

  <rect x="180" y="34" width="112" height="72" fill="#ffffff" stroke="#0F294A" stroke-width="2" />
  <rect x="180" y="34" width="28" height="72" fill="#0284C7" fill-opacity="0.35" stroke="#0F294A" stroke-width="1.5" />
  <line x1="208" y1="34" x2="208" y2="106" stroke="#0F294A" stroke-width="1.5" />
  <line x1="236" y1="34" x2="236" y2="106" stroke="#0F294A" stroke-width="1.5" />
  <line x1="264" y1="34" x2="264" y2="106" stroke="#0F294A" stroke-width="1.5" />
  <text x="236" y="138" text-anchor="middle" font-size="12" font-family="Arial, sans-serif" fill="#0F294A">Gambar B</text>
</svg>`;

const FRACTION_PIZZA_SVG = `<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="320" height="150" fill="#ffffff" />
  <circle cx="160" cy="72" r="52" fill="#ffffff" stroke="#0F294A" stroke-width="2" />
  <path d="M160,72 L160,20 A52,52 0 0,1 212,72 Z" fill="#0284C7" fill-opacity="0.35" stroke="#0F294A" stroke-width="1.5" />
  <path d="M160,72 L212,72 A52,52 0 0,1 160,124 Z" fill="#0284C7" fill-opacity="0.35" stroke="#0F294A" stroke-width="1.5" />
  <path d="M160,72 L160,124 A52,52 0 0,1 108,72 Z" fill="#0284C7" fill-opacity="0.35" stroke="#0F294A" stroke-width="1.5" />
  <line x1="160" y1="20" x2="160" y2="124" stroke="#0F294A" stroke-width="1.5" />
  <line x1="108" y1="72" x2="212" y2="72" stroke="#0F294A" stroke-width="1.5" />
  <line x1="123" y1="35" x2="197" y2="109" stroke="#0F294A" stroke-width="1.2" />
  <line x1="197" y1="35" x2="123" y2="109" stroke="#0F294A" stroke-width="1.2" />
  <text x="160" y="142" text-anchor="middle" font-size="11" font-family="Arial, sans-serif" fill="#334155">Bagian pizza yang diarsir</text>
</svg>`;

const FOOD_CHAIN_SVG = `<svg viewBox="0 0 360 130" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="360" height="130" fill="#ffffff" />
  <rect x="10" y="38" width="66" height="44" rx="6" fill="#E0F2FE" stroke="#0F294A" stroke-width="1.5" />
  <text x="43" y="64" text-anchor="middle" font-size="11" font-weight="bold" font-family="Arial, sans-serif" fill="#0F294A">Padi</text>
  <line x1="76" y1="60" x2="96" y2="60" stroke="#0F294A" stroke-width="2" />
  <polygon points="96,55 104,60 96,65" fill="#0F294A" />

  <rect x="106" y="38" width="66" height="44" rx="6" fill="#F1F5F9" stroke="#0F294A" stroke-width="1.5" />
  <text x="139" y="64" text-anchor="middle" font-size="11" font-weight="bold" font-family="Arial, sans-serif" fill="#0F294A">Tikus</text>
  <line x1="172" y1="60" x2="192" y2="60" stroke="#0F294A" stroke-width="2" />
  <polygon points="192,55 200,60 192,65" fill="#0F294A" />

  <rect x="202" y="38" width="66" height="44" rx="6" fill="#F1F5F9" stroke="#0F294A" stroke-width="1.5" />
  <text x="235" y="64" text-anchor="middle" font-size="11" font-weight="bold" font-family="Arial, sans-serif" fill="#0F294A">Ular</text>
  <line x1="268" y1="60" x2="288" y2="60" stroke="#0F294A" stroke-width="2" />
  <polygon points="288,55 296,60 288,65" fill="#0F294A" />

  <rect x="298" y="38" width="54" height="44" rx="6" fill="#E0F2FE" stroke="#0F294A" stroke-width="1.5" />
  <text x="325" y="64" text-anchor="middle" font-size="11" font-weight="bold" font-family="Arial, sans-serif" fill="#0F294A">Elang</text>
  <text x="180" y="112" text-anchor="middle" font-size="11" font-family="Arial, sans-serif" fill="#475569">Bagan Rantai Makanan di Ekosistem Sawah</text>
</svg>`;

const WUJUD_BENDA_SVG = `<svg viewBox="0 0 360 150" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="360" height="150" fill="#ffffff" />
  <rect x="18" y="54" width="84" height="42" rx="6" fill="#E0F2FE" stroke="#0F294A" stroke-width="1.5" />
  <text x="60" y="79" text-anchor="middle" font-size="12" font-weight="bold" font-family="Arial, sans-serif" fill="#0F294A">PADAT</text>

  <rect x="138" y="54" width="84" height="42" rx="6" fill="#E0F2FE" stroke="#0F294A" stroke-width="1.5" />
  <text x="180" y="79" text-anchor="middle" font-size="12" font-weight="bold" font-family="Arial, sans-serif" fill="#0F294A">CAIR</text>

  <rect x="258" y="54" width="84" height="42" rx="6" fill="#E0F2FE" stroke="#0F294A" stroke-width="1.5" />
  <text x="300" y="79" text-anchor="middle" font-size="12" font-weight="bold" font-family="Arial, sans-serif" fill="#0F294A">GAS</text>

  <line x1="102" y1="65" x2="132" y2="65" stroke="#0284C7" stroke-width="1.8" />
  <polygon points="132,61 138,65 132,69" fill="#0284C7" />
  <text x="120" y="56" text-anchor="middle" font-size="9.5" font-family="Arial, sans-serif" fill="#0284C7">Mencair</text>

  <line x1="138" y1="86" x2="108" y2="86" stroke="#0F294A" stroke-width="1.8" />
  <polygon points="108,82 102,86 108,90" fill="#0F294A" />
  <text x="120" y="102" text-anchor="middle" font-size="9.5" font-family="Arial, sans-serif" fill="#0F294A">Membeku</text>

  <line x1="222" y1="65" x2="252" y2="65" stroke="#0284C7" stroke-width="1.8" />
  <polygon points="252,61 258,65 252,69" fill="#0284C7" />
  <text x="240" y="56" text-anchor="middle" font-size="9.5" font-family="Arial, sans-serif" fill="#0284C7">Menguap</text>

  <line x1="258" y1="86" x2="228" y2="86" stroke="#0F294A" stroke-width="1.8" />
  <polygon points="228,82 222,86 228,90" fill="#0F294A" />
  <text x="240" y="102" text-anchor="middle" font-size="9.5" font-family="Arial, sans-serif" fill="#0F294A">Mengembun</text>

  <text x="180" y="132" text-anchor="middle" font-size="11" font-family="Arial, sans-serif" fill="#475569">Diagram Perubahan Wujud Benda</text>
</svg>`;

export function buildSeedDocuments(): {
  documents: Omit<SavedDocument, 'created_at' | 'updated_at'>[];
  bankItems: Omit<QuestionBankItem, 'created_at' | 'updated_at'>[];
} {
  const mathDocId = 'seed-doc-mtk-k4-pecahan';
  const mathQuestions: WorksheetContent['questions'] = [
    {
      id: 'seed-q-mtk-1',
      order: 1,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      pertanyaan: 'Perhatikan kedua gambar di bawah ini! Nilai pecahan bagian yang diarsir pada Gambar A dan Gambar B secara berurutan adalah ....',
      opsi: ['1/4 dan 1/4', '1/3 dan 1/4', '1/4 dan 1/3', '3/4 dan 1/4'],
      pasangan: [],
      kunci_jawaban: 'A. 1/4 dan 1/4',
      pembahasan: 'Gambar A terbagi menjadi 4 bagian sama besar dan 1 bagian diarsir (1/4). Gambar B terbagi menjadi 4 kolom sama besar dan 1 kolom diarsir (1/4).',
      indikator_soal: 'Disajikan dua gambar bangun datar berarsir, peserta didik dapat menentukan nilai pecahannya dengan tepat.',
      ilustrasi_svg: FRACTION_CIRCLE_SVG,
      ilustrasi_image: '',
      ilustrasi_caption: 'Perbandingan bagian yang diarsir pada dua bangun berbeda',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-mtk-2',
      order: 2,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'MOTS',
      pertanyaan: 'Pecahan yang senilai dengan 2/3 adalah ....',
      opsi: ['3/6', '4/6', '4/5', '6/8'],
      pasangan: [],
      kunci_jawaban: 'B. 4/6',
      pembahasan: 'Pembilang dan penyebut pada 2/3 dikalikan dengan bilangan yang sama yaitu 2: (2 × 2)/(3 × 2) = 4/6.',
      indikator_soal: 'Peserta didik dapat menentukan pecahan yang senilai dengan suatu pecahan sederhana.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-mtk-3',
      order: 3,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      pertanyaan: 'Ibu memotong sebuah pizza menjadi 8 bagian sama besar. Adik memakan 3 potong dan Kakak memakan 3 potong. Perhatikan bagian pizza yang diarsir pada gambar. Sisa pizza yang belum dimakan adalah ....',
      opsi: ['2/8 bagian', '3/8 bagian', '5/8 bagian', '6/8 bagian'],
      pasangan: [],
      kunci_jawaban: 'A. 2/8 bagian',
      pembahasan: 'Total potongan adalah 8/8. Bagian yang dimakan = 3/8 + 3/8 = 6/8. Sisa pizza = 8/8 - 6/8 = 2/8 bagian.',
      indikator_soal: 'Disajikan gambar pecahan dan cerita kontekstual, peserta didik dapat menghitung sisa pecahan dengan benar.',
      ilustrasi_svg: FRACTION_PIZZA_SVG,
      ilustrasi_image: '',
      ilustrasi_caption: 'Ilustrasi bagian pizza yang sudah dimakan (diarsir)',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-mtk-4',
      order: 4,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      pertanyaan: 'Urutan pecahan berikut dari yang nilainya paling kecil ke paling besar adalah ....',
      opsi: [
        '1/5, 3/5, 2/5, 4/5',
        '1/5, 2/5, 3/5, 4/5',
        '4/5, 3/5, 2/5, 1/5',
        '2/5, 1/5, 3/5, 4/5',
      ],
      pasangan: [],
      kunci_jawaban: 'B. 1/5, 2/5, 3/5, 4/5',
      pembahasan: 'Karena semua penyebut sudah sama yaitu 5, cukup mengurutkan pembilang dari yang terkecil: 1 < 2 < 3 < 4.',
      indikator_soal: 'Peserta didik dapat mengurutkan beberapa pecahan berpenyebut sama dari nilai terkecil ke terbesar.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-mtk-5',
      order: 5,
      jenis_soal: 'pilihan_ganda_kompleks',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'HOTS',
      pertanyaan: 'Pilihlah DUA pernyataan yang menunjukkan pasangan pecahan senilai dengan benar!',
      opsi: [
        '1/2 senilai dengan 3/6',
        '2/5 senilai dengan 4/10',
        '3/4 senilai dengan 6/10',
        '1/3 senilai dengan 2/9',
      ],
      pasangan: [],
      kunci_jawaban: '1/2 senilai dengan 3/6 dan 2/5 senilai dengan 4/10',
      pembahasan: '1/2 × 3/3 = 3/6 (benar), dan 2/5 × 2/2 = 4/10 (benar). Sedangkan 3/4 senilai dengan 6/8, dan 1/3 senilai dengan 3/9.',
      indikator_soal: 'Peserta didik dapat menganalisis dan memilih lebih dari satu pasangan pecahan senilai yang tepat.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-mtk-6',
      order: 6,
      jenis_soal: 'benar_salah',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      pertanyaan: 'Pada pecahan 3/7, angka 3 disebut sebagai pembilang dan angka 7 disebut sebagai penyebut.',
      opsi: ['Benar', 'Salah'],
      pasangan: [],
      kunci_jawaban: 'Benar',
      pembahasan: 'Bilangan di bagian atas garis pecahan disebut pembilang (3), dan bagian bawah disebut penyebut (7).',
      indikator_soal: 'Peserta didik dapat membedakan bagian pembilang dan penyebut pada suatu pecahan.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-mtk-7',
      order: 7,
      jenis_soal: 'isian_singkat',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      pertanyaan: 'Hasil dari 2/9 + 5/9 adalah ....',
      opsi: [],
      pasangan: [],
      kunci_jawaban: '7/9',
      pembahasan: 'Penyebut sama (9), sehingga pembilang langsung dijumlahkan: (2 + 5)/9 = 7/9.',
      indikator_soal: 'Peserta didik dapat menghitung hasil penjumlahan dua pecahan berpenyebut sama.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 1,
    },
    {
      id: 'seed-q-mtk-8',
      order: 8,
      jenis_soal: 'isian_singkat',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      pertanyaan: 'Bentuk pecahan paling sederhana dari 6/12 adalah ....',
      opsi: [],
      pasangan: [],
      kunci_jawaban: '1/2',
      pembahasan: 'Pembilang dan penyebut dibagi dengan FPB-nya yaitu 6: (6 : 6)/(12 : 6) = 1/2.',
      indikator_soal: 'Peserta didik dapat menyederhanakan pecahan ke bentuk paling sederhana.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 1,
    },
    {
      id: 'seed-q-mtk-9',
      order: 9,
      jenis_soal: 'menjodohkan',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      pertanyaan: 'Jodohkan pecahan di kolom kiri dengan pecahan senilai di kolom kanan!',
      opsi: [],
      pasangan: [
        { kiri: '1/2', kanan: '4/8' },
        { kiri: '2/3', kanan: '6/9' },
        { kiri: '3/5', kanan: '6/10' },
      ],
      kunci_jawaban: '1-A (1/2 = 4/8), 2-B (2/3 = 6/9), 3-C (3/5 = 6/10)',
      pembahasan: '1/2 × 4/4 = 4/8; 2/3 × 3/3 = 6/9; 3/5 × 2/2 = 6/10.',
      indikator_soal: 'Peserta didik dapat memasangkan pecahan sederhana dengan pecahan yang senilai.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-mtk-10',
      order: 10,
      jenis_soal: 'uraian',
      tingkat_kesulitan: 'Sulit',
      level_kognitif: 'HOTS',
      pertanyaan: 'Siti memiliki pita sepanjang 5/6 meter. Ia menggunakan 2/6 meter untuk menghias kotak kado, lalu membeli lagi 1/6 meter. Berapa meter panjang pita Siti sekarang? Tuliskan langkah penyelesaiannya!',
      opsi: [],
      pasangan: [],
      kunci_jawaban: '4/6 meter atau 2/3 meter',
      pembahasan: 'Sisa setelah digunakan = 5/6 - 2/6 = 3/6 meter. Setelah membeli lagi = 3/6 + 1/6 = 4/6 meter (disederhanakan menjadi 2/3 meter).',
      indikator_soal: 'Disajikan soal cerita dua langkah, peserta didik dapat menyelesaikan operasi hitung campuran pecahan berpenyebut sama.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 4,
    },
  ];

  const bindDocId = 'seed-doc-bind-k2-literasi';
  const bindQuestions: WorksheetContent['questions'] = [
    {
      id: 'seed-q-bind-1',
      order: 1,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      pertanyaan: 'Bacalah cerita singkat ini! "Pagi hari Rani membantu Ibu menyiram bunga di halaman. Rani menyiram bunga mawar dan melati dengan gembira." Di mana Rani membantu Ibu menyiram bunga?',
      opsi: ['Di dalam rumah', 'Di halaman rumah', 'Di ruang kelas', 'Di taman kota'],
      pasangan: [],
      kunci_jawaban: 'B. Di halaman rumah',
      pembahasan: 'Pada kalimat pertama disebutkan bahwa Rani membantu Ibu menyiram bunga di halaman.',
      indikator_soal: 'Disajikan teks pendek, peserta didik dapat menemukan informasi tempat kejadian dengan tepat.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-bind-2',
      order: 2,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      pertanyaan: 'Penggunaan huruf kapital yang benar terdapat pada kalimat ....',
      opsi: [
        'adik bermain bola bersama budi.',
        'Adik bermain bola bersama budi.',
        'Adik bermain bola bersama Budi.',
        'adik bermain bola bersama Budi.',
      ],
      pasangan: [],
      kunci_jawaban: 'C. Adik bermain bola bersama Budi.',
      pembahasan: 'Awal kalimat ("Adik") dan nama orang ("Budi") wajib diawali dengan huruf kapital.',
      indikator_soal: 'Peserta didik dapat menentukan penggunaan huruf kapital pada awal kalimat dan nama orang.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-bind-3',
      order: 3,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'MOTS',
      pertanyaan: '"Siapa nama guru kelas dua di sekolahmu ...." Tanda baca yang tepat untuk melengkapi kalimat tersebut adalah ....',
      opsi: ['Tanda titik (.)', 'Tanda koma (,)', 'Tanda tanya (?)', 'Tanda seru (!)'],
      pasangan: [],
      kunci_jawaban: 'C. Tanda tanya (?)',
      pembahasan: 'Kalimat tersebut diawali kata tanya "Siapa" sehingga merupakan kalimat tanya yang diakhiri tanda tanya (?).',
      indikator_soal: 'Peserta didik dapat menentukan tanda baca akhir kalimat tanya dengan benar.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-bind-4',
      order: 4,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      pertanyaan: 'Saat meminta tolong kepada teman, sebaiknya kita mengucapkan kata ....',
      opsi: ['Maaf', 'Tolong', 'Permisi', 'Selamat'],
      pasangan: [],
      kunci_jawaban: 'B. Tolong',
      pembahasan: 'Kata santun yang diucapkan saat membutuhkan bantuan orang lain adalah "tolong".',
      indikator_soal: 'Peserta didik dapat memilih kata ungkapan santun sesuai situasi.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-bind-5',
      order: 5,
      jenis_soal: 'benar_salah',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      pertanyaan: 'Kalimat perintah atau ajakan yang bersemangat diakhiri dengan tanda seru (!).',
      opsi: ['Benar', 'Salah'],
      pasangan: [],
      kunci_jawaban: 'Benar',
      pembahasan: 'Tanda seru (!) digunakan untuk mengakhiri kalimat perintah atau seruan.',
      indikator_soal: 'Peserta didik dapat mengenali fungsi tanda seru pada akhir kalimat.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-bind-6',
      order: 6,
      jenis_soal: 'isian_singkat',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      pertanyaan: 'Lawan kata dari "rajin" adalah ....',
      opsi: [],
      pasangan: [],
      kunci_jawaban: 'malas',
      pembahasan: 'Antonim (lawan kata) dari rajin adalah malas.',
      indikator_soal: 'Peserta didik dapat menyebutkan antonim kata sifat sederhana.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 1,
    },
    {
      id: 'seed-q-bind-7',
      order: 7,
      jenis_soal: 'isian_singkat',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      pertanyaan: 'Susunlah kata berikut menjadi kalimat yang benar: buku - membaca - Edo - perpustakaan - di',
      opsi: [],
      pasangan: [],
      kunci_jawaban: 'Edo membaca buku di perpustakaan.',
      pembahasan: 'Susunan kalimat berpola S-P-O-K adalah: Edo (S) membaca (P) buku (O) di perpustakaan (K).',
      indikator_soal: 'Peserta didik dapat menyusun kata acak menjadi kalimat sederhana yang padu.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 2,
    },
    {
      id: 'seed-q-bind-8',
      order: 8,
      jenis_soal: 'uraian',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'HOTS',
      pertanyaan: 'Tuliskan satu contoh kalimat tanya yang menanyakan jadwal piket kelas kepada temanmu!',
      opsi: [],
      pasangan: [],
      kunci_jawaban: 'Contoh: Kapan jadwal piket kelasmu, Dino?',
      pembahasan: 'Kalimat tanya yang baik menggunakan kata tanya (kapan/siapa/apa) dan diakhiri tanda tanya (?).',
      indikator_soal: 'Peserta didik dapat membuat kalimat tanya sederhana sesuai konteks sekolah.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 3,
    },
  ];

  const ipasDocId = 'seed-doc-ipas-k5-ekosistem';
  const ipasQuestions: WorksheetContent['questions'] = [
    {
      id: 'seed-q-ipas-1',
      order: 1,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      pertanyaan: 'Perhatikan bagan rantai makanan di bawah ini! Peran tanaman padi pada ekosistem sawah tersebut adalah sebagai ....',
      opsi: ['Konsumen tingkat I', 'Produsen', 'Konsumen puncak', 'Pengurai'],
      pasangan: [],
      kunci_jawaban: 'B. Produsen',
      pembahasan: 'Padi mampu menghasilkan makanannya sendiri melalui fotosintesis, sehingga berperan sebagai produsen.',
      indikator_soal: 'Disajikan bagan rantai makanan sawah, peserta didik dapat menentukan peran tumbuhan sebagai produsen.',
      ilustrasi_svg: FOOD_CHAIN_SVG,
      ilustrasi_image: '',
      ilustrasi_caption: 'Rantai makanan ekosistem sawah',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-ipas-2',
      order: 2,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'HOTS',
      pertanyaan: 'Berdasarkan bagan rantai makanan di atas, apa yang akan terjadi jika populasi ular menurun drastis akibat perburuan liar?',
      opsi: [
        'Populasi tikus menurun karena kekurangan makanan',
        'Populasi tikus meningkat sehingga hasil panen padi terganggu',
        'Populasi elang meningkat karena banyak tikus',
        'Populasi padi meningkat sangat pesat',
      ],
      pasangan: [],
      kunci_jawaban: 'B. Populasi tikus meningkat sehingga hasil panen padi terganggu',
      pembahasan: 'Ular adalah pemangsa tikus. Jika ular berkurang, tikus berkembang biak pesat dan memakan lebih banyak padi.',
      indikator_soal: 'Disajikan bagan rantai makanan, peserta didik dapat memprediksi dampak perubahan salah satu populasi.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-ipas-3',
      order: 3,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      pertanyaan: 'Hubungan antara kupu-kupu yang menghisap nektar bunga dan membantu penyerbukan bunga disebut simbiosis ....',
      opsi: ['Parasitisme', 'Komensalisme', 'Mutualisme', 'Netralisme'],
      pasangan: [],
      kunci_jawaban: 'C. Mutualisme',
      pembahasan: 'Keduanya saling diuntungkan: kupu-kupu mendapat makanan dan bunga terbantu proses penyerbukannya.',
      indikator_soal: 'Peserta didik dapat mengidentifikasi jenis simbiosis mutualisme dari contoh makhluk hidup.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-ipas-4',
      order: 4,
      jenis_soal: 'pilihan_ganda_kompleks',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      pertanyaan: 'Pilihlah DUA komponen abiotik yang memengaruhi kelangsungan hidup tumbuhan di ekosistem kebun!',
      opsi: [
        'Cahaya matahari',
        'Cacing tanah',
        'Air dan kelembapan tanah',
        'Ulat daun',
      ],
      pasangan: [],
      kunci_jawaban: 'Cahaya matahari dan Air dan kelembapan tanah',
      pembahasan: 'Komponen abiotik adalah benda tak hidup seperti cahaya matahari, air, tanah, dan udara. Cacing dan ulat termasuk komponen biotik.',
      indikator_soal: 'Peserta didik dapat membedakan komponen abiotik dan biotik dalam suatu ekosistem.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-ipas-5',
      order: 5,
      jenis_soal: 'benar_salah',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      pertanyaan: 'Jamur dan bakteri pengurai berperan menguraikan sisa makhluk hidup yang telah mati menjadi unsur hara bagi tanah.',
      opsi: ['Benar', 'Salah'],
      pasangan: [],
      kunci_jawaban: 'Benar',
      pembahasan: 'Dekomposer (pengurai) seperti jamur dan bakteri mengembalikan zat hara ke tanah agar dapat diserap kembali oleh tumbuhan.',
      indikator_soal: 'Peserta didik dapat menjelaskan peran pengurai dalam ekosistem.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-ipas-6',
      order: 6,
      jenis_soal: 'isian_singkat',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      pertanyaan: 'Hewan pemakan tumbuhan disebut juga dengan istilah ....',
      opsi: [],
      pasangan: [],
      kunci_jawaban: 'Herbivora',
      pembahasan: 'Herbivora adalah kelompok hewan yang memakan tumbuhan, seperti sapi, kambing, dan kelinci.',
      indikator_soal: 'Peserta didik dapat menyebutkan pengelompokan hewan berdasarkan jenis makanannya.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 1,
    },
    {
      id: 'seed-q-ipas-7',
      order: 7,
      jenis_soal: 'menjodohkan',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      pertanyaan: 'Pasangkan contoh interaksi makhluk hidup berikut dengan jenis simbiosisnya!',
      opsi: [],
      pasangan: [
        { kiri: 'Ikan remora dan ikan hiu', kanan: 'Komensalisme' },
        { kiri: 'Benalu pada pohon mangga', kanan: 'Parasitisme' },
        { kiri: 'Kerbau dan burung jalak', kanan: 'Mutualisme' },
      ],
      kunci_jawaban: '1-A (Komensalisme), 2-B (Parasitisme), 3-C (Mutualisme)',
      pembahasan: 'Remora-hiu (1 untung, 1 tidak rugi = komensalisme); benalu-mangga (merugikan inang = parasitisme); kerbau-jalak (saling menguntungkan = mutualisme).',
      indikator_soal: 'Peserta didik dapat mencocokkan contoh interaksi antarmakhluk hidup dengan jenis simbiosis.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-ipas-8',
      order: 8,
      jenis_soal: 'uraian',
      tingkat_kesulitan: 'Sulit',
      level_kognitif: 'HOTS',
      pertanyaan: 'Mengapa penangkapan ikan menggunakan pukat harimau dan bahan peledak dapat merusak keseimbangan ekosistem laut? Jelaskan dua dampaknya!',
      opsi: [],
      pasangan: [],
      kunci_jawaban: '1) Merusak terumbu karang tempat tinggal dan bertelur ikan. 2) Mematikan ikan-ikan kecil sehingga populasi ikan tidak dapat pulih dan rantai makanan laut terputus.',
      pembahasan: 'Bahan peledak menghancurkan terumbu karang sebagai habitat utama, sedangkan pukat harimau menjaring ikan kecil yang belum dewasa sehingga memutus regenerasi populasi.',
      indikator_soal: 'Peserta didik dapat mengevaluasi dampak aktivitas manusia terhadap keseimbangan ekosistem laut.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 4,
    },
  ];

  const lkpdDocId = 'seed-doc-lkpd-ipas-k4';
  const lkpdContent: LKPDContent = {
    judul_kegiatan: 'Mengamati Perubahan Wujud Benda di Sekitar Kita',
    tampilkan_identitas_siswa: true,
    tampilkan_kop: true,
    tujuan_pembelajaran:
      'Peserta didik mampu mengidentifikasi peristiwa mencair, membeku, menguap, dan mengembun melalui percobaan sederhana serta mencatat hasil pengamatannya dalam tabel.',
    alat_bahan: [
      '3 buah es batu ukuran sedang',
      '2 buah gelas plastik bening',
      '1 buah piring kecil dan sendok logam',
      'Air hangat secukupnya (didampingi guru)',
    ],
    petunjuk_kegiatan: [
      'Bentuklah kelompok kecil terdiri dari 3–4 siswa.',
      'Siapkan seluruh alat dan bahan di atas meja kelompok dengan rapi.',
      'Lakukan pengamatan sesuai langkah kerja dan catat hasilnya pada tabel.',
      'Diskusikan pertanyaan evaluasi bersama anggota kelompokmu.',
    ],
    materi_singkat:
      'Benda di sekitar kita memiliki tiga wujud utama, yaitu padat, cair, dan gas. Wujud benda dapat berubah apabila menerima atau melepaskan kalor (panas). Contohnya es batu yang dipanaskan akan mencair menjadi air, sedangkan air yang didinginkan di lemari es akan membeku menjadi es.',
    aktivitas: [
      {
        id: 'seed-lkpd-blk-1',
        tipe: 'gambar',
        judul: 'Mengamati Diagram Perubahan Wujud Benda',
        konten: 'Amatilah bagan perubahan wujud benda berikut sebelum melakukan percobaan.',
        ilustrasi_svg: WUJUD_BENDA_SVG,
        ilustrasi_image: '',
        ruang_jawaban_baris: 0,
      },
      {
        id: 'seed-lkpd-blk-2',
        tipe: 'aktivitas',
        judul: 'Percobaan: Es Batu di Tempat Terbuka & Gelas Berisi Air Hangat',
        konten: 'Lakukan langkah pengamatan berikut secara bergantian dengan tertib:',
        langkah: [
          'Letakkan 2 potong es batu di atas piring kecil di halaman yang terkena sinar matahari selama 5 menit.',
          'Isilah gelas plastik dengan air hangat lalu tutup bagian atasnya dengan piring kecil selama 3 menit, kemudian lihat bagian bawah piring.',
        ],
        ruang_jawaban_baris: 2,
      },
      {
        id: 'seed-lkpd-blk-3',
        tipe: 'tabel',
        judul: 'Tabel Hasil Pengamatan Perubahan Wujud',
        konten: 'Tuliskan perubahan yang kamu amati pada tabel di bawah ini:',
        tabel_headers: ['No', 'Percobaan', 'Wujud Awal', 'Wujud Akhir', 'Nama Perubahan Wujud'],
        tabel_rows: [
          ['1', 'Es batu di piring terkena matahari', '', '', ''],
          ['2', 'Titik-titik air di bawah tutup gelas air hangat', '', '', ''],
          ['3', 'Air dimasukkan ke dalam freezer', '', '', ''],
        ],
        ruang_jawaban_baris: 0,
      },
    ],
    pertanyaan_evaluasi: [
      {
        id: 'seed-lkpd-ev-1',
        nomor: 1,
        pertanyaan: 'Mengapa es batu yang diletakkan di ruang terbuka lama-kelamaan berubah menjadi air?',
        ruang_baris: 3,
        kunci_jawaban: 'Karena es batu menerima kalor (panas) dari udara dan sinar matahari di sekitarnya sehingga mencair.',
      },
      {
        id: 'seed-lkpd-ev-2',
        nomor: 2,
        pertanyaan: 'Tuliskan dua contoh peristiwa mengembun yang sering kamu temui di pagi hari!',
        ruang_baris: 3,
        kunci_jawaban: 'Titik air pada daun rumput di pagi hari dan embun di kaca jendela atau dinding luar gelas berisi es.',
      },
    ],
    refleksi_siswa: [
      'Kegiatan percobaan mana yang paling membuatmu tertarik hari ini?',
      'Apakah kamu sudah bisa membedakan peristiwa mencair dan mengembun?',
    ],
    margin_mm: { top: 15, right: 15, bottom: 15, left: 15 },
    ukuran_font_pt: 11,
  };

  const kisiDocId = 'seed-doc-kisi-mtk-k4';
  const kisiContent: KisiKisiContent = {
    source_document_id: mathDocId,
    source_document_title: 'Ulangan Harian Matematika Kelas 4 — Pecahan Senilai & Operasi Pecahan',
    tampilkan_kop: true,
    margin_mm: { top: 12, right: 12, bottom: 12, left: 12 },
    rows: mathQuestions.map((q, idx) => ({
      id: `seed-kisi-row-${idx + 1}`,
      nomor: idx + 1,
      capaian_pembelajaran:
        'Pada akhir Fase B, peserta didik dapat menunjukkan pemahaman dan intuisi bilangan pada pecahan serta membandingkan dan mengurutkannya.',
      tujuan_pembelajaran:
        'Peserta didik mampu mengenali pecahan senilai, mengurutkan pecahan, serta melakukan penjumlahan dan pengurangan pecahan berpenyebut sama.',
      materi: 'Pecahan Senilai dan Operasi Pecahan',
      indikator_soal: q.indikator_soal,
      level_kognitif: q.level_kognitif,
      bentuk_soal:
        q.jenis_soal === 'pilihan_ganda'
          ? 'Pilihan Ganda'
          : q.jenis_soal === 'pilihan_ganda_kompleks'
            ? 'PG Kompleks'
            : q.jenis_soal === 'benar_salah'
              ? 'Benar / Salah'
              : q.jenis_soal === 'isian_singkat'
                ? 'Isian Singkat'
                : q.jenis_soal === 'menjodohkan'
                  ? 'Menjodohkan'
                  : 'Uraian',
      nomor_soal: String(idx + 1),
    })),
  };

  const smpIpaDocId = 'seed-doc-ipa-smp-k8-newton';
  const smpIpaQuestions: WorksheetContent['questions'] = [
    {
      id: 'seed-q-smp-ipa-1',
      order: 1,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      bobot_poin: 1,
      pertanyaan: 'Ketika bus yang melaju kencang tiba-tiba direm mendadak, penumpang terdorong ke depan. Peristiwa ini sesuai dengan ....',
      opsi: [
        'Hukum I Newton (Kelembaman)',
        'Hukum II Newton tentang Percepatan',
        'Hukum III Newton (Aksi-Reaksi)',
        'Hukum Kekekalan Energi Mekanik',
      ],
      pasangan: [],
      kunci_jawaban: 'A. Hukum I Newton (Kelembaman)',
      pembahasan: 'Penumpang cenderung mempertahankan keadaan geraknya ke depan saat bus berhenti mendadak sesuai sifat kelembaman (Hukum I Newton).',
      indikator_soal: 'Peserta didik dapat mengidentifikasi penerapan Hukum I Newton dalam kehidupan sehari-hari.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-smp-ipa-2',
      order: 2,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      bobot_poin: 2,
      pertanyaan: 'Sebuah benda bermassa 4 kg didorong dengan resultan gaya sebesar 24 N pada lantai licin. Percepatan yang dialami benda tersebut adalah ....',
      opsi: ['4 m/s²', '6 m/s²', '8 m/s²', '96 m/s²'],
      pasangan: [],
      kunci_jawaban: 'B. 6 m/s²',
      pembahasan: 'Berdasarkan Hukum II Newton, a = F / m = 24 N / 4 kg = 6 m/s².',
      indikator_soal: 'Peserta didik dapat menghitung percepatan benda menggunakan rumus Hukum II Newton.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-smp-ipa-3',
      order: 3,
      jenis_soal: 'pilihan_ganda_kompleks',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      bobot_poin: 2,
      pertanyaan: 'Pilihlah DUA contoh gaya tak sentuh dalam kehidupan sehari-hari!',
      opsi: [
        'Gaya gravitasi bumi menarik buah jatuh',
        'Gaya otot saat mendorong meja belajar',
        'Gaya magnet menarik paku besi dari jarak dekat',
        'Gaya gesek antara ban sepeda dan aspal',
      ],
      pasangan: [],
      kunci_jawaban: 'Gaya gravitasi bumi menarik buah jatuh dan Gaya magnet menarik paku besi dari jarak dekat',
      pembahasan: 'Gaya gravitasi dan gaya magnet bekerja tanpa memerlukan sentuhan langsung antarbenda.',
      indikator_soal: 'Peserta didik dapat membedakan gaya sentuh dan gaya tak sentuh.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-smp-ipa-4',
      order: 4,
      jenis_soal: 'benar_salah',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      bobot_poin: 1,
      pertanyaan: 'Jika dua gaya bekerja searah pada suatu benda, maka besar resultan gayanya adalah hasil penjumlahan kedua gaya tersebut.',
      opsi: ['Benar', 'Salah'],
      pasangan: [],
      kunci_jawaban: 'Benar',
      pembahasan: 'Gaya yang segaris dan searah saling menguatkan sehingga resultannya dijumlahkan (R = F1 + F2).',
      indikator_soal: 'Peserta didik dapat menentukan aturan penjumlahan dua gaya searah.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-smp-ipa-5',
      order: 5,
      jenis_soal: 'isian_singkat',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      bobot_poin: 2,
      pertanyaan: 'Dua siswa mendorong lemari ke arah kanan masing-masing dengan gaya 35 N dan 45 N, sedangkan siswa lain menahan ke arah kiri dengan gaya 20 N. Resultan gaya pada lemari tersebut adalah ...... N ke arah kanan.',
      opsi: [],
      pasangan: [],
      kunci_jawaban: '60',
      pembahasan: 'R = (35 + 45) - 20 = 80 - 20 = 60 N ke arah kanan.',
      indikator_soal: 'Peserta didik dapat menghitung resultan beberapa gaya yang bekerja pada satu garis lurus.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 1,
    },
    {
      id: 'seed-q-smp-ipa-6',
      order: 6,
      jenis_soal: 'uraian',
      tingkat_kesulitan: 'Sulit',
      level_kognitif: 'HOTS',
      bobot_poin: 3,
      pertanyaan: 'Sebuah balok bermassa 5 kg mula-mula diam di atas bidang datar licin, lalu ditarik oleh dua gaya berlawanan masing-masing 40 N ke kanan dan 15 N ke kiri. Hitunglah percepatan balok dan kecepatannya setelah bergerak selama 4 detik!',
      opsi: [],
      pasangan: [],
      kunci_jawaban: 'Percepatan 5 m/s², kecepatan setelah 4 detik adalah 20 m/s.',
      pembahasan: 'Resultan F = 40 - 15 = 25 N ke kanan. Percepatan a = F/m = 25/5 = 5 m/s². Kecepatan v = v0 + a·t = 0 + 5 × 4 = 20 m/s.',
      indikator_soal: 'Peserta didik dapat menganalisis resultan gaya untuk menentukan percepatan dan kecepatan gerak benda.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 4,
    },
  ];

  const smaMtkDocId = 'seed-doc-mtk-sma-k10-eksponen';
  const smaMtkQuestions: WorksheetContent['questions'] = [
    {
      id: 'seed-q-sma-mtk-1',
      order: 1,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      bobot_poin: 1,
      pertanyaan: 'Bentuk sederhana dari (2³ × 2⁵) / 2⁴ adalah ....',
      opsi: ['2²', '2⁴', '2⁶', '2¹²'],
      pasangan: [],
      kunci_jawaban: 'B. 2⁴',
      pembahasan: 'Gunakan sifat pangkat: 2^(3 + 5 - 4) = 2⁴ = 16.',
      indikator_soal: 'Peserta didik dapat menyederhanakan operasi perkalian dan pembagian bilangan berpangkat.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-sma-mtk-2',
      order: 2,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      bobot_poin: 2,
      pertanyaan: 'Nilai dari ²log 16 + ³log 27 - ⁵log 25 adalah ....',
      opsi: ['4', '5', '6', '7'],
      pasangan: [],
      kunci_jawaban: 'B. 5',
      pembahasan: '²log 16 = 4, ³log 27 = 3, dan ⁵log 25 = 2. Maka 4 + 3 - 2 = 5.',
      indikator_soal: 'Peserta didik dapat menghitung hasil operasi penjumlahan dan pengurangan logaritma dasar.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-sma-mtk-3',
      order: 3,
      jenis_soal: 'pilihan_ganda',
      tingkat_kesulitan: 'Sedang',
      level_kognitif: 'MOTS',
      bobot_poin: 2,
      pertanyaan: 'Nilai x yang memenuhi persamaan eksponen 3^(2x - 1) = 81 adalah ....',
      opsi: ['2', '2,5', '3', '3,5'],
      pasangan: [],
      kunci_jawaban: 'B. 2,5',
      pembahasan: '81 = 3⁴, sehingga 2x - 1 = 4 → 2x = 5 → x = 2,5.',
      indikator_soal: 'Peserta didik dapat menyelesaikan persamaan eksponen sederhana dengan menyamakan basis.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 0,
    },
    {
      id: 'seed-q-sma-mtk-4',
      order: 4,
      jenis_soal: 'isian_singkat',
      tingkat_kesulitan: 'Mudah',
      level_kognitif: 'LOTS',
      bobot_poin: 1,
      pertanyaan: 'Jika a = 4 dan b = 9, maka nilai dari a^(1/2) × b^(1/2) adalah ......',
      opsi: [],
      pasangan: [],
      kunci_jawaban: '6',
      pembahasan: '4^(1/2) = √4 = 2 dan 9^(1/2) = √9 = 3. Jadi 2 × 3 = 6.',
      indikator_soal: 'Peserta didik dapat menentukan nilai bilangan berpangkat pecahan.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 1,
    },
    {
      id: 'seed-q-sma-mtk-5',
      order: 5,
      jenis_soal: 'uraian',
      tingkat_kesulitan: 'Sulit',
      level_kognitif: 'HOTS',
      bobot_poin: 3,
      stimulus: 'Suatu kultur bakteri di laboratorium membelah diri menjadi dua kali lipat setiap 30 menit. Pada pukul 08.00 WIB, jumlah awal bakteri tercatat sebanyak 500 sel.',
      pertanyaan: 'Tentukan model fungsi pertumbuhan eksponensial jumlah bakteri setelah t jam, lalu hitung jumlah bakteri pada pukul 10.30 WIB!',
      opsi: [],
      pasangan: [],
      kunci_jawaban: 'Model f(t) = 500 · 2^(2t); pada pukul 10.30 WIB jumlahnya 16.000 sel.',
      pembahasan: 'Dari pukul 08.00 ke 10.30 adalah 2,5 jam = 5 kali pembelahan (n = 2t = 5). f(2,5) = 500 × 2⁵ = 500 × 32 = 16.000 sel.',
      indikator_soal: 'Disajikan masalah pertumbuhan biologis, peserta didik dapat memodelkan fungsi eksponen dan menentukan nilainya.',
      ilustrasi_svg: '',
      ilustrasi_image: '',
      ilustrasi_caption: '',
      ruang_jawaban_baris: 4,
    },
  ];

  const documents: Omit<SavedDocument, 'created_at' | 'updated_at'>[] = [
    {
      id: mathDocId,
      type: 'worksheet',
      title: 'Ulangan Harian Matematika Kelas 4 — Pecahan Senilai & Operasi Pecahan',
      metadata: {
        jenjang: 'SD',
        kelas: 4,
        fase: 'B',
        kurikulum: 'Kurikulum Merdeka',
        semester: 'Ganjil',
        mapel: 'Matematika',
        assessment_type: 'Ulangan Harian',
        materi_pokok: 'Pecahan Senilai dan Operasi Pecahan',
        tujuan_pembelajaran:
          'Peserta didik mampu mengenali pecahan senilai, mengurutkan pecahan, serta melakukan penjumlahan dan pengurangan pecahan berpenyebut sama.',
        capaian_pembelajaran:
          'Pada akhir Fase B, peserta didik dapat menunjukkan pemahaman dan intuisi bilangan pada pecahan.',
        bobot_kesulitan: { mudah: 30, sedang: 60, sulit: 10 },
      },
      content: {
        instruksi:
          'Berdoalah sebelum mengerjakan. Bacalah setiap soal dengan teliti dan tuliskan jawabanmu pada tempat yang tersedia.',
        tampilkan_identitas_siswa: true,
        tampilkan_kop: true,
        tampilkan_kunci_di_preview: false,
        tampilkan_pembahasan_di_preview: false,
        tampilkan_bobot_poin: false,
        jarak_antar_soal_px: 14,
        ukuran_font_pt: 11,
        margin_mm: { top: 15, right: 15, bottom: 15, left: 15 },
        questions: mathQuestions.map((q) => ({
          ...q,
          bobot_poin: q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan),
        })),
      } satisfies WorksheetContent,
    },
    {
      id: bindDocId,
      type: 'worksheet',
      title: 'Latihan Harian Bahasa Indonesia Kelas 2 — Membaca Cerita & Tanda Baca',
      metadata: {
        jenjang: 'SD',
        kelas: 2,
        fase: 'A',
        kurikulum: 'Kurikulum Merdeka',
        semester: 'Ganjil',
        mapel: 'Bahasa Indonesia',
        assessment_type: 'Latihan Harian',
        materi_pokok: 'Membaca Cerita Pendek, Huruf Kapital, dan Tanda Baca',
        tujuan_pembelajaran:
          'Peserta didik mampu memahami informasi bacaan pendek serta menggunakan huruf kapital dan tanda baca tanya/seru dengan benar.',
        capaian_pembelajaran:
          'Pada akhir Fase A, peserta didik mampu membaca dan menulis kalimat sederhana menggunakan ejaan yang tepat.',
        bobot_kesulitan: { mudah: 60, sedang: 40, sulit: 0 },
      },
      content: {
        instruksi:
          'Bacalah setiap kalimat dengan cermat! Pilih atau tuliskan jawaban yang paling tepat.',
        tampilkan_identitas_siswa: true,
        tampilkan_kop: true,
        tampilkan_kunci_di_preview: false,
        tampilkan_pembahasan_di_preview: false,
        tampilkan_bobot_poin: false,
        jarak_antar_soal_px: 16,
        ukuran_font_pt: 12,
        margin_mm: { top: 15, right: 15, bottom: 15, left: 15 },
        questions: bindQuestions.map((q) => ({
          ...q,
          bobot_poin: q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan),
        })),
      } satisfies WorksheetContent,
    },
    {
      id: ipasDocId,
      type: 'worksheet',
      title: 'Penilaian Tengah Semester (PTS) IPAS Kelas 5 — Ekosistem dan Rantai Makanan',
      metadata: {
        jenjang: 'SD',
        kelas: 5,
        fase: 'C',
        kurikulum: 'Kurikulum Merdeka',
        semester: 'Ganjil',
        mapel: 'IPAS',
        assessment_type: 'Penilaian Tengah Semester (PTS)',
        materi_pokok: 'Ekosistem, Simbiosis, dan Rantai Makanan',
        tujuan_pembelajaran:
          'Peserta didik mampu menganalisis hubungan antarkomponen ekosistem dan jaring-jaring makanan.',
        capaian_pembelajaran:
          'Pada akhir Fase C, peserta didik menyelidiki bagaimana hubungan saling ketergantungan antarkomponen biotik-abiotik memengaruhi kestabilan ekosistem.',
        bobot_kesulitan: { mudah: 40, sedang: 50, sulit: 10 },
      },
      content: {
        instruksi:
          'Kerjakan soal-soal berikut secara mandiri dan jujur. Perhatikan gambar bagan ekosistem pada soal.',
        tampilkan_identitas_siswa: true,
        tampilkan_kop: true,
        tampilkan_kunci_di_preview: false,
        tampilkan_pembahasan_di_preview: false,
        tampilkan_bobot_poin: false,
        jarak_antar_soal_px: 14,
        ukuran_font_pt: 11,
        margin_mm: { top: 15, right: 15, bottom: 15, left: 15 },
        questions: ipasQuestions.map((q) => ({
          ...q,
          bobot_poin: q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan),
        })),
      } satisfies WorksheetContent,
    },
    {
      id: smpIpaDocId,
      type: 'worksheet',
      title: 'Ulangan Harian IPA Kelas 8 (SMP) — Gaya, Gerak, dan Hukum Newton',
      metadata: {
        jenjang: 'SMP',
        kelas: 8,
        fase: 'D',
        kurikulum: 'Kurikulum Merdeka',
        semester: 'Ganjil',
        mapel: 'IPA',
        assessment_type: 'Ulangan Harian',
        materi_pokok: 'Resultan Gaya dan Hukum I, II, III Newton',
        tujuan_pembelajaran:
          'Peserta didik mampu menghitung resultan gaya dan menganalisis penerapan Hukum Newton dalam gerak benda.',
        capaian_pembelajaran:
          'Pada akhir Fase D, peserta didik memahami gerak, gaya, serta penerapannya pada fenomena mekanika sederhana.',
        bobot_kesulitan: { mudah: 30, sedang: 50, sulit: 20 },
      },
      content: {
        instruksi:
          'Kerjakan setiap soal dengan teliti. Untuk soal hitungan dan uraian, tuliskan diketahui, rumus, dan langkah penyelesaiannya.',
        tampilkan_identitas_siswa: true,
        tampilkan_kop: true,
        tampilkan_kunci_di_preview: false,
        tampilkan_pembahasan_di_preview: false,
        tampilkan_bobot_poin: true,
        jarak_antar_soal_px: 14,
        ukuran_font_pt: 11,
        margin_mm: { top: 15, right: 15, bottom: 15, left: 15 },
        questions: smpIpaQuestions,
      } satisfies WorksheetContent,
    },
    {
      id: smaMtkDocId,
      type: 'worksheet',
      title: 'Latihan Harian Matematika Kelas 10 (SMA) — Eksponen dan Logaritma',
      metadata: {
        jenjang: 'SMA',
        kelas: 10,
        fase: 'E',
        kurikulum: 'Kurikulum Merdeka',
        semester: 'Ganjil',
        mapel: 'Matematika',
        assessment_type: 'Latihan Harian',
        materi_pokok: 'Sifat Eksponen, Logaritma, dan Fungsi Pertumbuhan',
        tujuan_pembelajaran:
          'Peserta didik mampu menggeneralisasi sifat bilangan berpangkat serta menyelesaikan masalah kontekstual fungsi eksponensial dan logaritma.',
        capaian_pembelajaran:
          'Pada akhir Fase E, peserta didik dapat memodelkan dan menyelesaikan masalah menggunakan sifat eksponen dan logaritma.',
        bobot_kesulitan: { mudah: 40, sedang: 40, sulit: 20 },
      },
      content: {
        instruksi:
          'Kerjakan secara mandiri tanpa kalkulator. Perhatikan bobot poin tiap butir soal sebelum memulai.',
        tampilkan_identitas_siswa: true,
        tampilkan_kop: true,
        tampilkan_kunci_di_preview: false,
        tampilkan_pembahasan_di_preview: false,
        tampilkan_bobot_poin: true,
        jarak_antar_soal_px: 14,
        ukuran_font_pt: 11,
        margin_mm: { top: 15, right: 15, bottom: 15, left: 15 },
        questions: smaMtkQuestions,
      } satisfies WorksheetContent,
    },
    {
      id: lkpdDocId,
      type: 'lkpd',
      title: 'LKPD IPAS Kelas 4 — Mengamati Perubahan Wujud Benda di Sekitar Kita',
      metadata: {
        jenjang: 'SD',
        kelas: 4,
        fase: 'B',
        kurikulum: 'Kurikulum Merdeka',
        semester: 'Ganjil',
        mapel: 'IPAS',
        assessment_type: 'LKPD',
        materi_pokok: 'Wujud Zat dan Perubahannya',
        tujuan_pembelajaran: lkpdContent.tujuan_pembelajaran,
        capaian_pembelajaran:
          'Peserta didik mengidentifikasi proses perubahan wujud zat dalam kehidupan sehari-hari.',
      },
      content: lkpdContent,
    },
    {
      id: kisiDocId,
      type: 'kisi_kisi',
      title: 'Kisi-Kisi Ulangan Harian Matematika Kelas 4 — Pecahan Senilai',
      metadata: {
        jenjang: 'SD',
        kelas: 4,
        fase: 'B',
        kurikulum: 'Kurikulum Merdeka',
        semester: 'Ganjil',
        mapel: 'Matematika',
        assessment_type: 'Kisi-Kisi',
        materi_pokok: 'Pecahan Senilai dan Operasi Pecahan',
        tujuan_pembelajaran:
          'Peserta didik mampu mengenali pecahan senilai, mengurutkan pecahan, serta melakukan operasi pecahan.',
        capaian_pembelajaran:
          'Pada akhir Fase B, peserta didik dapat menunjukkan pemahaman pecahan.',
      },
      content: kisiContent,
    },
  ];

  const bankItems: Omit<QuestionBankItem, 'created_at' | 'updated_at'>[] = [];
  for (const doc of documents) {
    if (doc.type !== 'worksheet') continue;
    const ws = doc.content as WorksheetContent;
    for (const q of ws.questions) {
      bankItems.push({
        id: q.id,
        document_id: doc.id,
        jenjang: doc.metadata.jenjang,
        kelas: doc.metadata.kelas,
        fase: doc.metadata.fase,
        kurikulum: doc.metadata.kurikulum,
        semester: doc.metadata.semester,
        mapel: doc.metadata.mapel,
        materi: doc.metadata.materi_pokok,
        jenis_soal: q.jenis_soal,
        tingkat_kesulitan: q.tingkat_kesulitan,
        level_kognitif: q.level_kognitif,
        bobot_poin: q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan),
        pertanyaan: q.pertanyaan,
        opsi: q.opsi,
        pasangan: q.pasangan,
        kunci_jawaban: q.kunci_jawaban,
        pembahasan: q.pembahasan,
        indikator_soal: q.indikator_soal,
        ilustrasi_svg: q.ilustrasi_svg || '',
        ilustrasi_image: q.ilustrasi_image || '',
        ilustrasi_caption: q.ilustrasi_caption || '',
        ruang_jawaban_baris: q.ruang_jawaban_baris,
      });
    }
  }

  return { documents, bankItems };
}

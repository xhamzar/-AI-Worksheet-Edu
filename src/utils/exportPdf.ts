import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type {
  KisiKisiContent,
  LKPDContent,
  MarginConfig,
  QuestionItem,
  SavedDocument,
  SchoolConfig,
  WorksheetContent,
} from '../types';
import { getDefaultBobotPoin, getJenjangForKelas, QUESTION_TYPE_LABELS } from '../types';
import { cleanEducationalText, shouldUseTwoColumnOptions } from './questionFormatter';
import { sanitizeFilename, sanitizeSvg } from './svgHelper';

let pdfInitialized = false;
function ensurePdfReady() {
  if (pdfInitialized) return;
  const vfs = (pdfFonts as unknown as { default?: Record<string, string> }).default ?? pdfFonts;
  if (typeof (pdfMake as unknown as { addVirtualFileSystem?: (v: unknown) => void }).addVirtualFileSystem === 'function') {
    (pdfMake as unknown as { addVirtualFileSystem: (v: unknown) => void }).addVirtualFileSystem(vfs);
  } else {
    (pdfMake as unknown as { vfs: unknown }).vfs = vfs;
  }
  pdfMake.fonts = {
    Roboto: {
      normal: 'Roboto-Regular.ttf',
      bold: 'Roboto-Medium.ttf',
      italics: 'Roboto-Italic.ttf',
      bolditalics: 'Roboto-MediumItalic.ttf',
    },
  };
  pdfInitialized = true;
}

const MM_TO_PT = 2.83465;

function toMargins(m?: MarginConfig): [number, number, number, number] {
  const safe = m || { top: 15, right: 15, bottom: 15, left: 15 };
  return [
    Math.max(8, safe.left) * MM_TO_PT,
    Math.max(12, safe.top + 8) * MM_TO_PT,
    Math.max(8, safe.right) * MM_TO_PT,
    Math.max(12, safe.bottom + 8) * MM_TO_PT,
  ];
}

function buildKopContent(school: SchoolConfig, showKop: boolean): Content[] {
  if (!showKop || school.kop_style === 'polos') {
    return [];
  }

  if (school.kop_style === 'ringkas') {
    return [
      {
        columns: [
          school.logo_data_url
            ? { image: school.logo_data_url, width: 38, margin: [0, 0, 10, 0] }
            : { text: '', width: 0 },
          {
            stack: [
              { text: school.nama_sekolah.toUpperCase(), bold: true, fontSize: 12, color: '#0F294A' },
              {
                text: `NPSN: ${school.npsn || '-'}  ·  Tahun Pelajaran ${school.tahun_pelajaran || '-'}`,
                fontSize: 9,
                color: '#475569',
              },
            ],
          },
        ],
        margin: [0, 0, 0, 6],
      },
      {
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: 510, y2: 0, lineWidth: 1.5, lineColor: '#0F294A' }],
        margin: [0, 0, 0, 10],
      },
    ];
  }

  // Resmi
  return [
    {
      columns: [
        school.logo_data_url
          ? { image: school.logo_data_url, width: 48, margin: [0, 0, 10, 0] }
          : { text: '', width: 0 },
        {
          width: '*',
          alignment: 'center',
          stack: [
            { text: school.nama_sekolah.toUpperCase(), bold: true, fontSize: 14, color: '#0F294A' },
            { text: school.alamat_sekolah || 'Alamat Sekolah', fontSize: 9.5, color: '#334155', margin: [0, 2, 0, 1] },
            {
              text: `NPSN: ${school.npsn || '-'}  |  Tahun Pelajaran ${school.tahun_pelajaran || '-'}`,
              fontSize: 8.5,
              color: '#475569',
            },
          ],
        },
        school.logo_data_url ? { text: '', width: 48 } : { text: '', width: 0 },
      ],
      margin: [0, 0, 0, 6],
    },
    {
      canvas: [
        { type: 'line', x1: 0, y1: 0, x2: 510, y2: 0, lineWidth: 2, lineColor: '#0F294A' },
        { type: 'line', x1: 0, y1: 3, x2: 510, y2: 3, lineWidth: 0.75, lineColor: '#0F294A' },
      ],
      margin: [0, 0, 0, 10],
    },
  ];
}

function buildQuestionBlock(
  q: QuestionItem,
  idx: number,
  fontSize: number,
  spacingPx: number,
  includeKey: boolean,
  includeExplanation: boolean,
  showPoints = false
): Content {
  const stack: Content[] = [];
  const gapAfter = Math.max(6, Math.round(spacingPx * 0.7));

  const questionBodyStack: Content[] = [];
  const cleanStimulus = cleanEducationalText(q.stimulus, { preserveNewlines: true });
  if (cleanStimulus) {
    questionBodyStack.push({
      table: {
        widths: ['*'],
        body: [
          [
            {
              text: cleanStimulus,
              fontSize: Math.max(9, fontSize - 0.5),
              lineHeight: 1.38,
              color: '#1E293B',
              fillColor: '#F8FAFC',
            },
          ],
        ],
      },
      layout: {
        hLineWidth: () => 0.6,
        vLineWidth: () => 0.6,
        hLineColor: () => '#CBD5E1',
        vLineColor: () => '#CBD5E1',
        paddingTop: () => 5,
        paddingBottom: () => 5,
        paddingLeft: () => 7,
        paddingRight: () => 7,
      },
      margin: [0, 0, 0, 5],
    });
  }

  const pts = q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan);
  questionBodyStack.push({
    text: showPoints
      ? [
          { text: q.pertanyaan },
          { text: `  [${pts} poin]`, bold: true, fontSize: Math.max(8.5, fontSize - 1.5), color: '#0284C7' },
        ]
      : q.pertanyaan,
    fontSize,
    lineHeight: 1.38,
  });

  stack.push({
    columns: [
      { text: `${idx + 1}.`, bold: true, width: 22, fontSize },
      { stack: questionBodyStack, width: '*' },
    ],
    margin: [0, 0, 0, 4],
  });

  const cleanSvg = sanitizeSvg(q.ilustrasi_svg);
  if (q.ilustrasi_image && q.ilustrasi_image.startsWith('data:image/')) {
    stack.push({
      image: q.ilustrasi_image,
      width: 190,
      margin: [22, 2, 0, 4],
    });
  } else if (cleanSvg) {
    stack.push({
      svg: cleanSvg,
      width: 190,
      margin: [22, 2, 0, 4],
    });
  }

  if (q.ilustrasi_caption) {
    stack.push({
      text: q.ilustrasi_caption,
      italics: true,
      fontSize: Math.max(8.5, fontSize - 1.5),
      color: '#475569',
      margin: [22, 0, 0, 4],
    });
  }

  if (q.jenis_soal === 'pilihan_ganda') {
    const letters = ['A', 'B', 'C', 'D', 'E'];
    if (shouldUseTwoColumnOptions(q.opsi)) {
      for (let i = 0; i < q.opsi.length; i += 2) {
        const leftOpt = q.opsi[i];
        const rightOpt = q.opsi[i + 1];
        stack.push({
          columns: [
            {
              columns: [
                { text: `${letters[i] || i + 1}.`, width: 16, fontSize },
                { text: leftOpt, width: '*', fontSize, lineHeight: 1.3 },
              ],
              width: '50%',
            },
            rightOpt !== undefined
              ? {
                  columns: [
                    { text: `${letters[i + 1] || i + 2}.`, width: 16, fontSize },
                    { text: rightOpt, width: '*', fontSize, lineHeight: 1.3 },
                  ],
                  width: '50%',
                }
              : { text: '', width: '50%' },
          ],
          margin: [22, 1.5, 0, 1.5],
        });
      }
    } else {
      q.opsi.forEach((opt, oIdx) => {
        stack.push({
          columns: [
            { text: `${letters[oIdx] || oIdx + 1}.`, width: 18, fontSize },
            { text: opt, width: '*', fontSize, lineHeight: 1.3 },
          ],
          margin: [22, 1.5, 0, 1.5],
        });
      });
    }
  } else if (q.jenis_soal === 'pilihan_ganda_kompleks') {
    q.opsi.forEach((opt) => {
      stack.push({
        columns: [
          { text: '[  ]', width: 22, fontSize },
          { text: opt, width: '*', fontSize },
        ],
        margin: [22, 1.5, 0, 1.5],
      });
    });
  } else if (q.jenis_soal === 'benar_salah') {
    stack.push({
      text: '(   ) Benar          (   ) Salah',
      fontSize,
      margin: [22, 3, 0, 3],
    });
  } else if (q.jenis_soal === 'menjodohkan' && q.pasangan.length > 0) {
    const body = [
      [
        { text: 'Pernyataan', bold: true, fontSize: fontSize - 0.5, fillColor: '#F1F5F9' },
        { text: 'Pilihan Pasangan', bold: true, fontSize: fontSize - 0.5, fillColor: '#F1F5F9' },
      ],
      ...q.pasangan.map((pair, pIdx) => [
        { text: `${pIdx + 1}. ${pair.kiri}`, fontSize: fontSize - 0.5 },
        { text: `${String.fromCharCode(65 + pIdx)}. ${pair.kanan}`, fontSize: fontSize - 0.5 },
      ]),
    ];
    stack.push({
      table: {
        headerRows: 1,
        widths: ['*', '*'],
        body,
      },
      layout: 'lightHorizontalLines',
      margin: [22, 4, 0, 4],
    });
  } else if (q.jenis_soal === 'isian_singkat' || q.jenis_soal === 'uraian') {
    const lines = Math.max(1, q.ruang_jawaban_baris || (q.jenis_soal === 'uraian' ? 3 : 1));
    for (let l = 0; l < lines; l++) {
      stack.push({
        canvas: [
          {
            type: 'line',
            x1: 22,
            y1: 12,
            x2: 500,
            y2: 12,
            lineWidth: 0.6,
            dash: { length: 2, space: 2 },
            lineColor: '#94A3B8',
          },
        ],
        margin: [0, 2, 0, 4],
      });
    }
  }

  if (includeKey || includeExplanation) {
    const keyLines: Content[] = [];
    if (includeKey) {
      keyLines.push({
        text: `Kunci Jawaban: ${q.kunci_jawaban || '-'}`,
        bold: true,
        fontSize: Math.max(9, fontSize - 1),
        color: '#0F294A',
      });
    }
    if (includeExplanation && q.pembahasan) {
      keyLines.push({
        text: `Pembahasan: ${q.pembahasan}`,
        fontSize: Math.max(9, fontSize - 1),
        color: '#334155',
        margin: [0, 2, 0, 0],
      });
    }
    stack.push({
      stack: keyLines,
      margin: [22, 4, 0, 2],
    });
  }

  return {
    unbreakable: true,
    stack,
    margin: [0, 0, 0, gapAfter],
  };
}

export function exportWorksheetPdf(
  doc: SavedDocument,
  school: SchoolConfig,
  options: { mode: 'soal' | 'kunci' | 'lengkap' }
) {
  ensurePdfReady();
  const content = doc.content as WorksheetContent;
  const meta = doc.metadata;
  const fontSize = content.ukuran_font_pt || 11;

  const isSeparateKey = options.mode === 'kunci';
  const showKeyInline = options.mode === 'lengkap';

  const bodyContent: Content[] = [];
  bodyContent.push(...buildKopContent(school, content.tampilkan_kop));

  bodyContent.push({
    text: isSeparateKey
      ? `KUNCI JAWABAN & PEMBAHASAN — ${doc.title.toUpperCase()}`
      : doc.title.toUpperCase(),
    bold: true,
    fontSize: 12.5,
    alignment: 'center',
    color: '#0F294A',
    margin: [0, 0, 0, 4],
  });

  const jenjang = meta.jenjang || getJenjangForKelas(meta.kelas);
  bodyContent.push({
    text: `${jenjang}  ·  ${meta.mapel}  ·  Kelas ${meta.kelas} (Fase ${meta.fase})  ·  ${meta.kurikulum}  ·  Semester ${meta.semester}`,
    fontSize: 9.5,
    alignment: 'center',
    color: '#475569',
    margin: [0, 0, 0, 10],
  });

  if (!isSeparateKey && content.tampilkan_identitas_siswa) {
    bodyContent.push({
      table: {
        widths: ['55%', '45%'],
        body: [
          [
            { text: 'Nama Siswa : ........................................', fontSize: 9.5 },
            { text: `Mata Pelajaran : ${meta.mapel}`, fontSize: 9.5 },
          ],
          [
            { text: `Kelas / No. Absen : ${meta.kelas} / ......................`, fontSize: 9.5 },
            { text: 'Hari / Tanggal : ....................................', fontSize: 9.5 },
          ],
        ],
      },
      layout: {
        hLineWidth: () => 0.6,
        vLineWidth: () => 0.6,
        hLineColor: () => '#CBD5E1',
        vLineColor: () => '#CBD5E1',
        paddingTop: () => 5,
        paddingBottom: () => 5,
        paddingLeft: () => 7,
        paddingRight: () => 7,
      },
      margin: [0, 0, 0, 10],
    });
  }

  if (!isSeparateKey && content.instruksi) {
    bodyContent.push({
      text: [
        { text: 'Petunjuk Pengerjaan: ', bold: true },
        { text: content.instruksi },
      ],
      fontSize: 9.5,
      color: '#1E293B',
      margin: [0, 0, 0, 12],
    });
  }

  const totalPoints = content.questions.reduce(
    (sum, q) => sum + (q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan)),
    0
  );

  if (isSeparateKey) {
    bodyContent.push({
      text: `Total Soal: ${content.questions.length} butir  ·  Total Skor Maksimal: ${totalPoints} poin`,
      fontSize: 9.5,
      bold: true,
      color: '#0F294A',
      margin: [0, 0, 0, 8],
    });

    const tableBody = [
      [
        { text: 'No.', bold: true, fontSize: 9.5, fillColor: '#0F294A', color: '#FFFFFF', alignment: 'center' as const },
        { text: 'Bentuk Soal', bold: true, fontSize: 9.5, fillColor: '#0F294A', color: '#FFFFFF' },
        { text: 'Bobot', bold: true, fontSize: 9.5, fillColor: '#0F294A', color: '#FFFFFF', alignment: 'center' as const },
        { text: 'Kunci Jawaban', bold: true, fontSize: 9.5, fillColor: '#0F294A', color: '#FFFFFF' },
        { text: 'Pembahasan', bold: true, fontSize: 9.5, fillColor: '#0F294A', color: '#FFFFFF' },
      ],
      ...content.questions.map((q, idx) => {
        const pts = q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan);
        return [
          { text: `${idx + 1}`, fontSize: 9.5, alignment: 'center' as const },
          { text: QUESTION_TYPE_LABELS[q.jenis_soal] || q.jenis_soal, fontSize: 9 },
          { text: `${pts} (${q.tingkat_kesulitan})`, fontSize: 8.5, alignment: 'center' as const },
          { text: q.kunci_jawaban || '-', bold: true, fontSize: 9.5 },
          { text: q.pembahasan || '-', fontSize: 9, lineHeight: 1.3 },
        ];
      }),
    ];

    bodyContent.push({
      table: {
        headerRows: 1,
        dontBreakRows: true,
        widths: [26, 78, 62, 105, '*'],
        body: tableBody,
      },
      layout: {
        hLineWidth: () => 0.6,
        vLineWidth: () => 0.6,
        hLineColor: () => '#CBD5E1',
        vLineColor: () => '#CBD5E1',
        paddingTop: () => 5,
        paddingBottom: () => 5,
        paddingLeft: () => 6,
        paddingRight: () => 6,
      },
    });
  } else {
    content.questions.forEach((q, idx) => {
      bodyContent.push(
        buildQuestionBlock(
          q,
          idx,
          fontSize,
          content.jarak_antar_soal_px || 12,
          showKeyInline,
          showKeyInline,
          Boolean(content.tampilkan_bobot_poin)
        )
      );
    });
  }

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: toMargins(content.margin_mm),
    header: (currentPage) => {
      if (currentPage === 1) return { text: '' };
      return {
        columns: [
          { text: `${school.nama_sekolah} — ${doc.title}`, fontSize: 8, color: '#64748B' },
          { text: `${jenjang} · ${meta.mapel} Kelas ${meta.kelas}`, fontSize: 8, color: '#64748B', alignment: 'right' },
        ],
        margin: [content.margin_mm.left * MM_TO_PT, 14, content.margin_mm.right * MM_TO_PT, 0],
      };
    },
    footer: (currentPage, pageCount) => ({
      columns: [
        {
          text: `${jenjang} · ${meta.kurikulum} · Semester ${meta.semester}`,
          fontSize: 8,
          color: '#64748B',
        },
        {
          text: `Halaman ${currentPage} dari ${pageCount}`,
          fontSize: 8,
          color: '#64748B',
          alignment: 'right',
        },
      ],
      margin: [content.margin_mm.left * MM_TO_PT, 8, content.margin_mm.right * MM_TO_PT, 0],
    }),
    content: bodyContent,
    defaultStyle: {
      font: 'Roboto',
      fontSize,
      color: '#0F172A',
    },
  };

  const suffix =
    options.mode === 'kunci' ? '_Kunci_Jawaban' : options.mode === 'lengkap' ? '_Lengkap' : '_Siswa';
  pdfMake.createPdf(docDefinition).download(`${sanitizeFilename(doc.title)}${suffix}.pdf`);
}

export function exportLKPDPdf(doc: SavedDocument, school: SchoolConfig) {
  ensurePdfReady();
  const content = doc.content as LKPDContent;
  const meta = doc.metadata;
  const fontSize = content.ukuran_font_pt || 11;

  const bodyContent: Content[] = [];
  bodyContent.push(...buildKopContent(school, content.tampilkan_kop));

  bodyContent.push({
    text: 'LEMBAR KERJA PESERTA DIDIK (LKPD)',
    bold: true,
    fontSize: 13,
    alignment: 'center',
    color: '#0F294A',
    margin: [0, 0, 0, 2],
  });
  bodyContent.push({
    text: content.judul_kegiatan,
    bold: true,
    fontSize: 11.5,
    alignment: 'center',
    color: '#0284C7',
    margin: [0, 0, 0, 4],
  });
  const lkpdJenjang = meta.jenjang || getJenjangForKelas(meta.kelas);
  bodyContent.push({
    text: `${lkpdJenjang}  ·  ${meta.mapel}  ·  Kelas ${meta.kelas} (Fase ${meta.fase})  ·  ${meta.kurikulum}  ·  Semester ${meta.semester}`,
    fontSize: 9.5,
    alignment: 'center',
    color: '#475569',
    margin: [0, 0, 0, 10],
  });

  if (content.tampilkan_identitas_siswa) {
    bodyContent.push({
      table: {
        widths: ['50%', '50%'],
        body: [
          [
            { text: 'Nama / Kelompok : .....................................', fontSize: 9.5 },
            { text: `Kelas : ${meta.kelas}  |  Tanggal : ....................`, fontSize: 9.5 },
          ],
        ],
      },
      layout: {
        hLineWidth: () => 0.6,
        vLineWidth: () => 0.6,
        hLineColor: () => '#CBD5E1',
        vLineColor: () => '#CBD5E1',
        paddingTop: () => 5,
        paddingBottom: () => 5,
        paddingLeft: () => 7,
        paddingRight: () => 7,
      },
      margin: [0, 0, 0, 10],
    });
  }

  bodyContent.push({
    unbreakable: true,
    stack: [
      { text: 'A. Tujuan Pembelajaran', bold: true, fontSize: 10.5, color: '#0F294A', margin: [0, 0, 0, 3] },
      { text: content.tujuan_pembelajaran || '-', fontSize, lineHeight: 1.35, margin: [0, 0, 0, 8] },
    ],
  });

  if (content.alat_bahan.length > 0) {
    bodyContent.push({
      unbreakable: true,
      stack: [
        { text: 'B. Alat dan Bahan', bold: true, fontSize: 10.5, color: '#0F294A', margin: [0, 0, 0, 3] },
        { ul: content.alat_bahan, fontSize, margin: [12, 0, 0, 8] },
      ],
    });
  }

  if (content.petunjuk_kegiatan.length > 0) {
    bodyContent.push({
      unbreakable: true,
      stack: [
        { text: 'C. Petunjuk Kegiatan', bold: true, fontSize: 10.5, color: '#0F294A', margin: [0, 0, 0, 3] },
        { ol: content.petunjuk_kegiatan, fontSize, margin: [12, 0, 0, 8] },
      ],
    });
  }

  if (content.materi_singkat) {
    bodyContent.push({
      unbreakable: true,
      stack: [
        { text: 'D. Materi Singkat', bold: true, fontSize: 10.5, color: '#0F294A', margin: [0, 0, 0, 3] },
        { text: content.materi_singkat, fontSize, lineHeight: 1.4, margin: [0, 0, 0, 10] },
      ],
    });
  }

  bodyContent.push({
    text: 'E. Kegiatan dan Aktivitas Siswa',
    bold: true,
    fontSize: 10.5,
    color: '#0F294A',
    margin: [0, 2, 0, 6],
  });

  content.aktivitas.forEach((blk, idx) => {
    const blockStack: Content[] = [
      { text: `${idx + 1}. ${blk.judul}`, bold: true, fontSize, color: '#0F172A', margin: [0, 0, 0, 3] },
    ];
    if (blk.konten) {
      blockStack.push({ text: blk.konten, fontSize, lineHeight: 1.35, margin: [0, 0, 0, 4] });
    }
    const cleanSvg = sanitizeSvg(blk.ilustrasi_svg);
    if (blk.ilustrasi_image && blk.ilustrasi_image.startsWith('data:image/')) {
      blockStack.push({ image: blk.ilustrasi_image, width: 220, margin: [0, 2, 0, 5] });
    } else if (cleanSvg) {
      blockStack.push({ svg: cleanSvg, width: 220, margin: [0, 2, 0, 5] });
    }
    if (blk.langkah && blk.langkah.length > 0) {
      blockStack.push({ ol: blk.langkah, fontSize, margin: [12, 0, 0, 4] });
    }
    if (blk.tipe === 'tabel' && blk.tabel_headers && blk.tabel_headers.length > 0) {
      const colCount = blk.tabel_headers.length;
      const rows = (blk.tabel_rows && blk.tabel_rows.length > 0
        ? blk.tabel_rows
        : [new Array(colCount).fill('')]
      ).map((r) =>
        blk.tabel_headers!.map((_, cIdx) => ({
          text: r[cIdx] || ' ',
          fontSize: 9.5,
          margin: [2, 4, 2, 4] as [number, number, number, number],
        }))
      );
      blockStack.push({
        table: {
          headerRows: 1,
          widths: blk.tabel_headers.map(() => '*'),
          body: [
            blk.tabel_headers.map((h) => ({
              text: h,
              bold: true,
              fontSize: 9.5,
              fillColor: '#F1F5F9',
            })),
            ...rows,
          ],
        },
        margin: [0, 4, 0, 6],
      });
    }
    const answerLines = blk.ruang_jawaban_baris || 0;
    for (let l = 0; l < answerLines; l++) {
      blockStack.push({
        canvas: [
          {
            type: 'line',
            x1: 0,
            y1: 12,
            x2: 500,
            y2: 12,
            lineWidth: 0.6,
            dash: { length: 2, space: 2 },
            lineColor: '#94A3B8',
          },
        ],
        margin: [0, 2, 0, 4],
      });
    }

    bodyContent.push({
      unbreakable: true,
      stack: blockStack,
      margin: [0, 0, 0, 10],
    });
  });

  if (content.pertanyaan_evaluasi.length > 0) {
    bodyContent.push({
      text: 'F. Pertanyaan Evaluasi',
      bold: true,
      fontSize: 10.5,
      color: '#0F294A',
      margin: [0, 4, 0, 6],
    });
    content.pertanyaan_evaluasi.forEach((ev, idx) => {
      const evStack: Content[] = [
        { text: `${idx + 1}. ${ev.pertanyaan}`, fontSize, lineHeight: 1.35, margin: [0, 0, 0, 4] },
      ];
      for (let l = 0; l < (ev.ruang_baris || 2); l++) {
        evStack.push({
          canvas: [
            {
              type: 'line',
              x1: 12,
              y1: 12,
              x2: 500,
              y2: 12,
              lineWidth: 0.6,
              dash: { length: 2, space: 2 },
              lineColor: '#94A3B8',
            },
          ],
          margin: [0, 2, 0, 4],
        });
      }
      bodyContent.push({ unbreakable: true, stack: evStack, margin: [0, 0, 0, 8] });
    });
  }

  if (content.refleksi_siswa.length > 0) {
    bodyContent.push({
      unbreakable: true,
      stack: [
        { text: 'G. Refleksi Siswa', bold: true, fontSize: 10.5, color: '#0F294A', margin: [0, 4, 0, 4] },
        ...content.refleksi_siswa.map((r) => ({
          text: `• ${r}`,
          fontSize,
          margin: [6, 2, 0, 2] as [number, number, number, number],
        })),
      ],
    });
  }

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: toMargins(content.margin_mm),
    footer: (currentPage, pageCount) => ({
      columns: [
        { text: `LKPD ${meta.mapel} Kelas ${meta.kelas}`, fontSize: 8, color: '#64748B' },
        { text: `Halaman ${currentPage} dari ${pageCount}`, fontSize: 8, color: '#64748B', alignment: 'right' },
      ],
      margin: [content.margin_mm.left * MM_TO_PT, 8, content.margin_mm.right * MM_TO_PT, 0],
    }),
    content: bodyContent,
    defaultStyle: { font: 'Roboto', fontSize, color: '#0F172A' },
  };

  pdfMake.createPdf(docDefinition).download(`LKPD_${sanitizeFilename(content.judul_kegiatan)}.pdf`);
}

export function exportKisiKisiPdf(doc: SavedDocument, school: SchoolConfig) {
  ensurePdfReady();
  const content = doc.content as KisiKisiContent;
  const meta = doc.metadata;

  const bodyContent: Content[] = [];
  if (content.tampilkan_kop && school.kop_style !== 'polos') {
    bodyContent.push({
      columns: [
        school.logo_data_url
          ? { image: school.logo_data_url, width: 42, margin: [0, 0, 10, 0] }
          : { text: '', width: 0 },
        {
          width: '*',
          alignment: 'center',
          stack: [
            { text: school.nama_sekolah.toUpperCase(), bold: true, fontSize: 13, color: '#0F294A' },
            { text: school.alamat_sekolah, fontSize: 8.5, color: '#475569' },
          ],
        },
        school.logo_data_url ? { text: '', width: 42 } : { text: '', width: 0 },
      ],
      margin: [0, 0, 0, 6],
    });
  }

  bodyContent.push({
    text: `KISI-KISI PENULISAN SOAL — ${doc.title.toUpperCase()}`,
    bold: true,
    fontSize: 12,
    alignment: 'center',
    color: '#0F294A',
    margin: [0, 0, 0, 3],
  });
  const kisiJenjang = meta.jenjang || getJenjangForKelas(meta.kelas);
  bodyContent.push({
    text: `${kisiJenjang}  ·  ${meta.mapel}  ·  Kelas ${meta.kelas} (Fase ${meta.fase})  ·  ${meta.kurikulum}  ·  Semester ${meta.semester}  ·  Tahun Pelajaran ${school.tahun_pelajaran}`,
    fontSize: 9,
    alignment: 'center',
    color: '#475569',
    margin: [0, 0, 0, 10],
  });

  const tableBody = [
    [
      'No',
      'Capaian Pembelajaran',
      'Tujuan Pembelajaran',
      'Materi',
      'Indikator Soal',
      'Level',
      'Kesulitan',
      'Bobot',
      'Bentuk Soal',
      'No. Soal',
    ].map((h) => ({
      text: h,
      bold: true,
      fontSize: 8,
      fillColor: '#0F294A',
      color: '#FFFFFF',
      alignment: 'center' as const,
    })),
    ...content.rows.map((r, idx) => [
      { text: `${r.nomor || idx + 1}`, fontSize: 8, alignment: 'center' as const },
      { text: r.capaian_pembelajaran, fontSize: 8 },
      { text: r.tujuan_pembelajaran, fontSize: 8 },
      { text: r.materi, fontSize: 8 },
      { text: r.indikator_soal, fontSize: 8 },
      { text: r.level_kognitif, fontSize: 8, alignment: 'center' as const },
      { text: r.tingkat_kesulitan || 'Sedang', fontSize: 8, alignment: 'center' as const },
      { text: `${r.bobot_poin ?? getDefaultBobotPoin(r.tingkat_kesulitan)}`, fontSize: 8, alignment: 'center' as const },
      { text: r.bentuk_soal, fontSize: 8, alignment: 'center' as const },
      { text: r.nomor_soal, fontSize: 8, alignment: 'center' as const },
    ]),
  ];

  bodyContent.push({
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: [22, 95, 95, 76, '*', 42, 48, 34, 62, 38],
      body: tableBody,
    },
    layout: {
      hLineWidth: () => 0.6,
      vLineWidth: () => 0.6,
      hLineColor: () => '#CBD5E1',
      vLineColor: () => '#CBD5E1',
      paddingTop: () => 4,
      paddingBottom: () => 4,
      paddingLeft: () => 5,
      paddingRight: () => 5,
    },
    margin: [0, 0, 0, 16],
  });

  bodyContent.push({
    unbreakable: true,
    columns: [
      {
        width: '*',
        stack: [
          { text: 'Mengetahui,', fontSize: 9 },
          { text: 'Kepala Sekolah', fontSize: 9, margin: [0, 0, 0, 34] },
          { text: school.kepala_sekolah || '.........................', bold: true, fontSize: 9 },
        ],
      },
      {
        width: 200,
        stack: [
          { text: `Guru Kelas / Mapel`, fontSize: 9, margin: [0, 12, 0, 34] },
          { text: school.nama_guru || '.........................', bold: true, fontSize: 9 },
        ],
      },
    ],
  });

  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: toMargins(content.margin_mm),
    footer: (currentPage, pageCount) => ({
      columns: [
        { text: `${school.nama_sekolah} — Kisi-Kisi ${meta.mapel}`, fontSize: 8, color: '#64748B' },
        { text: `Halaman ${currentPage} dari ${pageCount}`, fontSize: 8, color: '#64748B', alignment: 'right' },
      ],
      margin: [content.margin_mm.left * MM_TO_PT, 6, content.margin_mm.right * MM_TO_PT, 0],
    }),
    content: bodyContent,
    defaultStyle: { font: 'Roboto', fontSize: 9, color: '#0F172A' },
  };

  pdfMake.createPdf(docDefinition).download(`Kisi_Kisi_${sanitizeFilename(doc.title)}.pdf`);
}

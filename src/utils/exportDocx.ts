import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  convertMillimetersToTwip,
} from 'docx';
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
import { dataUrlToPngBytes, sanitizeFilename, svgToPngBytes } from './svgHelper';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function marginToTwips(m?: MarginConfig) {
  const safe = m || { top: 15, right: 15, bottom: 15, left: 15 };
  return {
    top: convertMillimetersToTwip(Math.max(10, safe.top)),
    right: convertMillimetersToTwip(Math.max(10, safe.right)),
    bottom: convertMillimetersToTwip(Math.max(10, safe.bottom)),
    left: convertMillimetersToTwip(Math.max(10, safe.left)),
  };
}

async function buildKopTable(school: SchoolConfig, showKop: boolean): Promise<(Paragraph | Table)[]> {
  if (!showKop || school.kop_style === 'polos') return [];

  const logoBytes = school.logo_data_url ? await dataUrlToPngBytes(school.logo_data_url) : null;

  if (school.kop_style === 'ringkas') {
    const cells: TableCell[] = [];
    if (logoBytes) {
      cells.push(
        new TableCell({
          width: { size: 12, type: WidthType.PERCENTAGE },
          borders: {
            top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
            left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
            right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
            bottom: { style: BorderStyle.SINGLE, size: 12, color: '0F294A' },
          },
          children: [
            new Paragraph({
              children: [
                new ImageRun({
                  data: logoBytes.bytes,
                  transformation: { width: 42, height: 42 },
                  type: 'png',
                }),
              ],
            }),
          ],
        })
      );
    }
    cells.push(
      new TableCell({
        width: { size: logoBytes ? 88 : 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          bottom: { style: BorderStyle.SINGLE, size: 12, color: '0F294A' },
        },
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: school.nama_sekolah.toUpperCase(), bold: true, size: 24, color: '0F294A' }),
            ],
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: `NPSN: ${school.npsn || '-'}  ·  Tahun Pelajaran ${school.tahun_pelajaran || '-'}`,
                size: 18,
                color: '475569',
              }),
            ],
          }),
        ],
      })
    );
    return [
      new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: cells })] }),
      new Paragraph({ spacing: { after: 160 } }),
    ];
  }

  const cells: TableCell[] = [];
  if (logoBytes) {
    cells.push(
      new TableCell({
        width: { size: 15, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          bottom: { style: BorderStyle.DOUBLE, size: 12, color: '0F294A' },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new ImageRun({
                data: logoBytes.bytes,
                transformation: { width: 54, height: 54 },
                type: 'png',
              }),
            ],
          }),
        ],
      })
    );
  }

  cells.push(
    new TableCell({
      width: { size: logoBytes ? 85 : 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        bottom: { style: BorderStyle.DOUBLE, size: 12, color: '0F294A' },
      },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: school.nama_sekolah.toUpperCase(), bold: true, size: 28, color: '0F294A' }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: school.alamat_sekolah || '', size: 18, color: '334155' })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 100 },
          children: [
            new TextRun({
              text: `NPSN: ${school.npsn || '-'}  |  Tahun Pelajaran ${school.tahun_pelajaran || '-'}`,
              size: 17,
              color: '475569',
            }),
          ],
        }),
      ],
    })
  );

  return [
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: cells })] }),
    new Paragraph({ spacing: { after: 180 } }),
  ];
}

function buildFooter(leftLabel: string): Footer {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: [
          new TextRun({ text: `${leftLabel}   |   Halaman `, size: 16, color: '64748B' }),
          new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '64748B' }),
          new TextRun({ text: ' dari ', size: 16, color: '64748B' }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '64748B' }),
        ],
      }),
    ],
  });
}

async function resolveImageRun(
  imageDataUrl?: string,
  svgString?: string,
  maxWidth = 240
): Promise<ImageRun | null> {
  const imgData = imageDataUrl
    ? await dataUrlToPngBytes(imageDataUrl)
    : svgString
      ? await svgToPngBytes(svgString, maxWidth * 2)
      : null;
  if (!imgData) return null;
  const aspect = imgData.height / imgData.width;
  const w = Math.min(maxWidth, imgData.width);
  const h = Math.round(w * aspect);
  return new ImageRun({
    data: imgData.bytes,
    transformation: { width: w, height: h },
    type: 'png',
  });
}

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
  right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
};

function createMultilineRuns(
  text: string,
  opts: { size: number; bold?: boolean; italics?: boolean; color?: string }
): TextRun[] {
  const parts = String(text || '').split('\n');
  const runs: TextRun[] = [];
  parts.forEach((part, idx) => {
    runs.push(
      new TextRun({
        text: part,
        size: opts.size,
        bold: opts.bold,
        italics: opts.italics,
        color: opts.color,
        break: idx > 0 ? 1 : undefined,
      })
    );
  });
  return runs;
}

async function buildQuestionParagraphs(
  q: QuestionItem,
  idx: number,
  fontHalfPt: number,
  includeKey: boolean,
  includeExplanation: boolean,
  showPoints = false
): Promise<(Paragraph | Table)[]> {
  const pts = q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan);
  const nodes: (Paragraph | Table)[] = [];
  const cleanStimulus = cleanEducationalText(q.stimulus, { preserveNewlines: true });

  if (cleanStimulus) {
    nodes.push(
      new Paragraph({
        spacing: { before: 140, after: 40 },
        children: [],
      })
    );
    nodes.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 6, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                children: [
                  new Paragraph({
                    keepNext: true,
                    children: [new TextRun({ text: `${idx + 1}.`, bold: true, size: fontHalfPt })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 94, type: WidthType.PERCENTAGE },
                shading: { fill: 'F8FAFC' },
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                  left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                  right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                },
                margins: { top: 80, bottom: 80, left: 120, right: 120 },
                children: cleanStimulus.split('\n').map(
                  (line) =>
                    new Paragraph({
                      keepNext: true,
                      spacing: { after: 40 },
                      children: [
                        new TextRun({
                          text: line,
                          size: Math.max(18, fontHalfPt - 1),
                          color: '1E293B',
                        }),
                      ],
                    })
                ),
              }),
            ],
          }),
        ],
      })
    );
    nodes.push(
      new Paragraph({
        keepNext: true,
        indent: { left: 420 },
        spacing: { before: 80, after: 80 },
        children: [
          ...createMultilineRuns(q.pertanyaan, { size: fontHalfPt }),
          ...(showPoints
            ? [
                new TextRun({
                  text: `  [${pts} poin]`,
                  bold: true,
                  size: Math.max(16, fontHalfPt - 3),
                  color: '0284C7',
                }),
              ]
            : []),
        ],
      })
    );
  } else {
    nodes.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 140, after: 80 },
        children: [
          new TextRun({ text: `${idx + 1}. `, bold: true, size: fontHalfPt }),
          ...createMultilineRuns(q.pertanyaan, { size: fontHalfPt }),
          ...(showPoints
            ? [
                new TextRun({
                  text: `  [${pts} poin]`,
                  bold: true,
                  size: Math.max(16, fontHalfPt - 3),
                  color: '0284C7',
                }),
              ]
            : []),
        ],
      })
    );
  }

  const imgRun = await resolveImageRun(q.ilustrasi_image, q.ilustrasi_svg, 230);
  if (imgRun) {
    nodes.push(
      new Paragraph({
        indent: { left: 360 },
        spacing: { after: 60 },
        children: [imgRun],
      })
    );
    if (q.ilustrasi_caption) {
      nodes.push(
        new Paragraph({
          indent: { left: 360 },
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: q.ilustrasi_caption,
              italics: true,
              size: Math.max(16, fontHalfPt - 3),
              color: '475569',
            }),
          ],
        })
      );
    }
  }

  if (q.jenis_soal === 'pilihan_ganda') {
    const letters = ['A', 'B', 'C', 'D', 'E'];
    if (shouldUseTwoColumnOptions(q.opsi)) {
      const optRows: TableRow[] = [];
      for (let i = 0; i < q.opsi.length; i += 2) {
        const leftOpt = q.opsi[i];
        const rightOpt = q.opsi[i + 1];
        optRows.push(
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 20, bottom: 20, left: 0, right: 80 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: `${letters[i] || i + 1}. `, bold: true, size: fontHalfPt }),
                      new TextRun({ text: leftOpt, size: fontHalfPt }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 20, bottom: 20, left: 40, right: 0 },
                children: [
                  new Paragraph({
                    children:
                      rightOpt !== undefined
                        ? [
                            new TextRun({
                              text: `${letters[i + 1] || i + 2}. `,
                              bold: true,
                              size: fontHalfPt,
                            }),
                            new TextRun({ text: rightOpt, size: fontHalfPt }),
                          ]
                        : [],
                  }),
                ],
              }),
            ],
          })
        );
      }
      nodes.push(
        new Table({
          width: { size: 92, type: WidthType.PERCENTAGE },
          indent: { size: 360, type: WidthType.DXA },
          rows: optRows,
        })
      );
    } else {
      q.opsi.forEach((opt, oIdx) => {
        nodes.push(
          new Paragraph({
            indent: { left: 360 },
            spacing: { after: 40 },
            children: [
              new TextRun({ text: `${letters[oIdx] || oIdx + 1}. `, bold: true, size: fontHalfPt }),
              new TextRun({ text: opt, size: fontHalfPt }),
            ],
          })
        );
      });
    }
  } else if (q.jenis_soal === 'pilihan_ganda_kompleks') {
    q.opsi.forEach((opt) => {
      nodes.push(
        new Paragraph({
          indent: { left: 360 },
          spacing: { after: 40 },
          children: [
            new TextRun({ text: '[  ]  ', size: fontHalfPt }),
            new TextRun({ text: opt, size: fontHalfPt }),
          ],
        })
      );
    });
  } else if (q.jenis_soal === 'benar_salah') {
    nodes.push(
      new Paragraph({
        indent: { left: 360 },
        spacing: { after: 60 },
        children: [new TextRun({ text: '(   ) Benar          (   ) Salah', size: fontHalfPt })],
      })
    );
  } else if (q.jenis_soal === 'menjodohkan' && q.pasangan.length > 0) {
    const rows = [
      new TableRow({
        tableHeader: true,
        children: ['Pernyataan', 'Pilihan Pasangan'].map(
          (hdr) =>
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: hdr, bold: true, size: fontHalfPt - 2 })],
                }),
              ],
            })
        ),
      }),
      ...q.pasangan.map(
        (pair, pIdx) =>
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: `${pIdx + 1}. ${pair.kiri}`, size: fontHalfPt - 2 })],
                  }),
                ],
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `${String.fromCharCode(65 + pIdx)}. ${pair.kanan}`,
                        size: fontHalfPt - 2,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
      ),
    ];
    nodes.push(
      new Table({
        width: { size: 92, type: WidthType.PERCENTAGE },
        indent: { size: 360, type: WidthType.DXA },
        rows,
      })
    );
  } else if (q.jenis_soal === 'isian_singkat' || q.jenis_soal === 'uraian') {
    const lines = Math.max(1, q.ruang_jawaban_baris || (q.jenis_soal === 'uraian' ? 3 : 1));
    for (let l = 0; l < lines; l++) {
      nodes.push(
        new Paragraph({
          indent: { left: 360 },
          spacing: { before: 80, after: 40 },
          children: [
            new TextRun({
              text: '....................................................................................................................',
              size: fontHalfPt - 2,
              color: '94A3B8',
            }),
          ],
        })
      );
    }
  }

  if (includeKey || includeExplanation) {
    if (includeKey) {
      nodes.push(
        new Paragraph({
          indent: { left: 360 },
          spacing: { before: 60, after: 30 },
          children: [
            new TextRun({
              text: `Kunci Jawaban: ${q.kunci_jawaban || '-'}`,
              bold: true,
              size: fontHalfPt - 2,
              color: '0F294A',
            }),
          ],
        })
      );
    }
    if (includeExplanation && q.pembahasan) {
      nodes.push(
        new Paragraph({
          indent: { left: 360 },
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: 'Pembahasan: ',
              bold: true,
              size: fontHalfPt - 2,
              color: '334155',
            }),
            ...createMultilineRuns(q.pembahasan, {
              size: fontHalfPt - 2,
              color: '334155',
            }),
          ],
        })
      );
    }
  }

  return nodes;
}

export async function exportWorksheetDocx(
  doc: SavedDocument,
  school: SchoolConfig,
  options: { mode: 'soal' | 'kunci' | 'lengkap' }
) {
  const content = doc.content as WorksheetContent;
  const meta = doc.metadata;
  const fontHalfPt = (content.ukuran_font_pt || 11) * 2;
  const children: (Paragraph | Table)[] = [];

  children.push(...(await buildKopTable(school, content.tampilkan_kop)));

  const isSeparateKey = options.mode === 'kunci';
  const showInline = options.mode === 'lengkap';

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: isSeparateKey
            ? `KUNCI JAWABAN & PEMBAHASAN — ${doc.title.toUpperCase()}`
            : doc.title.toUpperCase(),
          bold: true,
          size: 26,
          color: '0F294A',
        }),
      ],
    })
  );

  const jenjang = meta.jenjang || getJenjangForKelas(meta.kelas);
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: `${jenjang}  ·  ${meta.mapel}  ·  Kelas ${meta.kelas} (Fase ${meta.fase})  ·  ${meta.kurikulum}  ·  Semester ${meta.semester}`,
          size: 19,
          color: '475569',
        }),
      ],
    })
  );

  if (!isSeparateKey && content.tampilkan_identitas_siswa) {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 55, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: 'Nama Siswa : ........................................', size: 19 })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 45, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: `Mata Pelajaran : ${meta.mapel}`, size: 19 })],
                  }),
                ],
              }),
            ],
          }),
          new TableRow({
            children: [
              new TableCell({
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: `Kelas / No. Absen : ${meta.kelas} / ......................`, size: 19 }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: 'Hari / Tanggal : ...................................', size: 19 })],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );
    children.push(new Paragraph({ spacing: { after: 160 } }));
  }

  if (!isSeparateKey && content.instruksi) {
    children.push(
      new Paragraph({
        spacing: { after: 180 },
        children: [
          new TextRun({ text: 'Petunjuk Pengerjaan: ', bold: true, size: 20 }),
          new TextRun({ text: content.instruksi, size: 20 }),
        ],
      })
    );
  }

  const totalPoints = content.questions.reduce(
    (sum, q) => sum + (q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan)),
    0
  );

  if (isSeparateKey) {
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: `Total Soal: ${content.questions.length} butir  ·  Total Skor Maksimal: ${totalPoints} poin`,
            bold: true,
            size: 19,
            color: '0F294A',
          }),
        ],
      })
    );
    const keyRows = [
      new TableRow({
        tableHeader: true,
        children: ['No.', 'Bentuk Soal', 'Bobot', 'Kunci Jawaban', 'Pembahasan'].map(
          (hdr) =>
            new TableCell({
              shading: { fill: '0F294A' },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: hdr, bold: true, size: 19, color: 'FFFFFF' })],
                }),
              ],
            })
        ),
      }),
      ...content.questions.map((q, idx) => {
        const pts = q.bobot_poin ?? getDefaultBobotPoin(q.tingkat_kesulitan);
        return new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 6, type: WidthType.PERCENTAGE },
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `${idx + 1}`, size: 19 })] })],
            }),
            new TableCell({
              width: { size: 16, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: QUESTION_TYPE_LABELS[q.jenis_soal] || q.jenis_soal, size: 18 })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 14, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: `${pts} (${q.tingkat_kesulitan})`, size: 17 })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 22, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: q.kunci_jawaban || '-', bold: true, size: 19 })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 42, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: q.pembahasan || '-', size: 18 })],
                }),
              ],
            }),
          ],
        });
      }),
    ];
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: keyRows }));
  } else {
    for (let i = 0; i < content.questions.length; i++) {
      const qNodes = await buildQuestionParagraphs(
        content.questions[i],
        i,
        fontHalfPt,
        showInline,
        showInline,
        Boolean(content.tampilkan_bobot_poin)
      );
      children.push(...qNodes);
    }

    if (showInline) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 140 },
          children: [
            new TextRun({
              text: `LAMPIRAN KUNCI JAWABAN RINGKAS — ${doc.title.toUpperCase()}`,
              bold: true,
              size: 22,
              color: '0F294A',
            }),
          ],
        })
      );
      content.questions.forEach((q, idx) => {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({ text: `${idx + 1}. `, bold: true, size: 19 }),
              new TextRun({ text: q.kunci_jawaban || '-', size: 19 }),
            ],
          })
        );
      });
    }
  }

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
              orientation: PageOrientation.PORTRAIT,
            },
            margin: marginToTwips(content.margin_mm),
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${school.nama_sekolah} · ${jenjang} · ${meta.mapel} Kelas ${meta.kelas}`,
                    size: 16,
                    color: '64748B',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: buildFooter(`${jenjang} · ${meta.kurikulum} · Semester ${meta.semester}`),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  const suffix =
    options.mode === 'kunci' ? '_Kunci_Jawaban' : options.mode === 'lengkap' ? '_Lengkap' : '_Siswa';
  downloadBlob(blob, `${sanitizeFilename(doc.title)}${suffix}.docx`);
}

export async function exportLKPDDocx(doc: SavedDocument, school: SchoolConfig) {
  const content = doc.content as LKPDContent;
  const meta = doc.metadata;
  const fontHalfPt = (content.ukuran_font_pt || 11) * 2;
  const children: (Paragraph | Table)[] = [];

  children.push(...(await buildKopTable(school, content.tampilkan_kop)));

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [
        new TextRun({ text: 'LEMBAR KERJA PESERTA DIDIK (LKPD)', bold: true, size: 26, color: '0F294A' }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [new TextRun({ text: content.judul_kegiatan, bold: true, size: 22, color: '0284C7' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: `${meta.jenjang || getJenjangForKelas(meta.kelas)}  ·  ${meta.mapel}  ·  Kelas ${meta.kelas} (Fase ${meta.fase})  ·  ${meta.kurikulum}  ·  Semester ${meta.semester}`,
          size: 19,
          color: '475569',
        }),
      ],
    })
  );

  if (content.tampilkan_identitas_siswa) {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 55, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: 'Nama / Kelompok : .....................................', size: 19 })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 45, type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: `Kelas : ${meta.kelas}   |   Tanggal : ..................`, size: 19 })],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { after: 140 } })
    );
  }

  const addSectionTitle = (title: string) =>
    children.push(
      new Paragraph({
        spacing: { before: 140, after: 60 },
        children: [new TextRun({ text: title, bold: true, size: fontHalfPt + 1, color: '0F294A' })],
      })
    );

  addSectionTitle('A. Tujuan Pembelajaran');
  children.push(
    new Paragraph({
      spacing: { after: 100 },
      children: [new TextRun({ text: content.tujuan_pembelajaran || '-', size: fontHalfPt })],
    })
  );

  if (content.alat_bahan.length > 0) {
    addSectionTitle('B. Alat dan Bahan');
    content.alat_bahan.forEach((item) => {
      children.push(
        new Paragraph({
          indent: { left: 320 },
          spacing: { after: 40 },
          children: [new TextRun({ text: `•  ${item}`, size: fontHalfPt })],
        })
      );
    });
  }

  if (content.petunjuk_kegiatan.length > 0) {
    addSectionTitle('C. Petunjuk Kegiatan');
    content.petunjuk_kegiatan.forEach((item, idx) => {
      children.push(
        new Paragraph({
          indent: { left: 320 },
          spacing: { after: 40 },
          children: [new TextRun({ text: `${idx + 1}.  ${item}`, size: fontHalfPt })],
        })
      );
    });
  }

  if (content.materi_singkat) {
    addSectionTitle('D. Materi Singkat');
    children.push(
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: content.materi_singkat, size: fontHalfPt })],
      })
    );
  }

  addSectionTitle('E. Kegiatan dan Aktivitas Siswa');
  for (let i = 0; i < content.aktivitas.length; i++) {
    const blk = content.aktivitas[i];
    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 100, after: 40 },
        children: [new TextRun({ text: `${i + 1}. ${blk.judul}`, bold: true, size: fontHalfPt })],
      })
    );
    if (blk.konten) {
      children.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [new TextRun({ text: blk.konten, size: fontHalfPt })],
        })
      );
    }
    const imgRun = await resolveImageRun(blk.ilustrasi_image, blk.ilustrasi_svg, 260);
    if (imgRun) {
      children.push(new Paragraph({ spacing: { after: 80 }, children: [imgRun] }));
    }
    if (blk.langkah && blk.langkah.length > 0) {
      blk.langkah.forEach((step, sIdx) => {
        children.push(
          new Paragraph({
            indent: { left: 320 },
            spacing: { after: 40 },
            children: [new TextRun({ text: `${sIdx + 1}. ${step}`, size: fontHalfPt })],
          })
        );
      });
    }
    if (blk.tipe === 'tabel' && blk.tabel_headers && blk.tabel_headers.length > 0) {
      const headers = blk.tabel_headers;
      const rows = blk.tabel_rows && blk.tabel_rows.length > 0 ? blk.tabel_rows : [new Array(headers.length).fill('')];
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: headers.map(
                (h) =>
                  new TableCell({
                    shading: { fill: 'F1F5F9' },
                    children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 19 })] })],
                  })
              ),
            }),
            ...rows.map(
              (r) =>
                new TableRow({
                  cantSplit: true,
                  children: headers.map(
                    (_, cIdx) =>
                      new TableCell({
                        children: [new Paragraph({ children: [new TextRun({ text: r[cIdx] || ' ', size: 19 })] })],
                      })
                  ),
                })
            ),
          ],
        }),
        new Paragraph({ spacing: { after: 100 } })
      );
    }
    const lines = blk.ruang_jawaban_baris || 0;
    for (let l = 0; l < lines; l++) {
      children.push(
        new Paragraph({
          spacing: { before: 70, after: 30 },
          children: [
            new TextRun({
              text: '...........................................................................................................................',
              size: 19,
              color: '94A3B8',
            }),
          ],
        })
      );
    }
  }

  if (content.pertanyaan_evaluasi.length > 0) {
    addSectionTitle('F. Pertanyaan Evaluasi');
    content.pertanyaan_evaluasi.forEach((ev, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 40 },
          children: [new TextRun({ text: `${idx + 1}. ${ev.pertanyaan}`, size: fontHalfPt })],
        })
      );
      for (let l = 0; l < (ev.ruang_baris || 2); l++) {
        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { before: 60, after: 30 },
            children: [
              new TextRun({
                text: '.....................................................................................................................',
                size: 19,
                color: '94A3B8',
              }),
            ],
          })
        );
      }
    });
  }

  if (content.refleksi_siswa.length > 0) {
    addSectionTitle('G. Refleksi Siswa');
    content.refleksi_siswa.forEach((r) => {
      children.push(
        new Paragraph({
          indent: { left: 260 },
          spacing: { after: 40 },
          children: [new TextRun({ text: `•  ${r}`, size: fontHalfPt })],
        })
      );
    });
  }

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
              orientation: PageOrientation.PORTRAIT,
            },
            margin: marginToTwips(content.margin_mm),
          },
        },
        footers: { default: buildFooter(`LKPD ${meta.mapel} Kelas ${meta.kelas}`) },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  downloadBlob(blob, `LKPD_${sanitizeFilename(content.judul_kegiatan)}.docx`);
}

export async function exportKisiKisiDocx(doc: SavedDocument, school: SchoolConfig) {
  const content = doc.content as KisiKisiContent;
  const meta = doc.metadata;
  const children: (Paragraph | Table)[] = [];

  children.push(...(await buildKopTable(school, content.tampilkan_kop)));

  const kisiJenjang = meta.jenjang || getJenjangForKelas(meta.kelas);
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: `KISI-KISI PENULISAN SOAL — ${doc.title.toUpperCase()}`,
          bold: true,
          size: 24,
          color: '0F294A',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: `${kisiJenjang}  ·  ${meta.mapel}  ·  Kelas ${meta.kelas} (Fase ${meta.fase})  ·  ${meta.kurikulum}  ·  Semester ${meta.semester}  ·  Tahun Pelajaran ${school.tahun_pelajaran}`,
          size: 18,
          color: '475569',
        }),
      ],
    })
  );

  const headers = [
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
  ];

  const widths = [4, 15, 15, 11, 22, 7, 8, 5, 8, 5];

  const rows = [
    new TableRow({
      tableHeader: true,
      children: headers.map(
        (h, i) =>
          new TableCell({
            width: { size: widths[i], type: WidthType.PERCENTAGE },
            shading: { fill: '0F294A' },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: h, bold: true, size: 16, color: 'FFFFFF' })],
              }),
            ],
          })
      ),
    }),
    ...content.rows.map(
      (r, idx) =>
        new TableRow({
          cantSplit: true,
          children: [
            String(r.nomor || idx + 1),
            r.capaian_pembelajaran,
            r.tujuan_pembelajaran,
            r.materi,
            r.indikator_soal,
            r.level_kognitif,
            r.tingkat_kesulitan || 'Sedang',
            String(r.bobot_poin ?? getDefaultBobotPoin(r.tingkat_kesulitan)),
            r.bentuk_soal,
            r.nomor_soal,
          ].map(
            (val, cIdx) =>
              new TableCell({
                width: { size: widths[cIdx], type: WidthType.PERCENTAGE },
                children: [
                  new Paragraph({
                    alignment: cIdx === 0 || cIdx >= 5 ? AlignmentType.CENTER : AlignmentType.LEFT,
                    children: [new TextRun({ text: val, size: 16 })],
                  }),
                ],
              })
          ),
        })
    ),
  ];

  children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
  children.push(new Paragraph({ spacing: { after: 220 } }));

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 55, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              },
              children: [
                new Paragraph({ children: [new TextRun({ text: 'Mengetahui,', size: 18 })] }),
                new Paragraph({
                  spacing: { after: 600 },
                  children: [new TextRun({ text: 'Kepala Sekolah', size: 18 })],
                }),
                new Paragraph({
                  children: [new TextRun({ text: school.kepala_sekolah || '.........................', bold: true, size: 18 })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 45, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                bottom: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
                right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
              },
              children: [
                new Paragraph({
                  spacing: { before: 140, after: 600 },
                  children: [new TextRun({ text: 'Guru Kelas / Mata Pelajaran', size: 18 })],
                }),
                new Paragraph({
                  children: [new TextRun({ text: school.nama_guru || '.........................', bold: true, size: 18 })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
              orientation: PageOrientation.LANDSCAPE,
            },
            margin: marginToTwips(content.margin_mm),
          },
        },
        footers: { default: buildFooter(`${school.nama_sekolah} — Kisi-Kisi ${meta.mapel}`) },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  downloadBlob(blob, `Kisi_Kisi_${sanitizeFilename(doc.title)}.docx`);
}

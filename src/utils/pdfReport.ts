import { jsPDF } from 'jspdf';
import { MasterReportData, MasterReportRow } from '../types';

const FONT_STACK = '"Noto Sans Devanagari", "Public Sans", "Segoe UI", Arial, sans-serif';
const MONO_STACK = '"JetBrains Mono", "Noto Sans Devanagari", monospace';

// A4 Landscape at ~150 DPI equivalent coordinate space (scaled 2x for crisp text)
const PAGE_WIDTH = 1400;
const PAGE_HEIGHT = 990;
const MARGIN_X = 44;
const MARGIN_TOP = 38;
const MARGIN_BOTTOM = 42;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const SCALE = 2;

interface ColumnDef {
  key: 'sn' | 'ehrmsCode' | 'employeeName' | 'designation' | 'workPlace' | 'nyayPanchayat' | 'mobile' | 'totalApplications';
  label: string;
  width: number;
  align: 'left' | 'center' | 'right';
  mono?: boolean;
}

const COLUMNS: ColumnDef[] = [
  { key: 'sn', label: 'क्र०', width: 58, align: 'center', mono: true },
  { key: 'ehrmsCode', label: 'EHRMS कोड', width: 122, align: 'center', mono: true },
  { key: 'employeeName', label: 'EMPLOYEE NAME', width: 230, align: 'left' },
  { key: 'designation', label: 'पदनाम', width: 145, align: 'left' },
  { key: 'workPlace', label: 'कार्यरत स्थल का नाम', width: 325, align: 'left' },
  { key: 'nyayPanchayat', label: 'न्याय पंचायत', width: 192, align: 'left' },
  { key: 'mobile', label: 'मोबाईल नं०', width: 140, align: 'center', mono: true },
  { key: 'totalApplications', label: 'कुल आवेदन', width: 100, align: 'center', mono: true },
];

async function ensureFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.allSettled([
      document.fonts.load('700 22px "Noto Sans Devanagari"'),
      document.fonts.load('600 13px "Noto Sans Devanagari"'),
      document.fonts.load('400 12px "Noto Sans Devanagari"'),
      document.fonts.load('600 12px "JetBrains Mono"'),
    ]);
    await document.fonts.ready;
  } catch {
    // Proceed with fallback fonts if font loading API rejects
  }
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const cleaned = String(text || '').trim();
  if (!cleaned) return ['—'];

  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      // Handle single word wider than column
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (const char of Array.from(word)) {
          const next = chunk + char;
          if (ctx.measureText(next).width <= maxWidth) {
            chunk = next;
          } else {
            if (chunk) lines.push(chunk);
            chunk = char;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }

  if (current) lines.push(current);
  return lines.length > 0 ? lines : ['—'];
}

function getCellValue(row: MasterReportRow, key: ColumnDef['key'], serialNumber: number): string {
  switch (key) {
    case 'sn':
      return String(serialNumber);
    case 'totalApplications':
      return String(row.totalApplications);
    default:
      return String(row[key] || '');
  }
}

interface PreparedRow {
  row: MasterReportRow;
  sn: number;
  height: number;
  cellLines: string[][];
}

function preparePages(
  ctx: CanvasRenderingContext2D,
  rows: MasterReportRow[]
): PreparedRow[][] {
  ctx.font = `400 12.5px ${FONT_STACK}`;
  const lineHeight = 18;
  const cellPadX = 8;
  const cellPadY = 7;

  const firstPageHeaderEndY = MARGIN_TOP + 106;
  const otherPageHeaderEndY = MARGIN_TOP + 58;
  const tableHeaderHeight = 36;
  const footerReserved = 32;

  const firstPageAvailableHeight =
    PAGE_HEIGHT - MARGIN_BOTTOM - footerReserved - firstPageHeaderEndY - tableHeaderHeight;
  const otherPageAvailableHeight =
    PAGE_HEIGHT - MARGIN_BOTTOM - footerReserved - otherPageHeaderEndY - tableHeaderHeight;

  const prepared: PreparedRow[] = rows.map((row, idx) => {
    let maxLines = 1;
    const cellLines = COLUMNS.map((col) => {
      ctx.font = col.mono ? `500 12px ${MONO_STACK}` : `400 12.5px ${FONT_STACK}`;
      const val = getCellValue(row, col.key, idx + 1);
      const lines = wrapTextLines(ctx, val, col.width - cellPadX * 2);
      if (lines.length > maxLines) maxLines = lines.length;
      return lines;
    });
    return {
      row,
      sn: idx + 1,
      height: Math.max(30, maxLines * lineHeight + cellPadY * 2),
      cellLines,
    };
  });

  if (prepared.length === 0) return [[]];

  const pages: PreparedRow[][] = [];
  let currentPage: PreparedRow[] = [];
  let usedHeight = 0;

  for (const item of prepared) {
    const limit = pages.length === 0 ? firstPageAvailableHeight : otherPageAvailableHeight;
    if (currentPage.length > 0 && usedHeight + item.height > limit) {
      pages.push(currentPage);
      currentPage = [item];
      usedHeight = item.height;
    } else {
      currentPage.push(item);
      usedHeight += item.height;
    }
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages;
}

function drawTableHeader(ctx: CanvasRenderingContext2D, startY: number): number {
  const headerHeight = 36;
  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(MARGIN_X, startY, CONTENT_WIDTH, headerHeight);

  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 1;

  let x = MARGIN_X;
  ctx.font = `600 12.5px ${FONT_STACK}`;
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';

  for (const col of COLUMNS) {
    ctx.textAlign = col.align === 'center' ? 'center' : 'left';
    const textX = col.align === 'center' ? x + col.width / 2 : x + 8;
    ctx.fillText(col.label, textX, startY + headerHeight / 2);

    ctx.beginPath();
    ctx.moveTo(x, startY);
    ctx.lineTo(x, startY + headerHeight);
    ctx.stroke();

    x += col.width;
  }

  ctx.beginPath();
  ctx.moveTo(x, startY);
  ctx.lineTo(x, startY + headerHeight);
  ctx.stroke();

  return startY + headerHeight;
}

export async function downloadMasterReportPdf(report: MasterReportData): Promise<string> {
  await ensureFontsReady();

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH * SCALE;
  canvas.height = PAGE_HEIGHT * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for PDF generation.');
  }

  ctx.scale(SCALE, SCALE);

  const pages = preparePages(ctx, report.rows);
  const totalPages = pages.length;
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });

  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = pdf.internal.pageSize.getHeight();

  const filterLabel =
    report.filterLabel ||
    (report.filter === 'lt1'
      ? 'आवेदन संख्या < 1 (0 applications)'
      : report.filter === 'gt1_lt6'
        ? 'आवेदन संख्या > 1 और < 6 (2–5 applications)'
        : 'आवेदन संख्या > 5 और < 10 (6–9 applications)');

  for (let p = 0; p < totalPages; p++) {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

    let y = MARGIN_TOP;

    if (p === 0) {
      // Title Banner
      ctx.fillStyle = '#eef2ff';
      ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, 88);
      ctx.strokeStyle = '#c7d2fe';
      ctx.lineWidth = 1;
      ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, 88);

      ctx.fillStyle = '#1e1b4b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `700 22px ${FONT_STACK}`;
      ctx.fillText('CMKAMAL Master Sheet Report', MARGIN_X + 18, y + 14);

      ctx.fillStyle = '#312e81';
      ctx.font = `600 13.5px ${FONT_STACK}`;
      ctx.fillText(`Filter: ${filterLabel}`, MARGIN_X + 18, y + 48);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#334155';
      ctx.font = `500 12.5px ${FONT_STACK}`;
      ctx.fillText(`Generated: ${report.generatedAt}`, MARGIN_X + CONTENT_WIDTH - 18, y + 18);

      ctx.font = `600 13px ${FONT_STACK}`;
      ctx.fillStyle = '#0f172a';
      ctx.fillText(
        `Matching Employees: ${report.filteredCount} / ${report.totalMasterCount}   |   Total Applications in Data Sheet: ${report.totalApplicationsInSheet}`,
        MARGIN_X + CONTENT_WIDTH - 18,
        y + 49
      );

      y += 106;
    } else {
      // Compact continuation header
      ctx.fillStyle = '#1e1b4b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `700 16px ${FONT_STACK}`;
      ctx.fillText(`CMKAMAL Master Sheet Report — ${filterLabel}`, MARGIN_X, y + 10);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#475569';
      ctx.font = `500 12px ${MONO_STACK}`;
      ctx.fillText(`Generated: ${report.generatedAt}`, MARGIN_X + CONTENT_WIDTH, y + 14);

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y + 42);
      ctx.lineTo(MARGIN_X + CONTENT_WIDTH, y + 42);
      ctx.stroke();

      y += 58;
    }

    y = drawTableHeader(ctx, y);

    const pageRows = pages[p];
    if (pageRows.length === 0) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, 72);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, 72);

      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 14px ${FONT_STACK}`;
      ctx.fillText(
        `No employees found matching filter: ${filterLabel}.`,
        MARGIN_X + CONTENT_WIDTH / 2,
        y + 36
      );
    } else {
      const lineHeight = 18;
      const cellPadY = 7;

      for (let rIdx = 0; rIdx < pageRows.length; rIdx++) {
        const item = pageRows[rIdx];
        const isZero = item.row.totalApplications === 0;
        const rowBg = isZero ? '#fff7ed' : rIdx % 2 === 1 ? '#f8fafc' : '#ffffff';

        ctx.fillStyle = rowBg;
        ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, item.height);

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.75;

        let x = MARGIN_X;
        for (let cIdx = 0; cIdx < COLUMNS.length; cIdx++) {
          const col = COLUMNS[cIdx];
          const lines = item.cellLines[cIdx];

          ctx.font = col.mono ? `500 12px ${MONO_STACK}` : `400 12.5px ${FONT_STACK}`;
          if (col.key === 'totalApplications') {
            ctx.fillStyle = isZero ? '#b45309' : '#0f172a';
            ctx.font = `700 12.5px ${MONO_STACK}`;
          } else {
            ctx.fillStyle = '#1e293b';
          }

          ctx.textBaseline = 'top';
          const blockHeight = lines.length * lineHeight;
          const startTextY = y + Math.max(cellPadY, (item.height - blockHeight) / 2);

          for (let lIdx = 0; lIdx < lines.length; lIdx++) {
            const textY = startTextY + lIdx * lineHeight;
            if (col.align === 'center') {
              ctx.textAlign = 'center';
              ctx.fillText(lines[lIdx], x + col.width / 2, textY);
            } else {
              ctx.textAlign = 'left';
              ctx.fillText(lines[lIdx], x + 8, textY);
            }
          }

          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + item.height);
          ctx.stroke();

          x += col.width;
        }

        // Right border and bottom border of row
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + item.height);
        ctx.moveTo(MARGIN_X, y + item.height);
        ctx.lineTo(MARGIN_X + CONTENT_WIDTH, y + item.height);
        ctx.stroke();

        y += item.height;
      }
    }

    // Footer
    const footerY = PAGE_HEIGHT - MARGIN_BOTTOM + 14;
    ctx.fillStyle = '#64748b';
    ctx.textBaseline = 'middle';
    ctx.font = `400 11.5px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    ctx.fillText('CMKAMAL EHRMS Data Portal — Admin Report', MARGIN_X, footerY);

    ctx.textAlign = 'right';
    ctx.font = `500 11.5px ${MONO_STACK}`;
    ctx.fillText(`Page ${p + 1} of ${totalPages}`, MARGIN_X + CONTENT_WIDTH, footerY);

    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    if (p > 0) pdf.addPage('a4', 'landscape');
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileSuffix =
    report.filter === 'lt1'
      ? 'Less_Than_1'
      : report.filter === 'gt1_lt6'
        ? 'Between_2_And_5'
        : 'Between_6_And_9';
  const fileName = `Master_Report_${fileSuffix}_${dateStamp}.pdf`;
  pdf.save(fileName);
  return fileName;
}

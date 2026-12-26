// Client-side invoice/receipt PDF generation (jsPDF text layout).
// Works on iOS Safari: real PDF blob -> download / navigator.share files.
import { jsPDF } from 'jspdf';

const NAVY = [11, 42, 92];
const GOLD = [245, 166, 35];
const GREY = [100, 116, 139];
const LIGHT = [241, 245, 249];

async function logoDataUrl() {
  try {
    const r = await fetch('/logo.jpg');
    if (!r.ok) return null;
    const blob = await r.blob();
    return await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => resolve(null);
      fr.readAsDataURL(blob);
    });
  } catch (e) { return null; }
}

// rows: [{label, value, bold}] ; returns {blob, fileName}
export async function buildDocumentPdf({ business, title, number, rows, terms, fileName }) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16;
  // Header band
  pdf.setFillColor(...NAVY);
  pdf.rect(0, 0, W, 38, 'F');
  pdf.setFillColor(...GOLD);
  pdf.rect(0, 38, W, 1.6, 'F');
  const logo = await logoDataUrl();
  let tx = M;
  if (logo) {
    try { pdf.addImage(logo, 'JPEG', M, 7, 24, 24); tx = M + 28; } catch (e) {}
  }
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(15);
  pdf.text(business.name, tx, 15);
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9);
  const addr = pdf.splitTextToSize(business.address, 105);
  pdf.text(addr, tx, 21);
  pdf.text(`${business.phone}  |  ${business.website}`, tx, 21 + addr.length * 4.2 + 1);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(20);
  pdf.text(title, W - M, 16, { align: 'right' });
  pdf.setFontSize(10); pdf.setFont('helvetica', 'normal');
  pdf.text(String(number || ''), W - M, 23, { align: 'right' });

  // Rows table
  let y = 52;
  rows.forEach((row, i) => {
    const labelLines = pdf.splitTextToSize(String(row.label), 52);
    const valueLines = pdf.splitTextToSize(String(row.value == null ? '-' : row.value), 112);
    const h = Math.max(labelLines.length, valueLines.length) * 5 + 4;
    if (y + h > 272) { pdf.addPage(); y = 20; }
    if (i % 2 === 0) { pdf.setFillColor(...LIGHT); pdf.rect(M, y - 4.5, W - 2 * M, h, 'F'); }
    pdf.setTextColor(...NAVY); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10.5);
    pdf.text(labelLines, M + 3, y + 1);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', row.bold ? 'bold' : 'normal');
    pdf.text(valueLines, M + 60, y + 1);
    y += h;
  });

  if (terms) {
    y += 6;
    pdf.setTextColor(...GREY); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9);
    pdf.text(pdf.splitTextToSize(String(terms), W - 2 * M), M, y);
    y += pdf.splitTextToSize(String(terms), W - 2 * M).length * 4.2;
  }
  y += 12;
  pdf.setTextColor(...NAVY); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11);
  pdf.text(business.name, M, y);
  pdf.setTextColor(...GREY); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9);
  pdf.text('Website by WebXArtist', M, y + 5);
  pdf.setFontSize(8);
  pdf.text(`${business.address} | ${business.phone}`, W / 2, 290, { align: 'center' });

  const blob = pdf.output('blob');
  return { blob, fileName };
}

export function downloadPdf(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fileName;
  document.body.appendChild(a); a.click(); a.remove();
  // iOS Safari sometimes ignores download attr for blobs: open as fallback
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Returns 'shared' | 'downloaded' | 'cancelled'
export async function sharePdf(blob, fileName, shareTitle, shareText) {
  const file = new File([blob], fileName, { type: 'application/pdf' });
  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: shareTitle, text: shareText });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
      // fall through to download
    }
  }
  downloadPdf(blob, fileName);
  return 'downloaded';
}

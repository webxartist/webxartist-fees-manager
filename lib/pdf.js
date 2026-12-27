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

// ---------- Course PDF card (same stylish card format as website) ----------
const hexRgb = (hex, fb=[37,99,235]) => { const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||'')); return m?[0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)):fb; };
const TOOL_ICON_PDF = [
  [/photoshop/i,'Ps','#001e36','#31a8ff'],[/illustrator/i,'Ai','#330000','#ff9a00'],[/canva/i,'C','#00c4cc','#ffffff'],
  [/coreldraw/i,'Cd','#39b54a','#ffffff'],[/excel/i,'X','#217346','#ffffff'],[/word/i,'W','#2b579a','#ffffff'],
  [/powerpoint/i,'P','#d24726','#ffffff'],[/ms office/i,'O','#d83b01','#ffffff'],[/meta/i,'M','#0866ff','#ffffff'],
  [/google ads/i,'G','#4285f4','#ffffff'],[/google business/i,'G','#34a853','#ffffff'],[/analytics/i,'A','#f9ab00','#ffffff'],
  [/chatgpt|ai tools|vibe coding/i,'AI','#10a37f','#ffffff'],[/html/i,'</>','#e34f26','#ffffff'],[/css/i,'#','#1572b6','#ffffff'],
  [/javascript/i,'JS','#f7df1e','#111111'],[/react/i,'R','#20232a','#61dafb'],[/next/i,'N','#000000','#ffffff'],
  [/node/i,'N','#339933','#ffffff'],[/mongo/i,'M','#00684a','#ffffff'],[/github/i,'GH','#24292e','#ffffff'],
  [/vercel/i,'V','#000000','#ffffff'],[/whatsapp/i,'WA','#25d366','#ffffff'],[/email|internet/i,'@','#7c3aed','#ffffff'],
  [/browser|browsing/i,'◎','#0ea5e9','#ffffff'],[/typing/i,'KB','#475569','#ffffff'],
];
export const coursePdfFileName = (course) => 'WebXArtist-' + String(course.title||'Course').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'') + '-Course-Card.pdf';

export async function buildCourseCardPdf({ business, course, admissionUrl='https://fees.webxartist.com/admission' }) {
  const pdf = new jsPDF({ unit:'mm', format:'a4' });
  const W=210,H=297,M=12,CW=W-2*M;
  const a=hexRgb(course.accent), b=hexRgb(course.accent2,[6,182,212]), c=hexRgb(course.accent3,[6,24,58]);
  const mix=(x,y,t)=>x.map((v,i)=>Math.round(v+(y[i]-v)*t));
  let y=10;
  const ensure=(need)=>{ if(y+need>H-22){ pdf.addPage(); y=14; } };
  // Card border background
  pdf.setFillColor(248,250,252); pdf.roundedRect(6,6,W-12,H-12,6,6,'F');
  pdf.setDrawColor(226,232,240); pdf.roundedRect(6,6,W-12,H-12,6,6,'S');
  // Gradient hero (banded approximation a -> b -> c)
  const heroH=52;
  for(let i=0;i<40;i++){ const t=i/39; const col=t<0.5?mix(a,b,t*2):mix(b,c,(t-0.5)*2); pdf.setFillColor(...col); pdf.rect(M+i*(CW/40),y,CW/40+0.3,heroH,'F'); }
  // glass mock panel right
  pdf.setFillColor(255,255,255); pdf.setGState && pdf.setGState(new pdf.GState({opacity:0.22}));
  pdf.roundedRect(W-M-52,y+9,42,34,4,4,'F');
  pdf.setGState && pdf.setGState(new pdf.GState({opacity:1}));
  [0,1,2].forEach(i=>{ pdf.setFillColor(255,255,255); pdf.circle(W-M-47+i*5,y+14,1.4,'F'); });
  [10,16,12,22].forEach((h,i)=>{ pdf.setFillColor(255,255,255); pdf.roundedRect(W-M-46+i*9,y+40-h,5,h,1,1,'F'); });
  const logo=await logoDataUrl();
  if(logo){ try{ pdf.addImage(logo,'JPEG',M+5,y+5,18,18); }catch(e){} }
  pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.setFontSize(8);
  pdf.text(String(course.category||'WebXArtist Institute').toUpperCase(), M+26, y+11);
  pdf.setFontSize(10); pdf.text(business.name, M+26, y+17);
  pdf.setFontSize(21);
  const titleLines=pdf.splitTextToSize(course.title||'',118);
  pdf.text(titleLines, M+5, y+32);
  pdf.setFont('helvetica','normal'); pdf.setFontSize(9.5);
  pdf.text(pdf.splitTextToSize(course.tagline||'',122), M+5, y+32+titleLines.length*7.5);
  y+=heroH+6;
  // eyebrow + chips
  pdf.setTextColor(...a); pdf.setFont('helvetica','bold'); pdf.setFontSize(8.5);
  pdf.text(String(course.eyebrow||'').toUpperCase(), M, y); y+=5;
  const chip=(text,x,fill)=>{ pdf.setFontSize(9); const w=pdf.getTextWidth(text)+8; pdf.setFillColor(...fill); pdf.roundedRect(x,y-4.5,w,7,3.5,3.5,'F'); pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.text(text,x+4,y); return x+w+3; };
  let cx=M;
  if(course.duration) cx=chip('Duration: '+course.duration,cx,a);
  chip(course.fees?('Fees: '+course.fees):'Fees: Admission par confirm',cx,b);
  y+=8;
  const para=(text,size=10,color=[51,65,85])=>{ if(!text)return; pdf.setTextColor(...color); pdf.setFont('helvetica','normal'); pdf.setFontSize(size); const lines=pdf.splitTextToSize(String(text),CW); ensure(lines.length*4.6+2); pdf.text(lines,M,y); y+=lines.length*4.6+3; };
  para(course.overview);
  if(course.whoFor) para('Who can join: '+course.whoFor,9.5);
  const heading=(text,col)=>{ ensure(12); pdf.setFillColor(...col); pdf.roundedRect(M,y-4,3,6,1,1,'F'); pdf.setTextColor(15,23,42); pdf.setFont('helvetica','bold'); pdf.setFontSize(12.5); pdf.text(text,M+6,y); y+=7; };
  const bullets=(items,mark='✓')=>{ (items||[]).forEach(it=>{ pdf.setFontSize(10); const lines=pdf.splitTextToSize(String(it),CW-10); ensure(lines.length*4.7+1); pdf.setTextColor(...a); pdf.setFont('helvetica','bold'); pdf.text(mark,M+1,y); pdf.setTextColor(30,41,59); pdf.setFont('helvetica','normal'); pdf.text(lines,M+8,y); y+=lines.length*4.7+1.2; }); y+=3; };
  heading('What you will learn',a); bullets(course.topics);
  if(course.tools&&course.tools.length){ heading('Tools you will use',b);
    let x=M; course.tools.forEach(tool=>{ const hit=TOOL_ICON_PDF.find(([re])=>re.test(tool)); const label=hit?hit[1]:tool.slice(0,2).toUpperCase(); const bg=hexRgb(hit?hit[2]:'#334155'); const fg=hexRgb(hit?hit[3]:'#ffffff');
      pdf.setFontSize(9.5); const w=12+pdf.getTextWidth(tool)+5; if(x+w>W-M){x=M;y+=11;ensure(12);} ensure(12);
      pdf.setFillColor(255,255,255); pdf.setDrawColor(226,232,240); pdf.roundedRect(x,y-5.5,w,9,2.5,2.5,'FD');
      pdf.setFillColor(...bg); pdf.roundedRect(x+1.5,y-4.2,8,6.5,1.5,1.5,'F'); pdf.setTextColor(...fg); pdf.setFont('helvetica','bold'); pdf.setFontSize(label.length>2?6:7.5); pdf.text(label,x+5.5,y+0.3,{align:'center'});
      pdf.setTextColor(30,41,59); pdf.setFontSize(9.5); pdf.text(tool,x+11,y+0.3); x+=w+3; });
    y+=12; }
  heading('After this course, you can',b); bullets(course.future,'›');
  if(course.roles&&course.roles.length){ heading('Career roles',c); let x=M; course.roles.forEach(r=>{ pdf.setFontSize(9.5); const w=pdf.getTextWidth(r)+8; if(x+w>W-M){x=M;y+=10;ensure(11);} pdf.setFillColor(241,245,249); pdf.roundedRect(x,y-4.5,w,7.5,3.5,3.5,'F'); pdf.setTextColor(15,23,42); pdf.setFont('helvetica','bold'); pdf.text(r,x+4,y+0.3); x+=w+3; }); y+=12; }
  // Footer CTA
  ensure(30); y=Math.max(y,H-38);
  for(let i=0;i<40;i++){ const t=i/39; const col=t<0.5?mix(a,b,t*2):mix(b,c,(t-0.5)*2); pdf.setFillColor(...col); pdf.rect(M+i*(CW/40),y,CW/40+0.3,24,'F'); }
  pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.setFontSize(12); pdf.text('Admissions Open — '+business.name,M+5,y+8);
  pdf.setFont('helvetica','normal'); pdf.setFontSize(8.8);
  pdf.text(pdf.splitTextToSize(business.address+'  |  Call/WhatsApp: '+business.phone,CW-10),M+5,y+13.5);
  pdf.setFont('helvetica','bold'); pdf.text('Admission form: '+admissionUrl,M+5,y+21);
  return { blob: pdf.output('blob'), fileName: coursePdfFileName(course) };
}

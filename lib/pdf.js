// Client-side invoice/receipt PDF generation (jsPDF text layout).
// Works on iOS Safari: real PDF blob -> download / navigator.share files.
import { jsPDF } from 'jspdf';
import { normalizeCertificate, certificateBody, certificateFileName, qrMatrix } from './certificate.js';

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
  [/photoshop/i,'Ps','#001e36','#31a8ff'],[/illustrator/i,'Ai','#330000','#ff9a00'],[/canva/i,'C','#00c4cc','#ffffff'], [/excel/i,'X','#217346','#ffffff'],[/word/i,'W','#2b579a','#ffffff'],
  [/powerpoint/i,'P','#d24726','#ffffff'],[/ms office/i,'O','#d83b01','#ffffff'],[/meta/i,'M','#0866ff','#ffffff'],
  [/google ads/i,'G','#4285f4','#ffffff'],[/google business/i,'G','#34a853','#ffffff'],[/analytics/i,'A','#f9ab00','#ffffff'],
  [/chatgpt|ai tools|vibe coding/i,'AI','#10a37f','#ffffff'],[/html/i,'</>','#e34f26','#ffffff'],[/css/i,'#','#1572b6','#ffffff'],
  [/javascript/i,'JS','#f7df1e','#111111'],[/react/i,'R','#20232a','#61dafb'],[/next/i,'N','#000000','#ffffff'],
  [/node/i,'N','#339933','#ffffff'],[/mongo/i,'M','#00684a','#ffffff'],[/github/i,'GH','#24292e','#ffffff'],
  [/vercel/i,'V','#000000','#ffffff'],[/whatsapp/i,'WA','#25d366','#ffffff'],[/email|internet/i,'@','#7c3aed','#ffffff'],
  [/browser|browsing/i,'Br','#0ea5e9','#ffffff'],[/typing/i,'KB','#475569','#ffffff'],
];
export const coursePdfFileName = (course) => 'WebXArtist-' + String(course.title||'Course').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'') + '-Course-Card.pdf';

export async function buildCourseCardPdf({ business, course, admissionUrl='https://fees.webxartist.com/admission' }) {
  const W=210,H=297,M=12,CW=W-2*M;
  const a=hexRgb(course.accent), b=hexRgb(course.accent2,[6,182,212]), c=hexRgb(course.accent3,[6,24,58]);
  const mix=(x,y,t)=>x.map((v,i)=>Math.round(v+(y[i]-v)*t));
  const logo=await logoDataUrl();
  const gradient=(pdf,x,y,w,h)=>{ const n=160; for(let i=0;i<n;i++){ const t=i/(n-1); const col=t<0.5?mix(a,b,t*2):mix(b,c,(t-0.5)*2); pdf.setFillColor(...col); pdf.rect(x+i*(w/n),y,w/n+0.25,h,'F'); } };
  const cardBg=(pdf)=>{ pdf.setFillColor(248,250,252); pdf.roundedRect(6,6,W-12,H-12,6,6,'F'); pdf.setDrawColor(226,232,240); pdf.setLineWidth(0.3); pdf.roundedRect(6,6,W-12,H-12,6,6,'S'); };

  // One render pass at a spacing scale. Long courses render compact,
  // short courses render airier, so every default course fits ONE page
  // with the footer pinned inside the card (no footer-only page 2).
  const render=(s,paginate,extra=0)=>{ const ls=Math.max(s,0.92);
    const pdf=new jsPDF({ unit:'mm', format:'a4' });
    let y=10;
    // Footer height depends on the address wrapping to 1 or 2 lines.
    pdf.setFont('helvetica','normal'); pdf.setFontSize(8.6);
    const addrLines=pdf.splitTextToSize(business.address+'  |  Call/WhatsApp: '+business.phone,CW-10);
    const footerH=addrLines.length>1?28:24, footerTop=H-12-footerH, contentLimit=footerTop-5;
    const ensure=(need)=>{ if(paginate && y+need>contentLimit){ pdf.addPage(); cardBg(pdf); y=16;
      pdf.setTextColor(...a); pdf.setFont('helvetica','bold'); pdf.setFontSize(10);
      pdf.text(String(course.title||'Course')+' (continued)',M,y); y+=8; } };
    cardBg(pdf);
    // --- Hero (height grows with title/tagline lines, never overflows) ---
    const textW=CW-62; // keep clear of the glass panel on the right
    pdf.setFont('helvetica','bold'); pdf.setFontSize(20);
    let titleLines=pdf.splitTextToSize(course.title||'',textW);
    const titleSize=titleLines.length>1?18:20, titleLH=titleLines.length>1?6.9:7.6;
    pdf.setFontSize(titleSize); titleLines=pdf.splitTextToSize(course.title||'',textW);
    pdf.setFont('helvetica','normal'); pdf.setFontSize(9.5);
    const tagLines=pdf.splitTextToSize(course.tagline||'',textW);
    const heroH=Math.max(44, 27 + titleLines.length*titleLH + tagLines.length*4.4 + 4) + (s-1)*6;
    gradient(pdf,M,y,CW,heroH);
    // glass mock panel right
    const px=W-M-50, pw=40, ph=heroH-14;
    pdf.setFillColor(255,255,255); if(pdf.setGState) pdf.setGState(new pdf.GState({opacity:0.22}));
    pdf.roundedRect(px,y+7,pw,ph,4,4,'F');
    if(pdf.setGState) pdf.setGState(new pdf.GState({opacity:1}));
    [0,1,2].forEach(i=>{ pdf.setFillColor(255,255,255); pdf.circle(px+5+i*5,y+12,1.4,'F'); });
    [0.32,0.55,0.42,0.78].forEach((f,i)=>{ const bh=(ph-16)*f; pdf.setFillColor(255,255,255); pdf.roundedRect(px+5+i*9,y+7+ph-5-bh,5,bh,1,1,'F'); });
    // logo in a white tile (square logo image stays tidy on gradient)
    let tx=M+5;
    if(logo){ pdf.setFillColor(5,0,51); pdf.roundedRect(M+5,y+5,19,19,3,3,'F');
      try{ pdf.addImage(logo,'JPEG',M+6,y+6,17,17); }catch(e){}
      tx=M+28; }
    pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.setFontSize(8);
    pdf.text(pdf.splitTextToSize(String(course.category||'WebXArtist Institute').toUpperCase(),px-tx-4),tx,y+11);
    pdf.setFontSize(10); pdf.text(pdf.splitTextToSize(business.name,px-tx-4),tx,y+17);
    let hy=y+25+titleLH-1.5;
    pdf.setFontSize(titleSize); pdf.text(titleLines,M+5,hy);
    hy+= (titleLines.length-1)*titleLH + 5.6;
    pdf.setFont('helvetica','normal'); pdf.setFontSize(9.5); pdf.text(tagLines,M+5,hy);
    y+=heroH+6.8*s;
    // --- Eyebrow (skip when the tagline already starts with it) + chips ---
    const eyebrow=String(course.eyebrow||'').trim();
    if(eyebrow && !String(course.tagline||'').toLowerCase().startsWith(eyebrow.toLowerCase())){
      pdf.setTextColor(...a); pdf.setFont('helvetica','bold'); pdf.setFontSize(8.5);
      pdf.text(pdf.splitTextToSize(eyebrow.toUpperCase(),CW),M,y); y+=4.6*s; }
    const chipRow=(items)=>{ let x=M; items.forEach(({text,fill})=>{ pdf.setFont('helvetica','bold'); pdf.setFontSize(9);
      let t=String(text); while(pdf.getTextWidth(t)+8>CW && t.length>4) t=t.slice(0,-2);
      const w=pdf.getTextWidth(t)+8; if(x+w>W-M){ x=M; y+=8.6*ls; }
      pdf.setFillColor(...fill); pdf.roundedRect(x,y-4.4,w,6.8,3.4,3.4,'F');
      pdf.setTextColor(255,255,255); pdf.text(t,x+4,y+0.2); x+=w+3; }); y+=7.6*ls; };
    const chips=[]; if(course.duration) chips.push({text:'Duration: '+course.duration,fill:a});
    chips.push({text:course.fees?('Fees: '+course.fees):'Fees: Admission par confirm',fill:b});
    chipRow(chips);
    const para=(text,size=9.8)=>{ if(!text)return; pdf.setTextColor(51,65,85); pdf.setFont('helvetica','normal'); pdf.setFontSize(size);
      const lines=pdf.splitTextToSize(String(text),CW); ensure(lines.length*Math.max(4.5*s,4.05)+2); pdf.text(lines,M,y); y+=lines.length*Math.max(4.5*s,4.05)+2.4*s; };
    para(course.overview);
    if(course.whoFor) para('Who can join: '+course.whoFor,9.3);
    const heading=(text,col)=>{ ensure(26); y+=1.6*s+extra; pdf.setFillColor(...col); pdf.roundedRect(M,y-4.1,3,5.4,1,1,'F');
      pdf.setTextColor(15,23,42); pdf.setFont('helvetica','bold'); pdf.setFontSize(12); pdf.text(text,M+6,y); y+=6.4*ls; };
    // Drawn check / chevron (Helvetica has no checkmark glyph).
    const mark=(kind,x,yy)=>{ pdf.setDrawColor(...a); pdf.setLineWidth(0.55);
      if(kind==='check'){ pdf.line(x,yy-1.1,x+1.3,yy+0.3); pdf.line(x+1.3,yy+0.3,x+3.4,yy-2.4); }
      else { pdf.line(x+0.6,yy-2.2,x+2.4,yy-0.6); pdf.line(x+2.4,yy-0.6,x+0.6,yy+1); } };
    const bullets=(items,kind)=>{ (items||[]).forEach(it=>{ pdf.setFont('helvetica','normal'); pdf.setFontSize(9.6);
      const lines=pdf.splitTextToSize(String(it),CW-9); ensure(lines.length*Math.max(4.35*s,3.95)+1.4);
      mark(kind,M+1,y); pdf.setTextColor(30,41,59); pdf.text(lines,M+8,y); y+=lines.length*Math.max(4.35*s,3.95)+0.95*s+extra*0.15; }); y+=1.8*s; };
    heading('What you will learn',a); bullets(course.topics,'check');
    if(course.tools&&course.tools.length){ heading('Tools you will use',b);
      let x=M; course.tools.forEach(tool=>{ const hit=TOOL_ICON_PDF.find(([re])=>re.test(tool));
        const label=hit?hit[1]:tool.slice(0,2).toUpperCase(); const bg=hexRgb(hit?hit[2]:'#334155'); const fg=hexRgb(hit?hit[3]:'#ffffff');
        let fs=9.2; pdf.setFont('helvetica','bold'); pdf.setFontSize(fs);
        while(15+pdf.getTextWidth(tool)>CW && fs>7){ fs-=0.4; pdf.setFontSize(fs); }
        const w=11+pdf.getTextWidth(tool)+4; if(x+w>W-M){ x=M; y+=10.6*ls; } ensure(11);
        pdf.setFillColor(255,255,255); pdf.setDrawColor(226,232,240); pdf.setLineWidth(0.25);
        pdf.roundedRect(x,y-5.4,w,8.6,2.4,2.4,'FD');
        pdf.setFillColor(...bg); pdf.roundedRect(x+1.4,y-4.1,7.6,6,1.4,1.4,'F');
        pdf.setTextColor(...fg); pdf.setFontSize(label.length>2?5.8:7.2); pdf.text(label,x+5.2,y+0.25,{align:'center'});
        pdf.setTextColor(30,41,59); pdf.setFontSize(fs); pdf.text(tool,x+10.6,y+0.25); x+=w+2.6; });
      y+=10.2*ls; }
    heading('After this course, you can',b); bullets(course.future,'chev');
    if(course.roles&&course.roles.length){ heading('Career roles',c);
      let x=M; course.roles.forEach(r=>{ pdf.setFont('helvetica','bold'); pdf.setFontSize(9.2);
        let t=String(r); while(pdf.getTextWidth(t)+8>CW && t.length>4) t=t.slice(0,-2);
        const w=pdf.getTextWidth(t)+8; if(x+w>W-M){ x=M; y+=9.4*ls; } ensure(10);
        pdf.setFillColor(241,245,249); pdf.roundedRect(x,y-4.4,w,7.2,3.4,3.4,'F');
        pdf.setTextColor(15,23,42); pdf.text(t,x+4,y+0.25); x+=w+2.6; });
      y+=9.6*ls; }
    return { pdf, contentEnd:y, footerTop, footerH, addrLines };
  };

  let s=1.08, out=render(s,false);
  for(let i=0;i<10 && out.contentEnd>out.footerTop-4 && s>0.7;i++){ s-=0.06; out=render(s,false); }
  for(let i=0;i<6 && out.contentEnd<out.footerTop-34 && s<1.34;i++){ s+=0.07; const next=render(s,false); if(next.contentEnd>next.footerTop-4) break; out=next; }
  const gap=out.footerTop-4-out.contentEnd;
  if(gap>16){ let extra=Math.min(7,(gap-12)/5.5);
    for(let i=0;i<4;i++){ const spaced=render(s,false,extra);
      if(spaced.contentEnd<=spaced.footerTop-4){ out=spaced; break; } extra/=2; } }
  if(out.contentEnd>out.footerTop-4) out=render(s,true); // very long custom course: flow to page 2
  const { pdf, footerTop, footerH, addrLines }=out;
  // --- Footer CTA, pinned inside the card on the last page ---
  gradient(pdf,M,footerTop,CW,footerH);
  pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.setFontSize(12);
  pdf.text('Admissions Open — '+business.name,M+5,footerTop+7.5);
  pdf.setFont('helvetica','normal'); pdf.setFontSize(8.6); pdf.text(addrLines,M+5,footerTop+12.5);
  pdf.setFont('helvetica','bold'); pdf.setFontSize(9);
  pdf.text('Admission form: '+admissionUrl,M+5,footerTop+footerH-3.5);
  return { blob: pdf.output('blob'), fileName: coursePdfFileName(course) };
}

// ---------- Certificate PDF (institute reference design, A4 landscape) ----------
// White page, gold double border with geometric corner ornaments, logo
// top centre, blue CERTIFICATE, red script-style student name, grey
// course-wise body + bullet areas, institute code, Director signature
// block, signature flourish and a real QR to the student portal.
// No Aadhar / personal ID is ever drawn.
export async function buildCertificatePdf({ business, cert, course, logoDataUrl: suppliedLogo }) {
  const c = normalizeCertificate(cert, course);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const W = 297, H = 210, CX = W / 2;
  const GOLD_C = [212, 160, 18], GOLD_D = [184, 134, 11], BLUE = [38, 64, 160];
  const RED = [205, 32, 39], GREY_T = [110, 110, 110], TEAL = [20, 160, 150], INK = [35, 35, 35];

  pdf.setFillColor(255, 255, 255); pdf.rect(0, 0, W, H, 'F');
  // Gold double border: thin outer line + heavier inner frame.
  pdf.setDrawColor(...GOLD_C); pdf.setLineWidth(0.35); pdf.rect(5, 5, W - 10, H - 10, 'S');
  pdf.setLineWidth(0.8); pdf.rect(11, 11, W - 22, H - 22, 'S');

  // Geometric corner ornaments (mirrored squares + ticks + dot).
  const corner = (x, y, sx, sy) => {
    pdf.setDrawColor(...GOLD_C); pdf.setFillColor(...GOLD_C); pdf.setLineWidth(0.7);
    pdf.rect(Math.min(x, x + sx * 9), Math.min(y, y + sy * 9), 9, 9, 'S');
    pdf.rect(Math.min(x + sx * 4.5, x + sx * 13.5), Math.min(y + sy * 4.5, y + sy * 13.5), 9, 9, 'S');
    pdf.line(x + sx * 4.5, y + sy * 4.5, x + sx * 4.5, y + sy * 19);
    pdf.line(x + sx * 4.5, y + sy * 4.5, x + sx * 19, y + sy * 4.5);
    pdf.circle(x + sx * 4.5, y + sy * 4.5, 0.9, 'F');
  };
  corner(11, 11, 1, 1); corner(W - 11, 11, -1, 1);
  corner(11, H - 11, 1, -1); corner(W - 11, H - 11, -1, -1);

  const diamond = (x, y, r, fill = GOLD_C) => {
    pdf.setFillColor(...fill);
    pdf.triangle(x, y - r, x + r, y, x, y + r, 'F');
    pdf.triangle(x, y - r, x - r, y, x, y + r, 'F');
  };

  // Script text rendered with the device cursive font when available
  // (Snell Roundhand on iPhone); Times italic fallback elsewhere.
  const scriptImage = (text, color) => {
    try {
      if (typeof document === 'undefined') return null;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const font = '120px "Snell Roundhand", "Brush Script MT", "Segoe Script", cursive';
      ctx.font = font;
      const w = Math.ceil(ctx.measureText(text).width) + 30;
      canvas.width = w; canvas.height = 150;
      const c2 = canvas.getContext('2d');
      c2.font = font; c2.fillStyle = color; c2.textBaseline = 'middle';
      c2.fillText(text, 15, 78);
      return { url: canvas.toDataURL('image/png'), ratio: w / 150 };
    } catch (e) { return null; }
  };
  const drawScript = (text, cx, baseline, heightMm, color, maxW) => {
    const img = scriptImage(text, color);
    if (!img) return false;
    let h = heightMm, w = h * img.ratio;
    if (w > maxW) { w = maxW; h = w / img.ratio; }
    try { pdf.addImage(img.url, 'PNG', cx - w / 2, baseline - h * 0.78, w, h); return true; } catch (e) { return false; }
  };

  // Logo top centre.
  const logo = suppliedLogo || await logoDataUrl();
  if (logo) { try { pdf.addImage(logo, 'JPEG', CX - 11, 14, 22, 22); } catch (e) {} }

  const spaced = (text, y, size, color, font = 'helvetica', style = 'bold', spacing = 0) => {
    pdf.setTextColor(...color); pdf.setFont(font, style); pdf.setFontSize(size);
    if (pdf.setCharSpace) pdf.setCharSpace(spacing);
    pdf.text(text, CX, y, { align: 'center' });
    if (pdf.setCharSpace) pdf.setCharSpace(0);
  };
  spaced('CERTIFICATE', 47, 29, BLUE, 'helvetica', 'bold', 1.2);
  spaced('OF ACHIEVEMENT', 54.5, 10.5, GREY_T, 'helvetica', 'normal', 2.4);
  [-8, -4, 0, 4, 8].forEach((dx) => diamond(CX + dx, 59, 1.15, GREY_T));

  // Teal rules + presented-to line.
  pdf.setDrawColor(...TEAL); pdf.setFillColor(...TEAL); pdf.setLineWidth(0.45);
  pdf.line(42, 65.5, 66, 65.5); pdf.line(W - 66, 65.5, W - 42, 65.5);
  pdf.circle(42, 65.5, 0.8, 'F'); pdf.circle(W - 42, 65.5, 0.8, 'F');
  spaced('THIS CERTIFICATE IS PROUDLY PRESENTED TO', 66.5, 8.2, GREY_T, 'helvetica', 'normal', 1.05);

  // Student name, large red script style (Times italic), gold diamonds.
  let nameSize = 34;
  pdf.setFont('times', 'italic'); pdf.setFontSize(nameSize);
  while (pdf.getTextWidth(c.name || 'Student Name') > 172 && nameSize > 17) { nameSize -= 1.5; pdf.setFontSize(nameSize); }
  pdf.setTextColor(...RED);
  if (!drawScript(c.name || 'Student Name', CX, 80, 17, '#cd2027', 175)) {
    pdf.text(c.name || 'Student Name', CX, 80, { align: 'center' });
  }
  diamond(52, 76, 3.1); diamond(W - 52, 76, 3.1);
  if (c.number) spaced(c.number, 86, 8.5, INK, 'helvetica', 'normal', 0.6);

  // Course-wise body.
  pdf.setTextColor(...GREY_T); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10.4);
  const bodyLines = pdf.splitTextToSize(certificateBody(c), 238);
  pdf.text(bodyLines, 29.5, 93);
  let y = 93 + bodyLines.length * 4.9 + 2.5;

  // Bullet areas: topics in two columns (three for very long courses).
  const topics = c.topics || [];
  const cols = topics.length > 20 ? 3 : 2;
  const rows = Math.ceil(topics.length / cols) || 0;
  const colW = cols === 3 ? 79 : 118;
  const areaSize = topics.length > 14 ? 8.6 : 9.4;
  const rowH = topics.length > 14 ? 5.1 : 5.8;
  pdf.setFontSize(areaSize);
  topics.forEach((topic, i) => {
    const col = Math.floor(i / rows), row = i % rows;
    const x = 31 + col * (colW + 6), yy = y + row * rowH;
    diamond(x, yy - 1.15, 1.05);
    pdf.setTextColor(90, 90, 90); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(areaSize);
    let t = String(topic);
    while (pdf.getTextWidth(t) > colW - 6 && t.length > 6) t = t.slice(0, -2);
    if (t !== String(topic)) t = t.trim() + '…';
    pdf.text(t, x + 4, yy);
  });
  y += rows * rowH + 3.5;
  if (c.tools && c.tools.length) {
    pdf.setTextColor(...GREY_T); pdf.setFont('helvetica', 'italic'); pdf.setFontSize(8.2);
    const toolLines = pdf.splitTextToSize('Tools: ' + c.tools.join('  ·  '), 238);
    pdf.text(toolLines, 29.5, Math.min(y, 151));
  }

  // Institute code, bottom centre.
  spaced(c.instituteCode, 161, 8.6, GREY_T, 'helvetica', 'normal', 1.6);

  // Left: Director block.
  pdf.setTextColor(...INK); pdf.setFont('times', 'italic'); pdf.setFontSize(16);
  if (!drawScript('Mr. Zahid Khan', 66, 185, 9, '#232323', 52)) pdf.text('Mr. Zahid Khan', 66, 185, { align: 'center' });
  pdf.setDrawColor(70, 70, 70); pdf.setLineWidth(0.4); pdf.line(42, 188.5, 90, 188.5);
  pdf.setTextColor(...GREY_T); pdf.setFont('times', 'italic'); pdf.setFontSize(11);
  pdf.text('Director', 66, 194, { align: 'center' });

  // Centre gold diamond ornament with drops to the border.
  pdf.setDrawColor(...GOLD_C); pdf.setLineWidth(0.55);
  [-7, 0, 7].forEach((dx) => {
    pdf.line(CX + dx, 178, CX + dx + 6, 184); pdf.line(CX + dx + 6, 184, CX + dx, 190);
    pdf.line(CX + dx, 190, CX + dx - 6, 184); pdf.line(CX + dx - 6, 184, CX + dx, 178);
    pdf.line(CX + dx, 190, CX + dx, H - 11);
  });

  // Right: signature-like script + flourish, then QR to student portal.
  pdf.setTextColor(25, 25, 25); pdf.setFont('times', 'italic'); pdf.setFontSize(25);
  if (!drawScript('Z Khan', 216, 185, 15, '#191919', 52)) pdf.text('Z Khan', 216, 184, { align: 'center', angle: 4 });
  pdf.setDrawColor(25, 25, 25); pdf.setLineWidth(0.5);
  pdf.line(194, 190, 210, 186); pdf.line(210, 186, 228, 187); pdf.line(228, 187, 240, 184);
  const matrix = qrMatrix(c.verifyUrl);
  if (matrix.length) {
    const qx = 247, qy = 156, qs = 28, cell = qs / matrix.length;
    pdf.setFillColor(255, 255, 255); pdf.rect(qx - 1.5, qy - 1.5, qs + 3, qs + 3, 'F');
    pdf.setFillColor(0, 0, 0);
    matrix.forEach((row, r) => row.forEach((dark, col) => {
      if (dark) pdf.rect(qx + col * cell, qy + r * cell, cell + 0.04, cell + 0.04, 'F');
    }));
    pdf.setTextColor(...GREY_T); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(6.2);
    pdf.text('Student Portal', qx + qs / 2, qy + qs + 4.6, { align: 'center' });
  }

  return { blob: pdf.output('blob'), fileName: certificateFileName(c) };
}

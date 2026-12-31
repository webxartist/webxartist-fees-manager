// Client-side invoice/receipt PDF generation (jsPDF text layout).
// Works on iOS Safari: real PDF blob -> download / navigator.share files.
import { jsPDF } from 'jspdf';
import { normalizeCertificate, certificateBody, certificateFileName, qrMatrix } from './certificate.js';
import { SCRIPT_FONT_NAME, SCRIPT_FONT_TTF_BASE64 } from './script-font.js';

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
  [/seo|aeo|geo/i,'SEO','#0b3d91','#ffffff'],[/^websites$/i,'</>','#2563eb','#ffffff'],
];
export const coursePdfFileName = (course) => 'WebXArtist-' + String(course.title||'Course').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'') + (course.kind==='service' ? (String(course.title||'').toLowerCase().includes('package') ? '.pdf' : '-Package.pdf') : '-Course-Card.pdf');

export async function buildCourseCardPdf({ business, course, admissionUrl='https://fees.webxartist.com/admission' }) {
  const isService = course.kind === 'service';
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
    const textW=CW-68; // keep clear of the glass panel on the right
    pdf.setFont('helvetica','bold'); pdf.setFontSize(20);
    let titleLines=pdf.splitTextToSize(course.title||'',textW);
    const titleSize=titleLines.length>1?18:20, titleLH=titleLines.length>1?6.9:7.6;
    pdf.setFontSize(titleSize); titleLines=pdf.splitTextToSize(course.title||'',textW);
    pdf.setFont('helvetica','normal'); pdf.setFontSize(9.5);
    const tagLines=pdf.splitTextToSize(course.tagline||'',textW);
    // Header lines (category + business) can wrap when a logo is present;
    // reserve room for every wrapped line so they never hit the title.
    const headW=(W-M-50)-(logo?M+28:M+5)-4;
    pdf.setFont('helvetica','bold'); pdf.setFontSize(8);
    const catLines=pdf.splitTextToSize(String(course.category||'WebXArtist Institute').toUpperCase(),headW);
    pdf.setFontSize(10);
    const bizLines=pdf.splitTextToSize(business.name,headW);
    const headExtra=Math.max(0,(catLines.length-1)*3.6+(bizLines.length-1)*4.2);
    // Compact scaling (s<1) must never shrink the hero below the text it
    // holds: tagline last baseline sits at 29.1+title*LH+(tag-1)*3.85
    // (+headExtra), so keep >=5mm clear padding under it.
    const heroH=Math.max(46, 28 + headExtra + titleLines.length*titleLH + tagLines.length*4.4 + 4)
      + Math.max(0,s-1)*6;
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
    pdf.text(catLines,tx,y+11);
    pdf.setFontSize(10); pdf.text(bizLines,tx,y+11+(catLines.length-1)*3.6+6);
    let hy=y+25+headExtra+titleLH-1.5;
    pdf.setFontSize(titleSize); pdf.text(titleLines,M+5,hy);
    hy+= (titleLines.length-1)*titleLH + 5.6;
    pdf.setFont('helvetica','normal'); pdf.setFontSize(9.5); pdf.text(tagLines,M+5,hy);
    y+=heroH+6.8*s;
    // --- Eyebrow (skip when the tagline already starts with it) + chips ---
    const eyebrow=String(course.eyebrow||'').trim();
    if(eyebrow && !String(course.tagline||'').toLowerCase().startsWith(eyebrow.toLowerCase())){
      pdf.setTextColor(...a); pdf.setFont('helvetica','bold'); pdf.setFontSize(8.5);
      const eyeLines=pdf.splitTextToSize(eyebrow.toUpperCase(),CW);
      pdf.text(eyeLines,M,y);
      // Chips are drawn 4.4mm above their baseline at a fixed height, so
      // the eyebrow->chip gap needs a floor: scaling it with s let the
      // chips cover the eyebrow line on compact (long) cards.
      y+=(eyeLines.length-1)*3.9+Math.max(6.2,4.6*s); }
    const chipRow=(items)=>{ let x=M; items.forEach(({text,fill})=>{ pdf.setFont('helvetica','bold'); pdf.setFontSize(9);
      let t=String(text); while(pdf.getTextWidth(t)+8>CW && t.length>4) t=t.slice(0,-2);
      const w=pdf.getTextWidth(t)+8; if(x+w>W-M){ x=M; y+=8.6*ls; }
      pdf.setFillColor(...fill); pdf.roundedRect(x,y-4.4,w,6.8,3.4,3.4,'F');
      pdf.setTextColor(255,255,255); pdf.text(t,x+4,y+0.2); x+=w+3; }); y+=7.0*ls; };
    const chips=[]; if(course.duration) chips.push({text:(isService?'Package: ':'Duration: ')+course.duration,fill:a});
    chips.push({text:isService?(course.fees?('Price: '+course.fees):'Price: Enquiry par confirm'):(course.fees?('Fees: '+course.fees):'Fees: Admission par confirm'),fill:b});
    chipRow(chips);
    const para=(text,size=9.8)=>{ if(!text)return; pdf.setTextColor(51,65,85); pdf.setFont('helvetica','normal'); pdf.setFontSize(size);
      const lines=pdf.splitTextToSize(String(text),CW); ensure(lines.length*Math.max(4.5*s,4.05)+2); pdf.text(lines,M,y); y+=lines.length*Math.max(4.5*s,4.05)+1.8*s; };
    para(course.overview);
    if(course.whoFor) para((isService?'For whom: ':'Who can join: ')+course.whoFor,9.3);
    const heading=(text,col)=>{ ensure(26); y+=1.6*s+extra; pdf.setFillColor(...col); pdf.roundedRect(M,y-4.1,3,5.4,1,1,'F');
      pdf.setTextColor(15,23,42); pdf.setFont('helvetica','bold'); pdf.setFontSize(12); pdf.text(text,M+6,y);
      // Floor: tool/role chips start 5.4/4.4mm above their baseline, so
      // a scaled-down advance let them overlap the heading text.
      y+=Math.max(7.1,6.4*ls); };
    // Drawn check / chevron (Helvetica has no checkmark glyph).
    const mark=(kind,x,yy)=>{ pdf.setDrawColor(...a); pdf.setLineWidth(0.55);
      if(kind==='check'){ pdf.line(x,yy-1.1,x+1.3,yy+0.3); pdf.line(x+1.3,yy+0.3,x+3.4,yy-2.4); }
      else { pdf.line(x+0.6,yy-2.2,x+2.4,yy-0.6); pdf.line(x+2.4,yy-0.6,x+0.6,yy+1); } };
    const bullets=(items,kind)=>{ (items||[]).forEach(it=>{ pdf.setFont('helvetica','normal'); pdf.setFontSize(9.6);
      const lines=pdf.splitTextToSize(String(it),CW-9); ensure(lines.length*Math.max(4.35*s,3.95)+1.4);
      mark(kind,M+1,y); pdf.setTextColor(30,41,59); pdf.text(lines,M+8,y); y+=lines.length*Math.max(4.35*s,3.95)+0.55*s+extra*0.15; }); y+=1.8*s; };
    heading(isService?'What is included':'What you will learn',a); bullets(course.topics,'check');
    if(course.tools&&course.tools.length){ heading(isService?'Platforms & tools':'Tools you will use',b);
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
      y+=9.4*ls; }
    heading(isService?'Benefits for your business':'After this course, you can',b); bullets(course.future,'chev');
    if(course.roles&&course.roles.length){ heading(isService?'For all types of business':'Career roles',c);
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
  pdf.text(isService?'Grow Your Business Online — WebXArtist Agency':'Admissions Open — '+business.name,M+5,footerTop+7.5);
  pdf.setFont('helvetica','normal'); pdf.setFontSize(8.6); pdf.text(addrLines,M+5,footerTop+12.5);
  pdf.setFont('helvetica','bold'); pdf.setFontSize(9);
  pdf.text(isService?('Website: '+business.website+'  |  @webxartist_agency'):('Admission form: '+admissionUrl),M+5,footerTop+footerH-3.5);
  return { blob: pdf.output('blob'), fileName: coursePdfFileName(course) };
}

// ---------- Certificate PDF (institute reference design, A4 landscape) ----------
// White page, gold double border with geometric corner ornaments, logo
// top centre, blue CERTIFICATE, red script student name (embedded Alex
// Brush, OFL), grey course-wise body + bullet areas, institute code,
// Director block, hand-drawn style "Z Khan" signature and a real QR to
// the student portal. Layout proportions follow the reference
// certificate; spacing density adapts to the topic count so short and
// long courses both fill the page evenly. No Aadhar / personal ID drawn.
export async function buildCertificatePdf({ business, cert, course, logoDataUrl: suppliedLogo }) {
  const c = normalizeCertificate(cert, course);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const W = 297, H = 210, CX = W / 2;
  const GOLD_C = [216, 169, 15], BLUE = [43, 58, 158];
  const RED = [205, 32, 39], GREY_T = [110, 110, 110], TEAL = [20, 160, 150], INK = [35, 35, 35];

  // Embedded script font (same on iPhone, Android, desktop and print).
  let script = 'times';
  try {
    pdf.addFileToVFS('AlexBrush.ttf', SCRIPT_FONT_TTF_BASE64);
    pdf.addFont('AlexBrush.ttf', SCRIPT_FONT_NAME, 'normal');
    script = SCRIPT_FONT_NAME;
  } catch (e) { /* Times italic fallback */ }
  const scriptStyle = script === 'times' ? 'italic' : 'normal';

  pdf.setFillColor(255, 255, 255); pdf.rect(0, 0, W, H, 'F');
  // Gold double border: thin outer line + heavier inner frame.
  pdf.setDrawColor(...GOLD_C); pdf.setLineWidth(0.3); pdf.rect(6, 6, W - 12, H - 12, 'S');
  pdf.setLineWidth(0.75); pdf.rect(12, 12, W - 24, H - 24, 'S');

  // Geometric corner ornaments: two overlapping squares straddling the
  // inner-frame corner with a dot at the crossing (reference motif).
  const corner = (x, y, sx, sy) => {
    pdf.setDrawColor(...GOLD_C); pdf.setFillColor(...GOLD_C); pdf.setLineWidth(0.55);
    pdf.rect(Math.min(x - sx * 4, x + sx * 4), Math.min(y - sy * 4, y + sy * 4), 8, 8, 'S');
    pdf.rect(Math.min(x + sx * 1, x + sx * 9), Math.min(y + sy * 1, y + sy * 9), 8, 8, 'S');
    pdf.line(x + sx * 4, y + sy * 4, x + sx * 4, y + sy * 15);
    pdf.line(x + sx * 4, y + sy * 4, x + sx * 15, y + sy * 4);
    pdf.circle(x + sx * 4, y + sy * 4, 0.85, 'F');
  };
  corner(12, 12, 1, 1); corner(W - 12, 12, -1, 1);
  corner(12, H - 12, 1, -1); corner(W - 12, H - 12, -1, -1);

  const diamond = (x, y, r, fill = GOLD_C) => {
    pdf.setFillColor(...fill);
    pdf.triangle(x, y - r, x + r, y, x, y + r, 'F');
    pdf.triangle(x, y - r, x - r, y, x, y + r, 'F');
  };
  const spaced = (text, y, size, color, font = 'helvetica', style = 'bold', spacing = 0) => {
    pdf.setTextColor(...color); pdf.setFont(font, style); pdf.setFontSize(size);
    const w = pdf.getTextWidth(text) + spacing * Math.max(0, text.length - 1);
    if (pdf.setCharSpace) pdf.setCharSpace(spacing);
    pdf.text(text, CX - w / 2, y);
    if (pdf.setCharSpace) pdf.setCharSpace(0);
    return w;
  };

  // Logo top centre in a rounded dark tile.
  const logo = suppliedLogo || await logoDataUrl();
  if (logo) {
    pdf.setFillColor(8, 8, 40); pdf.roundedRect(CX - 9.5, 13.5, 19, 19, 3, 3, 'F');
    try { pdf.addImage(logo, 'JPEG', CX - 8.5, 14.5, 17, 17); } catch (e) {}
  }

  spaced('CERTIFICATE', 44, 33, BLUE, 'helvetica', 'bold', 0.5);
  spaced('OF ACHIEVEMENT', 50.5, 9.5, GREY_T, 'helvetica', 'normal', 1.7);
  [-7, -3.5, 0, 3.5, 7].forEach((dx) => diamond(CX + dx, 54.5, 1, GREY_T));

  // Teal rules hugging the presented-to line.
  const presented = 'THIS CERTIFICATE IS PROUDLY PRESENTED TO';
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8);
  const pw = pdf.getTextWidth(presented) + 0.9 * (presented.length - 1);
  pdf.setDrawColor(...TEAL); pdf.setFillColor(...TEAL); pdf.setLineWidth(0.45);
  const lineY = 59.2, gap = 6, lineLen = 25;
  pdf.line(CX - pw / 2 - gap - lineLen, lineY, CX - pw / 2 - gap, lineY);
  pdf.line(CX + pw / 2 + gap, lineY, CX + pw / 2 + gap + lineLen, lineY);
  pdf.circle(CX - pw / 2 - gap - lineLen, lineY, 0.8, 'F');
  pdf.circle(CX + pw / 2 + gap + lineLen, lineY, 0.8, 'F');
  spaced(presented, 60.2, 8, GREY_T, 'helvetica', 'normal', 0.9);

  // Student name, large red script, gold diamonds beside the name.
  const name = c.name || 'Student Name';
  let nameSize = 46;
  pdf.setFont(script, scriptStyle); pdf.setFontSize(nameSize);
  while (pdf.getTextWidth(name) > 168 && nameSize > 20) { nameSize -= 2; pdf.setFontSize(nameSize); }
  const nameW = pdf.getTextWidth(name);
  pdf.setTextColor(...RED);
  pdf.text(name, CX, 76.5, { align: 'center' });
  diamond(Math.max(36, CX - nameW / 2 - 13), 71.5, 2.6);
  diamond(Math.min(W - 36, CX + nameW / 2 + 13), 71.5, 2.6);
  if (c.number) spaced(c.number, 81.8, 8, [80, 80, 80], 'helvetica', 'normal', 0.4);

  // Course-wise body: narrower measure, first line indented (reference).
  const bodyX = 40, bodyW = W - 2 * bodyX;
  pdf.setTextColor(...GREY_T); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10.2);
  const wrap = (text, firstW, restW) => {
    const words = String(text).split(/\s+/); const lines = []; let cur = '';
    words.forEach((word) => {
      const limit = lines.length === 0 ? firstW : restW;
      const trial = cur ? cur + ' ' + word : word;
      if (pdf.getTextWidth(trial) > limit && cur) { lines.push(cur); cur = word; } else cur = trial;
    });
    if (cur) lines.push(cur);
    return lines;
  };
  const bodyLines = wrap(certificateBody(c), bodyW - 13, bodyW);
  bodyLines.forEach((line, i) => pdf.text(line, bodyX + (i === 0 ? 13 : 0), 88.5 + i * 5.2));
  let y = 88.5 + bodyLines.length * 5.2 + 3.5;

  // Bullet areas: two balanced columns, row spacing adapts to count.
  const topics = c.topics || [];
  const cols = topics.length > 20 ? 3 : 2;
  const rows = Math.ceil(topics.length / cols) || 0;
  const rowH = (rows <= 3 ? 8.4 : rows <= 5 ? 6.9 : rows <= 8 ? 5.5 : 5.0) - Math.max(0, bodyLines.length - 2) * 0.45;
  const areaSize = rows <= 5 ? 9.7 : 9.1;
  const colX = cols === 3 ? [38, 113, 188] : [42, 156];
  const colW = cols === 3 ? 71 : 103;
  topics.forEach((topic, i) => {
    const col = Math.floor(i / rows), row = i % rows;
    const x = colX[col], yy = y + row * rowH;
    diamond(x, yy - 1.2, 1.05);
    pdf.setTextColor(90, 90, 90); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(areaSize);
    let t = String(topic);
    while (pdf.getTextWidth(t) > colW - 6 && t.length > 6) t = t.slice(0, -2);
    if (t !== String(topic)) t = t.trim() + '…';
    pdf.text(t, x + 4.5, yy);
  });
  y += rows * rowH + 4.5;

  // Tools line aligned with the bullet block.
  let contentEnd = y;
  if (c.tools && c.tools.length) {
    pdf.setTextColor(...GREY_T); pdf.setFont('helvetica', 'italic'); pdf.setFontSize(8.6);
    const toolLines = pdf.splitTextToSize('Tools: ' + c.tools.join(', '), bodyW - 4);
    pdf.text(toolLines, 42, y);
    contentEnd = y + toolLines.length * 4.4;
  }

  // Institute code, bottom centre (reference position, never crowded).
  spaced(c.instituteCode, Math.min(161, Math.max(148, contentEnd + 14)), 8.4, GREY_T, 'helvetica', 'normal', 1.5);

  // Left: Director block.
  pdf.setTextColor(...INK); pdf.setFont(script, scriptStyle); pdf.setFontSize(21);
  pdf.text('Mr. Zahid Khan', 66, 178.5, { align: 'center' });
  pdf.setDrawColor(70, 70, 70); pdf.setLineWidth(0.4); pdf.line(44, 181.7, 88, 181.7);
  pdf.setTextColor(...GREY_T); pdf.setFont('times', 'italic'); pdf.setFontSize(11);
  pdf.text('Director', 66, 187.1, { align: 'center' });

  // Centre gold diamond ornament with drops through the bottom frame.
  pdf.setDrawColor(...GOLD_C); pdf.setLineWidth(0.55);
  [-7, 0, 7].forEach((dx) => {
    pdf.line(CX + dx, 174, CX + dx + 5.5, 179.5); pdf.line(CX + dx + 5.5, 179.5, CX + dx, 185);
    pdf.line(CX + dx, 185, CX + dx - 5.5, 179.5); pdf.line(CX + dx - 5.5, 179.5, CX + dx, 174);
    pdf.line(CX + dx, 185, CX + dx, 196.5);
  });

  // Right: signature like the reference — big hand-drawn Z strokes with
  // "Khan." in script beside it, slight upward slant.
  pdf.setDrawColor(25, 25, 25); pdf.setLineCap('round'); pdf.setLineJoin('round');
  const stroke = (pts, width) => {
    pdf.setLineWidth(width);
    for (let i = 0; i < pts.length - 1; i++) pdf.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
  };
  stroke([[205, 162], [209, 158.8], [214, 157], [220, 156.2], [223, 156.4]], 0.5); // Z top curve
  stroke([[223, 156.4], [218, 163], [212, 171], [206, 179], [201, 185], [198, 188]], 0.55); // Z diagonal
  stroke([[198, 188], [205, 185.5], [214, 183.8], [223, 183]], 0.5);  // Z base sweep
  stroke([[212, 171], [216, 175], [221, 177.5], [226, 178.5]], 0.42); // inner flick into Khan
  pdf.setTextColor(25, 25, 25); pdf.setFont(script, scriptStyle); pdf.setFontSize(27);
  pdf.text('Khan.', 225, 179, { angle: 4 });

  // QR bottom-right, aligned with the signature block, no label clutter.
  const matrix = qrMatrix(c.verifyUrl);
  if (matrix.length) {
    const qs = 23, qx = 250, qy = 156, cell = qs / matrix.length;
    pdf.setFillColor(255, 255, 255); pdf.rect(qx - 1.2, qy - 1.2, qs + 2.4, qs + 2.4, 'F');
    pdf.setFillColor(0, 0, 0);
    matrix.forEach((row, r) => row.forEach((dark, col) => {
      if (dark) pdf.rect(qx + col * cell, qy + r * cell, cell + 0.04, cell + 0.04, 'F');
    }));
  }

  return { blob: pdf.output('blob'), fileName: certificateFileName(c) };
}

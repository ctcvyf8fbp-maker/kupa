/* ================= monthly report as a PDF file =================
   The file is made inside the phone and nothing is sent anywhere. Each page is drawn on a canvas,
   so Hebrew and right-to-left text look the same as in the app, and is kept in the PDF as a picture. */
const REP={W:595.28,H:841.89,K:2.5,M:40}; // A4 in points; K = canvas pixels per point

// a small PDF with one JPEG picture per page
function pdfFromJpegs(pages,title){
  const enc=new TextEncoder(),parts=[],offs=[];let len=0;
  const put=v=>{const b=typeof v==="string"?enc.encode(v):v;parts.push(b);len+=b.length};
  const obj=(n,...body)=>{offs[n]=len;put(n+" 0 obj\n");body.forEach(put);put("\nendobj\n")};
  const utf16=t=>"<FEFF"+Array.from({length:t.length},(_,i)=>t.charCodeAt(i).toString(16).padStart(4,"0")).join("")+">";
  put("%PDF-1.4\n%âãÏÓ\n");
  obj(1,"<</Type/Catalog/Pages 2 0 R>>");
  obj(2,`<</Type/Pages/Kids[${pages.map((_,i)=>`${4+i*3} 0 R`).join(" ")}]/Count ${pages.length}>>`);
  obj(3,`<</Title${utf16(title)}/Producer(Kupa)>>`);
  pages.forEach((p,i)=>{
    const n=4+i*3,draw=`q ${REP.W} 0 0 ${REP.H} 0 0 cm /Im0 Do Q`;
    obj(n,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${REP.W} ${REP.H}]/Resources<</XObject<</Im0 ${n+2} 0 R>>>>/Contents ${n+1} 0 R>>`);
    obj(n+1,`<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
    obj(n+2,`<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.bytes.length}>>\nstream\n`,p.bytes,"\nendstream");
  });
  const size=4+pages.length*3,xref=len;
  put(`xref\n0 ${size}\n0000000000 65535 f \n${offs.slice(1).map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")}trailer\n<</Size ${size}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts,{type:"application/pdf"});
}

function jpegOf(cv){
  const s=atob(cv.toDataURL("image/jpeg",.9).split(",")[1]||"");
  if(s.length<200)throw new Error("canvas too large for this device");
  const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);
  return{bytes:b,w:cv.width,h:cv.height};
}

// draws the report for month d; returns {blob,name}, or null when the month is empty
function reportPdf(d){
  const s=summaryData(d),inc=monthIncomes(d).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const month=`${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if(!s.items.length&&!inc.length){toast(`אין עדיין הוצאות או הכנסות ב${month}, אז אין מה להכניס לדוח`);return null}
  const{W,H,K,M}=REP,R=W-M,CW=W-2*M,TOP=46,BOT=H-56,RH=20;
  const cv=document.createElement("canvas");cv.width=Math.round(W*K);cv.height=Math.round(H*K);
  const x=cv.getContext("2d");
  const C={fg:"#121a2f",mu:"#5b6378",line:"#e2e5ed",zebra:"#f6f7fa",box:"#f1f2f6",acc:"#ff6a3d",good:"#1b7f50",bad:"#c0313f"};
  const font=(w,px,display)=>`${w} ${px}px ${display?"Rubik":"Heebo"}, system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
  const fit=(t,max)=>{t=String(t??"");if(x.measureText(t).width<=max)return t;
    let lo=0,hi=t.length;while(lo<hi){const m=(lo+hi+1)>>1;if(x.measureText(t.slice(0,m)+"…").width<=max)lo=m;else hi=m-1}
    return t.slice(0,lo).trimEnd()+"…"};
  const text=(t,xx,y,o={})=>{x.font=o.f||font(400,9.5);x.fillStyle=o.c||C.fg;x.textAlign=o.a||"right";x.fillText(o.max?fit(t,o.max):String(t),xx,y)};
  const box=(xl,y,w,h,col,r=0)=>{x.fillStyle=col;x.beginPath();if(r&&x.roundRect)x.roundRect(xl,y,w,h,r);else x.rect(xl,y,w,h);x.fill()};
  const nis=v=>fmt2(v)+" ₪";
  const els=[];

  // title
  const n=s.items.length;
  els.push({h:66,draw:y=>{
    text("דוח הוצאות · "+month,R,y+22,{f:font(700,21,1)});
    text(`קופה קטנה · הופק ב-${new Date().toLocaleDateString("he-IL")} · ${n===1?"הוצאה אחת":n+" הוצאות"}${DEMO?" · נתוני דוגמה":""}`,R,y+40,{c:C.mu,f:font(400,10)});
    box(R-48,y+50,48,3,C.acc,1.5)}});

  // four boxes: spent, income, left, budget
  const diff=s.ptotal?(s.total-s.ptotal)/s.ptotal:0;
  const kpi=[
    ["הוצאות",nis(s.total),C.fg,s.ptotal?`${diff>0?"↑":"↓"} ${Math.abs(Math.round(diff*100))}% מ${MONTHS[s.pm.getMonth()]}`:"",diff>0?C.bad:C.good],
    ["הכנסות",s.inc?nis(s.inc):"לא נרשמו",C.fg,"",C.mu],
    s.inc?[s.saved>=0?"נשאר":"חסר",nis(Math.abs(s.saved)),s.saved>=0?C.good:C.bad,"",C.mu]:["נשאר","—",C.mu,"צריך לרשום הכנסות",C.mu],
    ["תקציב",s.budget?fmt(s.budget)+" ₪":"לא הוגדר",C.fg,s.budget?(s.total<=s.budget?"עמדתם בתקציב":"חריגה של "+fmt(s.total-s.budget)+" ₪"):"",s.budget&&s.total>s.budget?C.bad:C.good]];
  els.push({h:84,draw:y=>{const gap=10,bw=(CW-3*gap)/4;
    kpi.forEach(([l,v,vc,note,nc],i)=>{const xr=R-i*(bw+gap);box(xr-bw,y,bw,64,C.box,8);
      text(l,xr-10,y+18,{c:C.mu,f:font(500,9.5)});
      text(v,xr-10,y+39,{c:vc,f:font(700,15,1),max:bw-20});
      if(note)text(note,xr-10,y+55,{c:nc,f:font(500,8.5),max:bw-20})})}});

  // a section: a title and a table; columns run from the right edge
  const section=(title,cols,rows)=>{
    if(!rows.length)return;
    const head={h:RH,draw:y=>{box(M,y,CW,RH,C.box,4);let xr=R;cols.forEach(c=>{text(c.t,xr-6,y+13.5,{f:font(700,9),c:C.mu,max:c.w-12});xr-=c.w})}};
    els.push({h:34,need:34+2*RH,draw:y=>text(title,R,y+24,{f:font(700,13,1)})},head);
    rows.forEach((cells,i)=>els.push({h:RH,head,draw:y=>{
      if(i%2)box(M,y,CW,RH,C.zebra);
      let xr=R;cols.forEach((c,j)=>{const v=cells[j]&&typeof cells[j]==="object"?cells[j]:{t:cells[j]??""};
        if(v.bar!=null){const tw=32,bw=c.w-tw-16,bx=xr-tw-10-bw,fw=Math.max(0,Math.min(1,v.bar))*bw;
          text(v.t,xr-6,y+13.5,{max:tw});box(bx,y+7,bw,6,C.box,3);if(fw>.5)box(bx+bw-fw,y+7,fw,6,C.acc,3)}
        else text(v.t,xr-6,y+13.5,{c:v.c,max:c.w-12});
        xr-=c.w})}}));
  };
  section("לאן הלך הכסף",[{t:"קטגוריה",w:150},{t:"סכום",w:85},{t:"חלק מההוצאות",w:150},{t:"תקציב",w:65},{t:"חודש קודם",w:65}],
    s.cats.map(c=>[`${c.icon||""} ${c.name}`.trim(),{t:nis(c.v),c:c.budget&&c.v>c.budget?C.bad:C.fg},{t:(s.total?Math.round(c.v/s.total*100):0)+"%",bar:s.total?c.v/s.total:0},c.budget?fmt(c.budget)+" ₪":"—",c.pv?nis(c.pv):"—"]));
  if(s.top.length>1)section("העסקים שהוצאתם בהם הכי הרבה",[{t:"עסק",w:300},{t:"פעמים",w:90},{t:"סכום",w:125}],s.top.map(m=>[m.m,String(m.n),nis(m.t)]));
  section("כל ההוצאות",[{t:"תאריך",w:64},{t:"עסק",w:190},{t:"קטגוריה",w:112},{t:"אמצעי תשלום",w:79},{t:"סכום",w:70}],
    s.items.slice().sort((a,b)=>a.date.localeCompare(b.date)||(a.ts||0)-(b.ts||0)).map(e=>[parseD(e.date).toLocaleDateString("he-IL"),(e.merchant||e.note||"—")+(e.inst?` (${e.inst.i}/${e.inst.n})`:""),catOf(e.cat).name,METHODS.find(m=>m.id===e.method)?.name||"",nis(e.amount)]));
  section("הכנסות",[{t:"תאריך",w:64},{t:"סוג",w:120},{t:"תיאור",w:231},{t:"סכום",w:100}],
    inc.map(i=>[parseD(i.date).toLocaleDateString("he-IL"),(INC_SRC.find(z=>z[0]===i.source)||[0,"הכנסה"])[1],i.name||"",{t:nis(i.amount),c:C.good}]));

  // split into pages; a table that continues on a new page repeats its header row
  const pages=[[]];let y=TOP;
  for(const el of els){
    if(y+(el.need||el.h)>BOT&&pages[pages.length-1].length){pages.push([]);y=TOP;if(el.head){pages[pages.length-1].push({el:el.head,y});y+=el.head.h}}
    pages[pages.length-1].push({el,y});y+=el.h;
  }
  const jpegs=pages.map((pg,i)=>{
    x.setTransform(1,0,0,1,0,0);x.fillStyle="#fff";x.fillRect(0,0,cv.width,cv.height);
    x.setTransform(K,0,0,K,0,0);x.direction="rtl";
    pg.forEach(p=>p.el.draw(p.y));
    x.fillStyle=C.line;x.fillRect(M,H-40,CW,.75);
    text(`קופה קטנה · דוח ${month}`,R,H-26,{c:C.mu,f:font(400,8.5)});
    text(`עמוד ${i+1} מתוך ${pages.length}`,M,H-26,{c:C.mu,f:font(400,8.5),a:"left"});
    return jpegOf(cv);
  });
  cv.width=cv.height=1; // frees the memory now, which matters on iPhone
  // a Hebrew name for sharing; some browsers turn a Hebrew download name into "download", so downloads get a plain one
  return{blob:pdfFromJpegs(jpegs,"דוח הוצאות "+month),name:`דוח הוצאות ${month}.pdf`,file:`kupa-report-${mkey(d)}.pdf`};
}

// iPhone and iPad get the share sheet ("שמירה בקבצים", WhatsApp, mail, print); other devices download the file
function shareFile({blob,name,file:plain}){
  const file=new File([blob],name,{type:blob.type});
  const iOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
  if(iOS&&navigator.canShare&&navigator.canShare({files:[file]})){
    navigator.share({files:[file]}).catch(e=>{
      if(e&&e.name==="AbortError")return;
      if(e&&e.name==="NotAllowedError"){toast("הדוח מוכן","שמירה",()=>navigator.share({files:[file]}).catch(()=>{}));return}
      download(plain||name,blob,blob.type)});
    return;
  }
  download(plain||name,blob,blob.type);
}

function saveReport(d){
  d=d||view;
  const make=()=>{try{return reportPdf(d)}catch{toast("לא הצלחנו ליצור את הדוח. אפשר לנסות שוב");return null}};
  const faces=["700 12px Rubik","500 12px Heebo","400 12px Heebo","700 12px Heebo"];
  // the share sheet opens only right after a tap, so when the fonts are ready everything runs at once
  if(!document.fonts||faces.every(f=>document.fonts.check(f,"אב12"))){const r=make();if(r)shareFile(r);return}
  toast("מכינים את הדוח…");
  Promise.all(faces.map(f=>document.fonts.load(f,"אב12"))).catch(()=>{}).then(()=>{const r=make();if(r)toast("הדוח מוכן","שמירה",()=>shareFile(r))});
}

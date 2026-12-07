"use strict";
/* ================= reading receipts inside the phone =================
   Receipts are read by Tesseract, an open-source text recognition engine
   that runs inside the phone (vendor/ocr). The photo never leaves the device. It reads the total,
   the date and the business; the user always sees the result before saving. */

const OCR={
  // Hebrew for the words, English for digits and Latin names (Hebrew alone reads numbers badly)
  base:"vendor/ocr/",langs:"heb+eng",psm:"",rotate:false,worker:null,loading:null,idle:null,
  url(f){return new URL(this.base+f,location.href).href},
  // the faster engine needs WebAssembly SIMD (most phones from 2021 on); older ones get the plain one
  simd(){try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch{return false}},
  script(src){return new Promise((ok,bad)=>{if(window.Tesseract)return ok();const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>bad(new Error("load"));document.head.append(s)})},
  async get(progress){
    clearTimeout(this.idle);
    if(this.worker)return this.worker;
    if(!this.loading)this.loading=(async()=>{
      await this.script(this.url("tesseract.min.js"));
      const w=await Tesseract.createWorker(this.langs,1,{
        workerPath:this.url("worker.min.js"),workerBlobURL:false,
        corePath:this.url(this.simd()?"tesseract-core-simd-lstm.js":"tesseract-core-lstm.js"),
        langPath:this.url("").replace(/\/$/,""),cacheMethod:"none",gzip:true,
        logger:m=>{try{OCR.onProgress&&OCR.onProgress(m)}catch{}}});
      await w.setParameters({preserve_interword_spaces:"1",user_defined_dpi:"300",...(this.psm?{tessedit_pageseg_mode:this.psm}:{})});
      this.worker=w;return w;
    })().finally(()=>{this.loading=null});
    this.onProgress=progress;
    return this.loading;
  },
  // frees the engine's memory when it hasn't been used for a while
  release(){clearTimeout(this.idle);this.idle=setTimeout(()=>{const w=this.worker;this.worker=null;if(w)w.terminate().catch(()=>{})},120000)},
  // the receipt's lines: [{text, nums}]
  async read(blob,progress,even=true){
    const w=await this.get(progress);this.onProgress=progress;
    try{const img=await ocrImage(blob,even);const {data}=await w.recognize(img,this.rotate?{rotateAuto:true}:{},{text:true,blocks:true});return ocrLines(data)}
    finally{this.release()}
  }
};

/* In a right-to-left line the engine's plain text can jumble the digits of a number, but each word
   it found is right. So every line keeps its words, and its numbers are rebuilt from the words that
   hold digits, ordered left to right by where they sit on the page; pieces that almost touch
   ("26" and ".00") are joined back into one number. */
function ocrLines(data){
  const out=[];
  (data.blocks||[]).forEach(b=>(b.paragraphs||[]).forEach(p=>(p.lines||[]).forEach(l=>{
    const ws=(l.words||[]).filter(w=>w.text&&w.text.trim());if(!ws.length)return;
    const nw=ws.filter(w=>/\d/.test(w.text)).sort((a,b)=>a.bbox.x0-b.bbox.x0);
    const toks=[];let cur=null;
    for(const w of nw){
      const t=w.text.replace(/[^\d.,:\/\-]/g,"");if(!t)continue;
      const h=Math.max(8,w.bbox.y1-w.bbox.y0);
      if(cur&&w.bbox.x0-cur.x1<h*.5){cur.t+=t;cur.x1=w.bbox.x1}else{cur={t,x1:w.bbox.x1};toks.push(cur)}
    }
    const hs=ws.map(w=>w.bbox.y1-w.bbox.y0).sort((a,b)=>a-b);
    out.push({text:ws.map(w=>w.text).join(" "),nums:toks.map(t=>t.t),h:hs[hs.length>>1]});
  })));
  if(!out.length&&data.text)return String(data.text).split("\n").map(t=>({text:t,nums:null}));
  return out;
}

// a photo of a receipt: scaled so letters are a good size, grey, with the shadows evened out
async function ocrImage(blob,even=true){
  let bmp;
  try{bmp=await createImageBitmap(blob)}catch{
    bmp=await new Promise((ok,bad)=>{const u=URL.createObjectURL(blob);const i=new Image();i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);bad(new Error("image"))};i.src=u});
  }
  const W=bmp.width,H=bmp.height,k=Math.min(2.5,2200/Math.max(W,H));
  const w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
  const c=document.createElement("canvas");c.width=w;c.height=h;
  const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(bmp,0,0,w,h);
  if(even){const im=x.getImageData(0,0,w,h);evenLight(im.data,w,h);x.putImageData(im,0,0)}
  return c;
}
// Divides each pixel by the brightness around it, so a shadow across the receipt doesn't hide the text
function evenLight(p,w,h){
  const n=w*h,g=new Float32Array(n);
  for(let i=0,j=0;i<n;i++,j+=4)g[i]=.299*p[j]+.587*p[j+1]+.114*p[j+2];
  const r=Math.max(8,Math.round(Math.min(w,h)/24)),W1=w+1,S=new Float64Array(W1*(h+1));
  for(let y=1;y<=h;y++){let row=0;for(let x=1;x<=w;x++){row+=g[(y-1)*w+x-1];S[y*W1+x]=S[(y-1)*W1+x]+row}}
  for(let y=0;y<h;y++){const y0=Math.max(0,y-r),y1=Math.min(h,y+r+1);
    for(let x=0;x<w;x++){const x0=Math.max(0,x-r),x1=Math.min(w,x+r+1);
      const mean=(S[y1*W1+x1]-S[y0*W1+x1]-S[y1*W1+x0]+S[y0*W1+x0])/((y1-y0)*(x1-x0));
      let v=mean>8?g[y*w+x]/mean*235:g[y*w+x];v=v>255?255:v<0?0:v;
      const j=(y*w+x)*4;p[j]=p[j+1]=p[j+2]=v}}
}

/* ---------- finding the total, the date and the business in the text ---------- */
const RC_TOTAL=/[סםט]\s*ה\s*["'״׳`,.]?\s*[כב](?![\u0590-\u05FF])|סך\s*ה?כו?ל|לתשלו[םמס]|total|סכום\s*(?:לתשלום|כולל)|יתרה\s*לתשלום/i;
const RC_PAY=/אשראי|כרטיס|ויזה|מאסטר|קארד|כארד|ישראכרט|אמריקן|דיינרס|חיוב|שולם|תשלום|visa|master|card|credit|\*{3,}/i;
// short marks ("טל'", "ח.פ", "ע.מ") only as words of their own, so טלוויזיה, מעמד or "מקרר 400 ליטר" stay products
const RC_BAD=/פריט|מוצר|יחיד|כמות|שורות|חסכ|חיסכון|הנחה|לפני|ללא\s*מע|עודף|מזומן|נקוד|ליטרים?\s*:?\s*\d|מחיר\s*ל|קבלה\s*מס|מספר|(?:^|\s)טל(?:['׳.]|\s*:)|(?:^|[\s(])[חע]\s*[.'"׳״]?\s*[פמ](?=[\s.:'"׳״]|$)|עוסק|קופה|סניף|תשלומים\s*של|change|cash|points/i;
const RC_VAT=/מע["'״׳]?מ|vat/i;
// lines at the top of a receipt that aren't the business's name
const RC_NOISE=/חשבוני|קבל[הת]|(?:^|[\s"'׳״])מס(?=$|[\s'׳:.])|עוסק|מורשה|(?:^|[\s(])[חע]\s*[.'"׳״]?\s*[פמ](?=[\s.:'"׳״]|$)|(?:^|\s)טל(?:['׳.]|פון\b|\s*:)|פקס|כתובת|www|http|סניף|קופה|קופאי|מספר|תאריך|שעה|לקוח|שולחן|סועדים|עותק|מקור(?=$|\s)|אחריות|משאבה|ליטר|^[^א-תA-Za-z0-9]*$/i;
const RC_DATE=/\b\d{1,2}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{2,4}\b/g;
function rcNums(line){
  // OCR sometimes reads "12.90" as "12,90" or "12 .90"; dates aren't amounts
  const t=String(line).replace(RC_DATE," ").replace(/(\d)\s+([.,])\s*(\d{2})(?!\d)/g,"$1$2$3");
  const out=[];const re=/(-?)(\d{1,3}(?:,\d{3})+|\d+)[.,](\d{2})(?![\d.,])(-(?!\d))?/g;let m;
  while((m=re.exec(t))){const v=parseFloat(m[2].replace(/,/g,"")+"."+m[3]);if(v>0&&v<1e6)out.push({v,neg:!!(m[1]||m[4])})}
  return out;
}
// "26" followed by "0." or ".00" is a price that was read in two pieces
function joinPieces(a){
  const o=[];
  for(const t of a){const p=o[o.length-1];
    if(p&&/^\d{1,6}$/.test(p)&&/^[.,]\d{1,2}$|^\d{1,2}[.,]$/.test(t))o[o.length-1]=p+"."+t.replace(/[.,]/,"").padEnd(2,"0");else o.push(t)}
  return o;
}
// is c inside t, allowing for a י or ו that was lost, or (in longer names) one letter misread, missing or extra
function nearIn(t,c){
  if(t.includes(c))return true;
  const sk=x=>x.replace(/[יו]/g,""),sc=sk(c);
  if(c.length>=5&&sc.length>=4&&sk(t).includes(sc))return true;
  if(c.length<6)return false;
  const one=(a,b)=>{let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
    return a.length===b.length?a.slice(i+1)===b.slice(i+1):a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1)};
  for(let L=c.length-1;L<=c.length+1;L++)for(let i=0;i+L<=t.length;i++)if(one(t.substr(i,L),c))return true;
  return false;
}
// a line that could be a business's name, not a smudge or a logo read as letters
function nameLike(l){
  const ls=l.match(/[א-תA-Za-z]/g)||[];
  if(ls.length<3||new Set(ls).size<2||RC_NOISE.test(l))return false;
  if(/\d/.test(l)&&ls.length<6||/\d{3,}/.test(l)||rcNums(l).length)return false;
  return (l.match(/[^א-תA-Za-z0-9\s"'׳״\-&.]/g)||[]).length<=1;
}
const RC_ADDR=/(?:^|\s)(?:רח['׳]?|רחוב|שד['׳]|שדרות|דרך|כביש|ת\.?\s*ד\.?|מיקוד|קניון|מתחם|אזור\s*תעשיה|כתובת)(?=\s|$)|[א-ת]{2,}\s+\d{1,3}(?:[א-ת]|\s*,|\s+[א-ת]|$)/;
const RC_LEGAL=/בע["'״׳]?מ|\bltd\b|\binc\b|\(\d{4}\)/i;
const letters=t=>(String(t).match(/[א-תA-Za-z]/g)||[]).length;
// a shop's name from its line: without "welcome to", the branch, the legal suffix or the year
function shopName(l){
  return String(l).replace(/^\s*(?:ברוכים\s+הבאים\s+ל-?|welcome\s+to\s+)/i,"").replace(/\s+סניף(?=\s|$).*$/,"")
    .replace(/\s*(?:בע["'״׳]?מ|\bltd\b\.?|\binc\b\.?)\s*/gi," ").replace(/\s*\(?\d{4}\)?\s*$/,"")
    .replace(/^[^א-תA-Za-z0-9]+|[^א-תA-Za-z0-9"'׳״)]+$/g,"").replace(/\s+/g," ").trim().slice(0,40);
}
// a product's name from its line: without prices, barcodes, catalog numbers or quantities
function prodName(l){
  return String(l).replace(/-?\d[\d,]*[.,]\d{2}-?/g," ").replace(/\d{6,}/g," ").replace(/מק["'״׳]?ט\s*:?\s*[\w-]*/g," ")
    .replace(/(?:^|\s)(?:x|×|\*)\s*\d{1,3}(?=\s|$)|(?:^|\s)\d{1,3}\s*(?:x|×|\*)(?=\s|$)/gi," ").replace(/\d+(?:\.\d+)?\s*יח(?:['׳]|ידות)/g," ")
    .replace(/[₪]|ש["״]ח/g," ").replace(/[^א-תA-Za-z0-9"'׳״%+&()\-\/. ]/g," ").replace(/\s+/g," ").replace(/^[\s.\-\/]+|[\s.\-\/]+$/g,"").slice(0,60);
}
// accepts the lines from OCR.read, or plain text
function receiptFields(src,known=[]){
  const raw=Array.isArray(src)?src:String(src||"").split("\n").map(text=>({text,nums:null}));
  const L=raw.map(o=>({text:String(o.text||"").replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g,"").replace(/\s+/g," ").trim(),nums:o.nums,h:o.h||0})).filter(o=>o.text.length>1);
  const lines=L.map(o=>o.text);
  // the amounts on a line: from the numbers read word by word when there are any, otherwise from the text
  const numsOf=i=>{const o=L[i];if(!o)return [];if(o.nums&&o.nums.length){const n=rcNums(joinPieces(o.nums).join("  "));if(n.length)return n}return rcNums(o.text)};
  const r={total:0,date:"",merchant:"",product:""};
  if(!L.length)return r;
  // the total: the best-scored amount
  const all=[];L.forEach((o,i)=>numsOf(i).forEach(n=>{if(!n.neg)all.push({...n,i,l:o.text})}));
  const count={};all.forEach(a=>count[a.v]=(count[a.v]||0)+1);
  const max=Math.max(0,...all.map(a=>a.v));
  let best=null;
  for(const a of all){
    const l=a.l,prev=lines[a.i-1]||"";
    let s=0;
    if(RC_TOTAL.test(l))s+=/לתשלו|total/i.test(l)?6:5;
    else if(RC_TOTAL.test(prev)&&!numsOf(a.i-1).length)s+=4;   // the word on one line and the amount on the next
    if(RC_PAY.test(l))s+=2;
    if(RC_BAD.test(l)&&!/לתשלו/.test(l))s-=6;
    if(RC_VAT.test(l)&&!/כולל/.test(l))s-=4;
    s+=Math.min(2,count[a.v]-1);
    if(a.v===max)s+=1;
    if(a.i>=lines.length*.4)s+=1;
    if(!best||s>best.s||s===best.s&&a.v>best.v)best={...a,s};
  }
  if(best&&best.s>=2)r.total=best.v;
  // the date: the first real one, preferring a line that says it's the date
  const now=new Date();
  const dateIn=t=>{
    const m=t.match(/(?:^|[^\d])(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*(?:[\/.\-]\s*(20\d{2}|\d{2})|(20\d{2}))(?:(?!\d)|(?=\d{1,2}:\d{2}))/)||t.match(/(?:^|[^\d])(20\d{2})[\/.\-](\d{1,2})[\/.\-](\d{1,2})(?!\d)/);
    if(!m)return "";
    let d,mo,y;if(m[1].length===4){y=+m[1];mo=+m[2];d=+m[3]}else{d=+m[1];mo=+m[2];y=+(m[3]||m[4]);if(y<100)y+=2000}
    const dt=new Date(y,mo-1,d,12);
    if(dt.getMonth()!==mo-1||dt.getDate()!==d||dt-now>864e5||now-dt>730*864e5)return "";
    return iso(dt);
  };
  let firstDate="";
  for(const o of L){
    const d=dateIn((o.nums||[]).join(" "))||dateIn(o.text);if(!d)continue;
    if(/תאריך|date/i.test(o.text)){r.date=d;break}
    if(!firstDate)firstDate=d;
  }
  if(!r.date)r.date=firstDate;
  // the business: a name the user already knows, otherwise the first real line at the top
  // top to bottom: the first line with a name the user knows, otherwise the first line that looks like a name
  const top=lines.slice(0,8);
  const K=known.map(k=>{const n=norm(k);return {k,n,c:n.replace(/\s/g,"")}}).filter(o=>o.c.length>=2);
  let hit="";
  for(const l of top){
    const t=" "+norm(l)+" ",tc=t.replace(/\s/g,"");let len=0;
    for(const o of K){if(o.c.length<=len)continue;
      if(o.c.length<3?t.startsWith(" "+o.n+" "):o.c.length<4?t.includes(" "+o.n):nearIn(tc,o.c)){hit=o.k;len=o.c.length}}
    if(hit)break;
  }
  if(hit)r.merchant=/^[a-z][a-z0-9 &'.-]*$/.test(hit)?(hit.length<=3?hit.toUpperCase():hit.replace(/(^|\s)[a-z]/g,c=>c.toUpperCase())):hit;
  else{
    const hs=L.slice(0,12).map(o=>o.h).filter(Boolean).sort((a,b)=>a-b),mid=hs[hs.length>>1]||0;
    let best=null;
    top.forEach((l,i)=>{const t=shopName(l);if(!t||!nameLike(t)||RC_ADDR.test(l))return;
      const sc=(mid&&L[i].h?Math.max(-1,Math.min(2,(L[i].h/mid-1)*4)):0)-i*.3-(RC_LEGAL.test(l)?.8:0);
      if(!best||sc>best.sc)best={t,sc}});
    if(best)r.merchant=best.t;
  }
  // the part paid by card, when a voucher or cash paid the rest ("כרטיס אשראי 9550 185.00"): the card charge is
  // what the Apple Pay automation or the card's message recorded, so a receipt can be matched to it
  if(r.total){
    const RC_CARD=/אשראי|כרטיס|ויזה|visa|מאסטר|master|ישראכרט|אמריקן|דיינרס|apple\s*pay|אפל\s*פי/i;
    const paid=[];L.forEach((o,i)=>{if(RC_CARD.test(o.text)&&!RC_TOTAL.test(o.text))numsOf(i).forEach(n=>{if(!n.neg&&n.v<r.total-.005)paid.push(n.v)})});
    if(paid.length)r.paid=Math.max(...paid);
  }
  // a single product: the line whose price equals the total (used by the warranty vault)
  if(r.total){
    // items are listed above the total; below it come payment, change and tax
    const end=best&&best.s>=2?best.i:L.length;
    const item=j=>{const t=L[j].text;return j<end&&!RC_TOTAL.test(t)&&!RC_PAY.test(t)&&!RC_VAT.test(t)&&!RC_BAD.test(t)};
    let i=L.findIndex((o,j)=>item(j)&&numsOf(j).some(n=>Math.abs(n.v-r.total)<.01));
    if(i<0){let bv=0;
      L.forEach((o,j)=>{if(!item(j))return;const v=Math.max(0,...numsOf(j).filter(n=>!n.neg&&n.v<r.total).map(n=>n.v));if(v>bv){bv=v;i=j}});
      if(bv<r.total*.5)i=-1}
    if(i>=0){
      // the name may be on the line above its price ("1 x 1,290.00")
      let name=prodName(lines[i]);
      if(letters(name)<4&&i>0&&item(i-1)&&!numsOf(i-1).length&&!RC_NOISE.test(lines[i-1]))name=prodName(lines[i-1]);
      if(letters(name)>=4)r.product=name;
    }
  }
  return r;
}
// business names to look for: everything the user has recorded, plus the category keywords
function knownMerchants(){
  const s=new Set();
  (S.expenses||[]).forEach(e=>{if(e.merchant)s.add(e.merchant)});
  (S.items||[]).forEach(i=>{if(i.store)s.add(i.store)});
  (S.cats||[]).forEach(c=>String(c.kw||"").split(",").forEach(k=>{k=k.trim();if(k.length>=2)s.add(k)}));
  return [...s];
}
// reads a receipt photo; when the total or the date is missing, reads it again without evening the light
async function scanReceipt(blob,progress){
  const known=knownMerchants();
  const a=receiptFields(await OCR.read(blob,progress,true),known);
  if(a.total&&a.date)return a;
  const b=receiptFields(await OCR.read(blob,m=>progress&&progress({...m,again:true}),false),known);
  return {total:a.total||b.total,date:a.date||b.date,merchant:a.merchant||b.merchant,product:a.product||b.product,paid:a.total?a.paid:b.paid};
}
const ocrLabel=m=>m&&m.status==="recognizing text"?`${m.again?"קורא שוב, בדרך אחרת":"קורא את הקבלה"}… ${Math.round((m.progress||0)*100)}%`:"מכין את הסריקה (בפעם הראשונה זה לוקח קצת)…";

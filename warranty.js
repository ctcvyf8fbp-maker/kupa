"use strict";
/* ===== אחריות: כספת קניות, חשבוניות ותזכורות =====
   Loaded before the main script. Uses its globals (S, $, esc, save, render, openSheet, toast...) at call time. */

const WCATS=[["electric","מוצרי חשמל","🔌"],["kitchen","מטבח","☕"],["tech","אלקטרוניקה","📱"],["computer","מחשבים","💻"],["furniture","ריהוט ובית","🛋️"],["tools","כלי עבודה","🔧"],["sport","ספורט ופנאי","🚲"],["kids","ילדים","🧸"],["fashion","ביגוד ואופנה","👟"],["other","אחר","📦"]];
const ridOf=i=>i.receipt&&(i.receipt.rid||i.id);
const wcatOf=id=>WCATS.find(c=>c[0]===id)||WCATS[WCATS.length-1];
let wFilter="all", WF=null;

/* ---------- receipts in IndexedDB (stay on this device) ---------- */
const IDB={
  _db:null,urls:new Map(),kinds:new Map(),
  open(){if(this._db)return this._db;this._db=new Promise((ok,bad)=>{try{const r=indexedDB.open("kupa-files",1);r.onupgradeneeded=()=>r.result.createObjectStore("receipts");r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)}catch(e){bad(e)}});return this._db},
  async tx(mode,fn){const db=await this.open();return new Promise((ok,bad)=>{const t=db.transaction("receipts",mode);const st=t.objectStore("receipts");const r=fn(st);t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>bad(t.error)})},
  put(id,blob){this.urls.delete(id);this.kinds.delete(id);return this.tx("readwrite",s=>s.put(blob,id))},
  get(id){return this.tx("readonly",s=>s.get(id))},
  del(id){this.urls.delete(id);this.kinds.delete(id);return this.tx("readwrite",s=>s.delete(id)).catch(()=>{})},
  async keys(){try{return await this.tx("readonly",s=>s.getAllKeys())}catch{return[]}},
  async url(id){if(this.urls.has(id))return this.urls.get(id);try{let b=await this.get(id);if(!b&&typeof Sync!=="undefined"&&Sync.on)b=await Sync.fetchReceipt(id);if(!b)return null;const sb=await safeBlob(b);if(!sb)return null;const u=URL.createObjectURL(sb);this.urls.set(id,u);this.kinds.set(id,sb.type);return u}catch{return null}}
};
async function hydrateThumbs(root){
  for(const el of root.querySelectorAll("[data-rid]")){const u=await IDB.url(el.dataset.rid);if(u&&el.isConnected){if(el.tagName==="IMG")el.src=u;else el.innerHTML=`<img src="${u}" alt="">`}}
}
async function shrinkImg(file,max=1600){
  if(!file.type.startsWith("image/"))return file;
  try{const bmp=await createImageBitmap(file);const k=Math.min(1,max/Math.max(bmp.width,bmp.height));const c=document.createElement("canvas");c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(b=>r(b||file),"image/jpeg",.85))}catch{return file}
}
/* A receipt can only ever be an image or a PDF. The type is read from the file's first bytes,
   never from its name or from a stored label, so a file that is really a web page or an SVG
   with code inside is refused instead of being opened inside the app. */
async function sniffType(b){
  try{
    const h=new Uint8Array(await b.slice(0,1024).arrayBuffer());
    const s=String.fromCharCode(...h.subarray(0,16));
    if(h[0]===0xFF&&h[1]===0xD8&&h[2]===0xFF)return"image/jpeg";
    if(s.startsWith("\x89PNG"))return"image/png";
    if(s.startsWith("GIF8"))return"image/gif";
    if(s.startsWith("RIFF")&&s.slice(8,12)==="WEBP")return"image/webp";
    if(s.slice(4,8)==="ftyp"){const br=s.slice(8,12);if(/^(heic|heix|hevc|hevx|mif1|msf1)$/.test(br))return"image/heic";if(/^avi[fs]$/.test(br))return"image/avif"}
    if(String.fromCharCode(...h).includes("%PDF-"))return"application/pdf";
  }catch{}
  return null;
}
async function safeBlob(b){const t=await sniffType(b);return t?(b.type===t?b:new Blob([b],{type:t})):null}
async function prepReceipt(file){
  const t=await sniffType(file);if(!t)return null;
  if(t==="application/pdf")return file.type===t?file:new Blob([file],{type:t});
  return safeBlob(await shrinkImg(new Blob([file],{type:t})));
}
const AI_MEDIA=/^(image\/(jpeg|png|gif|webp)|application\/pdf)$/;
const blobToB64=b=>new Promise((ok,bad)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",")[1]);r.onerror=bad;r.readAsDataURL(b)});

/* ---------- Claude (optional, the user's own API key, kept on this device) ---------- */
const AI={
  SDK:"./vendor/anthropic-sdk.js", // @anthropic-ai/sdk 1.8.0, bundled into one file and served from this site
  MODEL:"claude-opus-5-5",
  key(){try{return localStorage.getItem("kupa-ai-key")||""}catch{return""}},
  has(){return !!this.key()},
  setKey(k){try{k?localStorage.setItem("kupa-ai-key",k):localStorage.removeItem("kupa-ai-key")}catch{}this._c=null},
  async client(){
    if(this._c)return this._c;
    if(!this.A){const m=await import(this.SDK);this.A=m.default||m.Anthropic}
    this._c=new this.A({apiKey:this.key(),dangerouslyAllowBrowser:true,maxRetries:1});
    return this._c;
  },
  base(effort,max){return{model:this.MODEL,max_tokens:max||4000,betas:["server-side-fallback-2026-07-01"],fallbacks:"default",output_config:{effort}}},
  async json(content,schema,effort="low"){
    const c=await this.client();
    const p=this.base(effort);p.output_config.format={type:"json_schema",schema};p.messages=[{role:"user",content}];
    const r=await c.beta.messages.create(p);
    if(r.stop_reason==="refusal")throw{code:"refusal"};
    if(r.stop_reason==="max_tokens")throw{code:"truncated"};
    const t=r.content.find(b=>b.type==="text");
    return JSON.parse(t?t.text:"{}");
  },
  async stream(prompt,onText,effort="low"){
    const c=await this.client();
    const p=this.base(effort,3000);p.messages=[{role:"user",content:prompt}];
    let text="";
    const s=c.beta.messages.stream(p).on("text",d=>{text+=d;onText(text)});
    const msg=await s.finalMessage();
    if(msg.stop_reason==="refusal")throw{code:"refusal"};
    return text;
  },
  async test(){const c=await this.client();await c.models.list({limit:1})},
  err(e){
    const A=this.A;
    if(e&&e.code==="refusal")return"קלוד לא יכול לענות על הבקשה הזו.";
    if(A&&e instanceof A.AuthenticationError)return"מפתח הגישה לקלוד לא תקין. בדקו אותו בהגדרות.";
    if(A&&e instanceof A.PermissionDeniedError)return"למפתח הזה אין הרשאה. בדקו אותו בהגדרות.";
    if(A&&e instanceof A.RateLimitError)return"יותר מדי בקשות כרגע. נסו שוב בעוד דקה.";
    if(A&&e instanceof A.BadRequestError&&/credit|billing/i.test(e.message||""))return"נגמרה היתרה בחשבון של קלוד. אפשר להטעין באתר console.anthropic.com.";
    if(A&&e instanceof A.APIConnectionError)return"אין חיבור לקלוד. בדקו את האינטרנט.";
    if(!A)return"לא הצלחנו לטעון את החיבור לקלוד. בדקו את האינטרנט.";
    return"קלוד לא זמין כרגע. נסו שוב.";
  }
};

/* ---------- warranty math ---------- */
function wAddMonths(d,n){const t=new Date(d.getFullYear(),d.getMonth()+n,1);t.setDate(Math.min(d.getDate(),new Date(t.getFullYear(),t.getMonth()+1,0).getDate()));return t}
const wFmtD=d=>d?`${d.getDate()} ב${MONTHS[d.getMonth()]} ${d.getFullYear()}`:"";
function wStatus(it){
  const bought=it.date?parseD(it.date):null;const now=new Date();now.setHours(12,0,0,0);
  const o={bought,end:null,left:null,pct:0,key:"none",label:"בלי אחריות",retLeft:null};
  if(!bought||isNaN(bought))return o;
  const rd=+it.returnDays||0;if(rd){const rl=rd-Math.round((now-bought)/864e5);if(rl>=0)o.retLeft=rl}
  const m=+it.warrantyMonths||0;if(!m)return o;
  o.end=wAddMonths(bought,m);o.left=Math.round((o.end-now)/864e5);
  const total=Math.max(1,Math.round((o.end-bought)/864e5));o.pct=Math.min(1,Math.max(0,1-o.left/total));
  if(o.left<0){o.key="gone";o.label="האחריות הסתיימה"}
  else if(o.left<=45){o.key="soon";o.label=o.left===0?"נגמרת היום":`עוד ${o.left} ימים`}
  else{o.key="ok";const mo=Math.floor(o.left/30.4),y=Math.floor(mo/12);o.label=y?`עוד ${y===1?"שנה":y+" שנים"}${mo%12?` ו-${mo%12} ח׳`:""}`:`עוד ${mo} חודשים`}
  return o;
}
const wBar=k=>k==="gone"?"var(--bad)":k==="soon"?"var(--warn)":"var(--good)";
function wAlerts(){
  const out=[];
  (S.items||[]).filter(i=>!i.archived).forEach(i=>{const s=wStatus(i);
    if(s.retLeft!==null&&s.retLeft<=14)out.push({i,ret:true,d:s.retLeft,t:`אפשר עוד להחזיר: ${i.name}`,sub:s.retLeft===0?"היום הוא היום האחרון לביטול העסקה":`נשארו ${s.retLeft} ימים לביטול העסקה`});
    if(s.key==="soon")out.push({i,ret:false,d:s.left,t:`האחריות על ${i.name} נגמרת בקרוב`,sub:`${s.label}, ב-${wFmtD(s.end)}. זה הזמן לבדוק שהכול עובד`})});
  return out.sort((a,b)=>a.d-b.d);
}
function wAlertsHTML(limit){
  return wAlerts().slice(0,limit).map(a=>`<button class="walert ${a.ret?"ret":""}" data-witem="${esc(a.i.id)}"><span class="wai">${a.ret?'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>':'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>'}</span><div><b>${esc(a.t)}</b><small>${esc(a.sub)}</small></div></button>`).join("");
}

/* ---------- views ---------- */
function wThumb(i){
  if(i.receipt&&i.receipt.local)return i.receipt.type&&i.receipt.type.includes("pdf")?`<div class="wthumb"><span class="wpdf">PDF</span></div>`:`<div class="wthumb" data-rid="${esc(ridOf(i))}">${esc(wcatOf(i.category)[2])}</div>`;
  return `<div class="wthumb">${esc(wcatOf(i.category)[2])}</div>`;
}
function wCard(i){
  const s=wStatus(i);const meta=[i.store,s.bought?wFmtD(s.bought):"",i.price?fmt(i.price)+" ₪":""].filter(Boolean).join(" · ");
  return `<button class="witem" data-witem="${esc(i.id)}">${wThumb(i)}<div class="wbody"><div class="wt"><h3>${esc(i.name||"מוצר בלי שם")}</h3><span class="wst wst-${s.key}">${esc(s.label)}</span></div><div class="wmeta">${esc(meta)}</div>
   ${s.end?`<div class="wbar"><i style="width:${s.pct*100}%;background:${wBar(s.key)}"></i></div><div class="wcap"><span>${esc(i.warrantyMonths)} חודשי אחריות</span><span>עד ${esc(wFmtD(s.end))}</span></div>`:""}</div></button>`;
}
function warrantyView(){
  const items=S.items||[];const live=items.filter(i=>!i.archived);
  const st=live.map(i=>[i,wStatus(i)]);
  const active=st.filter(([,s])=>s.key==="ok"||s.key==="soon");
  const counts={all:live.length,soon:st.filter(([,s])=>s.key==="soon").length,ok:st.filter(([,s])=>s.key==="ok").length,gone:st.filter(([,s])=>s.key==="gone"||s.key==="none").length,arch:items.length-live.length};
  let shown=wFilter==="arch"?items.filter(i=>i.archived).map(i=>[i,wStatus(i)]):st.filter(([,s])=>wFilter==="all"||(wFilter==="gone"?(s.key==="gone"||s.key==="none"):s.key===wFilter));
  const rank=s=>s.key==="soon"?0:s.key==="ok"?1:2;
  shown.sort((a,b)=>rank(a[1])-rank(b[1])||(a[1].left??1e9)-(b[1].left??1e9)||String(b[0].date).localeCompare(String(a[0].date)));
  const hero=`<section class="hero whero"><div class="eyebrow">איפה האחריות שלי?</div><h2 class="wtitle">מה קניתי?</h2>
    <form class="wask" id="wAsk" autocomplete="off"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg><input id="wAskIn" placeholder="${AI.has()?"שאלו: מתי קניתי את מכונת הקפה?":"חיפוש: מכונת כביסה, מקרר, טלוויזיה…"}" aria-label="חיפוש בקניות" enterkeyhint="search"><button type="submit">${AI.has()?"שאלה":"חיפוש"}</button></form>
    <div class="hero-stats"><div><small>מוצרים</small><b class="num">${live.length}</b></div><div><small>באחריות עכשיו</small><b class="num">${active.length}</b></div><div><small>שווי מוגן</small><b class="num">${fmt(active.reduce((a,[i])=>a+(+i.price||0),0))} ₪</b></div></div></section>`;
  const add=`<div class="quick"><button class="pay" data-wact="scan"><div class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg></div><span>צילום חשבונית<small>${AI.has()?"קלוד ימלא את הפרטים":"הפרטים ימולאו מהצילום"}</small></span></button>
    <button class="cash" data-wact="manual"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>ידנית</button></div>`;
  const ans=`<section class="card wanswer" id="wAnswer" hidden aria-live="polite"><div class="card-h"><h2>${AI.has()?"התשובה של קלוד":"תוצאות"}</h2><button class="x" id="wAnsX" aria-label="סגירה"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><p id="wAnsText"></p><div class="wlist" id="wAnsItems"></div></section>`;
  const alerts=wAlertsHTML(5);
  const fl=[["all","הכול"],["soon","נגמרת בקרוב"],["ok","באחריות"],["gone","בלי אחריות"],["arch","ארכיון"]];
  const filters=items.length?`<div class="filters">${fl.filter(([k])=>k==="all"||counts[k]).map(([k,l])=>`<button class="fchip" data-wf="${k}" aria-pressed="${wFilter===k}">${l} <span class="num" style="opacity:.6">${counts[k]}</span></button>`).join("")}</div>`:"";
  const list=items.length?`<div class="wlist">${shown.map(([i])=>wCard(i)).join("")}</div>`:`<section class="card">${emptyHTML("הכספת עוד ריקה","מצלמים חשבונית של מוצר שקניתם, ומקבלים כאן תזכורת לפני שהאחריות או זמן ההחזרה נגמרים.")}</section>`;
  const aiNote=AI.has()?"":`<button class="insight" data-wact="aikey" style="width:100%;text-align:start"><div class="ii"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg></div><div><b>רוצים קריאה מדויקת יותר?</b> אפשר לחבר את קלוד בהגדרות, עם מפתח גישה אישי. הוא קורא גם חשבוניות קשות ו-PDF, ועונה על שאלות.</div></button>`;
  return hero+ans+add+alerts+aiNote+filters+list;
}
function bindWarranty(v){
  v.querySelectorAll("[data-witem]").forEach(b=>b.onclick=()=>openItem(b.dataset.witem));
  v.querySelectorAll("[data-wf]").forEach(b=>b.onclick=()=>{wFilter=b.dataset.wf;render()});
  v.querySelectorAll("[data-wact]").forEach(b=>b.onclick=()=>{const a=b.dataset.wact;if(a==="scan")openScan();else if(a==="manual")openItemForm({},null);else if(a==="aikey")openAiKey()});
  const f=$("wAsk");if(f)f.onsubmit=e=>{e.preventDefault();askVault($("wAskIn").value.trim())};
  const x=$("wAnsX");if(x)x.onclick=()=>{$("wAnswer").hidden=true};
  hydrateThumbs(v);
}

/* ---------- add / scan ---------- */
function openScan(){
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">קנייה חדשה</h3>${xBtn}</div>
   <div class="wdrop" id="wDrop"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z"/><path d="M8.5 8h7M8.5 12h7"/></svg>
    <div>${AI.has()?"מצלמים את החשבונית, וקלוד ימלא את הפרטים.":"מצלמים את החשבונית, והטלפון ימלא מה שהוא מצליח לקרוא. כדאי לצלם מקרוב, באור טוב וישר מלמעלה."}</div>
    <div class="btn-row" style="justify-content:center"><button class="btn primary" id="wCam">צילום</button><button class="btn" id="wFile">בחירת קובץ</button></div></div>
   <input type="file" id="wCamIn" accept="image/*" capture="environment" hidden><input type="file" id="wFileIn" accept="image/*,application/pdf" hidden>`);
  const pick=e=>{const f=e.target.files[0];e.target.value="";if(f)handleReceipt(f)};
  $("wCamIn").onchange=pick;$("wFileIn").onchange=pick;
  $("wCam").onclick=()=>$("wCamIn").click();$("wFile").onclick=()=>$("wFileIn").click();
  const d=$("wDrop");d.ondragover=e=>{e.preventDefault();d.classList.add("over")};d.ondragleave=()=>d.classList.remove("over");d.ondrop=e=>{e.preventDefault();d.classList.remove("over");const f=e.dataTransfer.files[0];if(f)handleReceipt(f)};
}
async function handleReceipt(file){
  if(file.size>15e6&&!/^image\//.test(file.type)){toast("הקובץ גדול מדי (עד 15MB)");return}
  const blob=await prepReceipt(file);
  if(!blob){toast("אפשר להעלות רק תמונה (JPG או PNG) או PDF");return}
  const rec={blob,type:blob.type,name:file.name||"חשבונית",preview:blob.type.startsWith("image/")?URL.createObjectURL(blob):null};
  openItemForm({},rec);
  if(!AI.has())return readInPhone(blob,rec);
  if(!AI_MEDIA.test(blob.type)){wReading("את סוג התמונה הזה קלוד לא יכול לקרוא. ממלאים את הפרטים ידנית",false);return}
  wReading("קלוד קורא את החשבונית",true);
  try{
    const b64=await blobToB64(blob);
    const isPdf=rec.type==="application/pdf";
    const src={type:"base64",media_type:rec.type,data:b64};
    const content=[isPdf?{type:"document",source:src}:{type:"image",source:src},{type:"text",text:`This is a purchase receipt or invoice, usually Israeli (Hebrew, ILS). Extract the main product that was bought.
- name: short Hebrew product name as a person would say it, with brand (e.g. "מכונת קפה נספרסו ורטואו").
- date: purchase date as YYYY-MM-DD (Israeli receipts write DD/MM/YY), or "" if not visible.
- price: total paid for the main product in ILS, 0 if unknown.
- warrantyMonths: the warranty printed on the receipt; if none is printed, a typical Israeli warranty for this kind of product (most electronics and appliances 12, some 24 or 36, clothing 0), and set warrantyPrinted to false.
- Use "" for anything not visible. Set isReceipt to false if this is not a receipt.`}];
    const schema={type:"object",additionalProperties:false,required:["isReceipt","name","brand","model","store","date","price","warrantyMonths","warrantyPrinted","category","serial","notes"],properties:{
      isReceipt:{type:"boolean"},name:{type:"string"},brand:{type:"string"},model:{type:"string"},store:{type:"string"},date:{type:"string"},price:{type:"number"},
      warrantyMonths:{type:"integer"},warrantyPrinted:{type:"boolean"},category:{type:"string",enum:WCATS.map(c=>c[0])},serial:{type:"string"},notes:{type:"string",description:"one short Hebrew sentence with anything important, e.g. extended warranty or importer name, or empty"}}};
    const r=await AI.json(content,schema,"low");
    if(!WF||WF.rec!==rec)return;
    if(!r.isReceipt){wReading("לא זיהינו חשבונית בתמונה. אפשר למלא ידנית",false);return}
    wFill(r);
    wReading(r.warrantyPrinted?"הפרטים זוהו מהחשבונית. כדאי לעבור עליהם":"הפרטים זוהו. משך האחריות הוא הערכה, כי הוא לא כתוב בחשבונית",false);
  }catch(e){if(WF&&WF.rec===rec)wReading(AI.err(e)+" אפשר למלא ידנית.",false)}
}
// without a Claude key: the photo is read inside the phone (scan.js) and never leaves it
async function readInPhone(blob,rec){
  const mine=()=>WF&&WF.rec===rec;
  if(!/^image\//.test(blob.type)){wReading("את הפרטים של קובץ PDF ממלאים ידנית. צילום של החשבונית נקרא לבד",false);return}
  wReading(ocrLabel(null),true);
  try{
    const f=await scanReceipt(blob,m=>{if(mine())wReading(ocrLabel(m),true)});
    if(!mine())return;
    if(!f.total&&!f.merchant&&!f.date){wReading("לא הצלחנו לקרוא את החשבונית. אפשר למלא ידנית",false);return}
    wFill({name:f.product,store:f.merchant,date:f.date,price:f.total});
    wReading("מה שהצלחנו לקרוא כבר מולא. כדאי לבדוק ולהשלים את השאר",false);
  }catch(e){if(mine())wReading("לא הצלחנו לקרוא את החשבונית. אפשר למלא ידנית",false)}
}
function wReading(t,busy){const r=$("wReading");if(r)r.innerHTML=(busy?'<span class="wspin"></span>':"")+`<span>${esc(t)}</span>`}
function wFill(r){
  const set=(id,v)=>{const el=$(id);if(!el||v===undefined||v===null||v===""||v===0)return;if(el.value&&id!=="wWarr")return;el.value=v;el.classList.add("ai-filled")};
  set("wName",r.name);set("wBrand",r.brand);set("wModel",r.model);set("wStore",r.store);set("wSerial",r.serial);set("wNotes",r.notes);
  if(r.date&&!isNaN(parseD(r.date))){$("wDate").value=r.date;$("wDate").classList.add("ai-filled")}
  if(r.price>0){$("wPrice").value=Math.round(r.price*100)/100;$("wPrice").classList.add("ai-filled")}
  if(Number.isInteger(r.warrantyMonths)){$("wWarr").value=r.warrantyMonths;$("wWarr").classList.add("ai-filled");wPresets()}
  if(WCATS.some(c=>c[0]===r.category))$("wCat").value=r.category;
  wExpenseHint();
}
function openItemForm(it,rec){
  const edit=!!it.id;WF={rec:rec||null,it};
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${edit?"עריכת פרטים":"פרטי הקנייה"}</h3>${xBtn}</div>
   ${rec?`<div class="wprev">${rec.preview?`<img src="${esc(rec.preview)}" alt="">`:'<span class="wpdf">PDF</span>'}<div><b>${esc(rec.name)}</b><div class="wreading" id="wReading"></div></div></div>`:""}
   <div class="wform">
    <div class="wf full"><label for="wName">מה קניתם?</label><input id="wName" maxlength="80" placeholder="למשל: מקרר סמסונג 4 דלתות"></div>
    <div class="wf"><label for="wStore">איפה?</label><input id="wStore" maxlength="40" placeholder="שם החנות" list="merList2"></div>
    <div class="wf"><label for="wDate">מתי?</label><input id="wDate" type="date"></div>
    <div class="wf"><label for="wPrice">מחיר (₪)</label><input id="wPrice" inputmode="decimal" placeholder="0"></div>
    <div class="wf"><label for="wCat">סוג</label><select id="wCat">${WCATS.map(c=>`<option value="${c[0]}">${c[2]} ${c[1]}</option>`).join("")}</select></div>
    <div class="wf full"><label for="wWarr">אחריות (בחודשים)</label><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input id="wWarr" inputmode="numeric" style="width:80px;flex:none" placeholder="12"><div class="wpresets" id="wPresets"></div></div></div>
    <div class="wf"><label for="wRet">ימים להחזרה</label><input id="wRet" inputmode="numeric" placeholder="14"></div>
    <div class="wf"><label for="wBrand">מותג</label><input id="wBrand" maxlength="40"></div>
    <div class="wf"><label for="wModel">דגם / מק״ט</label><input id="wModel" maxlength="60" dir="ltr"></div>
    <div class="wf"><label for="wSerial">מספר סידורי</label><input id="wSerial" maxlength="60" dir="ltr"></div>
    <div class="wf full"><label for="wNotes">הערות</label><textarea id="wNotes" maxlength="400" placeholder="למשל: קניתי הרחבת אחריות ל-3 שנים"></textarea></div>
    ${edit?"":`<label class="wcheck full" id="wExpRow"><input type="checkbox" id="wExp"><span>לרשום את הקנייה גם כהוצאה</span></label>`}
   </div>
   <datalist id="merList2">${[...new Set(S.expenses.map(x=>x.merchant).filter(Boolean))].slice(-150).map(m=>`<option value="${esc(m)}">`).join("")}</datalist>
   <button class="save" id="wSave">${edit?"שמירת השינויים":"שמירה בכספת"}</button>`);
  const v=(id,x)=>{if(x!==undefined&&x!==null)$(id).value=x};
  v("wName",it.name);v("wStore",it.store);v("wDate",it.date||today());v("wPrice",it.price||"");v("wCat",it.category||"electric");v("wWarr",it.warrantyMonths??(edit?"":12));v("wRet",it.returnDays??14);v("wBrand",it.brand);v("wModel",it.model);v("wSerial",it.serial);v("wNotes",it.notes);
  wPresets();$("wWarr").oninput=wPresets;
  if(!edit){$("wDate").onchange=wExpenseHint;$("wPrice").oninput=wExpenseHint;wExpenseHint()}
  $("wSave").onclick=()=>saveItem(it);
  if(!rec)setTimeout(()=>$("wName").focus(),300);
}
function wExpenseHint(){
  const c=$("wExp");if(!c||c.dataset.touched)return;
  const d=parseD($("wDate").value||today());const recent=!isNaN(d)&&(Date.now()-d)/864e5<=10;
  const linked=WF&&WF.it&&WF.it.expenseId;
  c.checked=recent&&!linked&&(parseFloat($("wPrice").value)||0)>0;
  c.onchange=()=>{c.dataset.touched="1"};
}
function wPresets(){
  const cur=$("wWarr").value===""?null:+$("wWarr").value;
  $("wPresets").innerHTML=[[0,"בלי"],[12,"שנה"],[24,"שנתיים"],[36,"3 שנים"],[60,"5 שנים"]].map(([m,l])=>`<button type="button" data-m="${m}" aria-pressed="${cur===m}">${l}</button>`).join("");
  $("wPresets").querySelectorAll("button").forEach(b=>b.onclick=()=>{$("wWarr").value=b.dataset.m;wPresets()});
}
async function saveItem(it){
  const name=$("wName").value.trim();if(!name){$("wName").focus();toast("צריך לכתוב מה קניתם");return}
  const data={name,store:$("wStore").value.trim(),date:$("wDate").value||today(),price:parseFloat(String($("wPrice").value).replace(/[^\d.]/g,""))||0,category:$("wCat").value,
    warrantyMonths:parseInt($("wWarr").value,10)||0,returnDays:$("wRet").value===""?0:parseInt($("wRet").value,10)||0,brand:$("wBrand").value.trim(),model:$("wModel").value.trim(),serial:$("wSerial").value.trim(),notes:$("wNotes").value.trim()};
  S.items=S.items||[];
  const addExp=$("wExp")&&$("wExp").checked&&data.price>0;
  let item;
  if(it.id){item=S.items.find(x=>x.id===it.id);Object.assign(item,data)}
  else{item={id:"w"+uid(),...data,archived:false,ts:Date.now()};if(it.expenseId)item.expenseId=it.expenseId;S.items.push(item)}
  if(WF&&WF.rec){try{await IDB.put(item.id,WF.rec.blob);item.receipt={local:true,rid:item.id,type:WF.rec.type}}catch{toast("לא הצלחנו לשמור את תמונת החשבונית במכשיר")}}
  else if(!it.id&&it.receipt)item.receipt=it.receipt;
  if(addExp){
    const cat=autoCat(data.store)||(["electric","kitchen","tech","computer","fashion","sport"].includes(data.category)?"shop":data.category==="furniture"||data.category==="tools"?"home":data.category==="kids"?"kids":"other");
    const e={id:uid(),amount:data.price,cat:S.cats.find(c=>c.id===cat)?cat:"other",merchant:data.store||name,note:name,date:data.date,method:"credit",receipt:item.receipt,ts:Date.now()};
    S.expenses.push(e);item.expenseId=e.id;
  }
  save();closeSheet();wFilter="all";tab="warranty";render();
  toast(it.id?"הפרטים עודכנו":addExp?`${name} נשמר בכספת ונרשם כהוצאה`:`${name} נשמר בכספת`);
}

/* ---------- item detail ---------- */
function openItem(id){
  const i=(S.items||[]).find(x=>x.id===id);if(!i)return;
  const s=wStatus(i);const c=wcatOf(i.category);
  const rows=[["חנות",i.store],["תאריך קנייה",wFmtD(s.bought)],["מחיר",i.price?fmt2(i.price)+" ₪":""],["סוג",c[2]+" "+c[1]],["מותג",i.brand],["דגם / מק״ט",i.model],["מספר סידורי",i.serial],["הערות",i.notes]].filter(r=>r[1]);
  const img=i.receipt&&i.receipt.local&&!String(i.receipt.type).includes("pdf");
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${esc(i.name)}</h3>${xBtn}</div>
   ${img?`<img class="wdetail-img" data-rid="${esc(ridOf(i))}" alt="החשבונית">`:""}
   <div class="wticket"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="wst wst-${s.key}">${esc(s.label)}</span>${s.retLeft!==null?`<span class="wst wst-ret">${s.retLeft===0?"היום אחרון להחזרה":`עוד ${s.retLeft} ימים להחזרה`}</span>`:""}</div>
    <div class="wbig">${s.end?(s.left>=0?`האחריות בתוקף עד ${esc(wFmtD(s.end))}`:`האחריות הסתיימה ב-${esc(wFmtD(s.end))}`):"לא נרשמה אחריות למוצר הזה"}</div>
    ${s.end?`<div class="wbar" style="margin-top:12px"><i style="width:${s.pct*100}%;background:${wBar(s.key)}"></i></div>`:""}</div>
   <dl class="wkv">${rows.map(r=>`<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join("")}</dl>
   ${i.receipt&&i.receipt.local?`<button class="btn block" id="wOpenRec" style="margin-top:10px">פתיחת החשבונית${String(i.receipt.type).includes("pdf")?" (PDF)":""}</button>`:i.receipt?'<p class="howto" style="margin:10px 0 0">החשבונית שמורה במכשיר של מי שהוסיף את המוצר.</p>':`<button class="btn block" id="wAddRec" style="margin-top:10px">צירוף תמונה של החשבונית</button><input type="file" id="wRecIn" accept="image/*,application/pdf" hidden>`}
   <div id="wTips"></div>
   <div class="btn-row" style="margin-top:12px">${AI.has()?`<button class="btn primary" id="wHelp">${s.key==="gone"?"מה אפשר לעשות עכשיו?":"איך מממשים את האחריות?"}</button>`:""}<button class="btn" id="wEdit">עריכה</button>${s.end&&s.left>=0?'<button class="btn" id="wCal">תזכורת ביומן</button>':""}</div>
   <div class="btn-row" style="margin-top:8px"><button class="btn" id="wArch">${i.archived?"החזרה מהארכיון":"העברה לארכיון"}</button><button class="btn danger" id="wDel">מחיקה</button></div>`);
  hydrateThumbs($("sheet"));
  $("wEdit").onclick=()=>openItemForm(i,null);
  if($("wCal"))$("wCal").onclick=()=>exportCalendar([i]);
  $("wArch").onclick=()=>{i.archived=!i.archived;save();closeSheet();render();toast(i.archived?"הועבר לארכיון":"חזר לרשימה")};
  $("wDel").onclick=()=>{const b=$("wDel");if(!b.dataset.sure){b.dataset.sure="1";b.textContent="ללחוץ שוב למחיקה";return}
    S.items=S.items.filter(x=>x.id!==i.id);if(!S.expenses.some(e=>e.receipt&&e.receipt.rid===ridOf(i)))IDB.del(ridOf(i));save();closeSheet();render();toast("המוצר נמחק מהכספת")};
  if($("wOpenRec"))$("wOpenRec").onclick=async()=>{const u=await IDB.url(ridOf(i));if(!u){toast("החשבונית לא נמצאה במכשיר");return}const a=document.createElement("a");a.href=u;a.target="_blank";a.rel="noopener";document.body.append(a);a.click();a.remove()};
  if($("wAddRec")){$("wAddRec").onclick=()=>$("wRecIn").click();$("wRecIn").onchange=async e=>{const f=e.target.files[0];if(!f)return;const b=await shrinkImg(f);try{await IDB.put(i.id,b);i.receipt={local:true,rid:i.id,type:b.type||f.type};save();toast("החשבונית נשמרה");openItem(i.id)}catch{toast("השמירה נכשלה")}}}
  if($("wHelp"))$("wHelp").onclick=()=>wHelp(i,s);
}
async function wHelp(i,s){
  const box=$("wTips");box.innerHTML='<div class="wtips">קלוד חושב…</div>';
  const facts={product:i.name,brand:i.brand,model:i.model,store:i.store,purchased:i.date,priceILS:i.price,warrantyMonths:i.warrantyMonths,warrantyEnds:s.end?iso(s.end):null,daysLeft:s.left,returnDaysLeft:s.retLeft,notes:i.notes,today:today()};
  const prompt=`The user lives in Israel and owns this product: ${JSON.stringify(facts)}.
${s.key==="gone"?"The warranty has ended. Give practical options: repair labs, whether Israeli consumer law (חוק הגנת הצרכן, תקנות אחריות ושירות לאחר מכירה) may still help, extended warranty, or what to check before buying a replacement.":"Explain concretely how to claim the warranty: who to contact (usually the official importer, יבואן רשמי, not the store), what to bring (receipt, serial number), and relevant Israeli consumer rights such as the 14-day cancellation right where it applies."}
Answer in Hebrew, plain text, at most 6 short lines, no markdown. If you are not sure who the importer is, say how to find out instead of guessing.`;
  try{await AI.stream(prompt,t=>{const el=box.querySelector(".wtips");if(el)el.textContent=t},"low")}
  catch(e){box.innerHTML=`<div class="wtips">${esc(AI.err(e))}</div>`}
}

/* ---------- ask / search ---------- */
async function askVault(q){
  if(!q)return;
  const box=$("wAnswer"),txt=$("wAnsText"),its=$("wAnsItems");box.hidden=false;its.innerHTML="";
  const items=S.items||[];
  const words=q.replace(/[?!.,]/g," ").split(/\s+/).filter(w=>w.length>1&&!["מתי","קניתי","את","של","איפה","האם","יש","לי","כמה","עוד","על","מה"].includes(w));
  // products that match every word come first; if none does, any word will do
  const hay=i=>[i.name,i.brand,i.model,i.store,i.notes].join(" ").toLowerCase();
  const has=(i,w)=>hay(i).includes(w.toLowerCase().replace(/^ה(?=.{3})/,""));
  const allWords=words.length?items.filter(i=>words.every(w=>has(i,w))):[];
  const local=allWords.length?allWords:items.filter(i=>words.some(w=>has(i,w)));
  const showLocal=msg=>{txt.textContent=msg;its.innerHTML=local.map(wCard).join("");bindWarrantyList(its)};
  if(!AI.has())return showLocal(local.length?(local.length===1?"נמצא מוצר אחד:":`נמצאו ${local.length} מוצרים:`):"לא נמצא מוצר מתאים. נסו מילה אחרת.");
  if(!items.length){txt.textContent="הכספת עוד ריקה. אחרי שתוסיפו קניות אפשר לשאול עליהן כל שאלה.";return}
  txt.textContent="קלוד מחפש בכספת…";
  const data=items.slice(0,400).map(i=>{const s=wStatus(i);return{id:i.id,name:i.name,brand:i.brand,model:i.model,store:i.store,date:i.date,price:i.price,warrantyEnds:s.end?iso(s.end):null,archived:!!i.archived,notes:i.notes}});
  try{
    const r=await AI.json(`Today is ${today()}. These are the user's purchases: ${JSON.stringify(data)}
The user asks in Hebrew: ${JSON.stringify(q)}
Answer only from this data, in short friendly Hebrew (1-3 sentences, dates written like "3 במרץ 2025"). In ids, list the relevant purchases, most relevant first, at most 5, or none.`,
      {type:"object",additionalProperties:false,required:["answer","ids"],properties:{answer:{type:"string"},ids:{type:"array",items:{type:"string"}}}},"low");
    txt.textContent=String(r.answer||"");
    its.innerHTML=(r.ids||[]).map(id=>items.find(i=>i.id===id)).filter(Boolean).map(wCard).join("");bindWarrantyList(its);
  }catch(e){showLocal(AI.err(e)+(local.length?" אלה המוצרים שמתאימים למילים בשאלה:":""))}
}
function bindWarrantyList(el){el.querySelectorAll("[data-witem]").forEach(b=>b.onclick=()=>openItem(b.dataset.witem));hydrateThumbs(el)}

/* ---------- settings: Claude key ---------- */
function aiCard(){
  return `<section class="card"><div class="card-h"><h2>חיבור לקלוד (לא חובה)</h2><span style="display:flex;align-items:center;gap:6px"><i style="width:8px;height:8px;border-radius:50%;background:${AI.has()?"var(--good)":"var(--line)"}"></i>${AI.has()?"מחובר":"לא מחובר"}</span></div><div class="howto">
   <div>סריקת קבלות עובדת גם בלי זה: הטלפון קורא את הצילום בעצמו, והתמונה לא יוצאת ממנו. עם חיבור לקלוד הקריאה מדויקת יותר (גם צילומים קשים ו-PDF), והכספת עונה על שאלות כמו "מתי קניתי את המקרר?" ומסבירה איך מממשים אחריות.</div>
   <button class="btn ${AI.has()?"":"primary"}" data-wact2="aikey">${AI.has()?"החלפה או ניתוק של המפתח":"חיבור עם מפתח גישה"}</button></div></section>`;
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-wact2]");if(b&&b.dataset.wact2==="aikey")openAiKey()});
function openAiKey(){
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">חיבור לקלוד</h3>${xBtn}</div>
   <div class="howto"><ol><li>נכנסים לאתר של אנתרופיק, החברה שמפעילה את קלוד: <b dir="ltr">console.anthropic.com</b>, ונרשמים.</li><li>מטעינים יתרה קטנה בעמוד החיובים (באתר הוא נקרא <b dir="ltr">Billing</b>). קריאת חשבונית עולה בערך כמה אגורות.</li><li>בעמוד המפתחות (<b dir="ltr">API Keys</b>) יוצרים מפתח, מעתיקים ומדביקים כאן.</li></ol>
   <div>המפתח נשמר רק במכשיר הזה ונשלח רק לאנתרופיק. הוא לא נכנס לבית המשותף ולא לגיבוי. מומלץ להגדיר בחשבון תקרת הוצאה חודשית.</div></div>
   <label class="field"><input id="aiKeyIn" type="password" placeholder="sk-ant-..." autocomplete="off" dir="ltr" style="text-align:left"></label>
   <button class="save" id="aiSave">בדיקה ושמירה</button>${AI.has()?'<div class="del-row"><button class="btn danger" id="aiDel">ניתוק המפתח</button></div>':""}`);
  $("aiSave").onclick=async()=>{
    const k=$("aiKeyIn").value.trim();if(!/^sk-ant-/.test(k)){toast("המפתח צריך להתחיל ב-sk-ant-");return}
    const b=$("aiSave");b.disabled=true;b.textContent="בודק את המפתח…";
    const old=AI.key();AI.setKey(k);
    try{await AI.test();closeSheet();render();toast("קלוד מחובר")}
    catch(e){AI.setKey(old);b.disabled=false;b.textContent="בדיקה ושמירה";toast(AI.err(e))}
  };
  if($("aiDel"))$("aiDel").onclick=()=>{AI.setKey("");closeSheet();render();toast("המפתח נותק")};
}

/* ---------- after saving a big purchase in the expense sheet ---------- */
function offerWarranty(e){
  if(!e||e.amount<250||e.method==="cash")return false;
  if(!["shop","home","other","kids"].includes(e.cat))return false;
  toast(`נרשמו ${fmt2(e.amount)} ₪. לשמור גם באחריות?`,"לשמור",()=>{openItemForm({name:"",store:e.merchant,date:e.date,price:e.amount,expenseId:e.id,receipt:e.receipt},null);WF.it.expenseId=e.id;const r=$("wExpRow");if(r)r.remove()});
  return true;
}

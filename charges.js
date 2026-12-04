"use strict";
/* ================= charge messages from card companies =================
   After every purchase the card company or the bank sends a text message or an app notification.
   This file reads those messages and turns them into expenses: amount, business, date and card.
   Everything is read on the phone. Message texts are never sent anywhere. */

const HEB="\\u0590-\\u05FF";
// [id, Hebrew name, how the company signs its messages]
const ISSUERS=[
  ["isracard","ישראכרט",/ישראכרט|isracard/i],
  ["amex","אמריקן אקספרס",/אמריקן\s*אקספרס|american\s*express|\bamex\b/i],
  ["diners","דיינרס",/דיינרס|diners/i],
  ["cal","כאל",new RegExp(`(?:^|[^${HEB}])כאל(?![${HEB}])|\\bcal\\b|cal-online`,"i")],
  ["max","מקס",new RegExp(`(?:^|[^${HEB}])מקס(?![${HEB}])(?!\\s*סטוק)|\\bmax\\b(?!\\s*stock)|לאומי\\s*קארד|leumi\\s*card`,"i")],
  ["poalim","בנק הפועלים",/הפועלים|poalim/i],
  ["leumi","בנק לאומי",new RegExp(`(?:^|[^${HEB}])לאומי(?![${HEB}])(?!\\s*קארד)|\\bleumi\\b(?!\\s*card)`,"i")],
  ["discount","בנק דיסקונט",/דיסקונט|discount\s*bank/i],
  ["mizrahi","מזרחי טפחות",/מזרחי[\s-]*טפחות|בנק\s*מזרחי|mizrahi/i],
  ["fibi","הבינלאומי",/הבינלאומי|fibi/i],
  ["pepper","פפר",new RegExp(`(?:^|[^${HEB}])פפר(?![${HEB}])|\\bpepper\\b`,"i")],
  ["onezero","וואן זירו",/וואן\s*זירו|one\s*zero/i],
  ["cibus","סיבוס",/סיבוס|cibus|pluxee/i]];
const issuerName=id=>(ISSUERS.find(x=>x[0]===id)||[])[1]||"";
const issuerOf=t=>(ISSUERS.find(x=>x[2].test(t))||[])[0]||"";
const CARD_COLORS=["#1f3b73","#c0392b","#0f7b6c","#6c3fb5","#b8860b","#2d6cdf","#d35400","#7a8299"];

/* ---------- reading one message ---------- */
const ISO_CUR="AUD|BGN|BRL|CAD|CHF|CNY|CZK|DKK|EUR|GBP|HKD|HUF|IDR|ILS|INR|ISK|JPY|KRW|MXN|MYR|NOK|NZD|PHP|PLN|RON|SEK|SGD|THB|TRY|USD|ZAR";
const CUR_P=`(?:₪|ש"ח|ש'ח|שח(?![${HEB}])|NIS|US\\$|\\$|דולר(?:ים)?(?![${HEB}])|€|יורו(?![${HEB}])|£|ליש"ט|לש"ט|(?:${ISO_CUR})(?![A-Za-z]))`;
const NUM_P="(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?![\\d/])";
const AMT_KW=`(?:בסך|על\\s*סך|ע"ס|בסכום(?:\\s*של)?|סכום(?:\\s*(?:ה?עסקה|ה?חיוב|ה?רכישה))?\\s*:|חוי?יבת?(?:\\s*ב-?)?|שילמת|לחיוב(?:\\s*של)?|amount\\s*:?|charged)`;
const RE_AMT1=new RegExp(`${AMT_KW}\\s*:?\\s*(?:(${CUR_P})\\s*)?${NUM_P}(?:\\s*(${CUR_P}))?`,"i");
const RE_AMT2=new RegExp(`(${CUR_P})\\s*${NUM_P}|${NUM_P}\\s*(${CUR_P})`,"i");
const RE_CARD=[
  /מסתיי?(?:ם|מת)\s*(?:ב|בספרות)?\s*-?\s*:?\s*(\d{4})(?!\d)/,
  /[•*xX·]{2,}\s*-?\s*(\d{4})(?!\d)/,
  /כרטיס(?:ך|כם|ו)?\s*(?:מס(?:פר|'|\.)?\s*)?:?\s*-?\s*(\d{4})(?!\d)/,
  /ending\s*(?:in|with)?\s*:?\s*(\d{4})(?!\d)/i,
  /(?:^|\D)(\d{4})\s*[•*xX]{2,}/];
const RE_OTP=/קוד\s*(?:ה?אימות|ה?הזדהות|חד[\s-]*פעמי|סודי|כניסה)|סיסמ[הא]\s*(?:חד|זמנית)|הקוד\s*(?:שלך|הוא|לאימות)|verification\s*code|one[\s-]*time\s*(?:code|password)|\bOTP\b/i;
const RE_TXVERB=/אושרה|חוי?יב|בוצעה|זיהינו|קיבלנו\s*בקשה|שילמת|עסק[הת]\s*(?:בסך|ב-|באינטרנט|בחו)/;
const RE_AD_HARD=/להסרה|לשלוח\s*הסר|השב\s*הסר|לתקנון|למצטרפים|אי[\s-]*עמידה\s*בפירעון/;
const RE_AD=new RegExp(`מבצע|הטב(?:ה|ות)(?![${HEB}])|קופון|הנחה(?![${HEB}])|מתנה(?![${HEB}])|בתוקף\\s*עד|הצטרפו`);
const RE_SUMMARY=/ה?סכום\s*ה?חודשי\s*(?:לחיוב|של)|סכום\s*החיוב\s*(?:ה?חודשי|הקרוב)|החיוב\s*החודשי|חיובך\s*החודשי|פירוט\s*(?:ה?חיובים|חודשי)|סיכום\s*(?:ה?חיובים|חודשי)|מועד\s*החיוב\s*הקרוב|(?:צפוי\s*לרדת|יירד|ירד)\s*מחשבונך|יתרת\s*(?:החוב|המסגרת)|ניצול\s*המסגרת|monthly\s*statement/i;
const RE_DECLINED=/לא\s*אושר|נדחת?ה|סורבה|סירוב|לא\s*בוצעה|נכשלה|נחסמה|declined|not\s*approved/i;
const RE_REFUND=/זיכוי|זוכ(?:ה|ית|תה)(?![${HEB}])|החזר\s*(?:כספי|בסך|על|של)|בוטלה|ביטול\s*ה?עסקה|refund|credited/i;
const RE_ATM=/משיכ(?:ת|ה)\s*(?:מזומן|מכספומט)|כספומט|\batm\b/i;
// the business name ends at a full stop, a comma, a new line, or the next detail of the message
const STOP=`(?=\\s*(?:\\.\\s*(?:\\n|$|למידע|לשירותך|לפרטים|תודה|אפשר|ניתן)|,\\s|\\n|\\s+(?:באמצעות|בכרטיס|בתאריך|ביום|בשעה|בסך|על\\s*סך|ע"ס|בסכום|ב-?\\d{1,2}[/.]\\d)|$))`;
const RE_MER=[
  // "בבית העסק סופר פארם" or "אצל סופר פארם"
  new RegExp(`(?:בבית\\s*ה?עסק|בית\\s*ה?עסק|אצל)\\s*:?\\s*([^\\n]+?)${STOP}`),
  // Cal: "…המסתיים ב 1234 בגוגל יוטיוב\nבסך 54.90 שח"
  new RegExp(`מסתיי?(?:ם|מת)\\s*ב-?\\s*\\d{4}\\s*,?\\s+ב-?\\s*(?!\\d{1,2}[/.]\\d)(?!כרטיס|וצע|יצע)([^\\n]+?)\\s*\\n?\\s*(?:בסך|על\\s*סך|ע"ס|בסכום)`),
  // "עסקה ב-שופרסל בסך 120" (the business comes before the amount)
  new RegExp(`(?:עסק[הת]|רכישה|תשלום)\\s+(?:[^\\n]*?\\s)?ב-\\s*(?!\\d{1,2}[/.]\\d)(?!כרטיס)([^\\n]+?)\\s+(?:בסך|על\\s*סך|ע"ס|בסכום)`),
  // Isracard: "בסך 60.71 ש"ח באי.אם.פי.אם כצנלסון." (the business comes after the amount)
  new RegExp(`(?:בסך|על\\s*סך|ע"ס|בסכום|חוי?יבת?|שילמת)\\s*(?:${CUR_P}\\s*)?\\d[\\d,.]*\\s*(?:${CUR_P})?\\s*,?\\s*ב-?\\s*(?!כרטיס|תאריך|\\d)([^\\n]+?)${STOP}`)];
// a sender or notification title that names the card company or an app, not a business
const RE_GENERIC_FROM=/^(?:sms|הודעה|הודעות|messages?|google\s*(?:wallet|pay)|ארנק(?:\s*גוגל)?|wallet|apple\s*pay|אפל\s*פיי|כרטיס.*|ויזה|visa|מאסטרקארד|mastercard|ישראכרט|isracard|כאל|cal|מקס|max|אמריקן\s*אקספרס|amex|american\s*express|דיינרס|diners|בנק.*|.*bank.*|\+?\d[\d\s-]{4,})$/i;

function cleanMsg(s){
  return String(s||"")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u061C\uFEFF\u00A0]/g," ")
    .replace(/[״“”„]/g,'"').replace(/[׳‘’`]/g,"'").replace(/[־‐-―−]/g,"-")
    .replace(/\r\n?/g,"\n").replace(/[ \t]+/g," ").replace(/ *\n */g,"\n").trim();
}
function parseNum(s){
  s=String(s).replace(/\s/g,"");
  if(/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(s))s=s.replace(/,/g,"");else if(/^\d+,\d{1,2}$/.test(s))s=s.replace(",",".");
  const n=parseFloat(s);return isFinite(n)?n:0;
}
function curOf(s){
  s=String(s||"").trim();if(!s)return null;
  if(/^(?:₪|ש"ח|ש'ח|שח|NIS|ILS)$/i.test(s))return"ILS";
  if(/^(?:US\$|\$|USD|דולר(?:ים)?)$/i.test(s))return"USD";
  if(/^(?:€|EUR|יורו)$/i.test(s))return"EUR";
  if(/^(?:£|GBP|ליש"ט|לש"ט)$/i.test(s))return"GBP";
  return new RegExp(`^(?:${ISO_CUR})$`).test(s)?s.toUpperCase():null;
}
function cleanMer(m){
  m=String(m||"").replace(/^[-–:\s]+|[-–:\s.,;]+$/g,"").replace(/\s+/g," ").trim();
  if(m.length<2||/^[\d\s./:-]+$/.test(m)||/(?:^|\s)(?:עסק[הת]|אושרה|בוצעה|בוצע|חויבת?|בכרטיס(?:ך)?)(?:\s|$)/.test(m)||/^(?:ויזה|visa|מאסטרקארד|mastercard|כרטיס|אמריקן|ישראכרט|דיינרס)(?:\s|$)/i.test(m))return"";
  return m.slice(0,60);
}
const HE_MON=["ינו","פבר","מר","אפר","מאי","יונ","יול","אוג","ספט","אוק","נוב","דצמ"],EN_MON=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
function msgDate(T,now=new Date()){
  let m=T.match(/(?:בתאריך|תאריך|ביום|ב-?)\s*:?\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d/])/)
    ||T.match(/(?:^|[^\d.])(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?![\d.])/)
    ||T.match(/(?:^|[^\d/])(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?![\d/])/);
  if(!m){
    let x=T.match(/(?:^|[^\d])(\d{1,2})\s+(?:ב|ל)?-?(ינו|פבר|מרץ|מרס|אפר|מאי|יונ|יול|אוג|ספט|אוק|נוב|דצמ)[א-ת]*'?\.?,?\s*(\d{4})?/);
    if(x)m=[x[0],x[1],HE_MON.findIndex(p=>x[2].startsWith(p))+1,x[3]];
    else if((x=T.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?/i)))m=[x[0],x[2],EN_MON.indexOf(x[1].toLowerCase())+1,x[3]];
    else if((x=T.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s*(\d{4})?/i)))m=[x[0],x[1],EN_MON.indexOf(x[2].toLowerCase())+1,x[3]];
    else if((x=T.match(/(?:^|[^\d])(20\d\d)-(\d{2})-(\d{2})(?!\d)/)))m=[x[0],x[3],x[2],x[1]];
  }
  if(!m)return null;
  const d=+m[1],mo=+m[2];let y=m[3]?+m[3]:now.getFullYear();if(y<100)y+=2000;
  let dt=new Date(y,mo-1,d,12);if(dt.getMonth()!==mo-1||dt.getDate()!==d)return null;
  if(!m[3]&&dt-now>2*864e5)dt=new Date(y-1,mo-1,d,12);   // a message from late December read in January
  if(dt-now>2*864e5||now-dt>400*864e5)return null;
  return iso(dt);
}
// a short fingerprint of the message, so the same message is never recorded twice
function msgSig(t){
  const s=cleanMsg(t).replace(/\s+/g," ");let h=0x811c9dc5;
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}
  return h.toString(36)+"."+s.length.toString(36);
}
function parseCharge(raw,from=""){
  const T=cleanMsg(raw).slice(0,1500),F=cleanMsg(from).slice(0,80);
  const r={text:T,kind:"unknown",amount:0,cur:"ILS",merchant:"",last4:"",issuer:"",date:null,inst:1,sig:msgSig(T)};
  if(!T)return r;
  let m=T.match(RE_AMT1),num=null,cur=null;
  if(m){num=m[2];cur=m[1]||m[3]}else if((m=T.match(RE_AMT2))){num=m[2]||m[3];cur=m[1]||m[4]}
  if(num){r.amount=Math.round(parseNum(num)*100)/100;r.cur=curOf(cur)||"ILS"}
  if(!(r.amount>0&&r.amount<1e6))r.amount=0;
  for(const re of RE_CARD){const c=T.match(re);if(c){r.last4=c[1];break}}
  // the company signs at the start or the end of the message; the middle is where business names are
  const zones=[F,T.slice(0,30),T.slice(-90)];
  for(const [id,,re] of ISSUERS){if(zones.some(z=>z&&re.test(z))){r.issuer=id;break}}
  r.date=msgDate(T);
  const mi=T.match(/(\d{1,2})\s*תשלומים|תשלומים\s*:?\s*(\d{1,2})(?!\d)/);
  if(mi){const n=+(mi[1]||mi[2]);if(n>=2&&n<=36)r.inst=n}
  if(RE_OTP.test(T))r.kind="otp";
  else if(RE_AD_HARD.test(T)||(RE_AD.test(T)&&!RE_TXVERB.test(T)))r.kind="ad";
  else if(RE_SUMMARY.test(T))r.kind="summary";
  else if(RE_DECLINED.test(T))r.kind="declined";
  else if(!r.amount)r.kind="unknown";
  else if(RE_ATM.test(T))r.kind="atm";
  else if(RE_REFUND.test(T))r.kind="refund";
  else if(RE_TXVERB.test(T)||r.last4||r.issuer||/בכרטיס/.test(T))r.kind="charge";
  if(r.kind==="atm")r.merchant="משיכת מזומן";
  else if(r.amount){
    for(const re of RE_MER){const x=T.match(re);if(x){const c=cleanMer(x[1]);if(c){r.merchant=c;break}}}
    if(!r.merchant&&F&&!RE_GENERIC_FROM.test(F))r.merchant=cleanMer(F);
  }
  if(r.kind!=="charge")r.inst=1;
  return r;
}
// a pasted block can hold many messages: blank lines separate them, and so does a new greeting
function splitMessages(txt){
  const t=String(txt||"").replace(/\r\n?/g,"\n").replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g,"");
  const START=/^\s*(?:\[[^\]]{4,30}\]\s*)?(?:שלום|היי|הי,|לקוח(?:ה)?\s*יקר|לקוחות\s*יקרים|חשוב\s*מאוד|עסקה\s*בסך|זיהינו|אפל\s*פיי|apple\s*pay|max\b|מקס:|ישראכרט:|כאל:|אמריקן\s*אקספרס:|דיינרס:)/i;
  const out=[];
  for(const block of t.split(/\n[ \t]*\n+/)){
    let cur=[];
    for(const line of block.split("\n")){
      if(cur.length&&START.test(line)&&/בסך|ע["״]ס|בסכום|₪|ש["״]ח|שח/.test(cur.join(" "))){out.push(cur.join("\n"));cur=[]}
      cur.push(line);
    }
    if(cur.length)out.push(cur.join("\n"));
  }
  return out.map(s=>s.trim()).filter(s=>s.length>=8).slice(0,500);
}

/* ---------- cards (as many as you like) ---------- */
function cardFor(last4,issuer,create=true,name=""){
  S.cards=S.cards||[];
  let c=null;
  if(last4)c=S.cards.find(x=>x.last4===last4&&(!issuer||!x.issuer||x.issuer===issuer));
  else if(name)c=S.cards.find(x=>norm(x.name)===norm(name));
  else if(issuer){const same=S.cards.filter(x=>x.issuer===issuer);c=same.length===1?same[0]:null;if(same.length>1)return null}
  if(!c&&!last4&&!issuer&&!name)return null;
  if(!c&&create){
    c={id:"c"+uid(),last4:last4||"",issuer:issuer||"",name:(name||[issuerName(issuer)||"כרטיס",last4].filter(Boolean).join(" ")).slice(0,30),color:CARD_COLORS[S.cards.length%CARD_COLORS.length]};
    S.cards.push(c);
  }else if(c&&issuer&&!c.issuer){
    const plain="כרטיס "+c.last4;c.issuer=issuer;if(c.name===plain)c.name=issuerName(issuer)+" "+c.last4;
  }
  return c;
}
const cardById=id=>id&&(S.cards||[]).find(c=>c.id===id)||null;
const cardChip=c=>`<span class="cardchip" style="--c:${esc(c.color||"#7a8299")}" aria-hidden="true">${c.last4?"•• "+esc(c.last4):"💳"}</span>`;
// where the card's name is shown next to it, a colour mark is enough
const cardDot=c=>`<span class="carddot" style="--c:${esc(c.color||"#7a8299")}" aria-hidden="true"></span>`;

/* ---------- turning messages into expenses ---------- */
// an expense the user already typed by hand for the same purchase
function manualMatch(t){
  const d=parseD(t.date),n=norm(t.merchant),amt=Math.abs(t.amount);
  const days=e=>Math.abs((parseD(e.date)-d)/864e5);
  // a payment recorded by the Wallet automation names the business in English, so the same day and amount are enough.
  // A recurring expense (Netflix, the gym) is named by the user and charged around its day, so the amount within 3 days is enough
  return S.expenses.find(e=>!e.sig&&!e.imported&&(e.method||"credit")==="credit"&&(!e.card||!t.card||e.card===t.card)&&Math.abs(e.amount-amt)<.02
    &&(e.recur?days(e)<=3:days(e)<=1&&(e.src==="wallet"&&e.date===t.date||!e.merchant||!n||norm(e.merchant).includes(n.slice(0,4))||n.includes(norm(e.merchant).slice(0,4)))))||null;
}
function addCharge(t,ts=Date.now()){
  const amount=Math.abs(t.amount);
  const base={cat:autoCat(t.merchant)||"other",merchant:t.merchant,note:"",method:"credit",card:t.card||undefined,src:"sms"};
  if(t.kind==="charge"&&t.inst>1){
    const g=uid(),n=t.inst,per=Math.floor(amount/n*100)/100,first=Math.round((amount-per*(n-1))*100)/100;let firstE=null;
    for(let i=1;i<=n;i++){const e={...base,id:uid(),amount:i===1?first:per,date:addMonths(t.date,i-1),inst:{g,i,n,total:amount},ts:ts+i};
      if(i===1){e.sig=t.sig;if(t.orig)e.orig=t.orig;firstE=e}S.expenses.push(e)}
    return firstE;
  }
  const e={...base,id:uid(),amount:t.kind==="refund"?-amount:amount,date:t.date,sig:t.sig,ts};
  if(t.kind==="refund")e.note="זיכוי";if(t.orig)e.orig=t.orig;
  S.expenses.push(e);return e;
}
async function withRate(p){
  if(p.cur==="ILS")return{amount:p.amount};
  const r=await getRate(p.cur);if(!r)return null;
  const rate=Math.round(r*1000)/1000;return{amount:Math.round(p.amount*rate*100)/100,orig:{amount:p.amount,cur:p.cur,rate}};
}
const NOT_CHARGE={otp:"זו הודעה עם קוד אימות, לא חיוב",ad:"זו הודעת פרסום, לא חיוב",summary:"זה סיכום חודשי, לא חיוב חדש",declined:"העסקה לא אושרה, ולכן אין מה לרשום",atm:"משיכת מזומן לא נרשמת כהוצאה. מה שקונים במזומן נרשם בכפתור מזומן"};
// a single message that arrived from an automation (#sms=...)
async function intakeSms(text,from=""){
  const msgs=splitMessages(text);
  if(!msgs.length)return;
  if(msgs.length>1){previewCharges(msgs,from);return}
  const p=parseCharge(msgs[0],from);
  if(NOT_CHARGE[p.kind]){toast(NOT_CHARGE[p.kind]);return}
  if(p.kind==="unknown"){openPaste(msgs[0]);toast("לא בטוח שזה חיוב. אפשר לבדוק כאן");return}
  if(S.expenses.some(e=>e.sig===p.sig&&Date.now()-(e.ts||0)<10*60e3)){toast("החיוב הזה כבר נרשם");return}
  const money=await withRate(p);
  if(!money){openPaste(msgs[0]);toast("אין חיבור לשער המטבע. אפשר לנסות שוב מכאן");return}
  const c=cardFor(p.last4,p.issuer,true);
  const t={...p,...money,card:c?c.id:undefined,date:p.date||today()};
  const done=e=>{save();const d=parseD(e.date);view=new Date(d.getFullYear(),d.getMonth(),1);render()};
  if(p.kind==="refund"){
    save();render();
    toast(`זיכוי של ${fmt2(t.amount)} ₪${t.merchant?" מ"+t.merchant:""}`,"לרשום",()=>{const e=addCharge(t);done(e);toast("הזיכוי נרשם")});
    return;
  }
  const match=manualMatch(t);
  if(match){if(t.card&&!match.card)match.card=t.card;match.sig=t.sig;save();render();toast(`החיוב כבר ${match.recur?"רשום כהוצאה קבועה":"היה רשום"}${c?", ועכשיו הוא משויך ל"+c.name:""}`);return}
  const e=addCharge(t);done(e);
  toast(`נרשמו ${fmt2(e.inst?e.inst.total:e.amount)} ₪ · ${catOf(e.cat).icon} ${e.merchant||catOf(e.cat).name}`,"שינוי",()=>openAdd({edit:e.id}));
}
// many messages at once: show them all, and let the user choose
async function previewCharges(msgs,from=""){
  const parsed=msgs.map(m=>parseCharge(m,from));
  const show=parsed.filter(p=>p.amount&&!NOT_CHARGE[p.kind]||p.kind==="atm");
  const skipped=parsed.length-show.length;
  if(!show.length){toast(parsed.length>1?"לא מצאנו חיובים בהודעות האלה":"לא מצאנו חיוב בהודעה הזו");return}
  const rates={};
  const curs=[...new Set(show.filter(p=>p.cur!=="ILS").map(p=>p.cur))];
  if(curs.length){toast("מביא שערי מטבע…");for(const c of curs)rates[c]=await getRate(c)}
  const have={};S.expenses.forEach(e=>{if(e.sig)have[e.sig]=(have[e.sig]||0)+1});
  const tx=show.map(p=>{
    const r=p.cur==="ILS"?1:rates[p.cur];const rate=r?Math.round(r*1000)/1000:null;
    const amount=rate?Math.round(p.amount*rate*100)/100:p.amount;
    const c=cardFor(p.last4,p.issuer,false);
    const t={...p,amount:p.kind==="refund"?-amount:amount,orig:p.cur!=="ILS"&&rate?{amount:p.amount,cur:p.cur,rate}:undefined,date:p.date||today(),
      cardName:c?c.name:p.last4?`${issuerName(p.issuer)||"כרטיס"} ${p.last4}`:""};
    if(have[p.sig]>0){have[p.sig]--;t.dup=true}
    else{const mm=manualMatch({...t,card:c?c.id:undefined});t.dup=!!mm;t.match=mm?mm.id:null;t.recurDup=!!(mm&&mm.recur)}
    if(p.cur!=="ILS"&&!rate){t.on=false;t.lock=true;t.label="אין שער מטבע, אפשר לרשום ידנית";t.amtText=`${fmt2(p.amount)} ${({USD:"$",EUR:"€",GBP:"£"})[p.cur]||p.cur}`}
    else if(p.kind==="atm"){t.on=false;t.label="משיכת מזומן"}
    else if(p.kind==="unknown"){t.on=false;t.label="לא בטוח שזה חיוב"}
    if(p.inst>1)t.label=`${p.inst} תשלומים`;
    return t;
  });
  const cardOf=t=>t.last4||t.issuer?cardFor(t.last4,t.issuer,true):null;
  previewImport(tx,{
    title:tx.length===1?"נמצא חיוב אחד":`נמצאו ${tx.length} חיובים`,
    note:skipped===1?"הודעה אחת בלי חיוב (קוד אימות, פרסום, סיכום חודשי או עסקה שלא אושרה) לא הוצגה. ":skipped?`${skipped} הודעות בלי חיוב (קוד אימות, פרסום, סיכום חודשי או עסקה שלא אושרה) לא הוצגו. `:"",
    add:(t,ts)=>{const c=cardOf(t);addCharge({...t,card:c?c.id:undefined},ts)},
    after:list=>list.forEach(t=>{
      // messages for purchases that were already typed by hand: just attach the card
      if(!t.on&&t.match){const e=S.expenses.find(x=>x.id===t.match);if(e&&!e.sig){const c=cardOf(t);if(c&&!e.card)e.card=c.id;e.sig=t.sig}}
    })});
}

/* ---------- screens ---------- */
function openPaste(prefill=""){
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">הודעות חיוב מהאשראי</h3>${xBtn}</div>
   <p class="hint" style="margin:0">מעתיקים מהטלפון הודעה אחת או הרבה הודעות של חברת האשראי או הבנק, ומדביקים כאן. בכל הודעה יזוהו הסכום, העסק, התאריך והכרטיס.</p>
   <textarea id="smsIn" class="smsbox" dir="rtl" aria-label="טקסט ההודעות" placeholder="למשל: בכרטיסך המסתיים ב-1234 אושרה עסקה ב-03/12 בסך 45.90 ש&quot;ח בשופרסל דיל."></textarea>
   <div class="btn-row"><button class="btn" id="smsPaste">הדבקה</button><button class="btn" id="smsFile">פתיחת קובץ הודעות</button></div>
   <input type="file" id="smsFileIn" accept=".txt,text/plain" hidden>
   <button class="save" id="smsGo" disabled>זיהוי החיובים</button>
   <p class="hint">ההודעות נקראות רק בטלפון שלך, ולא נשלחות לשום מקום. הודעה שכבר נרשמה לא תירשם שוב.</p>`);
  const box=$("smsIn"),go=$("smsGo");
  const upd=()=>{go.disabled=!box.value.trim()};
  box.value=prefill;upd();box.oninput=upd;
  $("smsPaste").onclick=async()=>{
    try{const t=await navigator.clipboard.readText();if(t){box.value=(box.value.trim()?box.value.trim()+"\n\n":"")+t;upd();return}}catch{}
    box.focus();toast("אפשר ללחוץ לחיצה ארוכה בתיבה ולבחור הדבקה");
  };
  $("smsFile").onclick=()=>$("smsFileIn").click();
  $("smsFileIn").onchange=async ev=>{
    const f=ev.target.files[0];ev.target.value="";if(!f)return;
    if(f.size>2e6){toast("הקובץ גדול מדי");return}
    let t=await f.text();if(t.includes("�"))t=new TextDecoder("windows-1255").decode(await f.arrayBuffer());
    box.value=t;upd();go.click();
  };
  go.onclick=()=>{const msgs=splitMessages(box.value);if(!msgs.length){toast("לא מצאנו הודעות בטקסט");return}previewCharges(msgs)};
}
// the text file that a Shortcuts automation fills (Apple Pay payments and charge messages)
function openMsgFile(){
  const inp=document.createElement("input");inp.type="file";inp.accept=".txt,text/plain";inp.hidden=true;document.body.append(inp);
  inp.onchange=async()=>{const f=inp.files[0];inp.remove();if(!f)return;
    if(f.size>2e6){toast("הקובץ גדול מדי");return}
    let t=await f.text();if(t.includes("\uFFFD"))t=new TextDecoder("windows-1255").decode(await f.arrayBuffer());
    const msgs=splitMessages(t);if(!msgs.length){toast("לא מצאנו חיובים בקובץ");return}
    previewCharges(msgs)};
  inp.click();
}
function openAutoHow(os){
  if(!os)os=/android/i.test(navigator.userAgent)?"android":"iphone";
  const url=location.origin+location.pathname;
  const sms=url+"#sms=";
  const wallet=`${url}#amount=[סכום]&merchant=[סוחר]`;
  const line="אפל פיי: עסקה בסך [סכום] ב[סוחר] בתאריך [תאריך]";
  // Shortcuts as it looks in iOS 26. A link would open Safari, whose storage is separate from the app on the
  // home screen, so the payments go into a text file that the app reads
  const ios=`<h4 class="howh">כל תשלום באפל פיי</h4>
    <div>מגדירים פעם אחת, ומאז כל תשלום בהצמדה של הטלפון או השעון נשמר לבד. קניות באינטרנט ותשלום בכרטיס עצמו לא נקלטים כך.</div>
    <ol><li>פותחים את אפליקציית <b>קיצורים</b>, ובמסך הראשי שלה נכנסים ל<b>פעולות אוטומטיות</b> ולוחצים <b>+</b>. ה־+ של „כל הקיצורים” פותח קיצור רגיל, וזה לא מה שצריך כאן.</li>
    <li>נפתחת רשימה של מתי להפעיל. בוחרים בה <b>ארנק</b>. בחלון „כאשר מתבצעת קריאה של כל כרטיס” משאירים <b>כל כרטיס</b> ומוודאים ש<b>פעולה אוטומטית</b> דלוק. אם בחיפוש מופיעים רק „בקשת תשלום” ו„שליחת תשלום”, זה חלון הפעולות ולא הרשימה הזו.</li>
    <li>בשורת <b>החיפוש</b> שלמטה כותבים <b>קובץ טקסט</b>, בוחרים <b>הוספה לקובץ טקסט</b>, ומדביקים בה את השורה הזו:</li></ol>
    <div class="code" id="howWallet">${esc(line)}</div>
    <button class="btn" data-copy="howWallet">העתקת השורה</button>
    <ol start="4"><li>מחליפים את <b>[סכום]</b> ואת <b>[סוחר]</b> בפרטי העסקה: מוחקים כל אחד, בוחרים בפס שמעל המקלדת את המשתנה של העסקה, נוגעים בו ובוחרים „סכום” או „בית עסק” (בגרסאות קודמות „סוחר”). את <b>[תאריך]</b> מחליפים ב„תאריך נוכחי”.</li>
    <li>בשם הקובץ כותבים <b>kupa.txt</b>.</li>
    <li>פעם בכמה ימים לוחצים כאן על <b>ייבוא מקובץ</b> ובוחרים את kupa.txt (בתיקייה Shortcuts). חיוב שכבר נרשם לא יירשם שוב.</li></ol>
    <div class="howtip">בפעם הראשונה כדאי לבדוק: משלמים משהו קטן, ואז מייבאים את הקובץ.</div>
    <h4 class="howh">הודעות SMS מחברת האשראי</h4>
    <div>אם חברת האשראי שולחת SMS על כל חיוב, גם הוא יכול להיכנס לאותו קובץ:</div>
    <ol><li>ב<b>פעולות אוטומטיות</b> לוחצים <b>+</b> ובוחרים <b>הודעה</b>. בשדה של תוכן ההודעה כותבים <b>בסך</b>, ובוחרים להפעיל מיד.</li>
    <li>מוסיפים <b>הוספה לקובץ טקסט</b>: התוכן הוא <b>ההודעה</b>, והקובץ הוא <b>kupa.txt</b>.</li></ol>
    <div>התראות מהאפליקציה של חברת האשראי (שאינן SMS) האייפון לא מעביר לשום אפליקציה אחרת.</div>
    <details class="howmore"><summary>פותחים את קופה קטנה בספארי, ולא מהמסך הבית?</summary>
     <div>אז כל תשלום יכול להירשם מיד, בלי קובץ: בשלב 3 מוסיפים במקום זה את הפעולה שפותחת כתובות URL (מחפשים <b>כתובות URL</b>) עם הכתובת הזו, ומחליפים בה את [סכום] ואת [סוחר]:</div>
     <div class="code" id="howUrl">${esc(wallet)}</div>
     <button class="btn" data-copy="howUrl">העתקת הכתובת</button>
     <div>ובהודעות SMS: מוסיפים קידוד URL של ההודעה (מחפשים <b>קידוד</b>), ואחריו פתיחה של הכתובת הזו ואחריה התוצאה:</div>
     <div class="code" id="howSms">${esc(sms)}</div>
     <button class="btn" data-copy="howSms">העתקת הכתובת</button>
     <div>זה עובד רק בספארי. האפליקציה שבמסך הבית שומרת בנפרד, ולא תראה את מה שנרשם כך.</div></details>
    <div class="howtip">כשקופה קטנה תצא לאפ סטור, החיובים ייכנסו אליה ישר, בלי קובץ.</div>`;
  // inside the iPhone app, the app's own Shortcuts action "רישום תשלום" (native/ios/App/App/Payments.swift)
  // records each payment in the background, the moment it happens. Text messages still go by a
  // kupaktana:// link, which opens the app.
  const appSms="kupaktana://sms#sms=";
  const iosApp=`<h4 class="howh">כל תשלום באפל פיי</h4>
    <div>מגדירים פעם אחת, ומאז כל תשלום בהצמדה של הטלפון או השעון נרשם לבד, ברקע, בלי שהאפליקציה נפתחת. קניות באינטרנט ותשלום בכרטיס עצמו לא נקלטים כך.</div>
    <ol><li>פותחים את אפליקציית <b>קיצורים</b> (הכפתור שמתחת לשלבים פותח אותה), ובמסך הראשי שלה נכנסים ל<b>פעולות אוטומטיות</b> ולוחצים <b>+</b>. ה־+ של „כל הקיצורים” פותח קיצור רגיל, וזה לא מה שצריך כאן.</li>
    <li>נפתחת רשימה של מתי להפעיל. בוחרים בה <b>ארנק</b>. בחלון „כאשר מתבצעת קריאה של כל כרטיס” משאירים <b>כל כרטיס</b> ומוודאים ש<b>פעולה אוטומטית</b> דלוק. אם בחיפוש מופיעים רק „בקשת תשלום” ו„שליחת תשלום”, זה חלון הפעולות ולא הרשימה הזו.</li>
    <li>בשורת <b>החיפוש</b> שלמטה כותבים <b>קופה קטנה</b> ובוחרים <b>רישום תשלום</b>. אם הפעולה לא מופיעה, פותחים פעם אחת את קופה קטנה ומנסים שוב.</li>
    <li>נוגעים ב<b>סכום</b>, בוחרים בפס שמעל המקלדת את המשתנה של העסקה, נוגעים בו ובוחרים „סכום”. אותו דבר ב<b>בית עסק</b>, ושם בוחרים „בית עסק” (בגרסאות קודמות „סוחר”).</li></ol>
    <div class="btn-row"><button class="btn primary" data-open="shortcuts://">פתיחת קיצורים</button></div>
    <div class="howtip">בפעם הראשונה כדאי לבדוק: משלמים משהו קטן, ומופיעה התראה „נרשמו … ₪” (אם ההתראות של קופה קטנה מופעלות). התשלום נכנס לרשימה כשפותחים את האפליקציה.</div>
    <h4 class="howh">הודעות SMS מחברת האשראי</h4>
    <div>אם חברת האשראי שולחת SMS על כל חיוב, גם הוא יכול להירשם לבד:</div>
    <ol><li>ב<b>פעולות אוטומטיות</b> לוחצים <b>+</b> ובוחרים <b>הודעה</b>. בשדה של תוכן ההודעה כותבים <b>בסך</b>, ובוחרים להפעיל מיד.</li>
    <li>מוסיפים <b>קידוד URL</b> (מחפשים <b>קידוד</b>) של <b>ההודעה</b>, ואחריו <b>פתיחת כתובות URL</b> עם הכתובת הזו ואחריה התוצאה של הקידוד:</li></ol>
    <div class="code" id="howAppSms">${esc(appSms)}</div>
    <button class="btn" data-copy="howAppSms">העתקת הכתובת</button>
    <div>התראות מהאפליקציה של חברת האשראי (שאינן SMS) האייפון לא מעביר לשום אפליקציה אחרת.</div>`;
  const and=`<h4 class="howh">שיתוף מהיר</h4>
    <ol><li>מתקינים את קופה קטנה מכרום: בתפריט בוחרים <b>התקנת אפליקציה</b> או <b>הוספה למסך הבית</b>.</li>
    <li>בהודעה מחברת האשראי: לחיצה ארוכה, <b>שיתוף</b>, ובוחרים <b>קופה קטנה</b>. החיוב נרשם מיד.</li></ol>
    <h4 class="howh">אוטומטי לגמרי</h4>
    <div>עם אפליקציית אוטומציה (למשל מאקרודרויד) אפשר שכל הודעת חיוב תירשם לבד:</div>
    <ol><li>הטריגר: <b>הודעת SMS התקבלה</b> או <b>התראה התקבלה</b>, עם הטקסט <b>בסך</b>.</li>
    <li>הפעולה: <b>פתיחת אתר</b>, עם הכתובת הזו ואחריה טקסט ההודעה בקידוד כתובת:</li></ol>
    <div class="code" id="howSmsA">${esc(sms)}</div>
    <button class="btn" data-copy="howSmsA">העתקת הכתובת</button>
    <div class="howtip">כשהאפליקציה תצא לגוגל פליי, היא תקרא את התראות החיוב בעצמה, בלי אפליקציה נוספת.</div>`;
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">רישום חיובים אוטומטי</h3>${xBtn}</div>
   <div class="seg" role="group" aria-label="סוג הטלפון"><button data-os="iphone" aria-pressed="${os==="iphone"}">אייפון</button><button data-os="android" aria-pressed="${os==="android"}">אנדרואיד</button></div>
   <div class="howto howsteps">${os==="iphone"?(NATIVE?iosApp:ios):and}</div>`);
  $("sheet").querySelectorAll("[data-os]").forEach(b=>b.onclick=()=>openAutoHow(b.dataset.os));
  $("sheet").querySelectorAll("[data-copy]").forEach(b=>b.onclick=()=>copyText($(b.dataset.copy).textContent));
  $("sheet").querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>openUrl(b.dataset.open));
}
function copyText(t){
  const ok=()=>toast("הועתק");
  if(navigator.clipboard)navigator.clipboard.writeText(t).then(ok,()=>toast("לא הצלחנו להעתיק. אפשר לסמן ולהעתיק ידנית"));else toast("אפשר לסמן ולהעתיק ידנית");
}
function chargesCard(){
  const cs=S.cards||[];const k=mkey(new Date());
  const rows=cs.map(c=>{const it=S.expenses.filter(e=>e.card===c.id&&e.date.startsWith(k));
    return `<button class="set-item" data-card="${esc(c.id)}"><div class="si cardsi">${cardChip(c)}</div><div><b>${esc(c.name)}</b><small>${it.length?`החודש: ${it.length===1?"חיוב אחד":it.length+" חיובים"} · ${fmt(sum(it))} ₪`:"אין חיובים החודש"}</small></div>${ICON.chev}</button>`}).join("");
  return `<section class="card"><div class="card-h"><h2>חיובים באשראי</h2></div>
   <div class="howto"><div>אחרי כל קנייה חברת האשראי שולחת הודעה. קופה קטנה קוראת אותה ורושמת לבד את הסכום, העסק, הקטגוריה והכרטיס.</div>
   <div class="btn-row"><button class="btn primary" data-act="paste">הדבקת הודעות חיוב</button><button class="btn" data-act="msgfile">ייבוא מקובץ</button><button class="btn" data-act="autohow">הגדרה אוטומטית</button></div>
   <p class="hint">לא מקבלים הודעות כאלה? אפשר להפעיל אותן באפליקציה או באתר של חברת האשראי, בדרך כלל בהגדרות ההתראות. ואפשר גם <button type="button" class="linkbtn" data-xact="import">לייבא את דף הפירוט</button> פעם בחודש.</p></div>
   <div class="card-h" style="margin-top:16px"><h2>הכרטיסים שלי</h2><button class="more" data-card="new">+ כרטיס</button></div>
   ${cs.length?`<div class="set-list">${rows}</div>`:`<p class="hint" style="margin:0">כל כרטיס שמופיע בהודעת חיוב נוסף לכאן לבד. אפשר להוסיף כמה כרטיסים שרוצים, בלי הגבלה.</p>`}
  </section>`;
}
function openCardEdit(id){
  const c=id==="new"?null:cardById(id);
  const used=c?S.expenses.filter(e=>e.card===c.id).length:0;
  let col=c?c.color:CARD_COLORS[(S.cards||[]).length%CARD_COLORS.length];
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${c?"עריכת כרטיס":"כרטיס חדש"}</h3>${xBtn}</div>
   <div class="wform">
    <div class="wf full"><label for="cdName">שם הכרטיס</label><input id="cdName" maxlength="30" placeholder="למשל: הויזה המשותפת" value="${esc(c?c.name:"")}"></div>
    <div class="wf"><label for="cdLast">4 הספרות האחרונות</label><input id="cdLast" inputmode="numeric" maxlength="4" dir="ltr" placeholder="1234" value="${esc(c?c.last4:"")}"></div>
    <div class="wf"><label for="cdIss">חברה</label><select id="cdIss"><option value="">לא ידוע</option>${ISSUERS.map(([k,n])=>`<option value="${k}"${c&&c.issuer===k?" selected":""}>${n}</option>`).join("")}</select></div>
   </div>
   <span class="label">צבע</span><div class="swatches" id="cdCol">${CARD_COLORS.map(k=>`<button type="button" data-col="${k}" aria-pressed="${k===col}" style="--c:${k}" aria-label="צבע"></button>`).join("")}</div>
   <button class="save" id="cdSave">שמירה</button>
   ${c?`<div class="del-row"><button class="btn danger" id="cdDel">מחיקת הכרטיס</button></div>${used?`<p class="hint" style="text-align:center">${used===1?"הוצאה אחת משויכת":used+" הוצאות משויכות"} לכרטיס. אחרי המחיקה הן יישארו, רק בלי כרטיס.</p>`:""}`:""}`);
  $("cdCol").querySelectorAll("[data-col]").forEach(b=>b.onclick=()=>{col=b.dataset.col;$("cdCol").querySelectorAll("[data-col]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});
  $("cdSave").onclick=()=>{
    const last4=$("cdLast").value.replace(/\D/g,"").slice(0,4),issuer=$("cdIss").value;
    if(last4&&last4.length!==4){toast("צריך 4 ספרות, או להשאיר ריק");return}
    const name=$("cdName").value.trim().slice(0,30)||[issuerName(issuer)||"כרטיס",last4].filter(Boolean).join(" ");
    const other=last4&&(S.cards||[]).find(x=>x!==c&&x.last4===last4&&(!issuer||!x.issuer||x.issuer===issuer));
    if(other){toast(`כבר יש כרטיס שמסתיים ב-${last4}: ${other.name}`);return}
    S.cards=S.cards||[];
    if(c)Object.assign(c,{name,last4,issuer,color:col});else S.cards.push({id:"c"+uid(),name,last4,issuer,color:col});
    save();closeSheet();render();toast(c?"הכרטיס עודכן":"הכרטיס נוסף");
  };
  if(c)$("cdDel").onclick=()=>openConfirm("למחוק את הכרטיס?",used?"ההוצאות יישארו, רק בלי שיוך לכרטיס.":"","מחיקה",()=>{
    S.cards=S.cards.filter(x=>x!==c);S.expenses.forEach(e=>{if(e.card===c.id)delete e.card});
    if(filterCard===c.id)filterCard="all";save();render();toast("הכרטיס נמחק")});
}
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-card]");if(!b||!b.closest("#view"))return;
  openCardEdit(b.dataset.card);
});

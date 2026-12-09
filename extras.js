"use strict";
/* ===== קופה קטנה: תוספות =====
   הדגמה, היכרות, הכנסות, יעדי חיסכון, תקציב לקטגוריה, חלוקה בין בני הבית, זיהוי מנויים,
   סיכום חודשי, דוח להדפסה, ייבוא דף פירוט אשראי, רישום בקול, מטבע חוץ, נעילה, יומן.
   Loaded before the main script; uses its globals at call time. */

const ICON={
  mic:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  cal:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  up:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>',
  lock:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  doc:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
  play:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/></svg>',
  chev:'<svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg>',
  goal:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>',
  plus:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
};
const monthTotal=(d,arr)=>(arr||S.expenses).filter(e=>e.date.startsWith(mkey(d))).reduce((a,e)=>a+e.amount,0);

/* ================= members (shared household or demo) ================= */
function memberNames(){
  if(typeof Sync!=="undefined"&&Sync.on)return Sync.names||{};
  if(DEMO&&S.demoNames)return S.demoNames;
  return {};
}

/* ================= demo ================= */
function demoBanner(){
  if(!DEMO)return;
  const b=document.createElement("div");b.className="demo-banner";
  b.innerHTML=`<span><b>מצב הדגמה</b> · הנתונים כאן לדוגמה בלבד</span><button id="demoExit">יציאה</button>`;
  document.querySelector(".app").prepend(b);
  $("demoExit").onclick=exitDemo;
}
function exitDemo(){try{sessionStorage.removeItem("kupa-demo");localStorage.removeItem("kupa-demo-v1")}catch{}IDB.keys().then(ks=>ks.filter(k=>String(k).startsWith("demo_")).forEach(k=>IDB.del(k)));location.href=location.pathname}
function startDemo(){try{sessionStorage.setItem("kupa-demo","1");localStorage.removeItem("kupa-demo-v1")}catch{}location.href=location.pathname+"?demo"}
function ensureDemo(){
  try{const q=new URLSearchParams(location.search);if(q.has("demo")){q.delete("demo");history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:""))}}catch{}
  if(S.demoGen===today()&&S.expenses.length)return;
  S=buildDemo();saveLocal();
}
function buildDemo(){
  let seed=42;const rnd=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};
  const pick=a=>a[Math.floor(rnd()*a.length)];const between=(a,b)=>Math.round((a+rnd()*(b-a))*10)/10;
  const s=blank();s.demoGen=today();s.demoNames={u1:"יובל",u2:"נועה"};s.budget=15500;s.theme=S.theme||"auto";
  const bud={food:4200,eat:900,fun:700,shop:1200};s.cats.forEach(c=>{if(bud[c.id])c.budget=bud[c.id]});
  const now=new Date();const start=new Date(now.getFullYear(),now.getMonth()-5,1);
  const monthsAgo=d=>(now.getFullYear()-d.getFullYear())*12+now.getMonth()-d.getMonth();
  const by=()=>rnd()<.55?"u1":"u2";
  const add=(d,amount,cat,merchant,extra={})=>{if(iso(d)>today())return null;const e={id:"d"+uid(),amount,cat,merchant,note:"",date:iso(d),method:"credit",by:by(),ts:d.getTime()+Math.floor(rnd()*4e7),...extra};s.expenses.push(e);return e};
  for(let d=new Date(start);d<=now;d.setDate(d.getDate()+1)){
    const dw=d.getDay(),day=new Date(d);
    if(dw===0||dw===4)add(day,between(160,520),"food",pick(["שופרסל דיל","רמי לוי","ויקטורי","יוחננוף"]));
    if(rnd()<.45)add(day,between(16,38),"eat",pick(["ארומה","קפה גרג","קופיקס","לנדוור"]),rnd()<.3?{method:"cash"}:{});
    if(dw===5&&rnd()<.8)add(day,between(70,170),"eat",pick(["וולט","תן ביס","פיצה האט"]));
    if(d.getDate()%10===3)add(day,between(240,330),"car",pick(["פז","דור אלון","סונול"]));
    if(rnd()<.12)add(day,between(10,28),"car","פנגו חניה");
    if(d.getDate()===14||d.getDate()===27)add(day,between(40,190),"health","סופר פארם");
    if(d.getDate()===18)add(day,between(90,150),"fun",pick(["סינמה סיטי","יס פלאנט","בר הבירה"]));
    if(d.getDate()===22&&rnd()<.7)add(day,between(150,390),"shop",pick(["זארה","קסטרו","H&M","טרמינל X"]));
    if(d.getDate()===7)add(day,11.9,"fun","אפל אייקלאוד");
    if(d.getDate()===16)add(day,monthsAgo(d)<=(now.getDate()>=16?0:1)?44.9:39.9,"fun","דיסני פלוס");
    if(d.getDate()===25&&rnd()<.6)add(day,between(220,340),"kids",pick(["חוג כדורגל","צעצועי שילב"]),{method:"bit"});
    if(d.getDate()===11&&rnd()<.7)add(day,between(40,120),"gift",pick(["מתנה ליום הולדת","פרחי הגן"]),{method:"bit"});
    if(dw===5&&rnd()<.5)add(day,between(25,70),"food",pick(["השוק","מאפיית לחם ושות'"]),{method:"cash"});
  }
  // bigger purchases + receipts
  const daysAgo=n=>{const x=new Date();x.setDate(x.getDate()-n);return x};
  const ksp=add(daysAgo(6),1290,"shop","KSP",{receipt:{local:true,rid:"demo_ksp",type:"image/jpeg"},note:"אוזניות Sony"});
  add(daysAgo(40),640,"home","איקאה",{receipt:{local:true,rid:"demo_ikea",type:"image/jpeg"}});
  add(daysAgo(2),412.6,"food","שופרסל דיל",{receipt:{local:true,rid:"demo_shufersal",type:"image/jpeg"}});
  add(daysAgo(12),120,"gift","פרחי הגן",{method:"bit"});
  add(daysAgo(0),26,"eat","ארומה");add(daysAgo(0),64.9,"food","AM:PM",{by:"u2"});
  // fridge in 10 installments, started two months ago
  const g="g"+uid(),fd=iso(new Date(now.getFullYear(),now.getMonth()-2,9));
  for(let i=1;i<=10;i++){const dt=addMonths(fd,i-1);if(dt<=today())s.expenses.push({id:"d"+uid(),amount:749,cat:"home",merchant:"מחסני חשמל",note:"מקרר סמסונג",date:dt,method:"credit",inst:{g,i,n:10,total:7490},by:"u1",ts:parseD(dt).getTime()})}
  // fixed monthly bills (generated by runRecurring)
  const st=mkey(start);
  s.recurring=[
    {id:"rent",name:"שכירות",amount:5200,day:1,cat:"home",method:"transfer",start:st,done:[],by:"u2"},
    {id:"vaad",name:"ועד בית",amount:180,day:10,cat:"home",method:"transfer",start:st,done:[],by:"u1"},
    {id:"gym",name:"הולמס פלייס",amount:249,day:3,cat:"fun",method:"credit",start:st,done:[],by:"u1"},
    {id:"netflix",name:"נטפליקס",amount:54.9,day:5,cat:"fun",method:"credit",start:st,done:[],by:"u2"},
    {id:"spotify",name:"ספוטיפיי",amount:19.9,day:12,cat:"fun",method:"credit",start:st,done:[],by:"u1"},
    {id:"partner",name:"פרטנר אינטרנט",amount:99,day:15,cat:"home",method:"credit",start:st,done:[],by:"u2"},
    {id:"sal1",type:"income",name:"משכורת יובל",amount:12500,day:9,cat:"salary",method:"transfer",start:st,done:[],by:"u1"},
    {id:"sal2",type:"income",name:"משכורת נועה",amount:11200,day:10,cat:"salary",method:"transfer",start:st,done:[],by:"u2"}];
  s.incomes=[{id:"i"+uid(),amount:1500,source:"side",name:"עבודה נוספת: עיצוב לוגו",date:iso(daysAgo(9)),by:"u2",ts:Date.now()}];
  s.goals=[{id:"g1",name:"חופשה ביוון",icon:"✈️",target:8000,saved:5200,color:COLORS[2]},{id:"g2",name:"קרן חירום",icon:"🛟",target:20000,saved:9000,color:COLORS[0]},{id:"g3",name:"מחשב חדש",icon:"💻",target:6000,saved:1500,color:COLORS[3]}];
  const it=(n,store,ago,price,months,cat,extra={})=>{const d=new Date();d.setDate(d.getDate()-ago);s.items.push({id:"w"+uid(),name:n,store,date:iso(d),price,warrantyMonths:months,returnDays:14,category:cat,brand:"",model:"",serial:"",notes:"",archived:false,ts:Date.now(),...extra})};
  it("אוזניות Sony WH-1000XM5","KSP",6,1290,24,"tech",{brand:"Sony",model:"WH-1000XM5",receipt:{local:true,rid:"demo_ksp",type:"image/jpeg"},expenseId:ksp&&ksp.id});
  it("מכונת קפה נספרסו ורטואו","שקם אלקטריק",350,899,12,"kitchen",{brand:"Nespresso"});
  it("שואב רובוטי Roborock S8","באג",710,2490,24,"electric",{brand:"Roborock",notes:"אחריות יבואן: ניו-פאן"});
  it("מקרר סמסונג 4 דלתות","מחסני חשמל",60,7490,36,"electric",{brand:"Samsung"});
  it("טלוויזיה LG 55 אינץ'","מחסני חשמל",240,3290,36,"tech",{brand:"LG"});
  it("מקדחה Bosch","ACE",900,450,24,"tools",{brand:"Bosch"});
  // receipts drawn on canvas, clearly marked as examples
  const draw=(rid,store,lines)=>{try{const c=document.createElement("canvas");c.width=520;c.height=760;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,520,760);x.direction="rtl";x.textAlign="center";x.fillStyle="#111";x.font="bold 34px sans-serif";x.fillText(store,260,70);x.font="20px sans-serif";x.fillStyle="#666";x.fillText("קבלה לדוגמה",260,105);x.fillText(new Date().toLocaleDateString("he-IL"),260,135);x.strokeStyle="#bbb";x.setLineDash([6,6]);x.beginPath();x.moveTo(30,160);x.lineTo(490,160);x.stroke();x.textAlign="right";x.fillStyle="#111";x.font="24px sans-serif";let y=205,t=0;lines.forEach(([n,p])=>{x.fillText(n,480,y);x.textAlign="left";x.fillText(p.toFixed(2),40,y);x.textAlign="right";y+=44;t+=p});x.beginPath();x.moveTo(30,y);x.lineTo(490,y);x.stroke();x.font="bold 30px sans-serif";x.fillText('סה"כ לתשלום',480,y+50);x.textAlign="left";x.fillText(t.toFixed(2)+" ₪",40,y+50);c.toBlob(b=>b&&IDB.put(rid,b),"image/jpeg",.85)}catch{}};
  draw("demo_ksp","KSP",[["אוזניות Sony WH-1000XM5",1290]]);
  draw("demo_ikea","איקאה",[["מדף KALLAX",289],["מנורת שולחן",149],["סט מצעים",202]]);
  // three cards, so the demo shows charges by card
  s.cards=[{id:"cd1",last4:"4821",issuer:"isracard",name:"ישראכרט של יובל",color:CARD_COLORS[0]},{id:"cd2",last4:"9034",issuer:"max",name:"מקס של נועה",color:CARD_COLORS[1]},{id:"cd3",last4:"1175",issuer:"cal",name:"כאל משותף",color:CARD_COLORS[2]}];
  s.expenses.forEach(e=>{if((e.method||"credit")==="credit")e.card=e.cat==="home"||e.inst?"cd3":e.by==="u2"?"cd2":"cd1"});
  s.recurring.forEach(r=>{if(r.method==="credit"&&r.type!=="income")r.card=r.cat==="home"?"cd3":r.by==="u2"?"cd2":"cd1"});
  draw("demo_shufersal","שופרסל דיל",[["חלב 3% 1 ל'",6.9],["לחם אחיד",8.5],["ביצים L",14.9],["עוף שלם",54.9],["ירקות ופירות",87.4],["מוצרי ניקיון",62],["קפה ופינוקים",178]]);
  return s;
}

/* ================= add to the home screen ================= */
// iPhone and iPad (an iPad can present itself as a Mac)
const IOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
// what the phone calls its quick unlock
const BIO=IOS?"זיהוי פנים":"טביעת אצבע";
const BIO_ICON=IOS?'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 9v1M15 9v1M12 9v4h-1M9 16c1.7 1.3 4.3 1.3 6 0"/></svg>'
  :'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7.5 4.6A8.5 8.5 0 0 1 20.5 12v1M3.5 12a8.5 8.5 0 0 1 1.4-4.7M7 12a5 5 0 0 1 10 0v1.5c0 2.3-.6 4.5-1.6 6.3M12 11.5v2c0 3-1 5.7-2.6 7.6M4 16c.6-1.2 1-2.6 1-4M8.2 20.3C9.5 18.4 10 16 10 13.5"/></svg>';
const ICON_PHONE='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 7v7M9 11l3 3 3-3"/></svg>';
const installed=()=>NATIVE||matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
let installEvt=null; // Chrome and Edge: their own install window, saved for the button
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvt=e;if(typeof render==="function")render()});
window.addEventListener("appinstalled",()=>{installEvt=null;if(typeof render==="function")render();toast("קופה קטנה נוספה למסך הבית")});
function installSteps(){
  const ua=navigator.userAgent;
  const SH='<svg class="ii" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="שיתוף"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/></svg>';
  const ADD='<svg class="ii" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  if(IOS)return `<ol><li>${/CriOS|FxiOS|EdgiOS/.test(ua)?`לוחצים על כפתור השיתוף ${SH} שבשורת הכתובת.`:`לוחצים על כפתור השיתוף ${SH}. אם הוא לא מופיע, לוחצים קודם על <b>⋯</b> שליד שורת הכתובת.`}</li>
    <li>גוללים ובוחרים <b>הוספה למסך הבית</b> ${ADD}</li>
    <li>לוחצים <b>הוספה</b>. מעכשיו פותחים את קופה קטנה מהאייקון שבמסך הבית.</li></ol>`;
  if(/android/i.test(ua))return `<ol><li>פותחים את תפריט הדפדפן: שלוש הנקודות <b>⋮</b> למעלה.</li><li>בוחרים <b>התקנת אפליקציה</b> או <b>הוספה למסך הבית</b>.</li><li>מאשרים. מעכשיו פותחים את קופה קטנה מהאייקון.</li></ol>`;
  if(/Macintosh/.test(ua)&&/Safari/.test(ua)&&!/Chrome|Edg|Firefox/.test(ua))return `<ol><li>בתפריט <b>קובץ</b> (File) שבראש המסך בוחרים <b>הוספה ל-Dock</b> (Add to Dock).</li><li>לוחצים <b>הוספה</b>. קופה קטנה תופיע ב-Dock.</li></ol>`;
  return `<ol><li>בשורת הכתובת לוחצים על סמל ההתקנה, או פותחים את תפריט הדפדפן.</li><li>בוחרים <b>התקנת קופה קטנה</b> או <b>הוספה למסך הבית</b>.</li></ol>`;
}
async function openInstall(){
  if(installEvt){const e=installEvt;installEvt=null;
    try{await e.prompt();const r=await e.userChoice;if(r&&r.outcome==="accepted")toast("קופה קטנה נוספה למסך הבית")}catch{}
    render();return}
  const hasData=S.expenses.length||(S.items||[]).length||(S.incomes||[]).length;
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">הוספה למסך הבית</h3>${xBtn}</div>
   <div class="howto howsteps"><div>ככה קופה קטנה נפתחת בלחיצה אחת, במסך מלא כמו כל אפליקציה.${IOS?" באייפון זה גם שומר על הנתונים: ספארי עלול למחוק נתונים של אתר שלא נכנסו אליו כמה ימים, ואפליקציה במסך הבית שומרת לאורך זמן.":""}</div>
   ${installSteps()}
   ${IOS&&hasData?`<div class="howtip"><b>כבר רשמתם כאן נתונים?</b> באייפון, האפליקציה שבמסך הבית שומרת בנפרד מספארי, ולכן היא עלולה להיפתח ריקה. לפני שמוסיפים כדאי לשמור גיבוי. אחר כך פותחים את קופה קטנה מהמסך הבית, ובהגדרות בוחרים <b>שחזור מגיבוי</b>.</div><button class="btn" id="instBackup">שמירת גיבוי</button>`:""}</div>`);
  if($("instBackup"))$("instBackup").onclick=()=>backupAll();
}
// a row in the settings, and a card on the home screen until it is added or put off
function installRow(){
  if(installed()||DEMO)return "";
  return `<button class="set-item" data-xact="install"><div class="si">${ICON_PHONE}</div><div><b>הוספה למסך הבית</b><small>נפתחת בלחיצה אחת, כמו כל אפליקציה</small></div>${ICON.chev}</button>`;
}
function installCard(){
  if(installed()||DEMO||!(IOS||installEvt))return "";
  try{if(localStorage.getItem("kupa-install-off")==="1")return ""}catch{}
  return `<section class="card install-card"><div class="ic">${ICON_PHONE}</div><div class="it"><b>הוספה למסך הבית</b><small>${IOS?"באייפון ככה הנתונים נשמרים לאורך זמן, והאפליקציה נפתחת בלחיצה אחת.":"פותחים בלחיצה אחת, כמו כל אפליקציה."}</small></div>
   <div class="btn-row"><button class="btn primary" data-xact="install">איך מוסיפים</button><button class="btn" data-xact="installoff">לא עכשיו</button></div></section>`;
}

/* ================= onboarding ================= */
const TERMS_V="2026-12-04";
function maybeOnboard(){
  if(DEMO)return;
  let seen=false;try{seen=localStorage.getItem("kupa-onboarded")==="1"}catch{}
  // one thing per launch: the terms notice first, the lock offer on a later launch
  if(seen||S.expenses.length){if(!legalNotice())lockOffer();return}
  showOnboarding();
}
function lockOffer(){
  let asked=false;try{asked=localStorage.getItem("kupa-lock-offer")==="1"}catch{}
  if(DEMO||asked||Lock.cfg())return;
  setTimeout(()=>{
    // busy right now: ask on the next launch instead
    if($("sheet").classList.contains("on")||$("lockScr"))return;
    openLockSettings(true);
  },1200);
}
function legalNotice(){
  let v="";try{v=localStorage.getItem("kupa-terms")||""}catch{}
  if(v===TERMS_V)return false;
  setTimeout(()=>{
    // busy right now (a sheet, another message, or the lock screen): try again on the next launch
    if($("sheet").classList.contains("on")||$("toast").classList.contains("on")||$("lockScr"))return;
    try{localStorage.setItem("kupa-terms",TERMS_V)}catch{}
    toast(v?"מדיניות הפרטיות ותנאי השימוש עודכנו":"נוספו לאפליקציה תנאי שימוש ומדיניות פרטיות","לקריאה",()=>openUrl("legal.html"));
  },1500);
  return true;
}
function showOnboarding(){
  const steps=[
    ["💳","רושמים הוצאה בשתי שניות","סכום, שם העסק, וזהו. הקטגוריה נבחרת לבד, ואפשר לצרף קבלה או פשוט להגיד את ההוצאה בקול."],
    ["📊","רואים לאן הכסף הולך","תקציב לחודש ולכל קטגוריה, הכנסות מול הוצאות, יעדי חיסכון, ומנויים שהתייקרו."],
    ["🛡️","לא מפספסים אחריות","מצלמים חשבונית של מוצר, ומקבלים תזכורת לפני שהאחריות או זמן ההחזרה נגמרים."],
    IOS&&!installed()?["📲","פותחים מהמסך הבית","באייפון כדאי להוסיף את קופה קטנה למסך הבית ולפתוח אותה משם, עוד לפני שמתחילים לרשום. ככה היא נפתחת כמו אפליקציה, והנתונים נשמרים לאורך זמן.",1]:null,
    ["🔒","הכול נשאר אצלכם",`אין הרשמה, ומה שתרשמו נשמר רק בטלפון. אפשר גם לנעול את האפליקציה בקוד וב${BIO}.`]].filter(Boolean);
  let i=0;
  const draw=()=>{const[s1,t,d,how]=steps[i];
    openSheet(`<div class="onb"><div class="onb-ic">${s1}</div><h3 id="sheetTitle">${t}</h3><p>${d}</p>
     ${how?`<details class="onb-how"><summary>איך מוסיפים?</summary><div class="howto howsteps">${installSteps()}</div></details>`:""}
     <div class="onb-dots">${steps.map((_,k)=>`<i class="${k===i?"on":""}"></i>`).join("")}</div>
     ${i<steps.length-1?`<button class="save" id="onbNext">הבא</button><div class="del-row"><button class="btn" id="onbSkip">דילוג</button></div>`
     :`<button class="save" id="onbDemo">לנסות עם נתוני דוגמה</button><div class="del-row"><button class="btn" id="onbStart">להתחיל עם אפליקציה ריקה</button></div>
       <p class="legal-note">כל מה שתרשמו נשמר רק במכשיר שלכם. השימוש באפליקציה כפוף ל<a href="legal.html#terms" target="_blank" rel="noopener">תנאי השימוש</a> ול<a href="legal.html#privacy" target="_blank" rel="noopener">מדיניות הפרטיות</a>.</p>`}</div>`);
    const done=()=>{try{localStorage.setItem("kupa-onboarded","1");localStorage.setItem("kupa-terms",TERMS_V)}catch{}};
    if($("onbNext"))$("onbNext").onclick=()=>{i++;draw()};
    if($("onbSkip"))$("onbSkip").onclick=()=>{i=steps.length-1;draw()};
    if($("onbDemo"))$("onbDemo").onclick=()=>{done();startDemo()};
    // starting for real: offer the lock right away
    if($("onbStart"))$("onbStart").onclick=()=>{done();if(Lock.cfg())closeSheet();else openLockSettings(true)};
  };
  draw();
}

/* ================= incomes ================= */
const INC_SRC=[["salary","משכורת"],["side","עבודה נוספת"],["refund","החזר"],["gift","מתנה"],["other","אחר"]];
const incOf=id=>INC_SRC.find(x=>x[0]===id)||INC_SRC[4];
function monthIncomes(d=view){return(S.incomes||[]).filter(x=>x.date.startsWith(mkey(d)))}
function incomeStrip(spent){
  const inc=monthIncomes();const tot=inc.reduce((a,x)=>a+x.amount,0);
  if(!tot&&!(S.recurring||[]).some(r=>r.type==="income"))return `<button class="money-strip empty-strip" data-xact="income"><span>${ICON.plus} הוספת הכנסה, כדי לראות כמה נשאר בסוף החודש</span></button>`;
  const left=tot-spent;
  return `<button class="money-strip" data-xact="income"><div><small>הכנסות</small><b class="num" style="color:var(--good)">${fmt(tot)} ₪</b></div><div><small>הוצאות</small><b class="num">${fmt(spent)} ₪</b></div>${tot?`<div><small>${left>=0?"נשאר":"חסר"}</small><b class="num" style="color:${left>=0?"var(--good)":"var(--bad)"}">${fmt(Math.abs(left))} ₪</b></div>`:`<div><small>נשאר</small><b class="num">—</b></div>`}</button>`;
}
function openIncomes(){
  const inc=monthIncomes().slice().sort((a,b)=>b.date.localeCompare(a.date));
  const rec=(S.recurring||[]).filter(r=>r.type==="income");
  const names=memberNames();
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">הכנסות ב${MONTHS[view.getMonth()]}</h3>${xBtn}</div>
   <div class="manage">${inc.length?inc.map(x=>`<button class="row" data-inc="${esc(x.id)}" style="--c:var(--good)"><div class="cicon">💰</div><div class="what"><b>${esc(x.name||incOf(x.source)[1])}</b><small>${esc([incOf(x.source)[1],parseD(x.date).getDate()+" ב"+MONTHS[parseD(x.date).getMonth()],names[x.by]||""].filter(Boolean).join(" · "))}</small></div><div class="amt num" style="color:var(--good)">+${fmt2(x.amount)} ₪</div></button>`).join(""):'<div class="empty" style="padding:12px">עוד אין הכנסות בחודש הזה.</div>'}</div>
   ${rec.length?`<span class="label">הכנסות קבועות (נרשמות לבד כל חודש)</span><div class="manage">${rec.map(r=>`<button class="row" data-increc="${esc(r.id)}" style="--c:var(--good)"><div class="cicon">🔁</div><div class="what"><b>${esc(r.name)}</b><small>ב-${r.day} לכל חודש</small></div><div class="amt num">${fmt2(r.amount)} ₪</div></button>`).join("")}</div>`:""}
   <button class="save" id="incNew">+ הכנסה חדשה</button>`);
  $("sheet").querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>openIncomeForm(S.incomes.find(x=>x.id===b.dataset.inc)));
  $("sheet").querySelectorAll("[data-increc]").forEach(b=>b.onclick=()=>openIncRec(S.recurring.find(x=>x.id===b.dataset.increc)));
  $("incNew").onclick=()=>openIncomeForm(null);
}
// a salary that changed: edit it instead of stopping it and starting a new one
function openIncRec(r){
  if(!r)return;let src=r.cat||"salary";
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">עריכת הכנסה קבועה</h3>${xBtn}</div>
   <label class="field"><span style="font-family:var(--display);font-size:20px;color:var(--muted)">₪</span><input id="irAmt" inputmode="decimal" placeholder="0" aria-label="סכום חודשי" style="font-family:var(--display);font-size:22px;font-weight:600"></label>
   <div class="opts"><div class="seg" id="irSrc">${INC_SRC.map(([k,l])=>`<button type="button" data-s="${k}">${l}</button>`).join("")}</div></div>
   <label class="field"><input id="irName" maxlength="50" placeholder="תיאור" aria-label="תיאור"></label>
   <div class="opts"><label class="field"><span style="color:var(--muted);font-size:14px;white-space:nowrap">בכל</span><select id="irDay" aria-label="יום בחודש">${dayOpts()}</select></label></div>
   <p class="hint" style="margin:0">השינוי יחול מהפעם הבאה שההכנסה נרשמת. מה שכבר נרשם לא משתנה.</p>
   <button class="save" id="irSave">שמירה</button>
   <div class="del-row"><button class="btn danger" id="irDel">הפסקת ההכנסה הקבועה</button></div>`);
  const ds=()=>$("irSrc").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.s===src)));
  $("irSrc").querySelectorAll("button").forEach(b=>b.onclick=()=>{src=b.dataset.s;ds()});ds();
  $("irAmt").value=r.amount;$("irName").value=r.name||"";$("irDay").value=r.day||1;
  $("irSave").onclick=()=>{
    const amount=Math.round((parseFloat(String($("irAmt").value).replace(/[^\d.]/g,""))||0)*100)/100;if(!amount){toast("צריך להקליד סכום");return}
    Object.assign(r,{amount,cat:src,name:$("irName").value.trim()||incOf(src)[1],day:+$("irDay").value||1});
    save();runRecurring();render();openIncomes();toast("ההכנסה הקבועה עודכנה");
  };
  $("irDel").onclick=()=>openConfirm(`להפסיק את „${r.name}”?`,"ההכנסה לא תירשם יותר אוטומטית. מה שכבר נרשם נשאר.","הפסקה",()=>{S.recurring=S.recurring.filter(x=>x!==r);save();render();openIncomes();toast("ההכנסה הקבועה הופסקה")});
}
function openIncomeForm(x){
  let src=x?x.source:"salary";
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${x?"עריכת הכנסה":"הכנסה חדשה"}</h3>${xBtn}</div>
   <label class="field"><span style="font-family:var(--display);font-size:20px;color:var(--muted)">₪</span><input id="incAmt" inputmode="decimal" placeholder="0" style="font-family:var(--display);font-size:22px;font-weight:600"></label>
   <div class="opts"><div class="seg" id="incSrc">${INC_SRC.map(([k,l])=>`<button type="button" data-s="${k}">${l}</button>`).join("")}</div></div>
   <label class="field"><input id="incName" maxlength="50" placeholder="תיאור (לא חובה)"></label>
   <div class="opts"><label class="field"><input id="incDate" type="date"></label>
   ${x?"":`<label class="wcheck" style="flex:1 1 160px"><input type="checkbox" id="incRec"><span>חוזרת כל חודש</span></label>`}</div>
   <button class="save" id="incSave">שמירה</button>${x?'<div class="del-row"><button class="btn danger" id="incDel">מחיקה</button></div>':""}`);
  const ds=()=>$("incSrc").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.s===src)));
  $("incSrc").querySelectorAll("button").forEach(b=>b.onclick=()=>{src=b.dataset.s;ds();if(src==="salary"&&$("incRec"))$("incRec").checked=true});ds();
  $("incAmt").value=x?x.amount:"";$("incName").value=x?x.name||"":"";$("incDate").value=x?x.date:today();
  if($("incRec"))$("incRec").checked=src==="salary";
  setTimeout(()=>$("incAmt").focus(),300);
  $("incSave").onclick=()=>{
    const amount=Math.round((parseFloat(String($("incAmt").value).replace(/[^\d.]/g,""))||0)*100)/100;if(!amount){toast("צריך להקליד סכום");return}
    const date=$("incDate").value||today(),name=$("incName").value.trim();
    S.incomes=S.incomes||[];
    if(x)Object.assign(x,{amount,source:src,name,date});
    else{
      const me=(typeof Sync!=="undefined"&&Sync.on)?Sync.uid:undefined;
      if($("incRec")&&$("incRec").checked){const r={id:"ri"+uid(),type:"income",name:name||incOf(src)[1],amount,day:parseD(date).getDate(),cat:src,method:"transfer",start:date.slice(0,7),done:[],by:me};S.recurring.push(r);runRecurring()}
      else S.incomes.push({id:"i"+uid(),amount,source:src,name,date,by:me,ts:Date.now()});
    }
    save();render();openIncomes();toast(x?"ההכנסה עודכנה":`נרשמה הכנסה של ${fmt2(amount)} ₪`);
  };
  if($("incDel"))$("incDel").onclick=()=>{S.incomes=S.incomes.filter(y=>y!==x);save();render();openIncomes();toast("ההכנסה נמחקה")};
}

/* ================= savings goals ================= */
const GOAL_ICONS=["✈️","🛟","💻","🚗","🏠","💍","🎓","👶","🎸","🏖️","📱","🎁"];
function goalsCard(){
  const g=S.goals||[];
  if(!g.length)return "";
  return `<section class="card"><div class="card-h"><h2>יעדי חיסכון</h2><button class="more" data-xact="goalnew">+ יעד</button></div><div class="goals">${g.map(x=>{const p=Math.min(1,x.saved/x.target);return `<button class="goal" data-goal="${esc(x.id)}" style="--c:${esc(x.color||COLORS[2])}"><div class="cicon">${esc(x.icon)}</div><div class="gbody"><div class="glbl"><b>${esc(x.name)}</b><span class="num">${fmt(x.saved)} / ${fmt(x.target)} ₪</span></div><div class="tr"><i style="width:${p*100}%"></i></div><small>${p>=1?"היעד הושג!":`נשארו ${fmt(x.target-x.saved)} ₪ · ${Math.round(p*100)}%`}</small></div></button>`}).join("")}</div></section>`;
}
function openGoal(id){
  const x=id?(S.goals||[]).find(g=>g.id===id):null;
  const st={icon:x?x.icon:GOAL_ICONS[0],color:x?x.color:COLORS[(S.goals||[]).length%COLORS.length]};
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${x?esc(x.name):"יעד חיסכון חדש"}</h3>${xBtn}</div>
   ${x?`<div class="wticket"><div class="wbig num">${fmt(x.saved)} ₪ <span style="font-size:16px;color:var(--muted);font-weight:500">מתוך ${fmt(x.target)} ₪</span></div><div class="wbar" style="margin-top:10px"><i style="width:${Math.min(1,x.saved/x.target)*100}%;background:${esc(x.color)}"></i></div></div>
   <span class="label">הפקדה או משיכה</span><div class="opts"><label class="field"><span style="color:var(--muted)">₪</span><input id="gDep" inputmode="decimal" placeholder="0"></label><button class="btn primary" id="gIn">הפקדה</button><button class="btn" id="gOut">משיכה</button></div><hr style="border:0;border-top:1px solid var(--line);margin:16px 0 0">`:""}
   <label class="label" for="gName">שם היעד</label><label class="field" style="margin-top:6px"><input id="gName" maxlength="30" placeholder="למשל: חופשה ביוון"></label>
   <div class="opts"><label class="field"><span style="color:var(--muted);white-space:nowrap">יעד ₪</span><input id="gTarget" inputmode="numeric"></label><label class="field"><span style="color:var(--muted);white-space:nowrap">כבר נחסך ₪</span><input id="gSaved" inputmode="numeric"></label></div>
   <span class="label">סמל</span><div class="emojis" id="gEmo"></div>
   <button class="save" id="gSave">שמירה</button>${x?'<div class="del-row"><button class="btn danger" id="gDel">מחיקת היעד</button></div>':""}`);
  const drawE=()=>{$("gEmo").innerHTML=GOAL_ICONS.map(e=>`<button type="button" data-e="${e}" aria-pressed="${e===st.icon}">${e}</button>`).join("");$("gEmo").querySelectorAll("button").forEach(b=>b.onclick=()=>{st.icon=b.dataset.e;drawE()})};drawE();
  $("gName").value=x?x.name:"";$("gTarget").value=x?x.target:"";$("gSaved").value=x?x.saved:"";
  const num=id=>parseFloat(String($(id).value).replace(/[^\d.]/g,""))||0;
  if(x){const mv=sign=>{const a=num("gDep");if(!a){toast("צריך להקליד סכום");return}if(sign<0&&a>x.saved+.001){toast(x.saved>0?`אפשר למשוך עד ${fmt2(x.saved)} ₪`:"עוד אין כסף בצד ליעד הזה");return}
    x.saved=Math.max(0,Math.round((x.saved+sign*a)*100)/100);save();render();openGoal(x.id);toast(sign>0?(x.saved>=x.target?"כל הכבוד! היעד הושג 🎉":`הופקדו ${fmt2(a)} ₪`):`נמשכו ${fmt2(a)} ₪`)};$("gIn").onclick=()=>mv(1);$("gOut").onclick=()=>mv(-1)}
  $("gSave").onclick=()=>{const name=$("gName").value.trim(),target=num("gTarget");if(!name||!target){toast("צריך שם וסכום יעד");return}
    S.goals=S.goals||[];if(x)Object.assign(x,{name,target,saved:num("gSaved"),icon:st.icon});else S.goals.push({id:"g"+uid(),name,target,saved:num("gSaved"),icon:st.icon,color:st.color});
    save();closeSheet();render();toast(x?"היעד עודכן":"היעד נוסף")};
  if($("gDel"))$("gDel").onclick=()=>{S.goals=S.goals.filter(g=>g!==x);save();closeSheet();render();toast("היעד נמחק")};
}

/* ================= category budgets ================= */
function catSpend(d=view){const m={};monthItems(d).forEach(e=>m[e.cat]=(m[e.cat]||0)+e.amount);return m}
function budgetAlerts(){
  if(mkey(view)!==mkey(new Date()))return "";
  const sp=catSpend();const out=S.cats.filter(c=>c.budget>0&&sp[c.id]>=c.budget*.85).map(c=>{const over=sp[c.id]>c.budget;return `<button class="walert" data-tab-go="stats" style="${over?"background:color-mix(in srgb,var(--bad) 12%,var(--surface))":""}"><span class="wai" style="${over?"background:var(--bad)":""}">${esc(c.icon)}</span><div><b>${over?`חריגה בתקציב ${esc(c.name)}`:`התקציב של ${esc(c.name)} כמעט נגמר`}</b><small class="num">${fmt(sp[c.id])} ₪ מתוך ${fmt(c.budget)} ₪${over?` · ${fmt(sp[c.id]-c.budget)} ₪ מעל`:""}</small></div></button>`});
  return out.slice(0,2).join("");
}
function catBudgetsCard(){
  const sp=catSpend();const cs=S.cats.filter(c=>c.budget>0);
  if(!cs.length)return `<button class="insight" data-xact="cats" style="width:100%;text-align:start"><div class="ii">${ICON.plus}</div><div><b>תקציב לכל קטגוריה:</b> אפשר להגדיר למשל 2,000 ₪ לסופר, ולקבל התראה כשמתקרבים.</div></button>`;
  const dim=new Date(view.getFullYear(),view.getMonth()+1,0).getDate();const isCur=mkey(view)===mkey(new Date());const pace=isCur?new Date().getDate()/dim:1;
  return `<section class="card"><div class="card-h"><h2>תקציב לפי קטגוריה</h2><button class="more" data-xact="cats">עריכה</button></div><div class="cbars">${cs.map(c=>{const v=sp[c.id]||0,p=v/c.budget;const col=p>1?"var(--bad)":p>pace+.1?"var(--warn)":"var(--good)";return `<div class="cbar" style="--c:${col}"><div class="cicon" style="--c:${esc(c.color)}">${esc(c.icon)}</div><div><div class="lbl"><b>${esc(c.name)}</b><span class="num">${fmt(v)} / ${fmt(c.budget)} ₪</span></div><div class="tr" style="position:relative"><i style="width:${Math.min(1,p)*100}%"></i>${isCur?`<span class="pace" style="right:${pace*100}%"></span>`:""}</div></div><div class="v num" style="color:${col}">${p>1?"+"+fmt(v-c.budget):fmt(c.budget-v)} ₪</div></div>`}).join("")}</div><p class="hint">הקו האנכי מראה איפה הייתם אמורים להיות לפי היום בחודש.</p></section>`;
}

/* ================= split between members ================= */
function splitCard(){
  const names=memberNames();const ids=Object.keys(names);if(ids.length<2)return "";
  const items=monthItems();const paid={};ids.forEach(u=>paid[u]=0);let other=0;
  items.forEach(e=>{if(e.by&&paid[e.by]!==undefined)paid[e.by]+=e.amount;else other+=e.amount});
  const total=ids.reduce((a,u)=>a+paid[u],0);const share=total/ids.length;
  const bal=ids.map(u=>({u,d:paid[u]-share})).sort((a,b)=>a.d-b.d);
  let msg="";if(ids.length===2){const [lo,hi]=bal;msg=Math.abs(lo.d)<1?"אתם בדיוק מאוזנים החודש 👌":`<b>${esc(names[lo.u])}</b> צריך/ה להעביר ל<b>${esc(names[hi.u])}</b> <b class="num">${fmt(-lo.d)} ₪</b> כדי שתתחלקו שווה בשווה.`}
  return `<section class="card"><div class="card-h"><h2>מי שילם כמה</h2><span>${MONTHS[view.getMonth()]}</span></div>
   <div class="split">${ids.map(u=>`<div><span class="avatar">${esc((names[u]||"?").slice(0,1))}</span><b>${esc(names[u])}</b><span class="num">${fmt(paid[u])} ₪</span><small>${total?Math.round(paid[u]/total*100):0}%</small></div>`).join("")}</div>
   ${msg?`<div class="insight" style="margin-top:12px"><div class="ii">⚖️</div><div>${msg}</div></div>`:""}</section>`;
}

/* ================= subscriptions detection ================= */
function detectSubs(){
  const now=new Date();const months=[0,1,2,3].map(i=>mkey(new Date(now.getFullYear(),now.getMonth()-i,1)));
  const recNames=new Set((S.recurring||[]).map(r=>norm(r.name)));
  const g={};
  S.expenses.filter(e=>!e.recur&&!e.inst&&e.merchant&&months.includes(e.date.slice(0,7))).forEach(e=>{const k=norm(e.merchant);(g[k]=g[k]||{m:e.merchant,list:[]}).list.push(e)});
  const out=[];
  for(const k in g){
    if(recNames.has(k))continue;
    const l=g[k].list.sort((a,b)=>a.date.localeCompare(b.date));
    const byM={};l.forEach(e=>{const mk=e.date.slice(0,7);(byM[mk]=byM[mk]||[]).push(e)});
    const ms=Object.keys(byM);if(ms.length<3||ms.some(m=>byM[m].length>1))continue;
    // a subscription charges the same amount every month; at most one price change (old price, then new price)
    const amts=l.map(e=>Math.round(e.amount*100));const distinct=[...new Set(amts)];
    if(distinct.length>2||Math.max(...amts)>150000)continue;
    if(distinct.length===2){const sw=amts.findIndex(a=>a!==amts[0]);if(amts.slice(sw).some(a=>a!==amts[sw]))continue;if(Math.max(...amts)>Math.min(...amts)*1.5)continue}
    const last=l[l.length-1],prev=l[l.length-2];
    out.push({k,m:g[k].m,amount:last.amount,day:parseD(last.date).getDate(),cat:last.cat,rise:prev&&last.amount>prev.amount*1.02?{from:prev.amount,to:last.amount}:null});
  }
  return out;
}
function subsCard(){
  const subs=detectSubs();
  const rises=[];
  (S.recurring||[]).filter(r=>r.type!=="income").forEach(r=>{const l=S.expenses.filter(e=>e.recur===r.id).sort((a,b)=>a.date.localeCompare(b.date));if(l.length>=2&&l[l.length-1].amount>l[l.length-2].amount*1.02)rises.push({m:r.name,from:l[l.length-2].amount,to:l[l.length-1].amount})});
  if(!subs.length&&!rises.length)return "";
  const yearly=subs.reduce((a,s)=>a+s.amount,0)*12;
  return `<section class="card"><div class="card-h"><h2>נראה כמו מנוי</h2><span>חיוב שחוזר כל חודש</span></div>
   ${subs.map(s=>{const c=catOf(s.cat);return `<div class="rowx"><div class="row" style="--c:${esc(c.color)}"><div class="cicon">${esc(c.icon)}</div><div class="what"><b>${esc(s.m)}${s.rise?' <span class="tag" style="background:color-mix(in srgb,var(--bad) 14%,var(--surface));color:var(--bad)">התייקר</span>':""}</b><small class="num">${s.rise?`מ-${fmt2(s.rise.from)} ל-${fmt2(s.rise.to)} ₪ בחודש`:`${fmt2(s.amount)} ₪ בחודש · ${fmt(s.amount*12)} ₪ בשנה`}</small></div></div><button class="btn" data-subfix="${esc(s.k)}" style="padding:8px 12px;font-size:13px">להפוך לקבוע</button></div>`}).join("")}
   ${rises.map(r=>`<div class="insight" style="margin-top:8px"><div class="ii">↑</div><div><b>${esc(r.m)}</b> התייקר מ-${fmt2(r.from)} ל-${fmt2(r.to)} ₪. אולי שווה לבדוק אם עדיין צריך אותו.</div></div>`).join("")}
   ${subs.length>1?`<p class="hint">ביחד: ${fmt(yearly)} ₪ בשנה על מנויים שלא סימנתם כקבועים.</p>`:""}</section>`;
}
function subToRecurring(k){
  const s=detectSubs().find(x=>x.k===k);if(!s)return;
  const t=new Date();
  S.recurring.push({id:uid(),name:s.m,amount:s.amount,day:s.day,cat:s.cat,method:"credit",start:mkey(new Date(t.getFullYear(),t.getMonth()+(s.day<=t.getDate()?1:0),1)),done:[]});
  save();render();toast(`${s.m} נוסף להוצאות הקבועות`);
}

/* ================= monthly summary ================= */
function summaryBanner(){
  const n=new Date();if(mkey(view)!==mkey(n)||n.getDate()>7)return "";
  const pm=new Date(n.getFullYear(),n.getMonth()-1,1);
  if(!S.expenses.some(e=>e.date.startsWith(mkey(pm))))return "";
  let seen="";try{seen=localStorage.getItem("kupa-sum-seen")||""}catch{}
  if(seen===mkey(pm))return "";
  return `<button class="sum-banner" data-xact="summary"><span>📬</span><div><b>הסיכום של ${MONTHS[pm.getMonth()]} מוכן</b><small>כמה הוצאתם, מה השתנה ומה כדאי לשים לב</small></div>${ICON.chev}</button>`;
}
function summaryData(d){
  const pm=new Date(d.getFullYear(),d.getMonth()-1,1);
  const items=monthItems(d),prev=monthItems(pm);const total=sum(items),ptotal=sum(prev);
  const inc=monthIncomes(d).reduce((a,x)=>a+x.amount,0);
  const bc=catSpend(d),pc=catSpend(pm);
  const cats=Object.keys(bc).map(id=>({id,name:catOf(id).name,icon:catOf(id).icon,v:bc[id],pv:pc[id]||0,budget:catOf(id).budget||0})).sort((a,b)=>b.v-a.v);
  const grew=cats.filter(c=>c.pv>0).map(c=>({...c,diff:c.v-c.pv})).sort((a,b)=>b.diff-a.diff)[0];
  const byMer={};items.filter(e=>e.merchant).forEach(e=>{const k=norm(e.merchant);(byMer[k]=byMer[k]||{m:e.merchant,t:0,n:0});byMer[k].t+=e.amount;byMer[k].n++});
  const top=Object.values(byMer).sort((a,b)=>b.t-a.t).slice(0,5);
  const biggest=items.slice().sort((a,b)=>b.amount-a.amount)[0];
  return{d,pm,items,total,ptotal,inc,cats,grew,top,biggest,budget:S.budget,saved:inc-total};
}
function openSummary(d){
  d=d||new Date(new Date().getFullYear(),new Date().getMonth()-1,1);
  try{localStorage.setItem("kupa-sum-seen",mkey(d))}catch{}
  const s=summaryData(d);const diff=s.ptotal?(s.total-s.ptotal)/s.ptotal:0;
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">הסיכום של ${MONTHS[d.getMonth()]} ${d.getFullYear()}</h3>${xBtn}</div>
   <div class="sum-grid"><div><small>הוצאות</small><b class="num">${fmt(s.total)} ₪</b>${s.ptotal?`<em class="num" style="color:${diff>0?"var(--bad)":"var(--good)"}">${diff>0?"↑":"↓"} ${Math.abs(Math.round(diff*100))}% מ${MONTHS[s.pm.getMonth()]}</em>`:""}</div>
   <div><small>הכנסות</small><b class="num">${fmt(s.inc)} ₪</b></div>${s.inc?`<div><small>${s.saved>=0?"נחסך":"חסר"}</small><b class="num" style="color:${s.saved>=0?"var(--good)":"var(--bad)"}">${fmt(Math.abs(s.saved))} ₪</b></div>`:`<div><small>נחסך</small><b class="num">—</b><em style="color:var(--muted)">לא נרשמו הכנסות</em></div>`}
   <div><small>תקציב</small><b class="num">${s.budget?(s.total<=s.budget?"עמדתם בו ✓":"חריגה של "+fmt(s.total-s.budget)+" ₪"):"לא הוגדר"}</b></div></div>
   <span class="label">לאן הלך הכסף</span><div class="mlist">${s.cats.slice(0,6).map(c=>`<div><span>${esc(c.icon)} ${esc(c.name)}${c.budget&&c.v>c.budget?' <em style="color:var(--bad)">חריגה</em>':""}</span><b class="num">${fmt(c.v)} ₪</b></div>`).join("")}</div>
   ${s.grew&&s.grew.diff>50?`<div class="insight" style="margin-top:12px"><div class="ii">↑</div><div>הקטגוריה שהכי גדלה: <b>${esc(s.grew.name)}</b>, עם <bdi>${fmt(s.grew.diff)} ₪</bdi> יותר מ${MONTHS[s.pm.getMonth()]}.</div></div>`:""}
   ${s.biggest?`<div class="insight" style="margin-top:8px"><div class="ii">★</div><div>ההוצאה הכי גדולה: <b>${esc(s.biggest.merchant||catOf(s.biggest.cat).name)}</b>, <bdi>${fmt2(s.biggest.amount)} ₪</bdi>.</div></div>`:""}
   <div class="btn-row" style="margin-top:14px"><button class="btn primary" id="sumPdf">שמירה כקובץ PDF</button><button class="btn" id="sumPrint">הדפסה</button></div>`);
  $("sumPdf").onclick=()=>saveReport(d);
  $("sumPrint").onclick=()=>printReport(d);
}

/* ================= printable report ================= */
function printReport(d){
  d=d||view;const s=summaryData(d);
  let r=$("report");if(!r){r=document.createElement("div");r.id="report";document.body.append(r)}
  const rows=s.items.slice().sort((a,b)=>a.date.localeCompare(b.date));
  r.innerHTML=`<header><h1>קופה קטנה · דוח הוצאות</h1><p>${MONTHS[d.getMonth()]} ${d.getFullYear()} · הופק ב-${new Date().toLocaleDateString("he-IL")}${DEMO?" · נתוני דוגמה":""}</p></header>
   <table class="rep-kpi"><tr><th>הוצאות</th><th>הכנסות</th><th>יתרה</th><th>תקציב</th><th>מספר תנועות</th></tr><tr><td>${fmt2(s.total)} ₪</td><td>${fmt2(s.inc)} ₪</td><td>${fmt2(s.saved)} ₪</td><td>${s.budget?fmt(s.budget)+" ₪":"-"}</td><td>${s.items.length}</td></tr></table>
   <h2>לפי קטגוריה</h2><table><tr><th>קטגוריה</th><th>סכום</th><th>אחוז</th><th>תקציב</th><th>חודש קודם</th></tr>${s.cats.map(c=>`<tr><td>${esc(c.name)}</td><td>${fmt2(c.v)} ₪</td><td>${s.total?Math.round(c.v/s.total*100):0}%</td><td>${c.budget?fmt(c.budget)+" ₪":"-"}</td><td>${fmt2(c.pv)} ₪</td></tr>`).join("")}</table>
   <h2>כל התנועות</h2><table><tr><th>תאריך</th><th>עסק</th><th>קטגוריה</th><th>אמצעי</th><th>סכום</th></tr>${rows.map(e=>`<tr><td>${parseD(e.date).toLocaleDateString("he-IL")}</td><td>${esc(e.merchant)}${e.inst?` (${e.inst.i}/${e.inst.n})`:""}</td><td>${esc(catOf(e.cat).name)}</td><td>${esc(METHODS.find(m=>m.id===e.method)?.name||"")}</td><td>${fmt2(e.amount)} ₪</td></tr>`).join("")}</table>`;
  setTimeout(()=>{try{window.print()}catch{toast("הדפסה לא זמינה כאן")}},50);
}

/* ================= calendar (.ics) ================= */
function icsDate(d){return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())}
function icsEsc(s){return String(s||"").replace(/[\\,;]/g,m=>"\\"+m).replace(/\n/g,"\\n")}
function icsFor(items){
  const ev=[];const stamp=new Date().toISOString().replace(/[-:]/g,"").split(".")[0]+"Z";
  items.forEach(i=>{const s=wStatus(i);if(!s.end||s.left<0)return;
    const remind=new Date(s.end);remind.setDate(remind.getDate()-30);if(remind<new Date())remind.setTime(Date.now()+864e5);
    const nx=new Date(remind);nx.setDate(nx.getDate()+1);
    ev.push(["BEGIN:VEVENT",`UID:${i.id}-warranty@kupa`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${icsDate(remind)}`,`DTEND;VALUE=DATE:${icsDate(nx)}`,
      `SUMMARY:${icsEsc("האחריות על "+i.name+" נגמרת בעוד חודש")}`,`DESCRIPTION:${icsEsc(`האחריות מסתיימת ב-${wFmtD(s.end)}. ${i.store?`נקנה ב${/^[א-ת]/.test(i.store)?"":"-"}${i.store}. `:""}זה הזמן לבדוק שהכול עובד ולפנות למעבדה אם צריך.`)}`,
      "BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:PT9H",`DESCRIPTION:${icsEsc("אחריות: "+i.name)}`,"END:VALARM","END:VEVENT"].join("\r\n"))});
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//kupa//he","CALSCALE:GREGORIAN",...ev,"END:VCALENDAR"].join("\r\n");
}
function exportCalendar(items){
  const live=(items||S.items||[]).filter(i=>!i.archived&&wStatus(i).end&&wStatus(i).left>=0);
  if(!live.length){toast("אין מוצרים עם אחריות בתוקף");return}
  const ics=icsFor(live);
  if(NATIVE){Native.calendar(live);return}
  if(/iPhone|iPad|iPod/.test(navigator.userAgent)){location.href="data:text/calendar;charset=utf-8,"+encodeURIComponent(ics);return}
  download(live.length===1?`warranty-${live[0].id}.ics`:"kupa-warranties.ics",ics,"text/calendar;charset=utf-8");
  toast(live.length===1?"פותחים את הקובץ, והתזכורת נכנסת ליומן":`${live.length} תזכורות מוכנות ליומן`);
}

/* ================= statement import (credit card Excel / CSV) ================= */
/* Excel files are read by SheetJS inside a separate worker (xlsx-worker.js): a malformed file
   cannot reach the app's data, and a file that gets stuck is stopped after 20 seconds. */
function readSheetRows(buf){return new Promise((ok,bad)=>{
  let w;try{w=new Worker("xlsx-worker.js")}catch(e){bad(e);return}
  const t=setTimeout(()=>{w.terminate();bad(new Error("timeout"))},20000);
  w.onmessage=e=>{clearTimeout(t);w.terminate();const d=e.data||{};Array.isArray(d.rows)?ok(d.rows):bad(new Error(d.error||"parse"))};
  w.onerror=e=>{clearTimeout(t);w.terminate();bad(e)};
  w.postMessage(buf,[buf]);
})}
// Excel keeps dates as a day count from 30.12.1899 (day 25569 is 1.1.1970)
// (same rounding as SheetJS: a time a hair before midnight counts as the next day)
const XLDATE={SSF:{parse_date_code:v=>{let day=Math.floor(v),t=86400*(v-day),sec=Math.floor(t);if(t-sec>.9999&&++sec===86400)day++;const d=new Date((day-25569)*864e5);return{y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate()}}}};
function parseAnyDate(v,XL){
  if(v instanceof Date&&!isNaN(v))return iso(v);
  if(typeof v==="number"&&v>20000&&v<80000&&XL){const d=XL.SSF.parse_date_code(v);if(d)return d.y+"-"+pad(d.m)+"-"+pad(d.d)}
  const m=String(v||"").trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
  if(m){let y=+m[3];if(y<100)y+=2000;return y+"-"+pad(+m[2])+"-"+pad(+m[1])}
  const m2=String(v||"").match(/^(\d{4})-(\d{2})-(\d{2})/);if(m2)return m2[0];
  return null;
}
const parseMoney=v=>{if(typeof v==="number")return v;const s=String(v||"").replace(/[^\d.,\-]/g,"").replace(/,(?=\d{3}\b)/g,"").replace(",",".");const n=parseFloat(s);return isNaN(n)?null:n};
function findCols(row){
  const cells=row.map(c=>String(c||"").replace(/\s+/g," ").trim());
  const idx=re=>cells.findIndex(c=>re.test(c));
  const date=idx(/תאריך (ה)?עסקה|^תאריך$|תאריך רכישה/);
  const mer=idx(/שם בית (ה)?עסק|בית עסק|שם העסק|תיאור|פרטים/);
  let amt=idx(/סכום (ה)?חיוב|חיוב בש"?ח|סכום לחיוב/);if(amt<0)amt=idx(/^סכום$|סכום (ה)?עסקה|סכום בש"?ח/);
  // "סוג עסקה" often comes first and only says "תשלומים", so every note column is read
  const notes=cells.map((c,i)=>/הערות|פירוט נוסף|סוג עסקה/.test(c)?i:-1).filter(i=>i>=0);
  return date>=0&&mer>=0&&amt>=0?{date,mer,amt,notes}:null;
}
function parseStatement(rows,XL){
  const out=[];let cols=null;
  for(const r of rows){
    if(!r||!r.length)continue;
    const h=findCols(r);if(h){cols=h;continue}
    if(!cols)continue;
    const date=parseAnyDate(r[cols.date],XL);const merchant=String(r[cols.mer]||"").trim();const amount=parseMoney(r[cols.amt]);
    if(!date||!merchant||amount===null||/סה"?כ|סך הכל/.test(merchant))continue;
    // "תשלום 3 מתוך 10" keeps the purchase date, so payment 3 is filed two months later, like the app files its own installments
    const inst=cols.notes.map(i=>String(r[i]||"").match(INST_RE)).find(Boolean);
    const k=inst?+inst[1]:1;
    out.push({date:k>1&&k<=+inst[2]&&k<=120?addMonths(date,k-1):date,merchant,amount:Math.round(amount*100)/100,note:inst?inst[0].replace(/\s+/g," "):""});
  }
  return out;
}
const INST_RE=/תשלום\s*(\d+)\s*(?:מתוך|מ-)\s*(\d+)/;
// an expense that is already recorded for this statement row
function dupOf(t){
  const d=parseD(t.date);const n=norm(t.merchant);
  return S.expenses.find(e=>{
    if(Math.abs(e.amount-t.amount)>=.02)return false;
    const days=Math.abs((parseD(e.date)-d)/864e5);
    // a recurring expense and an Apple Pay payment name the business differently from the statement
    if(e.recur&&(e.method||"credit")==="credit")return days<=3;
    if(e.src==="wallet")return days<=1;
    return days<=3&&(!e.merchant||!n||norm(e.merchant).includes(n.slice(0,4))||n.includes(norm(e.merchant).slice(0,4)));
  })||null;
}
function openImport(){
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">ייבוא דף פירוט אשראי</h3>${xBtn}</div>
   <div class="howto"><div>מורידים מאתר חברת האשראי (ישראכרט, מקס, כאל, אמריקן אקספרס) את פירוט העסקאות כקובץ <b>אקסל</b> או <b>CSV</b>, ומעלים אותו כאן. כל העסקאות ייכנסו בבת אחת, עם קטגוריות, ובלי כפילויות עם מה שכבר רשמתם.</div>
   <div class="wdrop" id="impDrop"><div>${ICON.up}</div><div>גוררים לכאן את הקובץ או בוחרים אותו</div><button class="btn primary" id="impPick">בחירת קובץ</button></div>
   <div>הקובץ נקרא רק בתוך הטלפון שלכם, ולא נשלח לשום מקום.</div></div>
   <input type="file" id="impIn" accept=".xlsx,.xls,.csv,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>`);
  $("impPick").onclick=()=>$("impIn").click();
  $("impIn").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)readStatement(f)};
  const d=$("impDrop");d.ondragover=e=>{e.preventDefault();d.classList.add("over")};d.ondragleave=()=>d.classList.remove("over");d.ondrop=e=>{e.preventDefault();d.classList.remove("over");const f=e.dataTransfer.files[0];if(f)readStatement(f)};
}
async function readStatement(file){
  toast("קורא את הקובץ…");
  try{
    let rows=[],XL=null;
    if(/\.csv$/i.test(file.name)||file.type==="text/csv"){
      let txt=await file.text();if(txt.includes("�")){txt=new TextDecoder("windows-1255").decode(await file.arrayBuffer())}
      const sep=(txt.split("\n")[0].match(/;/g)||[]).length>(txt.split("\n")[0].match(/,/g)||[]).length?";":(txt.includes("\t")?"\t":",");
      rows=txt.split(/\r?\n/).map(l=>{const o=[];let cur="",q=false;for(const ch of l){if(ch==='"'){q=!q}else if(ch===sep&&!q){o.push(cur);cur=""}else cur+=ch}o.push(cur);return o});
    }else{
      rows=await readSheetRows(await file.arrayBuffer());XL=XLDATE;
    }
    const tx=parseStatement(rows,XL);
    if(!tx.length){toast("לא מצאנו עסקאות בקובץ. בדקו שזה קובץ הפירוט מחברת האשראי");return}
    previewImport(tx);
  }catch(e){toast("לא הצלחנו לקרוא את הקובץ")}
}
// opt (used by charge messages): title, note, add(t,ts) to record one row, after(list) once all rows are recorded
function previewImport(tx,opt={}){
  const list=tx.map((t,i)=>{const m=t.dup!==undefined?null:dupOf(t);return{...t,i,dup:t.dup!==undefined?t.dup:!!m,recurDup:t.recurDup||!!(m&&m.recur),refund:t.amount<0,cat:autoCat(t.merchant)||"other"}});
  list.forEach(t=>t.on=t.on!==undefined&&!t.dup?t.on:!t.dup&&!t.refund&&t.amount>0);
  const draw=()=>{
    const on=list.filter(t=>t.on);
    openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${esc(opt.title||(list.length===1?"נמצאה עסקה אחת":`נמצאו ${list.length} עסקאות`))}</h3>${xBtn}</div>
     <p class="hint" style="margin:0 0 8px">${esc(opt.note||"")}${(n=>n===1?"עסקה אחת כבר רשומה אצלכם ולא תיובא שוב. ":n?`${n} כבר רשומות אצלכם ולא יובאו שוב. `:"")(list.filter(t=>t.dup).length)}${(n=>n===1?"זיכוי אחד לא יובא. ":n?`${n} זיכויים לא יובאו. `:"")(list.filter(t=>t.refund).length)}אפשר לבטל סימון של עסקאות שלא רוצים.</p>
     <div class="imp-list">${list.map(t=>{const c=catOf(t.cat);return `<label class="imp-row${t.dup||t.refund||t.lock?" off":""}"><input type="checkbox" data-imp="${t.i}" ${t.on?"checked":""}${t.lock?" disabled":""}><span class="cicon" style="--c:${esc(c.color)};width:30px;height:30px;font-size:15px">${esc(c.icon)}</span><span class="imp-what"><b>${esc(t.merchant||c.name)}</b><small>${parseD(t.date).getDate()}/${parseD(t.date).getMonth()+1} · ${esc(c.name)}${t.cardName?" · "+esc(t.cardName):""}${t.dup?(t.recurDup?" · כבר רשום כהוצאה קבועה":" · כבר רשום"):""}${t.refund?" · זיכוי":""}${t.label?" · "+esc(t.label):""}</small></span><span class="num imp-amt">${t.amtText?esc(t.amtText):fmt2(t.amount)+" ₪"}</span></label>`}).join("")}</div>
     <button class="save" id="impGo" ${on.length?"":"disabled"}>${on.length===1?"ייבוא עסקה אחת":"ייבוא "+on.length+" עסקאות"} · ${fmt(on.reduce((a,t)=>a+t.amount,0))} ₪</button>`);
    $("sheet").querySelectorAll("[data-imp]").forEach(b=>b.onchange=()=>{list[+b.dataset.imp].on=b.checked;const n=list.filter(t=>t.on);$("impGo").disabled=!n.length;$("impGo").textContent=`${n.length===1?"ייבוא עסקה אחת":"ייבוא "+n.length+" עסקאות"} · ${fmt(n.reduce((a,t)=>a+t.amount,0))} ₪`});
    $("impGo").onclick=()=>{const n=list.filter(t=>t.on);const ts=Date.now();
      n.forEach((t,k)=>opt.add?opt.add(t,ts+k):S.expenses.push({id:uid(),amount:t.amount,cat:t.cat,merchant:t.merchant,note:INST_RE.test(t.note||"")?t.note:"",date:t.date,method:"credit",imported:true,ts:ts+k}));
      if(opt.after)opt.after(list);
      save();closeSheet();const last=n.map(t=>t.date).sort().pop();if(last){const d=parseD(last);view=new Date(d.getFullYear(),d.getMonth(),1)}tab="history";render();toast(n.length===1?"יובאה עסקה אחת":`יובאו ${n.length} עסקאות`)};
  };
  draw();
}

/* ================= voice entry ================= */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function afterOpenAdd(){
  // currency chip + mic in the add sheet
  const e=F.id?S.expenses.find(x=>x.id===F.id):null;
  F.cur=e&&e.orig?e.orig.cur:"ILS";F.rate=e&&e.orig?e.orig.rate:1;
  if(e&&e.orig)F.amount=String(e.orig.amount);
  const disp=document.querySelector(".amount-disp .cur");
  if(disp){disp.setAttribute("role","button");disp.setAttribute("tabindex","0");disp.title="החלפת מטבע";disp.classList.add("curbtn");disp.onclick=openCurrency;disp.onkeydown=ev=>{if(ev.key==="Enter")openCurrency()}}
  const head=document.querySelector("#sheet .sheet-h");
  if(SR&&head&&!F.id){const b=document.createElement("button");b.className="x mic";b.id="micBtn";b.setAttribute("aria-label","רישום בקול");b.innerHTML=ICON.mic;head.insertBefore(b,head.lastElementChild);b.onclick=startVoice}
  drawAmount();
}
function afterDrawAmount(){
  const disp=document.querySelector(".amount-disp .cur");if(!disp||!F)return;
  const sym={ILS:"₪",USD:"$",EUR:"€",GBP:"£"}[F.cur||"ILS"];disp.textContent=sym;
  if(F.cur&&F.cur!=="ILS"){const n=parseFloat(F.amount)||0;const ils=n*(F.rate||0);
    $("instNote").innerHTML=`<button type="button" class="ratebtn" id="rateBtn">${n?`≈ ${fmt2(ils)} ₪ · `:""}שער ${F.rate?F.rate.toFixed(3):"?"} ${ICON.chev}</button>`;$("rateBtn").onclick=openCurrency;
    $("fSave").textContent=n?`שמירה · ${fmt2(ils)} ₪`:"שמירה";$("fSave").disabled=!(n&&F.rate)}
}
let voiceRec=null;
function startVoice(){
  if(!SR)return;
  if(voiceRec){voiceRec.stop();return}
  const r=new SR();r.lang="he-IL";r.interimResults=true;r.maxAlternatives=1;voiceRec=r;
  const b=$("micBtn");b.classList.add("on");
  let final="";
  $("instNote").textContent="מקשיב… למשל: „ארבעים שקל בארומה”";
  r.onresult=ev=>{let t="";for(const x of ev.results)t+=x[0].transcript;$("instNote").textContent="„"+t+"”";if(ev.results[ev.results.length-1].isFinal)final=t};
  r.onerror=ev=>{toast(ev.error==="not-allowed"?"צריך לאשר גישה למיקרופון":"לא שמענו. נסו שוב")};
  r.onend=()=>{voiceRec=null;if(b)b.classList.remove("on");if(final)applyVoice(final);else drawAmount()};
  try{r.start()}catch{voiceRec=null;b.classList.remove("on")}
}
const HEB_NUM={"אחד":1,"אחת":1,"שתיים":2,"שניים":2,"שלוש":3,"שלושה":3,"ארבע":4,"ארבעה":4,"חמש":5,"חמישה":5,"שש":6,"שישה":6,"שבע":7,"שבעה":7,"שמונה":8,"תשע":9,"תשעה":9,"עשר":10,"עשרה":10,"עשרים":20,"שלושים":30,"ארבעים":40,"חמישים":50,"שישים":60,"שבעים":70,"שמונים":80,"תשעים":90,"מאה":100,"מאתיים":200,"אלף":1000,"אלפיים":2000};
function parseVoiceLocal(t){
  let s=" "+t.replace(/[₪,]/g," ")+" ";
  let amount=null;const m=s.match(/(\d+(?:[.]\d+)?)/);
  if(m)amount=parseFloat(m[1]);
  else{let total=0,cur=0;s.split(/\s+/).forEach(w=>{const w2=w.replace(/^ו/,"");if(HEB_NUM[w2]!==undefined){const v=HEB_NUM[w2];if(v===100||v===1000){cur=(cur||1)*v;total+=cur;cur=0}else if(v>=200)total+=v;else cur+=v}});total+=cur;if(total)amount=total}
  let method=null;if(/מזומן/.test(s))method="cash";else if(/ביט|פייבוקס/.test(s))method="bit";else if(/אשראי|כרטיס/.test(s))method="credit";
  let merchant="";const mm=s.replace(/\s(?:ו?(?:אחד|אחת|שתיים|שניים|שלוש|שלושה|ארבע|ארבעה|חמש|חמישה|שש|שישה|שבע|שבעה|שמונה|תשע|תשעה|עשר|עשרה|עשרים|שלושים|ארבעים|חמישים|שישים|שבעים|שמונים|תשעים|מאה|מאתיים|אלף|אלפיים))(?=\s)/g," ").match(/(?:\sב-?|\sאצל\s)\s*([^\d]+?)(?:\s(?:ב|ב-)?(?:מזומן|אשראי|ביט|כרטיס)|\s*$)/);
  if(mm)merchant=mm[1].replace(/^(שקל|שקלים|ש"ח)\s*/,"").replace(/\s(שקל|שקלים)$/,"").trim();
  return{amount,merchant,method};
}
function applyVoice(t){
  const r=parseVoiceLocal(t);
  if(r.amount){F.amount=String(Math.round(r.amount*100)/100)}
  if(r.merchant){F.merchant=r.merchant;$("fMer").value=r.merchant;$("fMer").oninput()}
  if(r.method){F.method=r.method;drawMethod()}
  drawAmount();
  if(!r.amount)toast("לא שמענו סכום. אפשר להקליד אותו");
}

/* ================= foreign currency ================= */
async function getRate(cur){
  const k="kupa-rate-"+cur;try{const c=JSON.parse(localStorage.getItem(k));if(c&&c.d===today())return c.r}catch{}
  for(const u of[`https://api.frankfurter.dev/v1/latest?base=${cur}&symbols=ILS`,`https://api.frankfurter.app/latest?from=${cur}&to=ILS`]){
    try{const res=await fetch(u);if(!res.ok)continue;const j=await res.json();const r=j&&j.rates&&j.rates.ILS;if(r){try{localStorage.setItem(k,JSON.stringify({d:today(),r}))}catch{}return r}}catch{}
  }
  try{const c=JSON.parse(localStorage.getItem(k));if(c)return c.r}catch{}
  return null;
}
function openCurrency(){
  const box=$("instNote");
  const curs=[["ILS","₪ שקל"],["USD","$ דולר"],["EUR","€ יורו"],["GBP","£ ליש״ט"]];
  box.innerHTML=`<div class="curpick">${curs.map(([k,l])=>`<button type="button" data-cur="${k}" aria-pressed="${F.cur===k}">${l}</button>`).join("")}${F.cur!=="ILS"?`<label>שער <input id="rateIn" inputmode="decimal" value="${F.rate||""}" dir="ltr"></label>`:""}</div>`;
  box.querySelectorAll("[data-cur]").forEach(b=>b.onclick=async()=>{F.cur=b.dataset.cur;if(F.cur==="ILS"){F.rate=1;drawAmount();return}F.rate=null;openCurrency();const r=await getRate(F.cur);if(r){F.rate=Math.round(r*1000)/1000;openCurrency();drawAmount();return}
    toast("אין חיבור לשער היציג. אפשר להקליד שער ידנית");drawAmount();openCurrency();const ri=$("rateIn");if(ri)ri.focus()});
  const ri=$("rateIn");if(ri)ri.oninput=()=>{F.rate=parseFloat(ri.value)||null;const n=parseFloat(F.amount)||0;$("fSave").textContent=n&&F.rate?`שמירה · ${fmt2(n*F.rate)} ₪`:"שמירה";$("fSave").disabled=!(n&&F.rate)};
}
function effectiveTotal(){const n=parseFloat(F.amount)||0;return Math.round(n*(F.cur&&F.cur!=="ILS"?(F.rate||0):1)*100)/100}
function origOf(){return F.cur&&F.cur!=="ILS"?{amount:parseFloat(F.amount)||0,cur:F.cur,rate:F.rate}:undefined}

/* ================= app lock ================= */
const Lock={
  cfg(){try{return JSON.parse(localStorage.getItem("kupa-lock"))||null}catch{return null}},
  set(c){try{c?localStorage.setItem("kupa-lock",JSON.stringify(c)):localStorage.removeItem("kupa-lock")}catch{}},
  async hash(pin,salt){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(salt+":"+pin));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")},
  hiddenAt:0,
  init(){
    if(DEMO||!this.cfg())return;
    this.show();
    document.addEventListener("visibilitychange",()=>{if(document.hidden)this.hiddenAt=Date.now();else if(this.cfg()&&this.hiddenAt&&Date.now()-this.hiddenAt>60000)this.show()});
  },
  show(){
    if($("lockScr"))return;const c=this.cfg();let pin="";
    const el=document.createElement("div");el.id="lockScr";el.className="lock";
    el.innerHTML=`<svg viewBox="0 0 100 100" width="64" height="64" aria-hidden="true"><use href="#logo"/></svg><h2>קופה קטנה</h2><p id="lockMsg">מקלידים את הקוד</p><div class="pin-dots" id="pinDots">${"<i></i>".repeat(4)}</div>
     <div class="keypad lockpad">${["1","2","3","4","5","6","7","8","9","","0","⌫"].map(k=>k?`<button type="button" data-lk="${k}" aria-label="${k==="⌫"?"מחיקה":k}">${k}</button>`:"<span></span>").join("")}</div>
     ${c.bio?`<button type="button" class="lock-bio" id="lockBio">${BIO_ICON}פתיחה ב${BIO}</button>`:""}
     <button class="lock-forgot" id="lockForgot">שכחתי את הקוד</button>`;
    document.body.append(el);document.body.style.overflow="hidden";
    const dots=()=>el.querySelectorAll("#pinDots i").forEach((d,i)=>d.classList.toggle("on",i<pin.length));
    const tryPin=async()=>{if(await this.hash(pin,c.salt)===c.hash){this.hide()}else{pin="";dots();$("lockMsg").textContent="הקוד לא נכון. נסו שוב";el.querySelector("#pinDots").classList.add("shake");setTimeout(()=>el.querySelector("#pinDots")&&el.querySelector("#pinDots").classList.remove("shake"),400);vibrate(60)}};
    el.querySelectorAll("[data-lk]").forEach(b=>b.onclick=()=>{const k=b.dataset.lk;if(k==="⌫")pin=pin.slice(0,-1);else if(pin.length<4)pin+=k;dots();if(pin.length===4)tryPin()});
    if($("lockBio"))$("lockBio").onclick=()=>this.bio(true);
    $("lockForgot").onclick=()=>{$("lockMsg").textContent=NATIVE?"אי אפשר לשחזר את הקוד. אפשר למחוק את האפליקציה, להתקין אותה מחדש ולשחזר מקובץ גיבוי.":"אי אפשר לשחזר את הקוד. אפשר למחוק את נתוני האתר בהגדרות הדפדפן ולשחזר מקובץ גיבוי."};
    // some phones allow Face ID only after a tap; if this early try is refused, the button is there
    if(c.bio)setTimeout(()=>this.bio(),300);
  },
  hide(){const el=$("lockScr");if(el)el.remove();document.body.style.overflow=""},
  async bio(tapped){const c=this.cfg();if(!c||!c.bio)return;
    try{const id=Uint8Array.from(atob(c.bio),ch=>ch.charCodeAt(0));await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{id,type:"public-key"}],userVerification:"required",timeout:60000}});this.hide()}
    catch{const m=$("lockMsg");if(m)m.textContent=tapped?"זה לא הצליח. אפשר לנסות שוב או להקליד את הקוד":"מקלידים את הקוד"}},
  async bioAvailable(){try{return !!(window.PublicKeyCredential&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch{return false}},
  async enrollBio(){
    const cred=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:"קופה קטנה"},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:"kupa",displayName:"קופה קטנה"},pubKeyCredParams:[{type:"public-key",alg:-7},{type:"public-key",alg:-257}],authenticatorSelection:{authenticatorAttachment:"platform",userVerification:"required"},timeout:60000}});
    return btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
  }
};
// first: offered right after the first start, with a "later" button
async function openLockSettings(first){
  if(first)try{localStorage.setItem("kupa-lock-offer","1")}catch{}
  const c=first?null:Lock.cfg();const bioOk=await Lock.bioAvailable();
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${first?"לנעול את קופה קטנה?":"נעילת האפליקציה"}</h3>${xBtn}</div>
   <p class="hint" style="margin:0">${first?`הנעילה מבקשת קוד בכל פתיחה ואחרי דקה ברקע, כדי שמי שמחזיק את הטלפון לא יראה את ההוצאות שלכם.${bioOk?` אפשר לפתוח גם ב${BIO}.`:""}`
     :`כשהנעילה פעילה, צריך להקליד קוד בכל פתיחה ואחרי דקה ברקע.${bioOk?` אפשר גם לפתוח ב${BIO}.`:""} הנעילה שומרת מפני מי שמחזיק את הטלפון, אבל היא לא מצפינה את הנתונים.`}</p>
   ${c?`<div class="btn-row" style="margin-top:14px">${bioOk&&!c.bio?`<button class="btn primary" id="lkBio">פתיחה ב${BIO}</button>`:""}<button class="btn" id="lkChange">החלפת קוד</button><button class="btn danger" id="lkOff">ביטול הנעילה</button></div>`
     :`<label class="label" for="lkPin">קוד בן 4 ספרות</label><label class="field" style="margin-top:6px"><input id="lkPin" inputmode="numeric" maxlength="4" type="password" dir="ltr" placeholder="הקוד" style="letter-spacing:.5em;text-align:center"></label><label class="field"><input id="lkPin2" inputmode="numeric" maxlength="4" type="password" dir="ltr" placeholder="שוב, לאימות" style="letter-spacing:.5em;text-align:center"></label>
      ${bioOk?`<label class="wcheck" style="margin-top:10px"><input type="checkbox" id="lkBioC" checked><span>לפתוח גם ב${BIO}</span></label>`:""}<button class="save" id="lkSave">הפעלת הנעילה</button>${first?'<div class="del-row"><button class="btn" id="lkLater">אולי אחר כך</button></div>':""}`}`);
  if($("lkSave"))$("lkSave").onclick=async()=>{const p=$("lkPin").value,p2=$("lkPin2").value;if(!/^\d{4}$/.test(p)){toast("הקוד צריך להיות 4 ספרות");return}if(p!==p2){toast("הקודים לא זהים");return}
    // the iPhone shows Face ID only right after a tap, so it starts before anything else
    const bio=$("lkBioC")&&$("lkBioC").checked?Lock.enrollBio().catch(()=>null):null;
    const salt=uid();const cfg={salt,hash:await Lock.hash(p,salt)};
    const id=bio&&await bio;if(id)cfg.bio=id;
    Lock.set(cfg);closeSheet();render();
    toast(bio&&!id?`הנעילה הופעלה עם קוד בלבד. אפשר להוסיף ${BIO} בהגדרות`:id?`הנעילה הופעלה. אפשר לפתוח גם ב${BIO}`:"הנעילה הופעלה")};
  if($("lkLater"))$("lkLater").onclick=()=>{closeSheet();toast("אפשר להפעיל בכל זמן בהגדרות, ב„נעילה בקוד”")};
  if($("lkOff"))$("lkOff").onclick=()=>{Lock.set(null);closeSheet();render();toast("הנעילה בוטלה")};
  if($("lkChange"))$("lkChange").onclick=()=>{Lock.set(null);openLockSettings()};
  if($("lkBio"))$("lkBio").onclick=async()=>{try{const id=await Lock.enrollBio();Lock.set({...c,bio:id});closeSheet();render();toast(`פתיחה ב${BIO} הופעלה`)}catch{toast(`לא הצלחנו להפעיל פתיחה ב${BIO}`)}};
}

/* ================= settings card ================= */
function lockRow(){
  if(DEMO)return "";const c=Lock.cfg();
  return `<button class="set-item" data-xact="lock"><div class="si">${ICON.lock}</div><div><b>נעילה בקוד</b><small>${c?(c.bio?"פעילה, עם "+BIO:"פעילה"):`כבויה. אפשר לנעול בקוד של 4 ספרות, וגם ב${BIO}`}</small></div>${ICON.chev}</button>`;
}
function toolsCard(){
  const row=(act,ic,t,s)=>`<button class="set-item" data-xact="${act}"><div class="si">${ic}</div><div><b>${t}</b><small>${s}</small></div>${ICON.chev}</button>`;
  return `<section class="card"><div class="card-h"><h2>כלים</h2></div><div class="set-list">
   ${row("import",ICON.up,"ייבוא דף פירוט אשראי","אקסל או CSV מישראכרט, מקס, כאל")}
   ${row("summary",ICON.doc,"סיכום חודשי ודוח PDF",`הסיכום של ${MONTHS[new Date(new Date().getFullYear(),new Date().getMonth()-1,1).getMonth()]}, והדפסה או שמירה כ-PDF`)}
   ${row("calendar",ICON.cal,"תזכורות אחריות ביומן","מוסיף ליומן תזכורת חודש לפני שהאחריות נגמרת")}
   ${row("goalnew",ICON.goal,"יעד חיסכון חדש","חופשה, קרן חירום, מחשב חדש")}
   ${row("onboard",ICON.play,DEMO?"סיור באפליקציה":"נתוני דוגמה וסיור",DEMO?"המסכים שמסבירים מה יש כאן":"פתיחת גרסת הדגמה עם נתונים, בלי לגעת בנתונים שלכם")}
  </div></section>`;
}
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-xact],[data-goal],[data-subfix]");if(!b)return;
  if(b.dataset.goal){openGoal(b.dataset.goal);return}
  if(b.dataset.subfix){subToRecurring(b.dataset.subfix);return}
  const a=b.dataset.xact;
  if(a==="income")openIncomes();else if(a==="goalnew")openGoal(null);else if(a==="cats")openCats();
  else if(a==="summary")openSummary(mkey(view)===mkey(new Date())?null:view);else if(a==="import")openImport();else if(a==="calendar")exportCalendar();
  else if(a==="lock")openLockSettings();else if(a==="notify")openNotify();else if(a==="onboard"){DEMO?showOnboarding():startDemo()}
  else if(a==="report")saveReport(view);
  else if(a==="install")openInstall();
  else if(a==="installoff"){try{localStorage.setItem("kupa-install-off","1")}catch{}render();toast("אפשר להוסיף בכל זמן מההגדרות")}
});
function statsTools(){
  return `<div class="btn-row"><button class="btn" data-xact="summary">${ICON.doc} סיכום חודשי</button><button class="btn" data-xact="report">${ICON.doc} דוח PDF</button></div>`;
}

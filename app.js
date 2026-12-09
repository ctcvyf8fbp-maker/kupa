"use strict";
/* ================= constants ================= */
const APP_VERSION="11 · 4.12.2026";
const DEMO=(()=>{try{if(new URLSearchParams(location.search).has("demo"))sessionStorage.setItem("kupa-demo","1");return sessionStorage.getItem("kupa-demo")==="1"}catch{return false}})();
const KEY=DEMO?"kupa-demo-v1":"kupa-v2", OLDKEY="kupa-v1";
const COLORS=["#3f9b6b","#e0703c","#3d7fd1","#8a5cd0","#d4487a","#c99a1c","#1f9d9d","#7a8299","#e05a5a","#5aa6e0","#b5651d","#6b9b2a"];
const EMOJIS=["🛒","☕","🚗","🏠","💊","🎬","🛍️","📦","🧸","🎁","🐶","✈️","📚","💇","🏋️","📱","💡","🍔","⛽","🎮","👶","🧾","💳","🍷"];
const DEFAULT_CATS=[
 {id:"food",name:"סופר",icon:"🛒",color:COLORS[0],kw:"שופרסל,רמי לוי,ויקטורי,יוחננוף,טיב טעם,מגה,אושר עד,סופר,מכולת,יינות ביתן,קרפור,carrefour,am:pm,איי אם פי אם,פירות,ירקות,מאפי,קצב,חצי חינם,shufersal,rami levy,אי.אם.פי.אם,קשת טעמים,סטופ מרקט,פרש מרקט,זול ובגדול,מחסני השוק"},
 {id:"eat",name:"אוכל בחוץ",icon:"☕",color:COLORS[1],kw:"קפה,ארומה,גרג,מקדונלד,mcdonald,בורגר,burger,פיצה,pizza,וולט,wolt,תן ביס,10bis,סיבוס,cibus,מסעד,שווארמה,פלאפל,סושי,sushi,cafe,coffee,לנדוור,landwer,רולדין,בנדיקט,ג'פניקה,קפה גרג,cofix,קופיקס,דומינו"},
 {id:"car",name:"תחבורה",icon:"🚗",color:COLORS[2],kw:"פז,דלק,סונול,דור אלון,ten,yellow,רב קו,rav kav,רכבת,gett,גט,יאנגו,yango,uber,חני,pango,פנגו,cellopark,סלופארק,מונית,טסט,מוסך,כביש 6,אגד,דן,מטרופולין,moovit,מוביט"},
 {id:"home",name:"בית וחשבונות",icon:"🏠",color:COLORS[3],kw:"חשמל,מים,ארנונה,עירייה,גז,ועד בית,שכירות,בזק,hot,הוט,yes,פרטנר,partner,סלקום,cellcom,גולן,אינטרנט,ikea,איקאה,ace,הום סנטר,פוקס הום,טמבור"},
 {id:"health",name:"בריאות",icon:"💊",color:COLORS[4],kw:"סופר פארם,super-pharm,superpharm,be ,בית מרקחת,מכבי,כללית,מאוחדת,לאומית,רופא,שיניים,אופטי,ניו פארם,good pharm,גוד פארם"},
 {id:"fun",name:"פנאי",icon:"🎬",color:COLORS[5],kw:"סינמה,cinema,קולנוע,planet,פלאנט,netflix,נטפליקס,spotify,ספוטיפיי,disney,הופעה,כרטיס,בר,פאב,מלון,booking,airbnb,כושר,gym,הולמס,holmes,steam,playstation,apple.com,יוטיוב,youtube,גוגל פליי,google play,אפל.קום"},
 {id:"shop",name:"קניות",icon:"🛍️",color:COLORS[6],kw:"זארה,zara,h&m,קסטרו,castro,fox,פוקס,אמזון,amazon,aliexpress,עלי אקספרס,shein,שיין,אדידס,adidas,נייקי,nike,terminal x,טרמינל,מגה ספורט,ksp,קיי.אס.פי,באג,bug,ivory,איבורי,מקס סטוק,max stock,הוניגמן,רנואר,אמריקן איגל,next,נקסט"},
 {id:"kids",name:"ילדים",icon:"🧸",color:COLORS[9],kw:"צעצוע,toys,שילב,גן ,צהרון,חוג,בייביסיטר"},
 {id:"gift",name:"מתנות",icon:"🎁",color:COLORS[8],kw:"מתנה,תרומה,פרחים,זר"},
 {id:"other",name:"אחר",icon:"📦",color:COLORS[7],kw:""}];
const METHODS=[{id:"credit",name:"אשראי"},{id:"cash",name:"מזומן"},{id:"bit",name:"ביט/פייבוקס"},{id:"transfer",name:"העברה"}];
const MONTHS=["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"];
const MSHORT=["ינו׳","פבר׳","מרץ","אפר׳","מאי","יוני","יולי","אוג׳","ספט׳","אוק׳","נוב׳","דצמ׳"];
const DOW=["ראשון","שני","שלישי","רביעי","חמישי","שישי","שבת"];

/* ================= helpers ================= */
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const iso=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const today=()=>iso(new Date());
const mkey=d=>d.getFullYear()+"-"+pad(d.getMonth()+1);
const parseD=s=>new Date(s+"T12:00:00");
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const fmt=n=>Math.round(n).toLocaleString("he-IL");
// "תנועה אחת", not "1 תנועות"
const plural=(n,one,many)=>n===1?one:`${n} ${many}`;
const fmt2=n=>(Math.round(n*100)/100).toLocaleString("he-IL",{minimumFractionDigits:Number.isInteger(Math.round(n*100)/100)?0:2,maximumFractionDigits:2});
const norm=s=>String(s||"").toLowerCase().replace(/["'׳״`.,\-_/\\()*#!?]/g," ").replace(/\d+/g," ").replace(/\s+/g," ").trim();
const addMonths=(ds,n)=>{const d=parseD(ds);const day=d.getDate();const t=new Date(d.getFullYear(),d.getMonth()+n,1);t.setDate(Math.min(day,new Date(t.getFullYear(),t.getMonth()+1,0).getDate()));return iso(t)};
const vibrate=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch{}};

/* ================= state ================= */
let S=load();
function blank(){return{v:2,expenses:[],cats:DEFAULT_CATS.map(c=>({...c})),budget:0,recurring:[],learned:{},items:[],incomes:[],goals:[],cards:[],theme:"auto"}}
function load(){
  let s=null;
  try{s=JSON.parse(localStorage.getItem(KEY))}catch{}
  if(DEMO&&(!s||s.v!==2)){s=blank()}
  if(!s||s.v!==2){
    s=blank();
    try{const old=JSON.parse(localStorage.getItem(OLDKEY));
      if(old&&Array.isArray(old.e)){
        const map={eat:"eat",food:"food",car:"car",home:"home",health:"health",fun:"fun",shop:"shop",other:"other"};
        s.expenses=old.e.map(e=>({id:e.id||uid(),amount:+e.amount||0,cat:map[e.cat]||"other",merchant:e.note||"",note:"",date:e.date||today(),method:"credit",ts:e.createdAt||Date.now()}));
        s.budget=+old.b||0;
      }}catch{}
  }
  s.cats=s.cats&&s.cats.length?s.cats:blank().cats;
  if(!s.cats.find(c=>c.id==="other"))s.cats.push({...DEFAULT_CATS.find(c=>c.id==="other")});
  if((s.kwv||0)<2){s.cats.forEach(c=>{const d=DEFAULT_CATS.find(x=>x.id===c.id);if(!d)return;const have=new Set(String(c.kw||"").split(","));const add=d.kw.split(",").filter(k=>k&&!have.has(k)&&/[.]|יוטיוב|youtube|גוגל פליי|google play/.test(k));if(add.length)c.kw=[c.kw,...add].filter(Boolean).join(",")});s.kwv=2}
  s.recurring=s.recurring||[];s.learned=s.learned||{};s.expenses=s.expenses||[];s.items=s.items||[];s.incomes=s.incomes||[];s.goals=s.goals||[];s.cards=Array.isArray(s.cards)?s.cards:[];
  return s;
}
function saveLocal(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch{toast("השמירה נכשלה: אין מקום בזיכרון הדפדפן")}}
function save(){saveLocal();if(typeof Sync!=="undefined"&&Sync.on)Sync.push();Push.soon()}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch{}

const catOf=id=>S.cats.find(c=>c.id===id)||S.cats.find(c=>c.id==="other");
function autoCat(merchant){
  const n=norm(merchant);if(!n)return null;
  if(S.learned[n]&&S.cats.find(c=>c.id===S.learned[n]))return S.learned[n];
  for(const k in S.learned){if(k.length>2&&(n.includes(k)||k.includes(n))&&S.cats.find(c=>c.id===S.learned[k]))return S.learned[k]}
  // the longest keyword wins, so "סופר פארם" beats "סופר" and "amazon" beats "ace"
  const padded=" "+n+" ";let best=null,len=0;
  for(const c of S.cats){for(const kw of String(c.kw||"").split(",")){const k=norm(kw);if(!k||k.length<=len)continue;
    const whole=k.length<=2||k.length<=3&&/^[a-z&]+$/.test(k);
    if(whole?padded.includes(" "+k+" "):padded.includes(k)){best=c.id;len=k.length}}}
  return best;
}

/* recurring: generate entries due up to today */
// a charge that already pays this month's recurring expense: a card message, a statement row or Apple Pay
// name the business differently, so the amount and a date within 3 days are enough; a typed expense also needs the name
function recurPaid(r,ds){
  const d=parseD(ds),n=norm(r.name);
  return S.expenses.find(e=>!e.recur&&!e.inst&&Math.abs(e.amount-r.amount)<.02&&Math.abs((parseD(e.date)-d)/864e5)<=3
    &&(e.method||"credit")===(r.method||"credit")&&(!r.card||!e.card||r.card===e.card)
    &&(e.sig||e.imported||e.src==="wallet"||!!n&&!!e.merchant&&(norm(e.merchant).includes(n.slice(0,4))||n.includes(norm(e.merchant).slice(0,4)))))||null;
}
function runRecurring(){
  const t=new Date();let added=0;
  S.recurring.forEach(r=>{
    r.done=r.done||[];
    let [y,m]=(r.start||mkey(t)).split("-").map(Number);
    if(!(y>1999)||!(m>=1&&m<=12))[y,m]=mkey(t).split("-").map(Number);
    for(let i=0;i<1200;i++){
      const d=new Date(y,m-1,1);if(d>t)break;
      const k=mkey(d);
      const dim=new Date(y,m,0).getDate();const day=Math.min(r.day||1,dim);
      const ds=k+"-"+pad(day);
      if(!r.done.includes(k)&&ds<=today()&&r.type!=="income"&&recurPaid(r,ds)){r.done.push(k);added++}
      else if(!r.done.includes(k)&&ds<=today()&&!S.expenses.some(x=>x.id==="r"+r.id+"_"+k)){
        if(r.type==="income"){S.incomes=S.incomes||[];if(!S.incomes.some(x=>x.id==="r"+r.id+"_"+k))S.incomes.push({id:"r"+r.id+"_"+k,amount:r.amount,source:r.cat||"salary",name:r.name,date:ds,recur:r.id,by:r.by,ts:Date.now()});r.done.push(k);added++;continue}
        S.expenses.push({id:"r"+r.id+"_"+k,amount:r.amount,cat:r.cat,merchant:r.name,note:"הוצאה קבועה",date:ds,method:r.method||"credit",card:r.card||undefined,recur:r.id,by:r.by,ts:Date.now()});
        r.done.push(k);added++;
      }
      m++;if(m>12){m=1;y++}
    }
  });
  if(added)save();
}

/* ================= view state ================= */
let tab="home", view=new Date(), filterCat="all", filterCard="all", query="";
view.setDate(1);

function applyTheme(){const r=document.documentElement;if(S.theme==="auto")r.removeAttribute("data-theme");else r.setAttribute("data-theme",S.theme);
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{const dark=S.theme==="auto"?/dark/.test(m.media):S.theme==="dark";m.content=dark?"#0c1020":"#f3f4f8"});
  if(NATIVE)Native.bar()}

function monthItems(d=view){const k=mkey(d);return S.expenses.filter(e=>e.date.startsWith(k))}
const sum=a=>a.reduce((s,e)=>s+e.amount,0);
const sortDesc=a=>a.slice().sort((x,y)=>y.date.localeCompare(x.date)||y.ts-x.ts);

/* ================= render ================= */
function render(){
  $("monthName").textContent=MONTHS[view.getMonth()]+" "+view.getFullYear();
  const isCur=mkey(view)===mkey(new Date());
  const vk=mkey(view);
  $("nextM").disabled=vk>=mkey(new Date())&&!S.expenses.some(e=>e.date.slice(0,7)>vk)&&!(S.incomes||[]).some(x=>x.date.slice(0,7)>vk);
  document.querySelectorAll(".tab").forEach(b=>b.setAttribute("aria-current",b.dataset.tab===tab?"page":"false"));
  const v=$("view");
  v.innerHTML='<div class="view">'+({home:homeView,history:historyView,stats:statsView,settings:settingsView,warranty:warrantyView}[tab])()+'</div>';
  $("monthSel").hidden=tab==="warranty"||tab==="settings";
  $("gear").setAttribute("aria-current",tab==="settings"?"page":"false");
  bindView();if(tab==="warranty")bindWarranty(v);else v.querySelectorAll("[data-witem]").forEach(b=>b.onclick=()=>openItem(b.dataset.witem));
}

function money(n){const r=Math.round(n*100)/100;const [i,d]=r.toFixed(2).split(".");return `<span class="cur">₪</span>${Number(i).toLocaleString("he-IL")}${d!=="00"?`<span class="dec">.${d}</span>`:""}`}

function rowHTML(e){
  const c=catOf(e.cat);
  const sub=[c.name];
  if(e.method&&e.method!=="credit")sub.push(METHODS.find(m=>m.id===e.method)?.name||"");
  {const cd=cardById(e.card);if(cd)sub.push(cd.name)}
  if(e.note&&e.note!=="הוצאה קבועה")sub.push(e.note);
  {const nm=memberNames();if(e.by&&Object.keys(nm).length>1)sub.push(nm[e.by]||"")}
  if(e.orig)sub.push(`${fmt2(e.orig.amount)} ${({USD:"$",EUR:"€",GBP:"£"})[e.orig.cur]||e.orig.cur}`);
  const tags=(e.inst?`<span class="tag">${+e.inst.i||0}/${+e.inst.n||0}</span>`:"")+(e.recur?`<span class="tag">קבוע</span>`:"");
  const rec=e.receipt?`<button class="recbtn" data-rec="${esc(e.receipt.rid)}" data-rtype="${esc(e.receipt.type||"")}" data-rtitle="${esc(e.merchant||c.name)}" aria-label="פתיחת הקבלה"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/></svg></button>`:"";
  return `<div class="rowx"><button class="row" data-edit="${esc(e.id)}" style="--c:${esc(c.color)}"><div class="cicon">${esc(c.icon)}</div><div class="what"><b>${esc(e.merchant||c.name)}${tags}</b><small>${esc(sub.join(" · "))}</small></div><div class="amt num">${fmt2(e.amount)} ₪</div></button>${rec}</div>`;
}
function listHTML(items,limit){
  if(!items.length)return "";
  let out="",last=null,n=0;
  for(const e of items){
    if(limit&&n>=limit)break;
    if(e.date!==last){last=e.date;const d=parseD(e.date);const tot=sum(items.filter(x=>x.date===e.date));
      const lbl=e.date===today()?"היום":e.date===iso(new Date(Date.now()-864e5))?"אתמול":`יום ${DOW[d.getDay()]}, ${d.getDate()} ב${MONTHS[d.getMonth()]}`;
      out+=`<div class="day-h"><span>${lbl}</span><span class="num">${fmt2(tot)} ₪</span></div>`}
    out+=rowHTML(e);n++;
  }
  return out;
}
const emptyHTML=(t,s)=>`<div class="empty"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3h16v18l-3-2-2 2-3-2-3 2-2-2-3 2z"/><path d="M8 8h8M8 12h8M8 16h4"/></svg><b>${t}</b>${s}</div>`;

function homeView(){
  const now=new Date(), isCur=mkey(view)===mkey(now);
  const items=sortDesc(monthItems());
  const total=sum(items);
  const dim=new Date(view.getFullYear(),view.getMonth()+1,0).getDate();
  const passed=isCur?now.getDate():dim;
  // rent, subscriptions and installments are paid once a month, so only everyday spending is projected
  const fixed=sum(items.filter(e=>e.recur||e.inst));
  const avg=Math.max(0,total-fixed)/passed;
  const due=isCur?sum(S.recurring.filter(r=>r.type!=="income"&&!(r.done||[]).includes(mkey(now)))):0;
  const forecast=fixed+due+avg*dim;
  const todayTotal=isCur?sum(items.filter(e=>e.date===today())):0;
  let meter="";
  if(S.budget>0){
    const pct=total/S.budget, left=S.budget-total;
    const daysLeft=dim-passed+1;
    const perDay=isCur&&left>0?left/daysLeft:0;
    const col=pct>1?"var(--bad)":pct>.85?"#f0a83a":"var(--accent)";
    meter=`<div class="meter"><div class="meter-track"><div class="meter-fill" style="width:${Math.min(pct,1)*100}%;background:${col}"></div>${isCur?`<div class="meter-pace" style="right:${passed/dim*100}%" title="קצב צפוי"></div>`:""}</div>
      <div class="meter-row"><span>${left>=0?`נשארו <b class="num">${fmt(left)} ₪</b> מתוך ${fmt(S.budget)}`:`<b style="color:#ffb4bc">חריגה של ${fmt(-left)} ₪</b> מהתקציב`}</span>${perDay?`<span>אפשר <b class="num">${fmt(perDay)} ₪</b> ליום</span>`:""}</div></div>`;
  }else meter=`<button class="set-budget" data-act="budget"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>הגדרת תקציב חודשי</button>`;
  // everyday spending, day by day (rent, subscriptions and installments are left out, as in the forecast)
  const byDay=Array(dim).fill(0);
  items.forEach(e=>{if(e.recur||e.inst||!(e.amount>0))return;const d=+String(e.date).slice(8,10);if(d>=1&&d<=dim)byDay[d-1]+=e.amount});
  const peak=Math.max(...byDay),pday=byDay.indexOf(peak)+1,tday=isCur?now.getDate():0;
  const marks=[1,8,15,22,29].filter(d=>d<=dim&&(!tday||Math.abs(d-tday)>2));
  const daily=peak>0?`<div class="daily"><div class="daily-h"><span>הוצאות יומיומיות לפי יום</span><span>הכי הרבה: <b class="num">${fmt(peak)} ₪</b> ב-${pday}</span></div>
    <div class="daily-bars" style="--n:${dim}" role="img" aria-label="הוצאות יומיומיות לפי יום ב${MONTHS[view.getMonth()]}. הכי הרבה ${fmt(peak)} ₪, ב-${pday} בחודש${tday?`. היום ${fmt(byDay[tday-1])} ₪`:""}">${byDay.map((v,i)=>`<span class="${i+1===tday?"now":tday&&i+1>tday?"fut":i+1===pday?"peak":""}">${v?`<i style="height:${Math.max(6,v/peak*100).toFixed(1)}%"></i>`:""}</span>`).join("")}</div>
    <div class="daily-x" style="--n:${dim}" aria-hidden="true">${marks.map(d=>`<span style="grid-column:${d}">${d}</span>`).join("")}${tday?`<span class="now" style="grid-column:${tday}">${tday}</span>`:""}</div></div>`:"";
  const hero=`<section class="hero"><div class="eyebrow">${isCur?"הוצאתי החודש":"הוצאות ב"+MONTHS[view.getMonth()]}</div>
    <div class="big num">${money(total)}</div>${meter}${daily}
    <div class="hero-stats"><div><small>${isCur?"היום":"עסקאות"}</small><b class="num">${isCur?fmt(todayTotal)+" ₪":items.length}</b></div><div><small>ממוצע ליום</small><b class="num">${fmt(avg)} ₪</b></div><div><small>${isCur?"צפי לחודש":"הכי גדולה"}</small><b class="num">${isCur?fmt(forecast):fmt(Math.max(0,...items.map(e=>e.amount)))} ₪</b></div></div></section>`;

  const quick=`<div class="quick"><button class="pay" data-act="pay"><div class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/></svg></div><span>שילמתי עכשיו באשראי<small>סכום ושם העסק, והקטגוריה מזוהה לבד</small></span></button>
    <button class="cash" data-act="cash"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></svg>מזומן</button></div>`;

  // frequent merchants
  const freq={};S.expenses.filter(e=>e.merchant&&!e.recur&&!e.inst).forEach(e=>{const k=norm(e.merchant);if(!k)return;const f=freq[k]||(freq[k]={m:e.merchant,c:0,last:e,cat:e.cat});f.c++;if(e.ts>f.last.ts){f.last=e;f.cat=e.cat;f.m=e.merchant}});
  const top=Object.values(freq).filter(f=>f.c>=2).sort((a,b)=>b.c-a.c).slice(0,8);
  const repeat=top.length?`<section class="card"><div class="card-h"><h2>שוב פה?</h2><span>הקשה אחת למילוי</span></div><div class="repeat">${top.map(f=>{const c=catOf(f.cat);return `<button class="rchip" data-repeat="${esc(f.last.id)}" style="--c:${esc(c.color)}"><div class="cicon">${esc(c.icon)}</div><div><b>${esc(f.m)}</b><small class="num">${fmt2(f.last.amount)} ₪</small></div></button>`}).join("")}</div></section>`:"";

  // insight vs last month same point
  let insight="";
  if(isCur&&total>0){
    const pm=new Date(view.getFullYear(),view.getMonth()-1,1);
    const pk=mkey(pm);const cut=pk+"-"+pad(Math.min(now.getDate(),new Date(pm.getFullYear(),pm.getMonth()+1,0).getDate()));
    const prev=sum(S.expenses.filter(e=>e.date.startsWith(pk)&&e.date<=cut));
    if(prev>0){const diff=(total-prev)/prev;const up=diff>0;
      insight=`<div class="insight"><div class="ii"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${up?'<path d="m5 15 7-7 7 7"/>':'<path d="m5 9 7 7 7-7"/>'}</svg></div><div>עד היום הוצאת <b>${Math.abs(Math.round(diff*100))}% ${up?"יותר":"פחות"}</b> מאשר באותה תקופה ב${MONTHS[pm.getMonth()]}, אז הוצאת <bdi>${fmt(prev)} ₪</bdi>.</div></div>`}
    else{const byCat={};items.forEach(e=>byCat[e.cat]=(byCat[e.cat]||0)+e.amount);const tc=Object.entries(byCat).sort((a,b)=>b[1]-a[1])[0];
      if(tc)insight=`<div class="insight"><div class="ii"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 8v5M12 16h.01"/></svg></div><div>הקטגוריה הגדולה החודש: <b>${esc(catOf(tc[0]).name)}</b>, ${Math.round(tc[1]/total*100)}% מההוצאות.</div></div>`}
  }

  // upcoming recurring
  let upcoming="";
  if(isCur&&S.recurring.length){
    const k=mkey(now);const next=S.recurring.filter(r=>r.type!=="income"&&!(r.done||[]).includes(k)).sort((a,b)=>a.day-b.day);
    if(next.length)upcoming=`<section class="card"><div class="card-h"><h2>חיובים קבועים צפויים</h2><span class="num">${fmt(sum(next))} ₪</span></div>${next.map(r=>{const c=catOf(r.cat);return `<div class="row" style="--c:${esc(c.color)}"><div class="cicon">${esc(c.icon)}</div><div class="what"><b>${esc(r.name)}</b><small>ב-${r.day} לחודש</small></div><div class="amt num">${fmt2(r.amount)} ₪</div></div>`}).join("")}</section>`;
  }

  const recent=`<section class="card"><div class="card-h"><h2>תנועות אחרונות</h2>${items.length>6?`<button class="more" data-tab-go="history">הכול (${items.length})</button>`:""}</div>${items.length?listHTML(items,6):emptyHTML(isCur?"עוד לא נרשמו הוצאות החודש":"אין הוצאות בחודש הזה",isCur?"אפשר להתחיל בכפתור הכתום. לוקח שתי שניות.":"אפשר לעבור לחודש אחר בחיצים למעלה.")}</section>`;
  const walerts=isCur?wAlertsHTML(2):"";
  return summaryBanner()+hero+incomeStrip(total)+(isCur?quick:"")+installCard()+walerts+budgetAlerts()+insight+goalsCard()+repeat+recent+upcoming;
}

// every word has to match the business, the note, the category or (for a number such as 5,200 or 54.90) the amount
function matchQuery(e,words){
  const hay=((e.merchant||"")+" "+(e.note||"")+" "+catOf(e.cat).name).toLowerCase(),nh=norm(hay);
  return words.every(w=>{
    if(hay.includes(w))return true;
    const wn=norm(w);if(wn&&nh.includes(wn))return true;
    const wd=/^[\d.,₪]+$/.test(w)?w.replace(/[^\d.]/g,"").replace(/^\.+|\.+$/g,""):"";
    return !!wd&&(String(e.amount).includes(wd)||Math.abs(e.amount).toFixed(2).includes(wd));
  });
}
function historyResults(){
  let items=sortDesc(monthItems());
  if(filterCat!=="all")items=items.filter(e=>e.cat===filterCat);
  if(filterCard!=="all")items=items.filter(e=>e.card===filterCard);
  const words=query.toLowerCase().split(/\s+/).filter(w=>/[\p{L}\d]/u.test(w));
  if(words.length)items=items.filter(e=>matchQuery(e,words));
  const any=words.length||filterCat!=="all"||filterCard!=="all";
  return `<div class="card-h"><h2>${any?"תוצאות":"כל התנועות"}</h2><span class="num">${items.length} · ${fmt2(sum(items))} ₪</span></div>${items.length?listHTML(items):emptyHTML(any?"לא נמצאו תנועות":"אין תנועות בחודש הזה",words.length?"נסו מילה אחרת.":"")}`;
}
function historyView(){
  const used=[...new Set(monthItems().map(e=>e.cat))];
  const usedCards=(S.cards||[]).filter(c=>c.id===filterCard||monthItems().some(e=>e.card===c.id));
  return `<div class="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="q" type="search" placeholder="חיפוש לפי עסק, הערה או סכום" value="${esc(query)}" aria-label="חיפוש"></div>
  <div class="filters"><button class="fchip" data-f="all" aria-pressed="${filterCat==="all"}">הכול</button>${S.cats.filter(c=>used.includes(c.id)||c.id===filterCat).map(c=>`<button class="fchip" data-f="${esc(c.id)}" aria-pressed="${filterCat===c.id}">${esc(c.icon)} ${esc(c.name)}</button>`).join("")}</div>
  ${usedCards.length?`<div class="filters" role="group" aria-label="סינון לפי כרטיס"><button class="fchip" data-fc="all" aria-pressed="${filterCard==="all"}">כל הכרטיסים</button>${usedCards.map(c=>`<button class="fchip fcard" data-fc="${esc(c.id)}" aria-pressed="${filterCard===c.id}">${cardDot(c)}${esc(c.name)}</button>`).join("")}</div>`:""}
  <section class="card" id="hres" aria-live="polite">${historyResults()}</section>`;
}

function statsView(){
  const items=monthItems(), total=sum(items);
  const byCat={};items.forEach(e=>byCat[e.cat]=(byCat[e.cat]||0)+e.amount);
  const sorted=Object.entries(byCat).sort((a,b)=>b[1]-a[1]);
  const C=2*Math.PI*40;let off=0;
  const segs=sorted.map(([id,v])=>{const len=v/total*C;const s=`<circle cx="50" cy="50" r="40" fill="none" stroke="${esc(catOf(id).color)}" stroke-width="14" stroke-dasharray="${Math.max(len-1.2,0.01)} ${C}" stroke-dashoffset="${-off}"/>`;off+=len;return s}).join("");
  const donut=total?`<section class="card"><div class="card-h"><h2>לאן הלך הכסף</h2><span>${MONTHS[view.getMonth()]}</span></div><div class="donut-wrap"><div class="donut"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="var(--sunk)" stroke-width="14"/>${segs}</svg><div class="mid"><div><b class="num">${fmt(total)} ₪</b><small>${plural(items.length,"תנועה אחת","תנועות")}</small></div></div></div>
    <div class="legend">${sorted.slice(0,7).map(([id,v])=>{const c=catOf(id);return `<div style="--c:${esc(c.color)}"><i></i><span>${esc(c.name)}</span><em class="num">${Math.round(v/total*100)}%</em></div>`}).join("")}</div></div></section>`:"";
  const max=sorted.length?sorted[0][1]:1;
  const bars=total?`<section class="card"><div class="card-h"><h2>לפי קטגוריה</h2></div><div class="cbars">${sorted.map(([id,v])=>{const c=catOf(id);const n=items.filter(e=>e.cat===id).length;return `<div class="cbar" style="--c:${esc(c.color)}"><div class="cicon">${esc(c.icon)}</div><div><div class="lbl"><b>${esc(c.name)}</b><span>${n===1?"תנועה אחת":n+" תנועות"}</span></div><div class="tr"><i style="width:${v/max*100}%"></i></div></div><div class="v num">${fmt(v)} ₪</div></div>`}).join("")}</div></section>`:"";

  // 6-month trend
  const months=[];for(let i=5;i>=0;i--){const d=new Date(view.getFullYear(),view.getMonth()-i,1);months.push({d,t:sum(monthItems(d))})}
  const tmax=Math.max(...months.map(m=>m.t),S.budget||0,1);
  // a month that is still running is left out of the average, unless it is the only one
  let am=months.slice(Math.max(0,months.findIndex(m=>m.t>0)));
  if(mkey(view)===mkey(new Date())&&am.length>1)am=am.slice(0,-1);
  const tavg=am.length?sum(am.map(m=>({amount:m.t})))/am.length:0;
  const BH=80;// bar height in px for the biggest month; labels take the 24px under the bars
  const trend=`<section class="card"><div class="card-h"><h2>חצי שנה אחרונה</h2><span>ממוצע <b class="num">${fmt(tavg)} ₪</b></span></div><div class="trend">${S.budget?`<div class="bline" style="bottom:${24+S.budget/tmax*BH}px"><span>תקציב</span></div>`:""}${months.map((m,i)=>`<div class="col ${i===5?"cur":""}"><span class="val num">${m.t?fmt(m.t):""}</span><div class="bar" style="height:${Math.max(4,m.t/tmax*BH)}px"></div><small>${MSHORT[m.d.getMonth()]}</small></div>`).join("")}</div></section>`;

  // methods + top merchants
  const byM={};items.forEach(e=>byM[e.method||"credit"]=(byM[e.method||"credit"]||0)+e.amount);
  const kv=total?`<section class="card"><div class="card-h"><h2>אמצעי תשלום</h2></div><div class="kv">${METHODS.map(m=>`<div><small>${m.name}</small><b class="num">${fmt(byM[m.id]||0)} ₪</b></div>`).join("")}</div></section>`:"";
  const byCard=(S.cards||[]).map(c=>({c,t:sum(items.filter(e=>e.card===c.id)),n:items.filter(e=>e.card===c.id).length})).filter(x=>x.n).sort((a,b)=>b.t-a.t);
  const cardsKv=byCard.length?`<section class="card"><div class="card-h"><h2>לפי כרטיס</h2></div><div class="mlist">${byCard.map(x=>`<div><span>${cardDot(x.c)}${esc(x.c.name)}<em>${x.n}×</em></span><b class="num">${fmt(x.t)} ₪</b></div>`).join("")}</div></section>`:"";
  const byMer={};items.filter(e=>e.merchant).forEach(e=>{const k=norm(e.merchant);const o=byMer[k]||(byMer[k]={m:e.merchant,t:0,n:0});o.t+=e.amount;o.n++});
  const topM=Object.values(byMer).sort((a,b)=>b.t-a.t).slice(0,6);
  const mer=topM.length?`<section class="card"><div class="card-h"><h2>איפה הכי הרבה</h2></div><div class="mlist">${topM.map(o=>`<div><span>${esc(o.m)}<em>${o.n}×</em></span><b class="num">${fmt(o.t)} ₪</b></div>`).join("")}</div></section>`:"";

  // weekday pattern
  const wd=Array(7).fill(0);items.forEach(e=>wd[parseD(e.date).getDay()]+=e.amount);
  const wmax=Math.max(...wd);const wtop=wd.indexOf(wmax);
  const wk=total?`<div class="insight"><div class="ii"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></div><div>היום שבו הוצאת הכי הרבה החודש: <b>יום ${DOW[wtop]}</b>, עם <bdi>${fmt(wmax)} ₪</bdi> בסך הכול.</div></div>`:"";

  return statsTools()+(total?donut+wk+catBudgetsCard()+splitCard()+subsCard()+bars+trend+kv+cardsKv+mer:subsCard()+trend+`<section class="card">${emptyHTML("אין עדיין נתונים לחודש הזה","אחרי כמה הוצאות יופיעו כאן גרפים ותובנות.")}</section>`);
}

function settingsView(){
  return `${chargesCard()}
  ${DEMO?"":shareCard()}
  ${toolsCard()}
  <section class="card"><div class="card-h"><h2>כללי</h2></div><div class="set-list">
    ${lockRow()}
    ${notifyRow()}
    ${installRow()}
    <button class="set-item" data-act="budget"><div class="si"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1.2 1.3-2 3-2s3 .8 3 2-1.3 1.8-3 2.3-3 1.1-3 2.4 1.3 2 3 2 3-.8 3-2"/></svg></div><div><b>תקציב חודשי</b><small class="num">${S.budget?fmt(S.budget)+" ₪":"לא הוגדר"}</small></div><svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg></button>
    <button class="set-item" data-act="cats"><div class="si"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg></div><div><b>קטגוריות</b><small>${S.cats.length} קטגוריות · הוספה, עריכה ומילות זיהוי</small></div><svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg></button>
    <button class="set-item" data-act="recurring"><div class="si"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg></div><div><b>הוצאות קבועות</b><small>${S.recurring.some(r=>r.type!=="income")?plural(S.recurring.filter(r=>r.type!=="income").length,"חיוב אחד","חיובים")+" · "+fmt(sum(S.recurring.filter(r=>r.type!=="income")))+" ₪ בחודש":"שכירות, מנויים, חוגים: נרשמות לבד כל חודש"}</small></div><svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg></button>
    <div class="set-item"><div class="si"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></div><div><b>מראה</b></div><div class="seg" style="flex:none">${[["auto","אוטומטי"],["light","בהיר"],["dark","כהה"]].map(([k,l])=>`<button data-theme-set="${k}" aria-pressed="${S.theme===k}">${l}</button>`).join("")}</div></div>
  </div></section>

  <section class="card"><div class="card-h"><h2>הנתונים שלך</h2></div><div class="howto">
    <div>${Sync.on?"הנתונים מסונכרנים עם הבית המשותף, ויש עותק גם במכשיר הזה.":"הכול נשמר במכשיר הזה בלבד."} מומלץ לגבות מדי פעם, כדי לא לאבד נתונים ולהעביר אותם למכשיר אחר.</div>
    <div class="btn-row"><button class="btn" data-act="csv">ייצוא לאקסל (CSV)</button><button class="btn" data-act="backup">גיבוי לקובץ</button><button class="btn" data-act="restore">שחזור מגיבוי</button></div>
    <button class="btn danger" data-act="wipe">מחיקת כל הנתונים</button>
  </div></section>
  <section class="card"><div class="card-h"><h2>פרטיות ותנאי שימוש</h2></div><div class="set-list">
    <a class="set-item" href="legal.html#privacy" target="_blank" rel="noopener"><div class="si"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg></div><div><b>מדיניות פרטיות</b><small>מה נשמר, איפה, ומה נשלח החוצה</small></div>${ICON.chev}</a>
    <a class="set-item" href="legal.html#terms" target="_blank" rel="noopener"><div class="si">${ICON.doc}</div><div><b>תנאי שימוש</b><small>מה האפליקציה עושה, ומה האחריות שלכם</small></div>${ICON.chev}</a>
    <a class="set-item" href="legal.html#a11y" target="_blank" rel="noopener"><div class="si"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="1.8"/><path d="M5 8.5l7 1.5 7-1.5M12 10v4.5M12 14.5l-3 6M12 14.5l3 6"/></svg></div><div><b>הצהרת נגישות</b><small>מה הונגש, ואיך לדווח על בעיה</small></div>${ICON.chev}</a>
  </div></section>
  <p style="text-align:center;color:var(--muted);font-size:13px;margin:0">קופה קטנה · גרסה ${APP_VERSION} · ${S.expenses.length===1?"תנועה אחת שמורה":S.expenses.length+" תנועות שמורות"}</p>`;
}

/* ================= binding ================= */
function bindRows(v){
  v.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openAdd({edit:b.dataset.edit}));
  v.querySelectorAll("[data-rec]").forEach(b=>b.onclick=()=>openReceipt(b.dataset.rec,b.dataset.rtype,b.dataset.rtitle));
}
function bindView(){
  const v=$("view");
  bindRows(v);
  v.querySelectorAll("[data-repeat]").forEach(b=>b.onclick=()=>{const e=S.expenses.find(x=>x.id===b.dataset.repeat);openAdd({prefill:e})});
  v.querySelectorAll("[data-tab-go]").forEach(b=>b.onclick=()=>go(b.dataset.tabGo));
  v.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{filterCat=b.dataset.f;render()});
  v.querySelectorAll("[data-fc]").forEach(b=>b.onclick=()=>{filterCard=b.dataset.fc;render()});
  v.querySelectorAll("[data-theme-set]").forEach(b=>b.onclick=()=>{S.theme=b.dataset.themeSet;save();applyTheme();render()});
  const q=$("q");if(q){const upd=()=>{query=q.value;const h=$("hres");if(h){h.innerHTML=historyResults();bindRows(h)}};q.oninput=upd;q.addEventListener("compositionend",upd)}
  v.querySelectorAll("[data-act]").forEach(b=>b.onclick=()=>act(b.dataset.act));
}
function act(a){
  if(a==="pay")openAdd({method:"credit"});
  else if(a==="cash")openAdd({method:"cash"});
  else if(a==="budget")openBudget();
  else if(a==="cats")openCats();
  else if(a==="recurring")openRecurring();
  else if(a==="paste")openPaste();
  else if(a==="autohow")openAutoHow();
  else if(a==="msgfile")openMsgFile();
  else if(a==="csv")exportCSV();
  else if(a==="backup")backupAll();
  else if(a==="restore")$("restoreFile").click();
  else if(a==="wipe"){
    if(DEMO)openConfirm("למחוק את נתוני הדוגמה?","הנתונים האמיתיים שלך לא יימחקו.","מחיקה",()=>{S=blank();save();applyTheme();render();toast("נתוני הדוגמה נמחקו")});
    else openConfirm("למחוק את כל הנתונים?",`כל ההוצאות, הקבלות, המוצרים בכספת וההגדרות יימחקו מהמכשיר הזה, כולל הנעילה${Sync.on?", ותצאו מהבית המשותף":""}. אי אפשר לבטל את זה. כדאי לגבות קודם.`,"מחיקת הכול",wipeAll)}
}
async function wipeAll(){
  // reminders: deleted from the server, and this phone stops receiving them
  try{await Push.off(true)}catch{}
  if(Sync.on&&Sync.db){
    try{await Sync.ref().update({members:firebase.firestore.FieldValue.arrayRemove(Sync.uid)})}catch{}
    try{Sync.detach();await Sync.db.terminate();await Sync.db.clearPersistence();await firebase.auth().signOut()}catch{}
  }
  try{for(const k of await IDB.keys())await IDB.del(k)}catch{}
  try{Object.keys(localStorage).filter(k=>k.startsWith("kupa")).forEach(k=>localStorage.removeItem(k))}catch{}
  try{sessionStorage.clear()}catch{}
  location.replace(location.pathname);
}
function go(t){tab=t;render();window.scrollTo({top:0,behavior:"smooth"})}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>go(b.dataset.tab));
$("fab").onclick=()=>tab==="warranty"?openScan():openAdd({});
$("gear").onclick=()=>go("settings");
$("prevM").onclick=()=>{view=new Date(view.getFullYear(),view.getMonth()-1,1);render()};
$("nextM").onclick=()=>{view=new Date(view.getFullYear(),view.getMonth()+1,1);render()};

/* ================= sheet infra ================= */
let sheetClose=null;
function openSheet(html,onClose){
  const sh=$("sheet");sh.innerHTML='<div class="grab"></div>'+html;sh.scrollTop=0;
  $("scrim").classList.add("on");sh.classList.add("on");sheetClose=onClose||null;
  sh.querySelectorAll("[data-close]").forEach(b=>b.onclick=closeSheet);
  document.body.style.overflow="hidden";
}
function closeSheet(){$("scrim").classList.remove("on");$("sheet").classList.remove("on");document.body.style.overflow="";const f=sheetClose;sheetClose=null;document.removeEventListener("keydown",padKeys);f&&f()}
$("scrim").onclick=closeSheet;
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("sheet").classList.contains("on"))closeSheet()});
const xBtn='<button class="x" data-close aria-label="סגירה"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';

/* ================= add / edit ================= */
let F=null;
// the whole purchase behind one installment row
function instTotal(e){
  if(+e.inst.total>0)return Math.round(e.inst.total*100)/100;
  const g=S.expenses.filter(x=>x.inst&&x.inst.g===e.inst.g);
  return Math.round((g.length===+e.inst.n?sum(g):e.amount*e.inst.n)*100)/100;
}
// how a total is split into installments: the first payment takes the rounding
function instSplit(total,n){const per=Math.floor(total/n*100)/100;return{per,first:Math.round((total-per*(n-1))*100)/100}}
function openAdd({edit,prefill,method}={}){
  const e=edit?S.expenses.find(x=>x.id===edit):null;
  const base=e||prefill;
  F={id:e?e.id:null,
     amount:e?String(e.inst?instTotal(e):e.amount):prefill?String(prefill.amount):"",
     merchant:base?base.merchant||"":"",
     cat:base?base.cat:null, catAuto:false, catTouched:!!base,
     method:method||(base&&base.method)||"credit",
     card:base&&base.card&&cardById(base.card)?base.card:null,
     inst:e&&e.inst?e.inst.n:1,
     date:e?e.date:today(), note:e&&e.note!=="הוצאה קבועה"?e.note||"":"",
     group:e&&e.inst?e.inst.g:null, recur:e?e.recur:null,
     rec:e&&e.receipt?{...e.receipt,existing:true}:null};
  if(e&&e.inst){const first=S.expenses.find(x=>x.inst&&x.inst.g===e.inst.g&&+x.inst.i===1);F.date=first?first.date:addMonths(e.date,-(e.inst.i-1))}
  const methodsHTML=METHODS.map(m=>`<button type="button" data-m="${m.id}">${m.name}</button>`).join("");
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${e?"עריכת הוצאה":method==="credit"?"תשלום באשראי":method==="cash"?"תשלום במזומן":"הוצאה חדשה"}</h3>${xBtn}</div>
   <div class="amount-disp num" aria-live="polite"><span class="cur">₪</span><span class="val" id="aVal"></span><span class="caret"></span></div>
   <div class="inst-note num" id="instNote"></div>
   <div class="recpill" id="fRec"></div>
   <input type="file" id="fRecCam" accept="image/*" capture="environment" hidden><input type="file" id="fRecFile" accept="image/*,application/pdf" hidden>
   <label class="field"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6"/></svg><input id="fMer" placeholder="איפה? שם העסק" list="merList" autocomplete="off" enterkeyhint="done"><span class="auto" id="autoTag" hidden>זוהה אוטומטית</span></label>
   <datalist id="merList">${[...new Set(S.expenses.map(x=>x.merchant).filter(Boolean))].slice(-200).map(m=>`<option value="${esc(m)}">`).join("")}</datalist>
   <div class="cats" id="fCats" role="group" aria-label="קטגוריה"></div>
   <div class="opts"><div class="seg" id="fMethod">${methodsHTML}</div></div>
   <div class="cardpick" id="fCard" role="group" aria-label="באיזה כרטיס"></div>
   <div class="opts">
     <label class="field" id="instField"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/></svg><select id="fInst" aria-label="מספר תשלומים">${Array.from({length:36},(_,i)=>`<option value="${i+1}">${i?`${i+1} תשלומים`:"תשלום אחד"}</option>`).join("")}</select></label>
     <label class="field"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg><input id="fDate" type="date" aria-label="תאריך"></label>
   </div>
   <button type="button" class="notebtn" id="fNoteBtn"${F.note?" hidden":""}>+ הוספת הערה</button>
   <label class="field" id="fNoteF"${F.note?"":" hidden"}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg><input id="fNote" placeholder="הערה (לא חובה)" aria-label="הערה" maxlength="80" enterkeyhint="done"></label>
   <div class="padfoot"><div class="keypad" id="keypad">${["1","2","3","4","5","6","7","8","9",".","0","⌫"].map(k=>`<button type="button" data-k="${k}" aria-label="${k==="⌫"?"מחיקה":k}">${k==="⌫"?'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 5H9l-6 7 6 7h12z"/><path d="m17 9-6 6M11 9l6 6"/></svg>':k}</button>`).join("")}</div>
   <button class="save" id="fSave" disabled>שמירה</button></div>
   ${e?`<div class="del-row"><button class="btn danger" id="fDel">${e.inst?`מחיקת כל ${+e.inst.n||0} התשלומים`:"מחיקת ההוצאה"}</button></div>`:""}`);
  const mer=$("fMer");mer.value=F.merchant;$("fDate").value=F.date;$("fNote").value=F.note;$("fInst").value=F.inst;
  mer.oninput=()=>{F.merchant=mer.value;if(!F.catTouched||F.catAuto){const c=autoCat(mer.value);if(c){F.cat=c;F.catAuto=true}else if(F.catAuto){F.cat=null;F.catAuto=false}drawCats()}};
  $("fDate").onchange=ev=>F.date=ev.target.value||today();
  $("fNote").oninput=ev=>F.note=ev.target.value;
  $("fNoteBtn").onclick=()=>{$("fNoteBtn").hidden=true;$("fNoteF").hidden=false;$("fNote").focus()};
  $("fInst").onchange=ev=>{F.inst=+ev.target.value;drawAmount()};
  $("fMethod").querySelectorAll("button").forEach(b=>b.onclick=()=>{F.method=b.dataset.m;drawMethod()});
  $("keypad").querySelectorAll("button").forEach(b=>b.onclick=()=>{press(b.dataset.k);vibrate(8)});
  $("fSave").onclick=saveForm;
  if(e)$("fDel").onclick=()=>removeExpense(e);
  [mer,$("fNote")].forEach(i=>i.addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();i.blur()}}));
  document.addEventListener("keydown",padKeys);
  drawCats();drawMethod();drawAmount();drawRec();afterOpenAdd();
  const pickRec=ev=>{const f=ev.target.files[0];ev.target.value="";if(f)attachRec(f)};
  $("fRecCam").onchange=pickRec;$("fRecFile").onchange=pickRec;
}
function padKeys(ev){
  if(!$("sheet").classList.contains("on")||!F)return;
  const t=ev.target;if(t&&(t.tagName==="INPUT"||t.tagName==="SELECT"||t.tagName==="TEXTAREA"))return;
  if(/^[0-9]$/.test(ev.key))press(ev.key);else if(ev.key==="."||ev.key===",")press(".");else if(ev.key==="Backspace")press("⌫");else if(ev.key==="Enter"&&!$("fSave").disabled)saveForm();else return;
  ev.preventDefault();
}
function press(k){
  let a=F.amount;
  if(k==="⌫")a=a.slice(0,-1);
  else if(k==="."){if(!a.includes("."))a=(a||"0")+"."}
  else{if(a.includes(".")&&a.split(".")[1].length>=2)return;if(a==="0")a="";if(a.replace(".","").length>=8)return;a+=k}
  F.amount=a;drawAmount();
}
function drawAmount(){
  const el=$("aVal");if(!el)return;
  const a=F.amount;const n=parseFloat(a)||0;
  if(!a){el.textContent="0";el.classList.add("zero")}else{const [i,d]=a.split(".");el.textContent=Number(i||0).toLocaleString("he-IL")+(d!==undefined?"."+d:"");el.classList.remove("zero")}
  const it=F.method==="credit"&&F.inst>1&&n?instSplit(effectiveTotal()||n,F.inst):null;
  $("instNote").textContent=!it?"":it.first===it.per?`${F.inst} תשלומים של ${fmt2(it.per)} ₪ בחודש`:`תשלום ראשון של ${fmt2(it.first)} ₪, ואחריו ${F.inst-1} תשלומים של ${fmt2(it.per)} ₪`;
  const ok=n>0;$("fSave").disabled=!ok;
  $("fSave").textContent=ok?`שמירה · ${fmt2(n)} ₪`:"שמירה";
  afterDrawAmount();
}
function drawMethod(){$("fMethod").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.m===F.method)));$("instField").hidden=F.method!=="credit"||!!F.recur;drawCardPick();drawAmount()}
function drawCardPick(){
  const box=$("fCard");if(!box)return;const cs=S.cards||[];
  box.hidden=F.method!=="credit"||!cs.length;if(box.hidden)return;
  box.innerHTML=cs.map(c=>`<button type="button" data-cd="${esc(c.id)}" aria-pressed="${F.card===c.id}">${cardDot(c)}<span>${esc(c.name)}</span></button>`).join("");
  box.querySelectorAll("[data-cd]").forEach(b=>b.onclick=()=>{F.card=F.card===b.dataset.cd?null:b.dataset.cd;drawCardPick()});
}
function drawCats(){
  const box=$("fCats");if(!box)return;
  box.innerHTML=S.cats.map(c=>`<button type="button" class="cat" data-c="${esc(c.id)}" aria-pressed="${c.id===F.cat}" style="--c:${esc(c.color)}"><span class="cicon">${esc(c.icon)}</span>${esc(c.name)}</button>`).join("")+`<button type="button" class="cat add" data-newcat><span class="cicon">+</span>חדשה</button>`;
  box.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{F.cat=b.dataset.c;F.catTouched=true;F.catAuto=false;drawCats()});
  box.querySelector("[data-newcat]").onclick=()=>{const keep={...F};openCatEdit(null,id=>{F=keep;F.cat=id;F.catTouched=true;reopenAdd()})};
  $("autoTag").hidden=!F.catAuto;
  const sel=box.querySelector('[aria-pressed="true"]');if(sel&&F.catAuto)sel.scrollIntoView({block:"nearest",inline:"center",behavior:"smooth"});
}
function reopenAdd(){const keep=F;openAdd(keep.id?{edit:keep.id}:{});Object.assign(F,keep);$("fMer").value=F.merchant;$("fDate").value=F.date;$("fNote").value=F.note;if(F.note){$("fNoteBtn").hidden=true;$("fNoteF").hidden=false}$("fInst").value=F.inst;drawCats();drawMethod();drawAmount();drawRec()}

function saveForm(){
  const total=effectiveTotal();if(!total)return;const orig=origOf();
  const merchant=F.merchant.trim();
  let cat=F.cat||autoCat(merchant)||"other";
  if(merchant&&cat)S.learned[norm(merchant)]=cat;
  const old=F.id?S.expenses.find(x=>x.id===F.id):null;
  // remove old (or whole installment group)
  if(old){S.expenses=S.expenses.filter(x=>old.inst?!(x.inst&&x.inst.g===old.inst.g):x.id!==old.id)}
  let receipt;
  if(F.rec&&F.rec.blob){const rid="r"+uid();try{IDB.put(rid,F.rec.blob);receipt={local:true,rid,type:F.rec.type}}catch{}}
  else if(F.rec&&F.rec.existing)receipt={local:true,rid:F.rec.rid,type:F.rec.type};
  const n=F.method==="credit"&&!F.recur?F.inst:1;
  const ts=Date.now();
  const card=F.method==="credit"&&F.card&&cardById(F.card)?F.card:undefined;
  // keep the link to the original card message, so the same message is never recorded twice
  const keep=old?{sig:old.sig,src:old.src,imported:old.imported}:{};
  for(const k in keep)if(keep[k]===undefined)delete keep[k];
  if(n>1){
    const g=F.group||uid();const {per,first}=instSplit(total,n);
    for(let i=1;i<=n;i++)S.expenses.push({id:uid(),amount:i===1?first:per,cat,merchant,note:F.note.trim(),date:addMonths(F.date,i-1),method:"credit",card,inst:{g,i,n,total},receipt,orig,ts:ts+i,...(i===1?keep:{})});
  }else S.expenses.push({id:old&&!old.inst?old.id:uid(),amount:total,cat,merchant,note:F.note.trim(),date:F.date||today(),method:F.method,card,recur:F.recur||undefined,receipt,orig,by:old?old.by:undefined,ts:old?old.ts:ts,...keep});
  save();closeSheet();
  const d=parseD(F.date);if(mkey(d)!==mkey(view)&&!old){view=new Date(d.getFullYear(),d.getMonth(),1)}
  render();vibrate(20);
  const fresh=!old&&n===1?S.expenses[S.expenses.length-1]:null;
  if(!(fresh&&offerWarranty(fresh)))toast(old?"ההוצאה עודכנה":`נרשמו ${fmt2(total)} ₪ ב${catOf(cat).icon} ${catOf(cat).name}`);
}
function removeExpense(e){
  const removed=S.expenses.filter(x=>e.inst?(x.inst&&x.inst.g===e.inst.g):x.id===e.id);
  S.expenses=S.expenses.filter(x=>!removed.includes(x));
  save();closeSheet();render();
  toast(removed.length>1?`${removed.length} תשלומים נמחקו`:"ההוצאה נמחקה","ביטול",()=>{S.expenses.push(...removed);save();render();toast("ההוצאה שוחזרה")});
}

/* ================= budget ================= */
function openBudget(){
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">תקציב חודשי</h3>${xBtn}</div>
  <p style="color:var(--muted);font-size:14px;margin:4px 0 0">כמה אתם רוצים להוציא בחודש? האפליקציה תראה כמה נשאר ואיזה סכום אפשר להוציא בכל יום.</p>
  <label class="field"><span style="font-family:var(--display);font-size:20px;color:var(--muted)">₪</span><input id="bIn" inputmode="numeric" placeholder="למשל 6000" style="font-family:var(--display);font-size:22px;font-weight:600"></label>
  <button class="save" id="bSave">שמירה</button>${S.budget?'<div class="del-row"><button class="btn danger" id="bDel">הסרת התקציב</button></div>':""}`);
  const i=$("bIn");i.value=S.budget||"";setTimeout(()=>i.focus(),300);
  const go=()=>{S.budget=parseFloat(String(i.value).replace(/[^\d.]/g,""))||0;save();closeSheet();render();toast(S.budget?"התקציב נשמר":"התקציב הוסר")};
  $("bSave").onclick=go;i.onkeydown=e=>{if(e.key==="Enter")go()};
  if($("bDel"))$("bDel").onclick=()=>{i.value="";go()};
}

/* ================= categories ================= */
function openCats(){
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">קטגוריות</h3>${xBtn}</div>
  <p style="color:var(--muted);font-size:14px;margin:4px 0 8px">לכל קטגוריה אפשר להוסיף מילות זיהוי (שמות של חנויות). כשמקלידים שם של עסק, הקטגוריה נבחרת לבד. האפליקציה גם לומדת מהבחירות שלך.</p>
  <div class="manage">${S.cats.map(c=>`<button class="row" data-cedit="${esc(c.id)}" style="--c:${esc(c.color)}"><div class="cicon">${esc(c.icon)}</div><div class="what"><b>${esc(c.name)}</b><small>${esc((c.kw||"").split(",").filter(Boolean).slice(0,4).join(", ")||"אין מילות זיהוי")}</small></div><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--muted)"><path d="m15 6-6 6 6 6"/></svg></button>`).join("")}</div>
  <button class="save" id="cNew">+ קטגוריה חדשה</button>`);
  $("sheet").querySelectorAll("[data-cedit]").forEach(b=>b.onclick=()=>openCatEdit(b.dataset.cedit,()=>openCats()));
  $("cNew").onclick=()=>openCatEdit(null,()=>openCats());
}
function openCatEdit(id,after){
  const c=id?S.cats.find(x=>x.id===id):null;
  const st={name:c?c.name:"",icon:c?c.icon:EMOJIS[0],color:c?c.color:COLORS[(S.cats.length)%COLORS.length],kw:c?c.kw||"":""};
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${c?"עריכת קטגוריה":"קטגוריה חדשה"}</h3>${xBtn}</div>
   <label class="label" for="cName">שם</label><label class="field" style="margin-top:6px"><span class="cicon" id="cPrev" style="width:30px;height:30px;font-size:16px;border-radius:9px"></span><input id="cName" maxlength="20" placeholder="למשל: חיות מחמד"></label>
   <span class="label">סמל</span><div class="emojis" id="cEmo"></div>
   <span class="label">צבע</span><div class="swatches" id="cCol"></div>
   <label class="label" for="cBud">תקציב חודשי לקטגוריה (לא חובה)</label><label class="field" style="margin-top:6px"><span style="color:var(--muted)">₪</span><input id="cBud" inputmode="numeric" placeholder="ללא תקציב"></label>
   <label class="label" for="cKw">מילות זיהוי (מופרדות בפסיק)</label><label class="field" style="margin-top:6px"><input id="cKw" placeholder="למשל: פט שופ, וטרינר, זוטופיה"></label>
   <button class="save" id="cSave">שמירה</button>
   ${c&&c.id!=="other"?'<div class="del-row"><button class="btn danger" id="cDel">מחיקת הקטגוריה</button></div>':""}`,null);
  const draw=()=>{
    $("cEmo").innerHTML=EMOJIS.map(e=>`<button type="button" data-e="${e}" aria-pressed="${e===st.icon}">${e}</button>`).join("");
    $("cCol").innerHTML=COLORS.map(k=>`<button type="button" data-col="${k}" aria-pressed="${k===st.color}" style="--c:${k}" aria-label="צבע"></button>`).join("");
    const p=$("cPrev");p.textContent=st.icon;p.style.setProperty("--c",st.color);
    $("cEmo").querySelectorAll("button").forEach(b=>b.onclick=()=>{st.icon=b.dataset.e;draw()});
    $("cCol").querySelectorAll("button").forEach(b=>b.onclick=()=>{st.color=b.dataset.col;draw()});
  };
  $("cName").value=st.name;$("cKw").value=st.kw;$("cBud").value=c&&c.budget?c.budget:"";draw();
  $("cSave").onclick=()=>{
    const name=$("cName").value.trim();if(!name){$("cName").focus();toast("צריך לתת שם לקטגוריה");return}
    let nid;
    const budget=parseFloat(String($("cBud").value).replace(/[^\d.]/g,""))||0;
    if(c){Object.assign(c,{name,icon:st.icon,color:st.color,kw:$("cKw").value,budget});nid=c.id}
    else{nid="c"+uid();const oi=S.cats.findIndex(x=>x.id==="other");S.cats.splice(oi<0?S.cats.length:oi,0,{id:nid,name,icon:st.icon,color:st.color,kw:$("cKw").value,budget})}
    save();render();toast(c?"הקטגוריה עודכנה":"הקטגוריה נוספה");after?after(nid):closeSheet();
  };
  if($("cDel"))$("cDel").onclick=()=>{
    const n=S.expenses.filter(e=>e.cat===c.id).length;
    openConfirm(`למחוק את „${c.name}”?`,n?`${n} הוצאות מהקטגוריה יעברו ל„אחר”.`:"אין הוצאות בקטגוריה הזו.","מחיקה",()=>{
      S.expenses.forEach(e=>{if(e.cat===c.id)e.cat="other"});S.recurring.forEach(r=>{if(r.cat===c.id)r.cat="other"});
      for(const k in S.learned)if(S.learned[k]===c.id)delete S.learned[k];
      S.cats=S.cats.filter(x=>x.id!==c.id);save();render();openCats();toast("הקטגוריה נמחקה")},true);
  };
}

/* ================= recurring ================= */
const dayOpts=()=>Array.from({length:31},(_,i)=>`<option value="${i+1}">${i+1} לחודש</option>`).join("");
function openRecurring(){
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">הוצאות קבועות</h3>${xBtn}</div>
  <p style="color:var(--muted);font-size:14px;margin:4px 0 8px">הוצאות שחוזרות כל חודש, כמו שכירות, מנוי לחדר כושר, ספוטיפיי או ועד בית. בכל חודש הן נרשמות לבד בתאריך שבחרת.</p>
  <div class="manage">${S.recurring.some(r=>r.type!=="income")?S.recurring.filter(r=>r.type!=="income").map(r=>{const c=catOf(r.cat);return `<button class="row" data-redit="${esc(r.id)}" style="--c:${esc(c.color)}"><div class="cicon">${esc(c.icon)}</div><div class="what"><b>${esc(r.name)}</b><small>ב-${r.day} לכל חודש · ${esc(c.name)}</small></div><div class="amt num">${fmt2(r.amount)} ₪</div></button>`}).join(""):'<div class="empty" style="padding:12px">עדיין אין הוצאות קבועות.</div>'}</div>
  <button class="save" id="rNew">+ הוצאה קבועה</button>`);
  $("sheet").querySelectorAll("[data-redit]").forEach(b=>b.onclick=()=>openRecEdit(b.dataset.redit));
  $("rNew").onclick=()=>openRecEdit(null);
}
function openRecEdit(id){
  const r=id?S.recurring.find(x=>x.id===id):null;
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${r?"עריכת הוצאה קבועה":"הוצאה קבועה חדשה"}</h3>${xBtn}</div>
   <label class="label" for="rName">מה זה?</label><label class="field" style="margin-top:6px"><input id="rName" maxlength="40" placeholder="למשל: שכירות"></label>
   <label class="label" for="rAmt">סכום חודשי</label><label class="field" style="margin-top:6px"><span style="color:var(--muted)">₪</span><input id="rAmt" inputmode="decimal" placeholder="0"></label>
   <div class="opts"><label class="field"><span style="color:var(--muted);font-size:14px;white-space:nowrap">בכל</span><select id="rDay">${dayOpts()}</select></label>
   <label class="field"><select id="rCat">${S.cats.map(c=>`<option value="${esc(c.id)}">${esc(c.icon)} ${esc(c.name)}</option>`).join("")}</select></label></div>
   <div class="opts"><div class="seg" id="rMethod">${METHODS.map(m=>`<button type="button" data-m="${m.id}">${m.name}</button>`).join("")}</div></div>
   <button class="save" id="rSave">שמירה</button>
   ${r?'<div class="del-row"><button class="btn danger" id="rDel">הפסקת ההוצאה הקבועה</button></div>':""}`);
  let method=r?r.method||"credit":"credit";
  const dm=()=>$("rMethod").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.m===method)));
  $("rMethod").querySelectorAll("button").forEach(b=>b.onclick=()=>{method=b.dataset.m;dm()});dm();
  $("rName").value=r?r.name:"";$("rAmt").value=r?r.amount:"";$("rDay").value=r?r.day:new Date().getDate();
  $("rName").oninput=()=>{if(!r){const c=autoCat($("rName").value);if(c)$("rCat").value=c}};
  $("rCat").value=r?r.cat:"home";
  $("rSave").onclick=()=>{
    const name=$("rName").value.trim(),amount=Math.round((parseFloat(String($("rAmt").value).replace(/[^\d.]/g,""))||0)*100)/100;
    if(!name||!amount){toast("צריך למלא שם וסכום");return}
    const data={name,amount,day:+$("rDay").value,cat:$("rCat").value,method};
    if(r)Object.assign(r,data);else S.recurring.push({id:uid(),...data,start:mkey(new Date()),done:[]});
    save();runRecurring();render();openRecurring();toast(r?"עודכן":"ההוצאה הקבועה נוספה");
  };
  if($("rDel"))$("rDel").onclick=()=>{S.recurring=S.recurring.filter(x=>x!==r);save();render();openRecurring();toast("ההוצאה הקבועה הופסקה. מה שכבר נרשם נשאר.")};
}

/* ================= confirm ================= */
function openConfirm(title,text,btn,fn,back){
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">${esc(title)}</h3>${xBtn}</div><p style="color:var(--muted);margin:6px 0 4px">${esc(text)}</p>
  <button class="save" id="okBtn" style="background:var(--bad);color:var(--bad-fg)">${esc(btn)}</button><div class="del-row"><button class="btn" id="noBtn">ביטול</button></div>`);
  $("okBtn").onclick=()=>{closeSheet();fn()};
  $("noBtn").onclick=()=>{back?openCats():closeSheet()};
}

/* ================= toast ================= */
let toastT;
function toast(t,btn,fn){
  $("toastText").textContent=t;const b=$("toastBtn");
  if(btn){b.hidden=false;b.textContent=btn;b.onclick=()=>{$("toast").classList.remove("on");fn()}}else b.hidden=true;
  $("toast").classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>$("toast").classList.remove("on"),btn?5000:2200);
}

/* ================= export ================= */
function download(name,data,type){
  // inside the iPhone app there's no download bar: the share sheet saves to Files, WhatsApp or mail
  if(NATIVE){Native.file(new Blob([data],{type}),name,"share");return}
  try{const blob=new Blob([data],{type});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast("הקובץ נשמר")}catch{toast("השמירה לא הצליחה")}
}
function exportCSV(){
  const q=v=>{let t=String(v??"");if(typeof v==="string"&&/^[=+\-@\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};
  const rows=[["תאריך","עסק","קטגוריה","סכום","אמצעי תשלום","כרטיס","תשלומים","הערה"]];
  sortDesc(S.expenses).forEach(e=>rows.push([e.date,e.merchant,catOf(e.cat).name,e.amount,METHODS.find(m=>m.id===e.method)?.name||"",(cardById(e.card)||{}).name||"",e.inst?`${e.inst.i}/${e.inst.n}`:"",e.note]));
  download(`kupa-${today()}.csv`,"\uFEFF"+rows.map(r=>r.map(q).join(",")).join("\r\n"),"text/csv;charset=utf-8");
}
async function backupAll(){
  const receipts={};
  for(const id of await IDB.keys()){try{const b=await IDB.get(id);if(b)receipts[id]={type:b.type,data:await blobToB64(b)}}catch{}}
  download(`kupa-backup-${today()}.json`,JSON.stringify({...S,receipts}),"application/json");
}
$("restoreFile").onchange=async ev=>{
  const f=ev.target.files[0];if(!f)return;
  try{const s=JSON.parse(await f.text());if(s.v!==2||!Array.isArray(s.expenses))throw 0;
    const rc=s.receipts||{};delete s.receipts;
    for(const id in rc){try{const bin=atob(rc[id].data);const u=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)u[k]=bin.charCodeAt(k);await IDB.put(id,new Blob([u],{type:rc[id].type}))}catch{}}
    localStorage.setItem(KEY,JSON.stringify(s));S=load();save();applyTheme();render();{const k=(S.items||[]).length;toast(`שוחזרו ${plural(S.expenses.length,"תנועה אחת","תנועות")} ${k===1?"ומוצר אחד":`ו-${k} מוצרים`}`)}}catch{toast("הקובץ לא נראה כמו גיבוי של קופה קטנה")}
  ev.target.value="";
};
function copy(t){copyText(t)}

/* ================= URL intake (iPhone Shortcut) ================= */
function intake(){
  // Shortcut and invite links carry their details after "#", which browsers never send to the
  // web server, so purchase amounts and invite codes stay on the phone. Old "?" links still work.
  const h=new URLSearchParams(location.hash.slice(1));
  const p=["amount","add","join","sms","go"].some(k=>h.has(k))?h:new URLSearchParams(location.search);
  // a tap on a reminder notification (see push.js)
  if(p.has("go")){const g=p.get("go");history.replaceState(null,"",location.pathname);Push.go(g);return}
  if(p.has("join")){const code=p.get("join");history.replaceState(null,"",location.pathname);tab="settings";render();openJoin(code);return}
  // a charge message from the card company, sent by an automation or by "share" (see charges.js)
  if(p.has("sms")){const text=(p.get("sms")||"").slice(0,6000),from=(p.get("from")||p.get("title")||"").slice(0,80);history.replaceState(null,"",location.pathname);intakeSms(text,from);return}
  if(!p.has("amount")&&!p.has("add"))return;
  const amount=parseAmount(p.get("amount"));
  const merchant=(p.get("merchant")||"").trim().slice(0,60);
  history.replaceState(null,"",location.pathname);
  if(!amount){addFor(merchant);return}
  const e=addPayment({amount,merchant,card:p.get("card")});
  if(!e){toast("ההוצאה הזו כבר נרשמה");return}
  save();render();paidToast(e);
}

// an amount the way Apple Pay or a link writes it: "12.90", "₪12.90", "12.90 ₪", "1,234.50",
// and "12,90" where the comma is the decimal point
function parseAmount(s){
  s=String(s||"").replace(/[^\d.,]/g,"");
  s=/,\d{1,2}$/.test(s)&&!/\.\d+$/.test(s)?s.replace(/\./g,"").replace(",","."):s.replace(/,/g,"");
  return Math.round((parseFloat(s)||0)*100)/100;
}

// a card payment that arrived by itself: a link from an automation, or the Shortcuts action
// "רישום תשלום" (native.js). when: the time it was paid. wid: its id in the app's list of payments.
// Returns the new expense, or null if it's already recorded.
function addPayment({amount,merchant="",card="",when=Date.now(),wid=""}){
  merchant=String(merchant||"").trim().slice(0,60);
  if(wid&&S.expenses.some(e=>e.wid===wid))return null;
  // the same purchase may also arrive as a text message from the card company, with the business spelled differently
  if(S.expenses.some(e=>Math.abs(e.amount-amount)<.02&&(norm(e.merchant)===norm(merchant)&&Math.abs(when-e.ts)<180000||e.src==="sms"&&Math.abs(when-e.ts)<30*60e3)))return null;
  const cat=autoCat(merchant)||"other";
  // which card paid (optional): its name in the Wallet, or its last 4 digits
  const cardTxt=String(card||"").trim().slice(0,40);let cid;
  if(cardTxt){const l4=(cardTxt.match(/(\d{4})(?!.*\d{4})/)||[])[1]||"";const c=cardFor(l4,issuerOf(cardTxt),true,l4?"":cardTxt);cid=c?c.id:undefined}
  const e={id:uid(),amount,cat,merchant,note:"",date:iso(new Date(when)),method:"credit",card:cid,src:"wallet",ts:when};
  if(wid)e.wid=wid;
  S.expenses.push(e);return e;
}
const paidToast=e=>toast(`נרשמו ${fmt2(e.amount)} ₪ · ${catOf(e.cat).icon} ${catOf(e.cat).name}`,"שינוי",()=>openAdd({edit:e.id}));
// a payment without an amount: the add screen, with the business already filled in
function addFor(merchant){openAdd({method:"credit"});if(merchant){F.merchant=merchant;$("fMer").value=merchant;$("fMer").oninput()}}


/* ================= shared household (Firebase) ================= */
const HOMEKEY="kupa-home";
const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,k2)=>{o[k2]=x[k2];return o},{}):x);
const clean=o=>JSON.parse(JSON.stringify(o));
const Sync={
  on:false,ready:false,status:"",hid:null,uid:null,db:null,names:{},home:null,known:new Map(),knownSettings:"",unsubs:[],sdk:null,
  configured(){return !!(window.KUPA_FIREBASE&&window.KUPA_FIREBASE.apiKey)},
  saved(){try{return JSON.parse(localStorage.getItem(HOMEKEY))}catch{return null}},
  remember(v){try{v?localStorage.setItem(HOMEKEY,JSON.stringify(v)):localStorage.removeItem(HOMEKEY)}catch{}},
  settingsOf(){return clean({cats:S.cats,budget:S.budget,recurring:S.recurring,learned:S.learned,goals:S.goals||[],cards:S.cards||[]})},
  async loadSdk(){
    if(this.sdk)return this.sdk;
    const V="10.12.2",base=`https://www.gstatic.com/firebasejs/${V}/`;
    for(const f of["firebase-app-compat.js","firebase-auth-compat.js","firebase-firestore-compat.js"])
      await new Promise((ok,bad)=>{const sc=document.createElement("script");sc.src=base+f;sc.onload=ok;sc.onerror=()=>bad(new Error("sdk"));document.head.append(sc)});
    firebase.initializeApp(window.KUPA_FIREBASE);
    const db=firebase.firestore();
    try{await db.enablePersistence({synchronizeTabs:true})}catch{}
    const cred=firebase.auth().currentUser||await new Promise(res=>{const u=firebase.auth().onAuthStateChanged(x=>{u();res(x)})});
    this.uid=(cred||(await firebase.auth().signInAnonymously()).user).uid;
    this.db=db;this.sdk=firebase;return firebase;
  },
  ref(){return this.db.collection("households").doc(this.hid)},
  async start(){
    const h=this.saved();if(!h||!this.configured())return;
    this.status="מתחבר…";
    try{await this.loadSdk();this.attach(h.hid)}catch(e){this.status="אין חיבור כרגע. הנתונים נשמרים במכשיר ויסונכרנו כשיחזור החיבור.";if(tab==="settings")render()}
  },
  attach(hid){
    this.detach();this.hid=hid;this.on=true;this.ready=false;
    const ref=this.ref();
    this.unsubs.push(ref.onSnapshot(snap=>{
      if(!snap.exists){this.status="הבית המשותף לא נמצא";return}
      const d=snap.data();
      if(!(d.members||[]).includes(this.uid)){this.leaveLocal("הוסרת מהבית המשותף");return}
      this.home={name:d.name||"הבית שלנו",members:d.members||[]};this.names=d.names||{};
      if(d.settings){const st=d.settings;S.cats=st.cats&&st.cats.length?st.cats:S.cats;S.budget=+st.budget||0;S.recurring=st.recurring||[];S.learned=st.learned||{};S.goals=st.goals||[];if(Array.isArray(st.cards))S.cards=st.cards;this.knownSettings=canon(this.settingsOf())}
      this.gotHome=true;this.maybeReady();
      this.status=snap.metadata.fromCache?"לא מקוון. השינויים יישלחו כשיחזור החיבור":"מסונכרן";
      $("brandSub").textContent=this.home.name;
      saveLocal();render();
    },err=>{this.status="שגיאת חיבור ("+(err.code||"")+")";if(tab==="settings")render()}));
    this.unsubs.push(ref.collection("expenses").onSnapshot({includeMetadataChanges:false},snap=>{
      const list=snap.docs.map(x=>({...x.data(),id:x.id}));
      this.known=new Map(list.map(e=>[e.id,canon(e)]));
      S.expenses=list;
      this.gotExp=true;this.maybeReady();
      saveLocal();render();
    },err=>{this.status="אין הרשאה לנתוני הבית ("+(err.code||"")+")";if(tab==="settings")render()}));
    this.unsubs.push(ref.collection("incomes").onSnapshot(snap=>{
      const list=snap.docs.map(x=>({...x.data(),id:x.id}));
      this.knownInc=new Map(list.map(e=>[e.id,canon(e)]));
      S.incomes=list;saveLocal();render();
    },()=>{}));
    this.unsubs.push(ref.collection("items").onSnapshot(snap=>{
      const list=snap.docs.map(x=>({...x.data(),id:x.id}));
      this.knownItems=new Map(list.map(e=>[e.id,canon(e)]));
      S.items=list;saveLocal();render();
    },()=>{}));
  },
  maybeReady(){if(this.ready||!this.gotHome||!this.gotExp)return;this.ready=true;const n=S.expenses.length;runRecurring();if(S.expenses.length!==n)this.push()},
  detach(){this.knownItems=new Map();this.knownInc=new Map();this.gotHome=false;this.gotExp=false;this.unsubs.forEach(u=>{try{u()}catch{}});this.unsubs=[];this.on=false;this.ready=false;this.known=new Map();this.home=null;this.names={};$("brandSub").textContent="ניהול הוצאות"},
  async push(){
    if(!this.on||!this.db)return;
    const col=this.ref().collection("expenses");const ops=[];
    const ids=new Set();
    for(const e of S.expenses){ids.add(e.id);if(!e.by)e.by=this.uid;const c=canon(clean(e));if(this.known.get(e.id)!==c){this.known.set(e.id,c);const {id,...rest}=clean(e);ops.push(b=>b.set(col.doc(id),rest))}}
    for(const id of[...this.known.keys()])if(!ids.has(id)){this.known.delete(id);ops.push(b=>b.delete(col.doc(id)))}
    const icol=this.ref().collection("items"),ki=this.knownItems||(this.knownItems=new Map()),iids=new Set();
    for(const it of S.items||[]){iids.add(it.id);if(!it.by)it.by=this.uid;const c=canon(clean(it));if(ki.get(it.id)!==c){ki.set(it.id,c);const {id,...rest}=clean(it);ops.push(b=>b.set(icol.doc(id),rest))}}
    for(const id of[...ki.keys()])if(!iids.has(id)){ki.delete(id);ops.push(b=>b.delete(icol.doc(id)))}
    const ncol=this.ref().collection("incomes"),kn=this.knownInc||(this.knownInc=new Map()),nids=new Set();
    for(const it of S.incomes||[]){nids.add(it.id);if(!it.by)it.by=this.uid;const c=canon(clean(it));if(kn.get(it.id)!==c){kn.set(it.id,c);const {id,...rest}=clean(it);ops.push(b=>b.set(ncol.doc(id),rest))}}
    for(const id of[...kn.keys()])if(!nids.has(id)){kn.delete(id);ops.push(b=>b.delete(ncol.doc(id)))}
    const st=this.settingsOf(),sc=canon(st);
    if(sc!==this.knownSettings){this.knownSettings=sc;ops.push(b=>b.update(this.ref(),{settings:st}))}
    try{for(let i=0;i<ops.length;i+=400){const b=this.db.batch();ops.slice(i,i+400).forEach(f=>f(b));await b.commit()}}
    catch(e){toast("הסנכרון נכשל. השינוי נשמר במכשיר")}
    this.uploadReceipts();
  },
  async uploadReceipts(){
    if(!this.on||!this.db)return;
    const key="kupa-up-"+this.hid;let done={};try{done=JSON.parse(localStorage.getItem(key))||{}}catch{}
    const rids=new Set([...S.expenses,...(S.items||[])].map(x=>x.receipt&&x.receipt.local&&(x.receipt.rid||x.id)).filter(Boolean));
    for(const rid of rids){
      if(done[rid])continue;
      try{const b=await IDB.get(rid);if(!b)continue;if(b.size>700000){done[rid]="big";continue}
        await this.ref().collection("receipts").doc(rid).set({type:b.type,data:await blobToB64(b),by:this.uid});done[rid]=1}catch{break}
    }
    try{localStorage.setItem(key,JSON.stringify(done))}catch{}
  },
  async fetchReceipt(rid){
    try{const d=await this.ref().collection("receipts").doc(rid).get();if(!d.exists)return null;const v=d.data();const bin=atob(v.data);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const b=new Blob([u],{type:v.type||"image/jpeg"});await IDB.put(rid,b);return b}catch{return null}
  },
  newCode(){const a="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";let s="";const r=crypto.getRandomValues(new Uint32Array(10));r.forEach(n=>s+=a[n%a.length]);return s},
  async create(homeName,myName){
    await this.loadSdk();
    const hid=this.newCode();
    await this.db.collection("households").doc(hid).set({name:homeName,members:[this.uid],names:{[this.uid]:myName},created:Date.now(),settings:this.settingsOf()});
    this.hid=hid;this.on=true;this.knownSettings=canon(this.settingsOf());this.known=new Map();
    await this.push();
    this.remember({hid});this.attach(hid);
  },
  async join(code,myName,keepMine){
    await this.loadSdk();
    const hid=String(code).toUpperCase().replace(/[^A-Z0-9]/g,"");
    const ref=this.db.collection("households").doc(hid);
    const snap=await ref.get();if(!snap.exists)throw new Error("notfound");
    await ref.update({members:firebase.firestore.FieldValue.arrayUnion(this.uid),["names."+this.uid]:myName});
    if(keepMine&&S.expenses.length){
      const nc=ref.collection("incomes");for(const it of S.incomes||[]){const {id,...rest}=clean({...it,by:this.uid});await nc.doc(id).set(rest)}
      const ic=ref.collection("items");for(const it of S.items||[]){const {id,...rest}=clean({...it,by:this.uid});await ic.doc(id).set(rest)}
      const col=ref.collection("expenses");const mine=S.expenses.filter(e=>!e.recur);
      for(let i=0;i<mine.length;i+=400){const b=this.db.batch();mine.slice(i,i+400).forEach(e=>{const {id,...rest}=clean({...e,by:this.uid});b.set(col.doc(id),rest)});await b.commit()}
    }
    this.remember({hid});this.attach(hid);
  },
  async leave(){
    try{await this.ref().update({members:firebase.firestore.FieldValue.arrayRemove(this.uid)})}catch{}
    this.leaveLocal("יצאת מהבית המשותף. עותק של הנתונים נשאר אצלך במכשיר.");
  },
  leaveLocal(msg){this.detach();this.hid=null;this.remember(null);S.expenses.forEach(e=>delete e.by);saveLocal();render();toast(msg)}
};

function shareCard(){
  const ic='<div class="si"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/></svg></div>';
  if(!Sync.configured())return `<section class="card"><div class="card-h"><h2>בית משותף</h2></div><div class="howto"><div>ניהול הוצאות משותף עם בן או בת הזוג או השותפים לדירה עוד לא זמין. בינתיים כל מה שנרשם נשמר רק בטלפון הזה.</div></div></section>`;
  if(!Sync.on)return `<section class="card"><div class="card-h"><h2>בית משותף</h2></div><div class="howto">
    <div>מנהלים את ההוצאות של הבית יחד: כל אחד רושם מהטלפון שלו, ושניכם רואים את אותן הוצאות, אותו תקציב ואותן קטגוריות, בזמן אמת.</div>
    ${Sync.status?`<div style="color:var(--warn)">${esc(Sync.status)}</div>`:""}
    <div class="btn-row"><button class="btn primary" data-share="create">יצירת בית משותף</button><button class="btn" data-share="join">הצטרפות עם קוד</button></div></div></section>`;
  const code=Sync.hid, link=location.origin+location.pathname+"#join="+code;
  const names=(Sync.home?.members||[]).map(u=>Sync.names[u]||"חבר/ה");
  const okSync=Sync.status==="מסונכרן";
  return `<section class="card"><div class="card-h"><h2>${esc(Sync.home?.name||"בית משותף")}</h2><span style="display:flex;align-items:center;gap:6px"><i style="width:8px;height:8px;border-radius:50%;background:${okSync?"var(--good)":"var(--warn)"}"></i>${esc(Sync.status)}</span></div>
   <div class="set-list"><div class="set-item">${ic}<div><b>${names.length} ${names.length===1?"משתתף":"משתתפים"}</b><small>${esc(names.join(", "))}</small></div></div></div>
   <div class="howto" style="margin-top:8px"><div>כדי לצרף מישהו, שלחו לו את הקישור. אפשר גם להקליד את הקוד במסך ההצטרפות:</div>
   <div class="code" id="hCode" style="font-size:20px;letter-spacing:.15em;text-align:center">${esc(code)}</div>
   <div class="btn-row"><button class="btn primary" data-share="invite">העתקת קישור הזמנה</button><button class="btn danger" data-share="leave">יציאה מהבית</button></div>
   <span id="inviteLink" hidden>${esc(link)}</span></div></section>`;
}
document.addEventListener("click",ev=>{
  const b=ev.target.closest("[data-share]");if(!b)return;
  const a=b.dataset.share;
  if(a==="create")openCreate();
  else if(a==="join")openJoin("");
  else if(a==="invite"){const link=$("inviteLink").textContent;const txt=`הצטרפו לניהול ההוצאות המשותף שלנו בקופה קטנה:\n${link}`;
    if(navigator.share)navigator.share({title:"קופה קטנה",text:txt}).catch(()=>{});else copy(link)}
  else if(a==="leave")openConfirm("לצאת מהבית המשותף?","לא תראה יותר הוצאות חדשות של הבית. עותק של מה שיש עכשיו יישאר אצלך במכשיר.","יציאה",()=>Sync.leave());
});
function openCreate(){
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">בית משותף חדש</h3>${xBtn}</div>
   <p style="color:var(--muted);font-size:14px;margin:4px 0 0">ההוצאות, התקציב והקטגוריות שכבר יש לך יעברו לבית המשותף. אחר כך תקבל קישור לשלוח לשותף.</p>
   <label class="label" for="hName">שם הבית</label><label class="field" style="margin-top:6px"><input id="hName" maxlength="30" placeholder="למשל: הבית של דנה ויובל"></label>
   <label class="label" for="myName">השם שלך</label><label class="field" style="margin-top:6px"><input id="myName" maxlength="20" placeholder="איך יופיע השם שלך לאחרים"></label>
   <button class="save" id="hGo">יצירה</button>`);
  $("hGo").onclick=async()=>{
    const hn=$("hName").value.trim()||"הבית שלנו",mn=$("myName").value.trim();if(!mn){$("myName").focus();toast("צריך למלא את השם שלך");return}
    $("hGo").disabled=true;$("hGo").textContent="יוצר…";
    try{await Sync.create(hn,mn);closeSheet();tab="settings";render();toast("הבית המשותף נוצר. עכשיו אפשר להזמין שותף")}
    catch(e){$("hGo").disabled=false;$("hGo").textContent="יצירה";toast("היצירה נכשלה. בדקו את החיבור לאינטרנט ונסו שוב")}
  };
}
function openJoin(code){
  if(!Sync.configured()){toast("השיתוף עדיין לא הופעל באפליקציה");return}
  if(Sync.on){toast("כבר יש לך בית משותף. כדי להצטרף לאחר, צריך קודם לצאת ממנו");return}
  const has=S.expenses.length;
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">הצטרפות לבית משותף</h3>${xBtn}</div>
   <label class="label" for="jCode">קוד ההזמנה</label><label class="field" style="margin-top:6px"><input id="jCode" maxlength="14" placeholder="10 תווים" style="direction:ltr;text-align:center;letter-spacing:.15em;font-weight:600;text-transform:uppercase" autocapitalize="characters"></label>
   <label class="label" for="myName">השם שלך</label><label class="field" style="margin-top:6px"><input id="myName" maxlength="20" placeholder="איך יופיע השם שלך לאחרים"></label>
   ${has?`<span class="label">יש לך כבר ${has} הוצאות במכשיר הזה</span><div class="seg" id="jKeep" style="margin-top:8px"><button type="button" data-k="1" aria-pressed="true">להוסיף אותן לבית</button><button type="button" data-k="0" aria-pressed="false">להשאיר רק אצלי</button></div>`:""}
   <button class="save" id="jGo">הצטרפות</button>`);
  $("jCode").value=code||"";let keep=true;
  if(has)$("jKeep").querySelectorAll("button").forEach(b=>b.onclick=()=>{keep=b.dataset.k==="1";$("jKeep").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});
  setTimeout(()=>(code?$("myName"):$("jCode")).focus(),300);
  $("jGo").onclick=async()=>{
    const c=$("jCode").value.trim(),mn=$("myName").value.trim();
    if(c.replace(/[^A-Za-z0-9]/g,"").length<8){toast("הקוד לא שלם");return}
    if(!mn){$("myName").focus();toast("צריך למלא את השם שלך");return}
    $("jGo").disabled=true;$("jGo").textContent="מצטרף…";
    try{await Sync.join(c,mn,keep);closeSheet();tab="home";render();toast("הצטרפת לבית המשותף")}
    catch(e){$("jGo").disabled=false;$("jGo").textContent="הצטרפות";toast(e.message==="notfound"?"לא נמצא בית עם הקוד הזה. בדקו שהקוד נכון":"ההצטרפות נכשלה. בדקו את החיבור לאינטרנט")}
  };
}

/* ================= receipts on expenses ================= */
const REC_ICON=`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/></svg>`;
function drawRec(){
  const box=$("fRec");if(!box)return;
  if(!F.rec){box.innerHTML=`<button type="button" id="recAdd">${REC_ICON}צירוף קבלה</button>`;$("recAdd").onclick=()=>openRecPick();return}
  const isPdf=String(F.rec.type).includes("pdf");
  box.innerHTML=`<div class="recat">${isPdf?'<span class="wpdf">PDF</span>':`<img id="recThumb" alt="">`}<span id="recLbl">${F.rec.reading?"קורא את הקבלה…":"קבלה מצורפת"}</span><button type="button" id="recView">הצגה</button><button type="button" id="recDel">הסרה</button></div>`;
  if(!isPdf){const im=$("recThumb");if(F.rec.preview)im.src=F.rec.preview;else IDB.url(F.rec.rid).then(u=>{if(u&&im.isConnected)im.src=u})}
  $("recView").onclick=()=>{if(F.rec.preview||F.rec.blob){const u=F.rec.preview||URL.createObjectURL(F.rec.blob);openUrl(u)}else IDB.url(F.rec.rid).then(u=>u?openUrl(u):toast("הקבלה לא נמצאה במכשיר הזה"))};
  $("recDel").onclick=()=>{F.rec=null;drawRec()};
}
function openRecPick(){
  // one tap: phone camera when available, otherwise a file picker
  const touch=matchMedia("(pointer:coarse)").matches;
  (touch?$("fRecCam"):$("fRecFile")).click();
}
async function attachRec(file){
  const blob=await prepReceipt(file);
  if(!blob){toast("אפשר לצרף רק תמונה (JPG או PNG) או PDF");return}
  const me=F,date0=F.date;
  // a photo is read inside the phone (scan.js) and never leaves it; a PDF is attached as is
  const how=parseFloat(F.amount)?"":/^image\//.test(blob.type)?"ocr":"";
  F.rec={blob,type:blob.type,preview:blob.type.startsWith("image/")?URL.createObjectURL(blob):null,reading:how};
  drawRec();
  if(!how)return;
  const mine=()=>F===me&&F.rec&&F.rec.blob===blob;
  try{
    const f=await scanReceipt(blob,m=>{const l=$("recLbl");if(mine()&&l)l.textContent=ocrLabel(m)});
    const r={isReceipt:!!(f.total||f.merchant),total:f.total,merchant:f.merchant,date:f.date};
    if(!mine())return;
    F.rec.reading=false;
    if(r.isReceipt){
      if(r.total>0&&!parseFloat(F.amount)){F.amount=String(Math.round(r.total*100)/100);drawAmount()}
      if(r.merchant&&!F.merchant.trim()){F.merchant=r.merchant;$("fMer").value=r.merchant;$("fMer").oninput()}
      if(r.date&&!isNaN(parseD(r.date))&&r.date<=today()&&F.date===date0){F.date=r.date;$("fDate").value=r.date}
    }
    drawRec();
    $("recLbl").textContent=r.isReceipt?"מולא מהקבלה. כדאי לבדוק שזה נכון":"לא הצלחנו לקרוא. הקבלה צורפה, ממלאים ידנית";
  }catch(e){if(mine()){F.rec.reading=false;drawRec();$("recLbl").textContent="לא הצלחנו לקרוא. הקבלה צורפה, ממלאים ידנית"}}
}
function openUrl(u){const a=document.createElement("a");a.href=u;a.target="_blank";a.rel="noopener";document.body.append(a);a.click();a.remove()}
async function openReceipt(rid,type,title){
  const u=await IDB.url(rid);
  if(!u){toast(Sync.on?"הקבלה עוד לא הועלתה מהמכשיר של מי שרשם את ההוצאה":"הקבלה שמורה במכשיר של מי שרשם את ההוצאה");return}
  if(IDB.kinds.get(rid)==="application/pdf"){openUrl(u);return}
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">קבלה · ${esc(title||"")}</h3>${xBtn}</div><img class="recview" src="${u}" alt="הקבלה"><div class="btn-row" style="margin-top:12px"><button class="btn" id="recFull">פתיחה במסך מלא</button></div>`);
  $("recFull").onclick=()=>openUrl(u);
}

/* ================= boot ================= */
window.addEventListener("hashchange",intake);
if(DEMO)ensureDemo();
applyTheme();if(DEMO||!Sync.saved())runRecurring();demoBanner();render();intake();if(!DEMO)Sync.start();Native.init();Lock.init();maybeOnboard();Push.init();
if("serviceWorker" in navigator&&location.protocol==="https:"){
  // When a new version is published: pick it up right away instead of on the next visit.
  const hadSW=!!navigator.serviceWorker.controller;let reloading=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{
    if(!hadSW||reloading)return;
    if($("sheet").classList.contains("on"))toast("גרסה חדשה של האפליקציה מוכנה","רענון",()=>{reloading=true;location.reload()});
    else{reloading=true;location.reload()}
  });
  navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(r=>{try{r.update()}catch{}}).catch(()=>{});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{})});
}

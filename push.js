"use strict";
/* ===== קופה קטנה: התראות =====
   Optional reminders that arrive even when the app is closed (Web Push).
   The reminders are worked out here on the device, and each one is encrypted with a key that
   stays on the device (in IndexedDB, where the service worker can read it too). The server
   (server/worker.js) keeps only that encrypted list and the push address, and sends each reminder
   at its time; sw.js decrypts it and shows it. The server can't read the reminders.
   Inside the iPhone/Android app (Capacitor) there's no web push: the same reminders are handed to
   the phone's own scheduler (local notifications), and nothing goes to the server at all.
   Loaded before the main script; uses its globals at call time. */

const ICON_BELL='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';

const Push={
  KEY:"kupa-push",
  // on, id + tok (this device's random name and secret), t (which reminders), hour, vk (server key),
  // sig + at (what was last sent, and when), n (how many are waiting), err (last failed send)
  st:(()=>{try{return JSON.parse(localStorage.getItem("kupa-push"))||{}}catch{return{}}})(),
  keep(){try{localStorage.setItem(this.KEY,JSON.stringify(this.st))}catch{}},
  ok(){return !DEMO&&(!!this.ln()||window.isSecureContext&&"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window)},
  // the app version (Capacitor): reminders scheduled on the phone itself
  ln(){const C=window.Capacitor;return C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.LocalNotifications||null},
  perm:"",
  denied(){return this.ln()?this.perm==="denied":"Notification" in window&&Notification.permission==="denied"},
  defT(){return{daily:true,recur:true,warranty:true,month:true,apple:!NATIVE&&(IOS||S.expenses.some(e=>e.src==="wallet"))}},
  types(){return{...this.defT(),...(this.st.t||{})}},

  b64(buf){const a=new Uint8Array(buf);let s="";for(let i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")},
  unb64(s){s=String(s).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(s+"===".slice((s.length+3)%4)),c=>c.charCodeAt(0))},
  rnd(n){return this.b64(crypto.getRandomValues(new Uint8Array(n)))},
  hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)+s.length},

  // the key that encrypts the reminders: made here, kept here
  db(){return new Promise((ok,bad)=>{const r=indexedDB.open("kupa-push",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error)})},
  async kv(k,v,del){const db=await this.db();try{return await new Promise((ok,bad)=>{const tx=db.transaction("kv",v===undefined&&!del?"readonly":"readwrite");const s=tx.objectStore("kv");const q=del?s.delete(k):v===undefined?s.get(k):s.put(v,k);tx.oncomplete=()=>ok(q.result);tx.onerror=tx.onabort=()=>bad(tx.error)})}finally{db.close()}},
  async ckey(){let raw=await this.kv("k");if(!raw){raw=crypto.getRandomValues(new Uint8Array(32));await this.kv("k",raw)}return crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt"])},
  async seal(o,key){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(o))));const out=new Uint8Array(12+ct.length);out.set(iv);out.set(ct,12);return this.b64(out)},

  reg(ms){return Promise.race([navigator.serviceWorker.ready,new Promise((_,bad)=>setTimeout(()=>bad(new Error("sw")),ms))])},
  async key(){const r=await fetch("api/push/key",{cache:"no-store"});const j=await r.json();if(!j.key)throw new Error("key");return j.key},
  sameKey(sub,vk){try{const k=sub.options&&sub.options.applicationServerKey;return k?this.b64(k)===vk:this.st.vk===vk}catch{return false}},
  post(op,o){const body=JSON.stringify({id:this.st.id,tok:this.st.tok,...o});return fetch("api/push/"+op,{method:"POST",headers:{"content-type":"application/json"},body,keepalive:body.length<60000})},

  /* what to remind, and when (local time). Only what's coming in the next weeks: the list is sent
     again whenever the app opens or something changes. */
  plan(now=new Date()){
    const T=this.types(),out=[],t0=now.getTime();
    const at=(d,h,mi)=>new Date(d.getFullYear(),d.getMonth(),d.getDate(),h,mi||0,0,0);
    const add=(d,days,o)=>{const ms=d.getTime();if(ms>t0+60e3&&ms<=t0+days*864e5)out.push({at:ms,...o})};
    const dayN=n=>new Date(now.getFullYear(),now.getMonth(),now.getDate()+n);
    const and=a=>{const v=n=>/^[א-ת]/.test(n)?"ו"+n:"ו-"+n;return a.length===1?a[0]:a.length<=3?a.slice(0,-1).join(", ")+" "+v(a[a.length-1]):a.slice(0,2).join(", ")+` ועוד ${a.length-2}`};
    if(T.daily){
      // in the evening, only on a day when nothing was recorded (recording one cancels it)
      const td=today(),did=S.expenses.some(e=>!e.recur&&(e.date===td||e.ts&&iso(new Date(e.ts))===td));
      for(let i=did?1:0;i<14;i++)add(at(dayN(i),+this.st.hour||21),15,{t:"רושמים את היום?",b:"עוד לא נרשמו הוצאות היום. זה לוקח שתי שניות.",g:"daily",go:"add"});
    }
    if(T.recur){
      // the evening before a fixed charge; charges on the same day go in one reminder
      const by={};
      S.recurring.filter(r=>r.type!=="income"&&r.amount>0).forEach(r=>{
        for(let k=0;k<3;k++){const m0=new Date(now.getFullYear(),now.getMonth()+k,1),mk=mkey(m0);
          if(r.start&&mk<r.start||(r.done||[]).includes(mk))continue;
          const ds=iso(new Date(m0.getFullYear(),m0.getMonth(),Math.min(r.day||1,new Date(m0.getFullYear(),m0.getMonth()+1,0).getDate())));
          (by[ds]=by[ds]||[]).push(r)}
      });
      Object.keys(by).forEach(ds=>{const rs=by[ds],d=parseD(ds);d.setDate(d.getDate()-1);
        add(at(d,19),62,rs.length===1?{t:"מחר יורד חיוב קבוע",b:`${rs[0].name} · ${fmt2(rs[0].amount)} ₪`,g:"recur-"+ds,go:"recurring"}
          :{t:`מחר יורדים ${rs.length} חיובים קבועים`,b:`${and(rs.map(r=>r.name))} · ${fmt2(rs.reduce((a,r)=>a+r.amount,0))} ₪ בסך הכול`,g:"recur-"+ds,go:"recurring"})});
    }
    if(T.warranty)(S.items||[]).filter(i=>!i.archived).forEach(i=>{
      const s=wStatus(i),nm=String(i.name||"המוצר").slice(0,40);
      if(s.end){const b=`האחריות מסתיימת ב-${wFmtD(s.end)}. זה הזמן לבדוק שהכול עובד, ולפנות לתיקון אם צריך.`;
        [[30,"בעוד חודש"],[7,"בעוד שבוע"]].forEach(([n,w])=>{const d=new Date(s.end);d.setDate(d.getDate()-n);add(at(d,10),85,{t:`האחריות על ${nm} נגמרת ${w}`,b,g:"w-"+i.id,go:"warranty"})})}
      const rd=+i.returnDays||0;
      if(rd>=5&&s.bought){const last=new Date(s.bought);last.setDate(last.getDate()+rd);const d=new Date(last);d.setDate(d.getDate()-2);
        add(at(d,10),85,{t:`נשארו יומיים להחזיר את ${nm}`,b:`אפשר להחזיר עד ${wFmtD(last)}.`,g:"r-"+i.id,go:"warranty"})}
    });
    if(T.month&&S.expenses.length)for(let k=1;k<=2;k++){const d=new Date(now.getFullYear(),now.getMonth()+k,1),pm=new Date(d.getFullYear(),d.getMonth()-1,1);
      add(at(d,10),62,{t:`הסיכום של ${MONTHS[pm.getMonth()]} מוכן`,b:"כמה הוצאתם, על מה, ואיך זה ביחס לחודש שלפני.",g:"month",go:"summary:"+mkey(pm)})}
    // Saturday evening, after the week's payments
    if(T.apple&&!NATIVE)for(let i=0;i<63;i++){const d=dayN(i);if(d.getDay()===6)add(at(d,20,30),62,{t:"יש תשלומי אפל פיי לייבא?",b:"פותחים את הקובץ kupa.txt, ומה שנקנה השבוע נרשם.",g:"apple",go:"msgfile"})}
    return out.sort((a,b)=>a.at-b.at).slice(0,100);
  },

  // send the list to the server, if it changed (or once a day, so the server knows the device is in use)
  async sync(force){
    const st=this.st;
    if(!st.on||!this.ok())return null;
    if(this.ln())return this.syncLocal(force);
    if(this.busy){this.again=true;return null}
    this.busy=true;
    try{
      const reg=await this.reg(8000);
      const sub=await reg.pushManager.getSubscription();
      // notifications were turned off in the phone's settings
      if(!sub){st.on=false;st.lost=true;this.keep();if(tab==="settings")render();return null}
      const plan=this.plan();
      const sig=this.hash(sub.endpoint+"|"+JSON.stringify(plan));
      if(!force&&sig===st.sig&&Date.now()-(st.at||0)<20*3600e3)return{same:true};
      const key=await this.ckey();
      const items=[];for(const x of plan)items.push({at:x.at,d:await this.seal({t:x.t,b:x.b,g:x.g,go:x.go},key)});
      const r=await this.post("sync",{sub:sub.toJSON(),items});
      const j=await r.json().catch(()=>({}));
      if(r.status===403){st.id=this.rnd(18);st.tok=this.rnd(32);st.sig="";this.keep();return null}
      if(!r.ok||!j.ok)return null;
      Object.assign(st,{sig,at:Date.now(),n:j.n,err:j.err?String(j.err.status):""});this.keep();
      if(tab==="settings")render();
      return j;
    }catch(e){return null}
    finally{this.busy=false;if(this.again){this.again=false;this.soon()}}
  },
  // the app version: replace what's scheduled on the phone (an iPhone keeps up to 64 per app)
  async syncLocal(force){
    const st=this.st,ln=this.ln();
    if(this.busy){this.again=true;return null}
    this.busy=true;
    try{
      const p=await ln.checkPermissions();this.perm=p.display;
      if(p.display!=="granted"){st.on=false;st.lost=true;this.keep();if(tab==="settings")render();return null}
      const plan=this.plan().slice(0,60);
      const sig=this.hash("local|"+JSON.stringify(plan));
      if(!force&&sig===st.sig&&Date.now()-(st.at||0)<20*3600e3)return{same:true};
      await this.clearLocal();
      if(plan.length)await ln.schedule({notifications:plan.map((x,i)=>({id:i+1,title:x.t,body:x.b,schedule:{at:new Date(x.at),allowWhileIdle:true},extra:{go:x.go||""},threadIdentifier:x.g}))});
      Object.assign(st,{sig,at:Date.now(),n:plan.length,err:""});this.keep();
      if(tab==="settings")render();
      return{ok:true,n:plan.length};
    }catch(e){return null}
    finally{this.busy=false;if(this.again){this.again=false;this.soon()}}
  },
  async clearLocal(){const ln=this.ln();const old=((await ln.getPending())||{}).notifications||[];if(old.length)await ln.cancel({notifications:old.map(n=>({id:n.id}))})},
  soon(){if(!this.st.on||DEMO)return;clearTimeout(this.timer);this.timer=setTimeout(()=>this.sync(),2500)},

  // runs from a tap: the phone asks for permission only right after one
  async enable(T){
    if(this.busyOn)return;this.busyOn=true;
    const st=this.st;
    try{
      if(this.ln()){
        const ln=this.ln();let p=await ln.checkPermissions();
        if(p.display!=="granted"&&p.display!=="denied")p=await ln.requestPermissions();
        this.perm=p.display;
        if(p.display!=="granted"){toast("ההתראות לא אושרו. אפשר לאשר אותן בהגדרות הטלפון");return}
        Object.assign(st,{on:true,t:T||this.types(),hour:+st.hour||21,sig:"",err:"",lost:false});this.keep();
        if(!await this.sync(true))throw new Error("schedule");
        toast("ההתראות הופעלו");return;
      }
      let perm=Notification.permission;
      if(perm==="default")perm=await new Promise(res=>{try{const p=Notification.requestPermission(res);if(p&&p.then)p.then(res,()=>res(Notification.permission))}catch{res(Notification.permission)}});
      if(perm!=="granted"){toast(perm==="denied"?"ההתראות לא אושרו. אפשר לאשר אותן בהגדרות הטלפון":"ההתראות לא הופעלו");return}
      const b=$("nOn");if(b){b.disabled=true;b.textContent="מפעילים…"}
      const reg=await this.reg(8000);
      const vk=await this.key();
      let sub=await reg.pushManager.getSubscription();
      if(sub&&!(st.id&&this.sameKey(sub,vk))){try{await sub.unsubscribe()}catch{}sub=null}
      if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:this.unb64(vk)});
      if(!st.id||!st.tok){st.id=this.rnd(18);st.tok=this.rnd(32)}
      Object.assign(st,{on:true,vk,t:T||this.types(),hour:+st.hour||21,sig:"",err:"",lost:false});this.keep();
      if(!await this.sync(true))throw new Error("sync");
      toast("ההתראות הופעלו");
    }catch(e){st.on=false;this.keep();toast(this.ln()?"לא הצלחנו להפעיל התראות. נסו שוב":"לא הצלחנו להפעיל התראות. בדקו שיש אינטרנט ונסו שוב")}
    finally{this.busyOn=false;render();if($("sheet").classList.contains("on")&&$("nOn"))openNotify()}
  },
  // wipe: also forget this device's name and key (when all the app's data is deleted)
  async off(wipe){
    const st=this.st,id=st.id,tok=st.tok;
    Object.assign(st,{on:false,sig:"",n:0,err:""});this.keep();
    if(this.ln()){try{await this.clearLocal()}catch{}if(wipe){this.st={};try{localStorage.removeItem(this.KEY)}catch{}}return}
    try{const reg=await this.reg(3000);const s=await reg.pushManager.getSubscription();if(s)await s.unsubscribe()}catch{}
    if(id&&tok)try{await this.post("off",{})}catch{}
    if(wipe){try{await this.kv("k",undefined,true)}catch{}this.st={};try{localStorage.removeItem(this.KEY)}catch{}}
  },
  async test(){
    const b=$("nTest");if(b)b.disabled=true;
    try{
      if(this.ln()){
        await this.ln().schedule({notifications:[{id:99999,title:"ההתראות עובדות",body:"ככה ייראו התזכורות מקופה קטנה.",schedule:{at:new Date(Date.now()+4000)},extra:{go:""}}]});
        toast("התראת בדיקה תגיע בעוד כמה שניות");return;
      }
      if(!await this.sync(true)){toast("אין חיבור לשרת כרגע. נסו שוב בעוד רגע");return}
      const d=await this.seal({t:"ההתראות עובדות",b:"ככה ייראו התזכורות מקופה קטנה.",g:"test"},await this.ckey());
      const r=await this.post("test",{d});const j=await r.json().catch(()=>({}));
      if(j.ok)toast("נשלחה התראת בדיקה. היא אמורה להגיע תוך כמה שניות");
      else if(j.gone){Object.assign(this.st,{on:false,lost:true});this.keep();render();openNotify();toast("הטלפון ביטל את ההרשאה להתראות. אפשר להפעיל שוב")}
      else if(r.status===429)toast("בדיקה נשלחה ממש עכשיו. אפשר לנסות שוב בעוד כמה שניות");
      else{this.st.err=String(j.status||r.status);this.keep();toast(`השליחה לא הצליחה (קוד ${j.status||r.status})`)}
    }finally{if(b)b.disabled=false}
  },

  // a tap on a notification opens the right place
  go(g){
    const[k,m]=String(g||"").split(":");
    // an expense being typed in stays; any other open window is replaced
    if($("sheet").classList.contains("on")&&$("keypad")&&F&&parseFloat(F.amount)>0)return;
    if(k==="add")openAdd({});
    else if(k==="recurring"){go("settings");openRecurring()}
    else if(k==="warranty")go("warranty");
    else if(k==="summary"){const[y,mo]=String(m||"").split("-").map(Number);openSummary(y>1999&&mo>=1&&mo<=12?new Date(y,mo-1,1):null)}
    else if(k==="msgfile")openApplePayImport();
  },
  init(){
    if(DEMO)return;
    const ln=this.ln();
    if(ln){
      // a tap on a reminder (also when it started the app)
      try{ln.addListener("localNotificationActionPerformed",e=>{const g=e&&e.notification&&e.notification.extra&&e.notification.extra.go;if(g)this.go(g)})}catch{}
      ln.checkPermissions().then(p=>{this.perm=p.display;if(tab==="settings")render()}).catch(()=>{});
      document.addEventListener("visibilitychange",()=>{if(!document.hidden)this.soon()});
      if(this.st.on)setTimeout(()=>this.sync(),1500);
      return;
    }
    if(!("serviceWorker" in navigator))return;
    navigator.serviceWorker.addEventListener("message",e=>{const d=e.data;if(d&&d.kupa==="go")this.go(d.go)});
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)this.soon()});
    if(this.st.on)setTimeout(()=>this.sync(),2000);
  },
  status(){
    const st=this.st;
    if(!this.ok())return IOS&&!installed()?"באייפון: אחרי הוספה למסך הבית":"הדפדפן הזה לא תומך בהתראות";
    if(this.denied())return "חסומות בהגדרות הטלפון";
    if(st.on)return st.err?"פועלות · השליחה האחרונה לא הצליחה":"פועלות"+(st.n?" · "+plural(st.n,"תזכורת אחת בתור","תזכורות בתור"):"");
    return st.lost?"כבויות. ההרשאה בוטלה בטלפון":"כבויות. תזכורות על חיובים קבועים, אחריות וסיכום חודשי";
  }
};

function notifyRow(){
  if(DEMO)return "";
  return `<button class="set-item" data-xact="notify"><div class="si">${ICON_BELL}</div><div><b>התראות</b><small>${Push.status()}</small></div>${ICON.chev}</button>`;
}
function openNotify(){
  const st=Push.st,head=`<div class="sheet-h"><h3 id="sheetTitle">התראות</h3>${xBtn}</div>`;
  if(!Push.ok()){
    if(IOS&&!installed()){
      openSheet(head+`<p class="hint" style="margin:0">באייפון, התראות מגיעות רק לאפליקציה שנוספה למסך הבית ונפתחת משם. מוסיפים את קופה קטנה למסך הבית, פותחים אותה מהסמל שלה, ומפעילים כאן.</p><button class="save" id="nInst">איך מוסיפים למסך הבית</button>`);
      $("nInst").onclick=()=>openInstall();return}
    openSheet(head+`<p class="hint" style="margin:0">הדפדפן הזה לא תומך בהתראות. ${IOS?"צריך iOS 16.4 ומעלה.":"אפשר לנסות בכרום, באדג׳, בפיירפוקס או בספארי."}</p>`);return;
  }
  if(Push.denied()){
    openSheet(head+`<p class="hint" style="margin:0">ההתראות חסומות. ${IOS?"כדי לפתוח אותן: בהגדרות של האייפון ← „עדכונים” ← „קופה קטנה”, ומדליקים את העדכונים.":Push.ln()?"כדי לפתוח אותן: בהגדרות הטלפון ← אפליקציות ← קופה קטנה ← התראות ← לאפשר.":"כדי לפתוח אותן: בהגדרות האתר בדפדפן (הסמל שליד הכתובת) ← התראות ← לאפשר."} אחר כך חוזרים לכאן.</p>`);return;
  }
  const T=Push.types(),on=!!st.on;
  const types=[["daily","תזכורת ערב לרשום הוצאות","רק בימים שעוד לא נרשמה בהם הוצאה"],
    ["recur","חיובים קבועים","ערב לפני שחיוב קבוע יורד"],
    ["warranty","אחריות והחזרות","חודש ושבוע לפני שהאחריות נגמרת, ויומיים לפני סוף זמן ההחזרה"],
    ["month","סיכום חודשי","ב-1 בחודש, עם הסיכום של החודש שעבר"],
    !NATIVE&&(IOS||T.apple)?["apple","ייבוא תשלומי אפל פיי","פעם בשבוע, במוצאי שבת"]:null].filter(Boolean);
  const note=on?(st.err?`<p class="hint" style="margin:0;color:var(--bad)">השליחה האחרונה לא הצליחה (קוד ${esc(st.err)}). אפשר לשלוח התראת בדיקה, ואם זה חוזר, לכבות ולהפעיל שוב.</p>`
      :`<p class="hint" style="margin:0">ההתראות פועלות. ${st.n?plural(st.n,"תזכורת אחת מחכה","תזכורות מחכות")+" לשבועות הקרובים.":"כרגע אין תזכורות לשבועות הקרובים."}</p>`)
    :`<p class="hint" style="margin:0">קופה קטנה יכולה להזכיר לכם דברים, גם כשהיא סגורה. מה להזכיר?</p>`;
  openSheet(head+note+`
   <div class="nlist">${types.map(([k,t,s])=>`<label class="wcheck"><input type="checkbox" data-nt="${k}"${T[k]?" checked":""}><span><b>${t}</b><small>${s}</small></span></label>`).join("")}</div>
   <label class="field" id="nHourF"${T.daily?"":" hidden"}><span style="color:var(--muted);font-size:14px;white-space:nowrap">שעת התזכורת בערב</span><select id="nHour">${[19,20,21,22,23].map(h=>`<option value="${h}"${(+st.hour||21)===h?" selected":""}>${h}:00</option>`).join("")}</select></label>
   ${on?`<div class="btn-row" style="margin-top:14px"><button class="btn" id="nTest">שליחת התראת בדיקה</button><button class="btn danger" id="nOff">כיבוי ההתראות</button></div>`
     :`<button class="save" id="nOn">הפעלת התראות</button><p class="hint" style="text-align:center">${IOS?"האייפון":"הדפדפן"} ישאל אם לאשר התראות.</p>`}
   <p class="legal-note">${Push.ln()?"התזכורות מתוזמנות בתוך הטלפון הזה, ושום דבר לא נשלח לשרת."
     :`כדי שתזכורת תגיע בזמן גם כשהאפליקציה סגורה, היא נשמרת מראש בשרת של קופה קטנה. כל תזכורת מוצפנת בטלפון לפני שהיא יוצאת ממנו, כך שהשרת לא יכול לקרוא אותה. <a href="legal.html#push" target="_blank" rel="noopener">מה בדיוק נשמר</a>`}</p>`);
  const cur=()=>{const t={...T};$("sheet").querySelectorAll("[data-nt]").forEach(c=>t[c.dataset.nt]=c.checked);return t};
  $("sheet").querySelectorAll("[data-nt]").forEach(c=>c.onchange=()=>{st.t=cur();Push.keep();$("nHourF").hidden=!st.t.daily;Push.soon();if(on)render()});
  $("nHour").onchange=()=>{st.hour=+$("nHour").value;Push.keep();Push.soon()};
  if($("nOn"))$("nOn").onclick=()=>Push.enable(cur());
  if($("nTest"))$("nTest").onclick=()=>Push.test();
  if($("nOff"))$("nOff").onclick=async()=>{await Push.off();render();openNotify();toast("ההתראות כובו, והתזכורות נמחקו מהשרת")};
}
// from the weekly reminder: choosing a file needs a tap, so this asks for one
function openApplePayImport(){
  openSheet(`<div class="sheet-h"><h3 id="sheetTitle">ייבוא תשלומי אפל פיי</h3>${xBtn}</div>
   <p class="hint" style="margin:0">בוחרים את הקובץ kupa.txt שהאוטומציה ממלאת. בדרך כלל הוא ב„קבצים”, בתיקייה „קיצורים” שב-iCloud Drive. תשלום שכבר נרשם לא יירשם פעמיים.</p>
   <button class="save" id="nFile">בחירת הקובץ</button>`);
  $("nFile").onclick=()=>{closeSheet();openMsgFile()};
}

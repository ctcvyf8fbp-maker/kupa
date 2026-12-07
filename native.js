/* קופה קטנה, as an iPhone app (Capacitor, see native/).
   Inside the app the page is served from the app itself (capacitor://localhost), so a few things a browser
   does for a website aren't there: no download bar, no new tabs, no Safari behind the page, and no web push
   (push.js uses the phone's own scheduled reminders instead). This file hands those few things to the phone:
   KupaPlugin (native/ios/App/App/SceneDelegate.swift) for Face ID, files, the calendar, the status bar and
   the payments recorded by the Shortcuts action "רישום תשלום" (Payments.swift), and Capacitor's App plugin
   for kupaktana:// links. On the website NATIVE is false and nothing here runs. */
const NATIVE=(()=>{try{const C=window.Capacitor;return !!(C&&C.isNativePlatform&&C.isNativePlatform())}catch{return false}})();

const Native={
  plug(n){try{return NATIVE&&window.Capacitor.Plugins[n]||null}catch{return null}},
  b64(blob){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>{const s=String(r.result);res(s.slice(s.indexOf(",")+1))};r.onerror=()=>rej(r.error);r.readAsDataURL(blob)})},
  EXT:{"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/heic":"heic","image/gif":"gif","application/pdf":"pdf","text/csv":"csv",
    "application/json":"json","text/calendar":"ics","text/plain":"txt","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"xlsx"},
  fileName(n,type){
    n=String(n||"").replace(/[\/\\:*?"<>|\u0000-\u001f]/g,"_").trim()||"קבלה";
    const ext=this.EXT[String(type||"").split(";")[0].trim()];
    if(ext&&!/\.[a-z0-9]{2,5}$/i.test(n))n+="."+ext;
    return n.slice(-120);
  },
  // how: "share" is the share sheet (save to Files, WhatsApp, mail), "open" is a full-screen preview
  async file(blob,name,how){
    const K=this.plug("Kupa");if(!K){toast("הקובץ לא נפתח");return}
    try{const data=await this.b64(blob);await K[how==="open"?"previewFile":"shareFile"]({name:this.fileName(name,blob.type),data})}
    catch{toast(how==="open"?"הקובץ לא נפתח":"השמירה לא הצליחה")}
  },
  async fromUrl(u,name,how){let b;try{b=await (await fetch(u)).blob()}catch{toast("הקובץ לא נפתח");return}await this.file(b,name,how)},

  // the terms and privacy page, over the app (no Safari to open it in). Its outside links go to Safari or Mail.
  page(u){
    const old=document.getElementById("npage");if(old)old.remove();
    const back=document.activeElement;
    const o=document.createElement("div");o.id="npage";o.className="npage";
    o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-label","תנאי שימוש ופרטיות");
    o.innerHTML=`<div class="npage-h"><button type="button" class="btn" id="npClose">סגירה</button></div><iframe title="תנאי שימוש ופרטיות"></iframe>`;
    const f=o.querySelector("iframe");f.src=u;
    document.body.append(o);
    const close=()=>{o.remove();try{back&&back.focus()}catch{}};
    o.querySelector("#npClose").onclick=close;o.querySelector("#npClose").focus();
    f.addEventListener("load",()=>{try{f.contentDocument.addEventListener("click",e=>{
      const a=e.target.closest&&e.target.closest("a[href]");if(!a)return;
      const t=new URL(a.href,f.contentWindow.location.href);
      if(t.origin===location.origin){if(t.pathname!==f.contentWindow.location.pathname){e.preventDefault();close()}return}
      e.preventDefault();openUrl(t.href)})}catch{}});
  },

  // kupaktana://add#amount=12.90&merchant=... (a "?" works too): the same details as the site's # links,
  // so a Shortcuts automation can open the app and record an Apple Pay payment at once
  link(url){
    let u;try{u=new URL(String(url||""))}catch{return}
    if(u.protocol!=="kupaktana:")return;
    const now=Date.now();if(this.lastLink===u.href&&now-this.lastAt<5000)return;this.lastLink=u.href;this.lastAt=now;
    const q=new URLSearchParams((u.hash.length>1?u.hash:u.search).slice(1));
    if(u.host==="add"&&!q.has("amount")&&!q.has("add"))q.set("add","1");
    if(![...q.keys()].length)return;
    history.replaceState(null,"","#"+q.toString());
    intake();
  },

  // clock and battery: dark text on the light theme, light text on the dark one, or the phone's own choice
  bar(){const K=this.plug("Kupa");if(!K)return;const t=S.theme==="dark"?"light":S.theme==="light"?"dark":"auto";K.statusBar({text:t}).catch(()=>{})},

  // warranty reminders straight into the calendar (on the website this is an .ics file)
  async calendar(items){
    const K=this.plug("Kupa");if(!K)return;
    const events=items.map(i=>{const s=wStatus(i);const r=new Date(s.end);r.setDate(r.getDate()-30);if(r<new Date())r.setTime(Date.now()+864e5);
      return{date:`${r.getFullYear()}-${pad(r.getMonth()+1)}-${pad(r.getDate())}`,title:"האחריות על "+i.name+" נגמרת בעוד חודש",
        notes:`האחריות מסתיימת ב-${wFmtD(s.end)}. ${i.store?`נקנה ב${/^[א-ת]/.test(i.store)?"":"-"}${i.store}. `:""}זה הזמן לבדוק שהכול עובד ולפנות למעבדה אם צריך.`}});
    let r;try{r=await K.addEvents({events})}catch{toast("לא הצלחנו להוסיף ליומן");return}
    if(r&&r.denied){toast("אין גישה ליומן. אפשר לאשר אותה בהגדרות של האייפון, תחת „קופה קטנה”");return}
    const n=r&&r.added||0;
    toast(!n?"לא הצלחנו להוסיף ליומן":n===1?"התזכורת נוספה ליומן":`${n} תזכורות נוספו ליומן`);
  },

  // payments that the Shortcuts action "רישום תשלום" recorded while the app was closed (Apple Pay
  // automation, see native/ios/App/App/Payments.swift). Each is added with the time it was paid, and only
  // then removed from the phone's list. In the demo they wait for the real data.
  async payments(){
    const K=this.plug("Kupa");if(!K||DEMO||this.paying)return;this.paying=true;
    try{
      const list=((await K.payments())||{}).payments||[];if(!list.length)return;
      const added=[];let ask=null;
      // charge messages from "רישום הודעת חיוב" go to the charge-message reader, all together
      const sms=list.filter(p=>p.sms).map(p=>String(p.sms));
      for(const p of list){if(p.sms||p.receipt)continue;
        const amount=parseAmount(p.amount);
        if(!amount){ask=ask||p;continue}
        const e=addPayment({amount,merchant:p.merchant,card:p.card,when:Number(p.ts)||Date.now(),wid:String(p.id||"")});
        if(e)added.push(e);
      }
      if(added.length){save();render()}
      await K.paymentsDone({ids:list.filter(p=>!p.receipt).map(p=>p.id)});
      if(added.length===1)paidToast(added[0]);
      else if(added.length)toast(`נרשמו ${added.length} תשלומים חדשים`);
      if(sms.length){const from=(list.find(p=>p.sms&&p.from)||{}).from||"";const n=S.expenses.length;await intakeSms(sms.join("\n\n"),from);console.log("kupa-sms "+JSON.stringify({messages:sms.length,recorded:S.expenses.length-n}))}
      // receipts from "שמירת קבלה", each removed from the phone's list once it's saved here
      const recs=list.filter(p=>p.receipt);let attached=0,created=0,dup=0;
      for(const p of recs){
        let r=null;try{r=await this.receipt(K,p)}catch(e){console.log("kupa-receipt failed "+(e&&e.message||e))}
        if(r==="attached")attached++;else if(r==="created")created++;else if(r==="dup")dup++;
        try{await K.paymentsDone({ids:[p.id]})}catch{}
      }
      if(recs.length){
        if(attached||created){save();render()}
        toast(attached&&!created?(attached===1?"הקבלה צורפה להוצאה":`${attached} קבלות צורפו להוצאות`):created&&!attached?(created===1?"נרשמה הוצאה חדשה מהקבלה":`נרשמו ${created} הוצאות מקבלות`):attached||created?`${attached+created} קבלות נשמרו`:dup?"הקבלה כבר שמורה":"לא הצלחנו לקרוא את הקבלה. אפשר לצרף אותה ידנית");
        console.log("kupa-receipts "+JSON.stringify({taken:recs.length,attached,created}));
      }
      if(ask)addFor(String(ask.merchant||"").trim().slice(0,60));
      console.log("kupa-payments "+JSON.stringify({taken:list.length,added:added.length}));
    }catch(e){console.log("kupa-payments failed "+(e&&e.message||e))}
    finally{this.paying=false}
  },

  // one receipt from "שמירת קבלה": read it (the PDF's own text, or the picture of its first page), then attach
  // it to the expense with the same amount within 3 days that has no receipt yet, or record a new expense
  async receipt(K,p){
    const blob=async name=>{const d=((await K.receiptFile({name}))||{}).data;if(!d)return null;
      const bin=atob(d),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
      return new Blob([u],{type:name===p.receipt?p.rtype:"image/jpeg"})};
    const file=await blob(p.receipt);if(!file)return null;
    const known=knownMerchants();
    let f=p.text?receiptFields(String(p.text),known):{total:0};
    const fromText=!!f.total;
    if(!f.total){const img=p.preview?await blob(p.preview):/^image\//.test(p.rtype)?file:null;if(img)f=await scanReceipt(img)}
    console.log("kupa-receipt "+JSON.stringify({fromText,total:f.total,paid:f.paid||0,date:f.date||""}));
    if(!f.total)return null;
    const msg=String(p.msg||"");
    const no=((String(p.text||"")+" "+msg).match(/\b[A-Z]{2,}\/\d{3,}\b/)||msg.match(/מספר\s+(\d{3,})/)||[])[0]||"";
    if(no&&S.expenses.some(e=>e.receipt&&e.receipt.no===no))return "dup";
    // the business: from the message ("...קבלה מספר SHOP/60139 מאדיקט נ.א בע"מ."), otherwise from the receipt
    let name=((msg.match(/(?:מספר|מס['׳]?)\s+\S*\d\S*\s+מ([^\s.][^\n]{1,50}?)\.(?:\s|$)/)||[])[1]||"").replace(/\s*בע["'״׳]?מ$/,"").trim()||f.merchant||"";
    name=name.slice(0,60);
    const date=f.date||today(),d0=parseD(date);
    const amounts=[f.paid,f.total].filter(Boolean);
    const near=e=>Math.abs((parseD(e.date)-d0)/864e5);
    const cands=S.expenses.filter(e=>!e.receipt&&amounts.some(a=>Math.abs(e.amount-a)<.02)&&near(e)<=3);
    const n=norm(name).slice(0,4);
    cands.sort((a,b)=>((n&&norm(b.merchant).includes(n))-(n&&norm(a.merchant).includes(n)))||near(a)-near(b));
    const rid="r"+uid();await IDB.put(rid,file);
    const receipt={local:true,rid,type:p.rtype};if(no)receipt.no=no;
    if(cands[0]){cands[0].receipt=receipt;if(!cands[0].merchant&&name)cands[0].merchant=name;return "attached"}
    const amount=f.paid||f.total;
    S.expenses.push({id:uid(),amount,cat:autoCat(name)||"other",merchant:name,note:"",date,method:"credit",src:"receipt",receipt,ts:Date.now()});
    return "created";
  },

  init(){
    if(!NATIVE)return;
    const K=this.plug("Kupa"),A=this.plug("App");
    if(K){try{K.addListener("payment",()=>this.payments())}catch{}}
    // Face ID through the phone (a web page inside an app can't use the browser's passkeys)
    if(K&&typeof Lock!=="undefined"){
      Lock.bioAvailable=async()=>{try{return !!(await K.bioAvailable()).available}catch{return false}};
      Lock.enrollBio=async()=>{const r=await K.bioVerify({reason:"הפעלת פתיחה ב"+BIO});if(!r||!r.ok)throw new Error("not verified");return "native"};
      Lock.bio=async function(tapped){const c=this.cfg();if(!c||!c.bio)return;let ok=false;
        try{ok=!!(await K.bioVerify({reason:"פתיחת קופה קטנה"})).ok}catch{}
        if(ok){this.hide();return}
        const m=$("lockMsg");if(m)m.textContent=tapped?"זה לא הצליח. אפשר לנסות שוב או להקליד את הקוד":"מקלידים את הקוד"};
    }
    if(A){
      A.addListener("appUrlOpen",e=>this.link(e&&e.url));
      A.getLaunchUrl().then(r=>{if(r&&r.url)this.link(r.url)}).catch(()=>{});
      // back to the app (from the home screen, or a tap on the "נרשמו" notification): new payments
      A.addListener("appStateChange",s=>{if(s&&s.isActive)this.payments()});
    }
    this.payments();
    const P=window.Capacitor.Plugins||{};
    console.log("kupa-native "+JSON.stringify({secure:window.isSecureContext,subtle:!!(window.crypto&&crypto.subtle),idb:!!window.indexedDB,
      share:!!navigator.share,speech:!!(window.SpeechRecognition||window.webkitSpeechRecognition),plugins:Object.keys(P).sort()}));
  }
};

// links that would open a new tab or download a file: a receipt or report opens in a preview, a file goes
// to the share sheet, and the terms page opens over the app. Other outside links go to Safari as usual.
if(NATIVE)document.addEventListener("click",e=>{
  const a=e.target&&e.target.closest&&e.target.closest("a[href]");if(!a||e.defaultPrevented)return;
  let u;try{u=new URL(a.href)}catch{return}
  const dl=a.hasAttribute("download");
  if(dl||u.protocol==="blob:"||u.protocol==="data:"){e.preventDefault();Native.fromUrl(a.href,a.getAttribute("download")||"",dl?"share":"open");return}
  if(u.origin===location.origin&&a.target==="_blank"){e.preventDefault();Native.page(a.href)}
},true);

// Edge-case tests: the boundaries and the hard inputs of the requirements in docs/03-requirements.md.
// Same approach as tests/acceptance.cjs: the real app in Chromium (Playwright), from the files in
// this repo, with an empty phone storage for every test. All the data here is made up.
// The internet is blocked (so a foreign currency has no exchange rate unless one is saved),
// and the clock is Israel time, like the phone of a user in Israel.
// Run: node tests/edge-cases.cjs   (needs Playwright, like tests/acceptance.cjs)
// The results and their analysis: docs/tests.md, "בדיקות קצה".
const { chromium } = require("playwright");
const path = require("path");
const APP = "file://" + path.resolve(__dirname, "..", "index.html");

const results = [];
async function test(id, name, fn) {
  try { await fn(); results.push({ id, name, ok: true }); console.log(`PASS ${id} ${name}`); }
  catch (e) { results.push({ id, name, ok: false, err: e.message }); console.log(`FAIL ${id} ${name}\n     ${e.message}`); }
}
function expect(cond, msg) { if (!cond) throw new Error(msg); }
const MIN = 60 * 1000;

(async () => {
  const browser = await chromium.launch();
  // a fresh, empty app for every test. before(): runs in the page before the app starts
  async function fresh(hash = "", before = null) {
    const ctx = await browser.newContext({ locale: "he-IL", timezoneId: "Asia/Jerusalem", viewport: { width: 390, height: 844 } });
    await ctx.route(/^https?:/, r => r.abort());
    await ctx.addInitScript(() => { try { localStorage.setItem("kupa-onboarded", "1"); localStorage.setItem("kupa-lock-offer", "1"); } catch {} });
    if (before) await ctx.addInitScript(before);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(APP + hash);
    await page.waitForFunction(() => typeof S === "object" && typeof render === "function");
    await page.waitForTimeout(300);
    page.errors = errors;
    return page;
  }
  const expenses = p => p.evaluate(() => S.expenses.map(e => ({ amount: e.amount, merchant: e.merchant, date: e.date, src: e.src, orig: e.orig })));
  const toastText = p => p.textContent("#toastText");

  // ---------- US1: a card payment arrives by itself ----------
  await test("E1", "F3: אותו סכום ובית עסק אחרי 2 דקות לא נרשם שוב, ואחרי 4 דקות כן", async () => {
    const p = await fresh();
    const r = await p.evaluate(m => {
      const t = Date.now() - 60 * m;
      return [
        !!addPayment({ amount: 45, merchant: "שופרסל", when: t }),
        !!addPayment({ amount: 45, merchant: "שופרסל", when: t + 2 * m }),
        !!addPayment({ amount: 45, merchant: "שופרסל", when: t + 4 * m }),
      ];
    }, MIN);
    expect(JSON.stringify(r) === "[true,false,true]", "recorded: " + JSON.stringify(r));
    await p.context().close();
  });

  await test("E2", "F3: אחרי הודעת חיוב, אפל פי על אותו סכום לא נרשם עד 30 דקות, ואחרי 31 דקות כן", async () => {
    const p = await fresh();
    const r = await p.evaluate(m => {
      const t = Date.now() - 90 * m;
      // the card company names the business in English, the Wallet in Hebrew
      S.expenses.push({ id: "s1", amount: 45, cat: "food", merchant: "SHUFERSAL DEAL", note: "", date: today(), method: "credit", src: "sms", sig: "x", ts: t });
      return [
        !!addPayment({ amount: 45, merchant: "שופרסל", when: t + 29 * m }),
        !!addPayment({ amount: 45, merchant: "שופרסל", when: t + 31 * m }),
      ];
    }, MIN);
    expect(JSON.stringify(r) === "[false,true]", "recorded: " + JSON.stringify(r));
    await p.context().close();
  });

  await test("E3", "F3: שתי קניות זהות (מזהה שונה) בהפרש של דקה נרשמות פעם אחת, כמו שהדרישה קובעת", async () => {
    const p = await fresh();
    const n = await p.evaluate(m => {
      const t = Date.now() - 10 * m;
      addPayment({ amount: 12.9, merchant: "קפה", when: t, wid: "a" });
      addPayment({ amount: 12.9, merchant: "קפה", when: t + m, wid: "b" });
      return S.expenses.length;
    }, MIN);
    expect(n === 1, `expected 1 expense, got ${n}`);
    await p.context().close();
  });

  await test("E4", "F6: סכום 0, ריק או לא מספר: לא נשמר כלום, ונפתח טופס ההוספה עם בית העסק", async () => {
    for (const a of ["0", "", "abc"]) {
      const p = await fresh(`#amount=${a}&merchant=` + encodeURIComponent("רמי לוי"));
      await p.waitForSelector("#fMer", { state: "visible" });
      const v = await p.inputValue("#fMer");
      expect(v === "רמי לוי", `amount "${a}": merchant field "${v}"`);
      expect((await expenses(p)).length === 0, `amount "${a}": nothing should be saved`);
      await p.context().close();
    }
  });

  await test("E5", "תשלום ב-31.12 בשעה 23:59 נרשם בדצמבר, ותשלום ב-1.1 בשעה 00:30 נרשם בינואר", async () => {
    const p = await fresh();
    const d = await p.evaluate(() => [
      addPayment({ amount: 20, merchant: "קיוסק", when: new Date(2026, 11, 31, 23, 59).getTime() }).date,
      // 00:30 in Israel is still 31.12 in UTC (22:30)
      addPayment({ amount: 30, merchant: "פיצה", when: new Date(2027, 0, 1, 0, 30).getTime() }).date,
    ]);
    expect(JSON.stringify(d) === '["2026-12-31","2027-01-01"]', JSON.stringify(d));
    await p.context().close();
  });

  await test("E6", "בית עסק עם קוד HTML מוצג כטקסט, והקוד לא רץ", async () => {
    const evil = '<img src=x onerror="window.__xss=1">';
    const p = await fresh("#amount=10&merchant=" + encodeURIComponent(evil));
    await p.waitForTimeout(300);
    const r = await p.evaluate(() => ({ img: !!document.querySelector('#view img[src="x"]'), xss: window.__xss === 1, shown: document.querySelector("#view").textContent.includes("<img") }));
    expect(!r.img && !r.xss, "the code ran: " + JSON.stringify(r));
    expect(r.shown, "the business name should be shown as text");
    await p.context().close();
  });

  await test("E7", "בית עסק ארוך מאוד נשמר מקוצר ל-60 תווים", async () => {
    const p = await fresh();
    const len = await p.evaluate(() => addPayment({ amount: 5, merchant: "א".repeat(200) }).merchant.length);
    expect(len === 60, `length ${len}`);
    await p.context().close();
  });

  // ---------- US2: manual add ----------
  await test("E8", "F7: במקלדת אין יותר מ-2 ספרות אחרי הנקודה, יותר מנקודה אחת, או יותר מ-8 ספרות", async () => {
    const p = await fresh();
    await p.click("#fab");
    const keys = async ks => { for (const k of ks) await p.click(`#keypad button[data-k="${k}"]`); };
    await keys(["1", "2", ".", "3", "4", "5", "."]);
    const a = await p.evaluate(() => F.amount);
    await keys(["⌫", "⌫", "⌫", "⌫", "⌫"]);
    await keys(["1", "1", "1", "1", "1", "1", "1", "1", "1"]);
    const b = await p.evaluate(() => F.amount);
    expect(a === "12.34", `after 12.345.: "${a}"`);
    expect(b === "11111111", `after nine 1s: "${b}"`);
    await p.context().close();
  });

  await test("E9", "F7: סכום קטן מכדי לחלק (0.30 ₪ ב-36 תשלומים) לא נשמר כתשלומים של 0 ₪", async () => {
    const p = await fresh();
    await p.click("#fab");
    for (const k of ["0", ".", "3"]) await p.click(`#keypad button[data-k="${k}"]`);
    await p.selectOption("#fInst", "36");
    if (!(await p.isDisabled("#fSave"))) await p.click("#fSave");
    const ex = await expenses(p);
    const zero = ex.filter(e => !(e.amount > 0)).length;
    expect(zero === 0, `${zero} of ${ex.length} saved installments are 0 ₪`);
    await p.context().close();
    // and a total that can be split is still saved: 3.60 ₪ in 36 installments of 0.10 ₪
    const q = await fresh();
    await q.click("#fab");
    for (const k of ["3", ".", "6"]) await q.click(`#keypad button[data-k="${k}"]`);
    await q.selectOption("#fInst", "36");
    await q.click("#fSave");
    const ok = await expenses(q);
    expect(ok.length === 36 && ok.every(e => e.amount === 0.1), `3.60 in 36: ${ok.length} saved, ${JSON.stringify(ok.slice(0, 2))}`);
    await q.context().close();
  });

  await test("E10", "F4: מילת המפתח הארוכה מנצחת: 'סופר פארם' היא בריאות, לא סופר", async () => {
    const p = await fresh();
    const r = await p.evaluate(() => [autoCat("סופר פארם רמת גן"), autoCat("סופר השכונה")]);
    expect(r[0] === "health", `סופר פארם: ${r[0]}`);
    expect(r[1] === "food", `סופר השכונה: ${r[1]}`);
    await p.context().close();
  });

  await test("E11", "הוספה בקול (במסך ההוספה): מספרים במילים, אמצעי תשלום ובית עסק", async () => {
    const p = await fresh();
    const r = await p.evaluate(() => ["מאה עשרים ושלוש שקל בשופרסל", "שלושים וחמש שקל אצל ג'ו במזומן", "אלף מאתיים בכרטיס באיקאה", "מאתיים שקל בביטוח ישיר"].map(parseVoiceLocal));
    expect(r[0].amount === 123 && r[0].merchant === "שופרסל", JSON.stringify(r[0]));
    expect(r[1].amount === 35 && r[1].merchant === "ג'ו" && r[1].method === "cash", JSON.stringify(r[1]));
    expect(r[2].amount === 1200 && r[2].method === "credit" && r[2].merchant === "איקאה", JSON.stringify(r[2]));
    // a business whose name starts like a payment method ("ביט") is still a business
    expect(r[3].amount === 200 && r[3].merchant === "ביטוח ישיר", JSON.stringify(r[3]));
    await p.context().close();
  });

  // ---------- US3: how much is left this month ----------
  const homeWith = async (budget, spent) => {
    const p = await fresh();
    await p.evaluate(([b, s]) => {
      S.budget = b;
      if (s) S.expenses.push({ id: "t1", amount: s, cat: "food", merchant: "בדיקה", note: "", date: today(), method: "credit", ts: Date.now() });
      save(); go("home");
    }, [budget, spent]);
    return p;
  };
  await test("E12", "F10: גבולות הצבע: 85% רגיל, 85.1% כתום, 100% כתום, 100.1% אדום עם הסכום החורג", async () => {
    const seen = [];
    for (const spent of [850, 851, 1000, 1001]) {
      const p = await homeWith(1000, spent);
      const style = await p.getAttribute(".meter-fill", "style");
      const txt = (await p.textContent("#view")).replace(/\s+/g, " ");
      seen.push({ spent, color: /--bad/.test(style) ? "red" : /#f0a83a/.test(style) ? "orange" : "normal", txt });
      await p.context().close();
    }
    const colors = seen.map(s => s.color).join(",");
    expect(colors === "normal,orange,orange,red", colors);
    expect(/נשארו 0 ₪/.test(seen[2].txt), "at 100%: 0 left");
    expect(/חריגה של 1 ₪/.test(seen[3].txt), "at 100.1%: overspend of 1");
  });

  await test("E13", "F9: בלי תקציב אין חלוקה באפס: אין NaN או Infinity, ויש כפתור להגדרת תקציב", async () => {
    const p = await homeWith(0, 120);
    const txt = await p.textContent("#view");
    expect(!/NaN|Infinity/.test(txt), "NaN or Infinity on the screen");
    expect(await p.isVisible(".set-budget"), "the set-budget button");
    await p.context().close();
  });

  // ---------- US4: a charge SMS from the card company ----------
  await test("E14", "F12: הודעה עם סכום שאינה חיוב לא נרשמת: קוד אימות לעסקה, סיכום חודשי, עסקה שנדחתה", async () => {
    const p = await fresh();
    const msgs = ['קוד האימות לעסקה בסך 120 ש"ח הוא 482913', 'סכום החיוב החודשי בכרטיס 1234 הוא 2,345.60 ש"ח', 'העסקה בסך 100 ש"ח בכרטיס 1234 לא אושרה'];
    const kinds = await p.evaluate(ms => ms.map(m => parseCharge(m).kind), msgs);
    expect(kinds.join(",") === "otp,summary,declined", kinds.join(","));
    for (const m of msgs) await p.evaluate(m => intakeSms(m), m);
    await p.waitForTimeout(300);
    expect((await expenses(p)).length === 0, "nothing recorded");
    await p.context().close();
  });

  await test("E15", "F12: סכום 0 או מיליון בהודעה לא נרשם כחיוב, ו-999,999.99 כן", async () => {
    const p = await fresh();
    const r = await p.evaluate(() => ["0", "1,000,000", "999,999.99"].map(a => { const x = parseCharge(`אושרה עסקה בסך ${a} ש"ח בשופרסל`); return [x.kind, x.amount]; }));
    expect(JSON.stringify(r) === '[["unknown",0],["unknown",0],["charge",999999.99]]', JSON.stringify(r));
    await p.evaluate(() => intakeSms('אושרה עסקה בסך 0 ש"ח בשופרסל'));
    await p.waitForTimeout(300);
    expect((await expenses(p)).length === 0, "a charge of 0 was recorded");
    await p.context().close();
  });

  await test("E16", "US4: אותה הודעת חיוב פעמיים (בתוך 10 דקות) נרשמת פעם אחת", async () => {
    const p = await fresh();
    const msg = 'ישראכרט: חיוב בסך 89.90 ש"ח בכרטיס 9248 בפז.';
    await p.evaluate(m => intakeSms(m, "Isracard"), msg);
    await p.waitForTimeout(300);
    await p.evaluate(m => intakeSms(m, "Isracard"), msg);
    await p.waitForTimeout(300);
    expect((await expenses(p)).length === 1, "recorded twice");
    expect(/כבר נרשם/.test(await toastText(p)), "message: " + (await toastText(p)));
    await p.context().close();
  });

  await test("E17", "F13: 100 ₪ ב-3 תשלומים מ-31.1: 33.34 + 33.33 + 33.33, ב-31.1, 28.2 ו-31.3", async () => {
    const p = await fresh();
    const ex = await p.evaluate(() => {
      addCharge({ kind: "charge", inst: 3, amount: 100, date: "2026-01-31", merchant: "שופרסל", sig: "s" });
      return S.expenses.map(e => [e.amount, e.date]);
    });
    expect(JSON.stringify(ex) === '[[33.34,"2026-01-31"],[33.33,"2026-02-28"],[33.33,"2026-03-31"]]', JSON.stringify(ex));
    await p.context().close();
  });

  await test("E18", "F13: זיכוי נרשם כסכום שלילי, ורק אחרי שהמשתמשת מאשרת", async () => {
    const p = await fresh();
    await p.evaluate(() => intakeSms('ישראכרט: זיכוי בסך 50 ש"ח בכרטיס 1234 מזארה.'));
    await p.waitForTimeout(300);
    expect((await expenses(p)).length === 0, "recorded before the user confirmed");
    expect(await p.isVisible("#toastBtn"), "a button to confirm");
    await p.click("#toastBtn");
    const ex = await expenses(p);
    expect(ex.length === 1 && ex[0].amount === -50, JSON.stringify(ex));
    await p.context().close();
  });

  await test("E19", "F12: מטבע חוץ בלי אינטרנט לא נרשם, ועם שער שמור מהיום הוא מומר לשקלים", async () => {
    const p = await fresh();
    const msg = "אושרה עסקה בסך 12.50$ ב-Amazon בכרטיס 1234";
    await p.evaluate(m => intakeSms(m), msg);
    await p.waitForTimeout(500);
    expect((await expenses(p)).length === 0, "recorded without an exchange rate");
    expect(/שער המטבע/.test(await toastText(p)), "message: " + (await toastText(p)));
    await p.evaluate(m => { localStorage.setItem("kupa-rate-USD", JSON.stringify({ d: today(), r: 3.7 })); closeSheet(); return intakeSms(m); }, msg);
    await p.waitForTimeout(300);
    const ex = await expenses(p);
    expect(ex.length === 1 && ex[0].amount === 46.25, JSON.stringify(ex));
    expect(ex[0].orig && ex[0].orig.amount === 12.5 && ex[0].orig.cur === "USD", "the original amount is kept: " + JSON.stringify(ex[0].orig));
    await p.context().close();
  });

  // ---------- recurring expenses ----------
  await test("E20", "F14: הוצאה קבועה ביום 31 נרשמת ב-28.2 וב-30.4, ולא נרשמת פעמיים", async () => {
    const p = await fresh();
    const r = await p.evaluate(() => {
      S.recurring = [{ id: "rent", name: "שכירות", amount: 3000, day: 31, start: "2026-01", cat: "home", method: "credit" }];
      runRecurring();
      const dates = S.expenses.filter(e => e.recur).map(e => e.date);
      runRecurring();
      return { dates, again: S.expenses.length };
    });
    expect(["2026-01-31", "2026-02-28", "2026-04-30"].every(d => r.dates.includes(d)), JSON.stringify(r.dates));
    expect(r.again === r.dates.length, `after a second run: ${r.again} instead of ${r.dates.length}`);
    await p.context().close();
  });

  await test("E21", "F14: חיוב מתאים 3 ימים לפני היום של ההוצאה הקבועה מונע רישום כפול, ו-4 ימים לפני לא", async () => {
    const p = await fresh();
    const r = await p.evaluate(() => {
      const charge = (id, date) => ({ id, amount: 3000, cat: "home", merchant: "בעל הדירה", note: "", date, method: "credit", src: "sms", sig: id, ts: Date.now() });
      S.expenses = [charge("c3", "2026-03-28"), charge("c5", "2026-05-27")];
      S.recurring = [{ id: "rent", name: "שכירות", amount: 3000, day: 31, start: "2026-03", cat: "home", method: "credit" }];
      runRecurring();
      const has = k => S.expenses.some(e => e.id === "rrent_" + k);
      return { march: has("2026-03"), may: has("2026-05") };
    });
    expect(!r.march, "March was recorded twice (a charge 3 days before)");
    expect(r.may, "May was not recorded (the charge was 4 days before)");
    await p.context().close();
  });

  // ---------- storage ----------
  await test("E22", "נתונים פגומים בזיכרון לא מפילים את האפליקציה", async () => {
    const p = await fresh("", () => { try { localStorage.setItem("kupa-v2", "{not json"); } catch {} });
    const n = await p.evaluate(() => S.expenses.length);
    expect(n === 0, `expenses: ${n}`);
    expect(p.errors.length === 0, "errors: " + p.errors.join(" | "));
    await p.context().close();
  });

  await test("E23", "כשאין מקום בזיכרון, מוצגת הודעה שהשמירה נכשלה", async () => {
    const p = await fresh();
    await p.evaluate(() => {
      Storage.prototype.setItem = function () { throw new DOMException("full", "QuotaExceededError"); };
      addPayment({ amount: 10, merchant: "קפה" }); save();
    });
    expect(/השמירה נכשלה/.test(await toastText(p)), "message: " + (await toastText(p)));
    expect(p.errors.length === 0, "errors: " + p.errors.join(" | "));
    await p.context().close();
  });

  // ---------- US5: a receipt ----------
  await test("E24", "F15: בקבלה עם תאריך עתידי או לא קיים (31.02) התאריך לא נלקח, והסכום כן", async () => {
    const p = await fresh();
    const r = await p.evaluate(() => ["13/11/2031", "31/02/2026"].map(d => receiptFields(["סופר השכונה", "תאריך " + d, 'סה"כ ₪16.80'].join("\n"))));
    for (const x of r) expect(x.total === 16.8 && !x.date, JSON.stringify(x));
    await p.context().close();
  });

  await browser.close();
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  require("fs").writeFileSync(path.resolve(__dirname, "edge-results.json"), JSON.stringify({ date: new Date().toISOString(), results }, null, 2));
  process.exit(pass === results.length ? 0 : 1);
})();

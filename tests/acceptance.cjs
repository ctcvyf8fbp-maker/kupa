// Acceptance tests for the MVP user stories (docs/03-requirements.md) and the SMS/receipt stories.
// Runs the real app in Chromium (Playwright), from the files in this repo, with an empty phone storage.
// Run: node tests/acceptance.cjs   (needs Playwright: npm i -g playwright && npx playwright install chromium)
// The iPhone side of US1/US4/US5 (the Shortcuts actions in Swift) is tested in the iPhone Simulator
// by .github/workflows/ios.yml.
const { chromium } = require("playwright");
const path = require("path");
const APP = "file://" + path.resolve(__dirname, "..", "index.html");

const results = [];
async function test(id, name, fn) {
  try { await fn(); results.push({ id, name, ok: true }); console.log(`PASS ${id} ${name}`); }
  catch (e) { results.push({ id, name, ok: false, err: e.message }); console.log(`FAIL ${id} ${name}\n     ${e.message}`); }
}
function expect(cond, msg) { if (!cond) throw new Error(msg); }

(async () => {
  const browser = await chromium.launch();
  // a fresh, empty app for every test
  async function fresh(hash = "") {
    const ctx = await browser.newContext({ locale: "he-IL", viewport: { width: 390, height: 844 } });
    // a returning user: skip the first-run welcome screens and the offer to set a lock
    await ctx.addInitScript(() => { try { localStorage.setItem("kupa-onboarded", "1"); localStorage.setItem("kupa-lock-offer", "1"); } catch {} });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(APP + hash);
    await page.waitForFunction(() => typeof S === "object" && typeof render === "function");
    await page.waitForTimeout(300);
    page.errors = errors;
    return page;
  }
  const expenses = p => p.evaluate(() => S.expenses.map(e => ({ amount: e.amount, merchant: e.merchant, cat: e.cat, src: e.src })));

  // ---------- US1: a card payment arrives by itself ----------
  await test("US1-1", "תשלום שמגיע מהאוטומציה נרשם עם הסכום ובית העסק", async () => {
    const p = await fresh("#amount=12.90&merchant=" + encodeURIComponent("קפה ג'ו"));
    const ex = await expenses(p);
    expect(ex.length === 1, `expected 1 expense, got ${ex.length}`);
    expect(ex[0].amount === 12.9 && ex[0].merchant === "קפה ג'ו", JSON.stringify(ex[0]));
    await p.context().close();
  });
  await test("US1-2", "סכום בפורמטים שונים (₪1,234.50, 12,90) מתפרש נכון", async () => {
    const p = await fresh();
    const r = await p.evaluate(() => [parseAmount("₪1,234.50"), parseAmount("12,90"), parseAmount("12.90 ₪")]);
    expect(JSON.stringify(r) === "[1234.5,12.9,12.9]", JSON.stringify(r));
    await p.context().close();
  });
  await test("US1-3", "אותו תשלום שמגיע פעמיים נרשם פעם אחת", async () => {
    const p = await fresh();
    const n = await p.evaluate(() => {
      const t = Date.now();
      addPayment({ amount: 45, merchant: "שופרסל", when: t, wid: "w1" });
      addPayment({ amount: 45, merchant: "שופרסל", when: t, wid: "w1" });   // same payment id
      addPayment({ amount: 45, merchant: "שופרסל", when: t + 60000 });      // same purchase, a minute later
      return S.expenses.length;
    });
    expect(n === 1, `expected 1 expense, got ${n}`);
    await p.context().close();
  });
  await test("US1-4", "תשלום בלי סכום פותח את מסך ההוספה עם בית העסק ממולא", async () => {
    const p = await fresh("#add=1&merchant=" + encodeURIComponent("רמי לוי"));
    await p.waitForSelector("#fMer", { state: "visible" });
    const v = await p.inputValue("#fMer");
    expect(v === "רמי לוי", `merchant field: "${v}"`);
    expect((await expenses(p)).length === 0, "nothing should be saved before the amount is typed");
    await p.context().close();
  });

  // ---------- US2: manual add in a few taps ----------
  await test("US2-1", "הוספה ידנית מהמסך הראשי: סכום במקלדת ושמירה", async () => {
    const p = await fresh();
    const t0 = Date.now();
    await p.click("#fab");
    for (const k of ["3", "2", ".", "5"]) await p.click(`#keypad button[data-k="${k}"]`);
    await p.fill("#fMer", "פיצה האט");
    await p.click("#fSave");
    const ms = Date.now() - t0;
    const ex = await expenses(p);
    expect(ex.length === 1 && ex[0].amount === 32.5, JSON.stringify(ex));
    expect(ms < 10000, `took ${ms} ms`);
    await p.context().close();
  });
  await test("US2-2", "אי אפשר לשמור סכום 0", async () => {
    const p = await fresh();
    await p.click("#fab");
    await p.click('#keypad button[data-k="0"]');
    expect(await p.isDisabled("#fSave"), "the save button should stay disabled");
    expect((await expenses(p)).length === 0, "nothing saved");
    await p.context().close();
  });
  await test("US2-3", "הקטגוריה נבחרת לבד לפי בית עסק שכבר נרשם", async () => {
    const p = await fresh();
    const cat = await p.evaluate(() => {
      S.learned[norm("המכולת של דני")] = "fun";
      return autoCat("המכולת של דני");
    });
    expect(cat === "fun", `got ${cat}`);
    const known = await p.evaluate(() => autoCat("שופרסל דיל"));
    expect(known && known !== "other", `a known chain should get a category, got ${known}`);
    await p.context().close();
  });

  // ---------- US3: how much is left this month ----------
  const homeWith = async (budget, spent) => {
    const p = await fresh();
    await p.evaluate(([b, s]) => {
      S.budget = b;
      S.expenses.push({ id: "t1", amount: s, cat: "food", merchant: "בדיקה", note: "", date: today(), method: "credit", ts: Date.now() });
      save(); go("home");
    }, [budget, spent]);
    return p;
  };
  await test("US3-1", "המסך הראשי מציג סך הוצאות, יתרה ותחזית", async () => {
    const p = await homeWith(1000, 400);
    const txt = await p.textContent("main, body");
    expect(/400/.test(txt), "the total 400 is shown");
    expect(/נשארו\s*600/.test(txt.replace(/\s+/g, " ")), "600 left is shown");
    expect(/צפי לחודש/.test(txt), "a forecast is shown");
    await p.context().close();
  });
  await test("US3-2", "מעל 85% מהתקציב הפס כתום", async () => {
    const p = await homeWith(1000, 900);
    const html = await p.innerHTML("body");
    expect(html.includes("#f0a83a"), "orange meter at 90%");
    await p.context().close();
  });
  await test("US3-3", "בחריגה הפס אדום ומוצג הסכום החורג", async () => {
    const p = await homeWith(1000, 1250);
    const txt = (await p.textContent("body")).replace(/\s+/g, " ");
    expect(/חריגה של 250/.test(txt), "overspend of 250 is shown");
    await p.context().close();
  });

  // ---------- US4: a charge SMS from the card company ----------
  await test("US4-1", "הודעת חיוב: סכום, 4 ספרות הכרטיס ובית העסק", async () => {
    const p = await fresh();
    const r = await p.evaluate(() => parseCharge('מקס: בכרטיסך המסתיים ב-5678 אושרה עסקה בסך 120 ש"ח ב-שופרסל.'));
    expect(r && r.kind === "charge" && r.amount === 120, JSON.stringify(r));
    expect(r.last4 === "5678" || r.card === "5678" || JSON.stringify(r).includes("5678"), "card digits: " + JSON.stringify(r));
    expect(/שופרסל/.test(r.merchant || ""), "merchant: " + JSON.stringify(r));
    await p.context().close();
  });
  await test("US4-2", "קוד אימות ופרסומת לא נרשמים כחיוב", async () => {
    const p = await fresh();
    const r = await p.evaluate(() => [
      parseCharge("קוד האימות שלך לכניסה הוא 482913. אין למסור את הקוד"),
      parseCharge("מבצע! 50 ש\"ח הנחה בקנייה הבאה. להסרה השב הסר"),
    ]);
    expect(r[0].kind === "otp" && r[1].kind === "ad", JSON.stringify(r.map(x => x.kind)));
    // and they are not added to the expenses
    await p.evaluate(() => intakeSms("קוד האימות שלך לכניסה הוא 482913. אין למסור את הקוד"));
    await p.waitForTimeout(300);
    expect((await expenses(p)).length === 0, "nothing recorded");
    await p.context().close();
  });
  await test("US4-3", "הודעת חיוב נכנסת לקופה דרך intakeSms", async () => {
    const p = await fresh();
    await p.evaluate(() => intakeSms('ישראכרט: חיוב בסך 89.90 ש"ח בכרטיס 9248 בפז.', "Isracard"));
    await p.waitForTimeout(500);
    const ex = await expenses(p);
    expect(ex.length === 1 && ex[0].amount === 89.9, JSON.stringify(ex));
    await p.context().close();
  });

  // ---------- US5: a receipt sent by SMS ----------
  await test("US5-1", "קבלה דיגיטלית: סה\"כ, סכום בכרטיס ותאריך", async () => {
    const p = await fresh();
    const r = await p.evaluate(() => receiptFields([
      'אדיקט נ.א בע"מ', "חשבונית מס קבלה SHOP/60139", "תאריך 13/11/2026", "מכנסיים 180.00", "סוודר 160.00",
      "לתשלום ₪289.00", "שובר זיכוי 5110 ₪104.00", "כרטיס אשראי 9550 ₪185.00", 'סה"כ ₪289.00'].join("\n")));
    expect(r.total === 289, "total " + r.total);
    expect(r.paid === 185, "paid by card " + r.paid);
    expect(r.date === "2026-11-13", "date " + r.date);
    await p.context().close();
  });

  await browser.close();
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  require("fs").writeFileSync(path.resolve(__dirname, "results.json"), JSON.stringify({ date: new Date().toISOString(), results }, null, 2));
  process.exit(pass === results.length ? 0 : 1);
})();

// Browser check against a running demo server: BASE_URL=http://localhost:3000 node tests/e2e/smoke.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const base = process.env.BASE_URL ?? "http://localhost:3000";
const shots = process.env.SHOTS;
const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const problems = [];
p.on("pageerror", (e) => problems.push(e.message));
p.on("console", (m) => m.type() === "error" && problems.push(m.text()));
const id = (n) => `00000000-0000-4000-8000-${n.padStart(12, "0")}`;
const as = async (n, path = "/ar") => {
  await p.context().addCookies([{ name: "demo_user", value: id(n), url: base }]);
  await p.goto(base + path, { waitUntil: "networkidle" });
};
const shot = async (n) => {
  const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert(!wide, `${n} scrolls horizontally`);
  if (shots) await p.screenshot({ path: `${shots}/${n}.png`, fullPage: true });
};
const main = () => p.locator("main").innerText();

await as("3");
assert.equal(await p.getAttribute("html", "dir"), "rtl");
assert.match(await main(), /جاهز بالكامل/);
await shot("trainee");
await p.click("text=إعادة الاختبار");
await p.waitForURL(/test/);
for (const n of [1, 2, 3, 4, 5]) await p.check(`[name="q_${id("f00" + n)}"][value="${n === 1 ? "a" : "b"}"]`);
await shot("test");
await p.click("main button.btn");
await p.waitForURL(/\/ar$/);
assert.match(await main(), /80%/);

await as("2", "/en/team");
assert.equal(await p.getAttribute("html", "dir"), "ltr");
const team = await main();
assert.match(team, /Fully Ready/); assert.match(team, /Partially Ready/); assert.match(team, /Not Ready/);
assert.doesNotMatch(team, /other branch/);
await shot("team");
await as("2", `/ar/assess/${id("c1")}?e=${id("e3")}`);
assert.match(await main(), /يحتاج اعتماد الجودة/);
for (let n = 1; n <= 10; n++) await p.check(`[name="r_${id("d0" + String(n).padStart(2, "0"))}"][value="${n === 1 ? "does_not_meet" : "meets"}"]`);
await shot("assess");
await p.click("main button.btn");
await p.waitForURL(/trainee/);
assert.match(await main(), /غير جاهز/);

await as("1", "/ar/import");
const upload = async (name, text) => {
  await p.setInputFiles("input[type=file] >> nth=1", { name, mimeType: "text/csv", buffer: Buffer.from(text) });
  await p.click("main section.card >> nth=1 >> button.btn");
};
await upload("bad.csv", "employee_no,full_name_ar,role,branch_code\n1,x,boss,NO");
await p.waitForSelector("text=unknown branch_code");
await shot("import");
await upload("ok.csv", "employee_no,full_name_ar,role,branch_code,stage,start_date\nDEMO-900,متدرب وهمي جديد,trainee,DEMO-01,foundational,2026-12-01");
await p.waitForSelector("text=تم استيراد الموظفين: 1");
await as("1", "/ar/team");
assert.match(await main(), /متدرب وهمي جديد/);
await as("1", "/ar/settings");
await p.fill("[name=theory_pass]", "85");
await p.click("main button.btn >> nth=0");
await p.waitForSelector("text=تم الحفظ");
await shot("settings");
await as("4");
assert.match(await main(), /≥ 85%/);
await as("3", "/ar/settings");
assert.match(p.url(), /\/ar$/); // trainee redirected
// Content authoring and approvals, as the fake admin.
await as("1", "/ar/content");
await p.click("text=+ اختبار نظري جديد");
await p.fill("main details[open] input[name=title_ar]", "اختبار وهمي جديد");
await p.click("main details[open] button.btn");
await p.waitForURL(/content\/theory_test\//);
await p.fill("textarea[name=prompt_ar]", "سؤال وهمي جديد");
await p.fill("input[name=opt_ar_1]", "أ"); await p.fill("input[name=opt_ar_2]", "ب");
await p.click("main section.card button.btn");
await p.waitForSelector("text=تم الحفظ");
assert.match(await main(), /سؤال وهمي جديد/);
assert.match(await main(), /✓/);
await shot("content-detail");
await as("1", "/ar/approvals");
assert.match(await main(), /اختبار وهمي جديد/);
await p.locator("main .card", { hasText: "اختبار وهمي جديد" }).first().locator("button[value=approved]").click();
await p.waitForSelector("text=سجل الاعتمادات");
await as("1", "/ar/approvals");
await shot("approvals");
assert.match(await main(), /مسؤول وهمي/); // the log names who decided
await as("2", "/ar/approvals");
await p.waitForURL(/\/ar$|\/ar\/team/); // supervisors cannot open it
// Branch import with regions, then the regional supervisor sees both branches' trainees.
await as("1", "/ar/import");
await p.setInputFiles("input[type=file] >> nth=0", { name: "branches.csv", mimeType: "text/csv", buffer: Buffer.from("code,name_ar,region_code,region_name_ar\nDEMO-21,فرع وهمي 21,DEMO-R3,منطقة وهمية 3") });
await p.click("main section.card >> nth=0 >> button.btn");
await p.waitForSelector("text=تم استيراد الفروع: 1");
await as("1", "/ar/settings");
assert.match(await main(), /منطقة وهمية 3/);
await as("7", "/ar/team");
assert.match(await main(), /متدرب وهمي 4/);
// Learning: the trainee finishes a lesson.
await as("3", `/ar/learn/${id("c5")}?l=${id("103")}`);
await p.click("text=أنهيت هذا الدرس");
await p.waitForSelector("main >> text=مكتمل");
await shot("lesson");

// Sessions: the supervisor marks attendance.
await as("2", `/ar/sessions/${id("5e1")}`);
await p.locator("main li", { hasText: "متدرب وهمي 1" }).locator("button", { hasText: "حضر" }).click();
await p.waitForSelector('main li:has-text("متدرب وهمي 1") button[aria-pressed="true"]');
await shot("session");

// Certificate: full marks, approved criteria, issue, then verify publicly.
await as("3");
await p.click("text=إعادة الاختبار");
await p.waitForURL(/test/);
for (const n of [1, 2, 3, 4, 5]) await p.check(`[name="q_${id("f00" + n)}"][value="b"]`);
await p.click("main button.btn");
await p.waitForURL(/\/ar$/);
await as("1", `/ar/assess/${id("c1")}?e=${id("e3")}`);
for (let n = 1; n <= 10; n++) await p.check(`[name="r_${id("d0" + String(n).padStart(2, "0"))}"][value="meets"]`);
await p.click("main button.btn");
await p.waitForURL(/trainee/);
await as("1", "/ar/approvals");
await p.locator("main .card", { hasText: "معايير النجاح" }).first().locator("button[value=approved]").click();
await p.waitForTimeout(800);
await as("1", `/ar/trainee/${id("e3")}`);
await p.click("text=إصدار الشهادة");
await p.waitForSelector("main >> text=رمز التحقق");
const code = (await p.locator("main bdi.font-mono").innerText()).trim();
await p.click("text=عرض الشهادة");
await p.waitForURL(/certificate/);
await shot("certificate");
await p.goto(`${base}/ar/verify?code=${code}`, { waitUntil: "networkidle" });
assert.match(await main(), /الشهادة صحيحة/);
await p.goto(`${base}/ar/verify?code=WRONG`, { waitUntil: "networkidle" });
assert.match(await main(), /لا توجد شهادة/);
await as("3");
assert.match(await main(), /شهادة إتمام/);

// Development plan: the trainee completes a goal; the admin sees the people directory.
await as("3");
await p.locator('main button[aria-label="أنجزته"]').first().click();
await p.waitForSelector("main >> text=1 / 2");
await as("1", "/ar/people?q=DEMO-004");
assert.match(await main(), /متدرب وهمي 2/);
assert.doesNotMatch(await main(), /متدرب وهمي 3/);
await shot("people");

// Overview and reports for the admin, the skills matrix for the supervisor.
await as("1", "/ar");
assert.match(await main(), /يحتاج انتباهك/);
await as("1", "/ar/reports");
assert.match(await main(), /أكثر بنود الفحص تعثرًا/);
const csv = await (await p.request.get(`${base}/ar/reports/export`)).text();
assert.match(csv, /^\uFEFF"employee_no"/);
await as("2", "/ar/team?view=matrix");
assert.match(await main(), /مصفوفة المهارات/);
await shot("matrix");

assert.deepEqual(problems, []);
await b.close();
console.log("smoke ok");

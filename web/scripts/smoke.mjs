import {chromium} from "playwright";
import {serve} from "@abap-documents/tools/tools/app/serve.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const server = process.env.DEMO_URL ? null : await serve(0);
const url = process.env.DEMO_URL || "http://127.0.0.1:" + server.address().port + "/app-document-studio/";
let browser, page;
try {
  browser = await chromium.launch();
  page = await browser.newPage({viewport: {width: 1600, height: 1000}});
  const failures = [];
  page.on("pageerror", error => failures.push(error.message));
  page.on("console", msg => {
    if (msg.type() === "error") console.error(msg.text().slice(0, 400));
  });
  page.on("request", req => {
    if (req.method() === "POST") failures.push("Unexpected network POST " + req.url());
  });
  const click = name => page.getByRole("button", {name, exact: true}).first().click();
  const visible = text => page.getByText(text, {exact: false}).first().waitFor({timeout: 90000});
  await page.goto(url, {waitUntil: "domcontentloaded"});
  await visible("Text block library");
  await click("Save draft");
  await click("Submit for review");
  await click("Approve");
  await page.reload();
  assert.match(await page.locator("#history").innerText(),/Approved/);
  // A card without a description among the recently opened tools leaves the page working.
  await page.evaluate(()=>{
    const state=JSON.parse(localStorage.getItem("adoc.studio.v1"));
    state.recent=[[...document.querySelectorAll("nav a")].findIndex(a=>a.textContent==="Archive")];
    localStorage.setItem("adoc.studio.v1",JSON.stringify(state));
  });
  await page.reload();
  assert.match(await page.locator("#recent").innerText(),/Archive/);
  assert.match(await page.locator("#history").innerText(),/Approved/);
  await page.fill("#translation","&NAME&");
  assert.match(await page.locator("#fields").innerText(),/^Placeholder mismatch/);
  assert.ok(await page.locator("#approve").isDisabled());
  await page.setViewportSize({width:420,height:880});
  await page.goto(url+"projects.html?template=quotation-ready");
  await page.waitForSelector("#lines input");
  assert.equal(await page.inputValue("#kind"),"QUOTE");
  await page.selectOption("#kind","INVOICE");
  await click("Generate");
  await visible("6 files");
  assert.equal(await page.locator("#files a").count(),6);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await page.setViewportSize({width:1600,height:1000});
  await click("Save revision");
  assert.equal(await page.locator("#versions option").count(),1);
  await visible("One order, six files");
  await page.locator("details:has(#cards) summary").click();
  assert.equal(await page.locator("#cards button").count(),30);
  await page.locator("#cards button").nth(1).click();
  assert.equal(await page.inputValue("#message"),"order-received");
  await page.selectOption("#message","order-confirmed");
  assert.match(await page.locator("#preview").innerText(),/reserved 2 of Pump/);
  await page.fill("#filter","Pump");
  assert.equal(await page.locator("#versions option").count(),1);
  assert.ok((await page.request.get(url+"letters/order-confirmed.docx")).ok());
  await page.evaluate(()=>{
    const project=JSON.parse(localStorage.getItem("adoc.orders.1"))[0];
    sessionStorage.setItem("adoc.return",JSON.stringify({app:"z2ui5_cl_text_editor",snapshot:{source:"Revised"},project,until:Date.now()+60000}));
  });
  await page.reload();await visible("Revised");
  assert.equal(await page.locator("#snapshots option:checked").innerText(),"Text");
  // HTML opens the text block editor with its email frame and comes back as the HTML snapshot.
  await page.route("**/app-textblock-editor/**",route=>route.fulfill({contentType:"text/html",body:"<title>editor</title>"}));
  await click("HTML");
  await page.waitForURL(/\/app-textblock-editor\/\?frame=1$/);
  const handed=await page.evaluate(()=>JSON.parse(sessionStorage.getItem("adoc.transfer.z2ui5_cl_text_editor")));
  assert.equal(handed.project.editor,"html_editor");
  assert.equal(await page.evaluate(()=>sessionStorage.getItem("adoc.transfer.z2ui5_cl_html_editor")),null);
  await page.evaluate(project=>{
    sessionStorage.setItem("adoc.return",JSON.stringify({app:"z2ui5_cl_text_editor",snapshot:{source:"Framed"},project,until:Date.now()+60000}));
    sessionStorage.setItem("adoc.native",JSON.stringify({app:"z2ui5_cl_text_editor",name:"text.html",body:"<h2>Framed</h2>",until:Date.now()+60000}));
  },handed.project);
  await page.goto(url+"projects.html");await visible("Framed");
  assert.equal(await page.locator("#snapshots option:checked").innerText(),"HTML");
  assert.deepEqual(await page.locator("#snapshots option").allInnerTexts(),["Text","HTML"]);
  assert.deepEqual(await page.evaluate(()=>Array.from(document.getElementById("originals").files,f=>f.name)),["message.html"]);
  await page.goto(url+"sap.html");
  await visible("Document tools");
  assert.deepEqual(failures, []);
} catch (error) {
  console.error(await page?.locator("body").innerText({timeout: 3000}).catch(() => ""));
  throw error;
} finally {
  await browser?.close();
  server?.close();
}

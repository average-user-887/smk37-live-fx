// SPDX-License-Identifier: MIT
// Optional isolated, local-only browser integration. No physical devices.
"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const path=require("node:path");
const {pathToFileURL}=require("node:url");

test("RC4 firmware panel, saved lighting, KNOB BANK, silent holds and demo",{
  skip:!process.env.LIVE_FX_RC4_PANEL&&"Set LIVE_FX_RC4_PANEL to the bundled page",
  timeout:50000
},async()=>{
  const {chromium}=require("playwright");
  const browser=await chromium.launch({
    executablePath:process.env.LIVE_FX_CHROME||undefined,headless:true,
    args:["--disable-background-networking","--disable-sync","--mute-audio"]
  });
  const errors=[];
  try {
    const page=await browser.newPage({viewport:{width:980,height:940},permissions:[],reducedMotion:"no-preference"});
    page.on("pageerror",err=>errors.push(err.message));
    page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text().slice(0,120));});
    await page.route(/^https?:/,request=>{errors.push("Network access");return request.abort();});
    await page.addInitScript(()=>{
      const fail=()=>{throw Error("Unexpected device or audio request");};
      Object.defineProperty(navigator,"requestMIDIAccess",{value:fail});
      Object.defineProperty(navigator,"mediaDevices",{value:{getUserMedia:fail}});
      Object.defineProperty(window,"AudioContext",{value:fail});
    });
    const file=path.resolve(process.env.LIVE_FX_RC4_PANEL);
    await page.goto(pathToFileURL(path.resolve(process.env.LIVE_FX_RC4_PANEL)).href);
    page.setDefaultTimeout(4000);
    const rows = () => page.locator(".sp-pad").evaluateAll(pads => pads.map(p=>p.dataset.rgb));
    const selected = () => page.locator("[data-look][aria-pressed=true]").textContent();
    const click = id => page.locator("#sp-"+id).click();
    const capture = async id => {
      if(process.env.LIVE_FX_PANEL_CAPTURE) await page.screenshot({
        path:path.join(process.env.LIVE_FX_PANEL_CAPTURE,id+".png"),fullPage:true});
    };
    assert.deepEqual(errors,[]);
    const f=await rows();
    assert.equal(f.length,16);
    assert.equal(new Set(f).size,2);
    assert.notEqual(f[0],f[8]);
    assert.equal(await selected(),"Split rows");
    await capture("start");
    await page.keyboard.down("q");
    await page.keyboard.down("s");
    const played=await rows();
    assert.notEqual(played[0],played[1]);
    assert.notEqual(played[9],played[10]);
    await page.keyboard.up("s");
    await page.keyboard.up("q");
    await page.keyboard.down("b");
    assert.equal((await rows())[0],"183030");
    await page.keyboard.up("b");
    await click("globe");
    await click("next");
    assert.equal(await selected(),"Together");
    await capture("mixer");
    await click("globe");
    assert.equal(new Set(await rows()).size,1);
    await click("boot");
    assert.equal(await selected(),"Together");
    for(const mode of ["steady","d1"]) {
      await page.locator('[data-look="'+mode+'"]').click();
      assert.equal(new Set(await rows()).size,8);
    }
    await click("test");
    assert.equal((await rows())[0],"070707");
    await page.locator(".sp-pad").nth(4).click();
    const spot=await rows();
    assert.equal(spot[4],"101010");
    assert.equal(spot.filter(v=>v==="000000").length,15);
    await click("next");
    assert.equal((await rows())[5],"101010");
    await click("prev");
    await capture("diagnostic");
    await click("bits");
    assert.deepEqual(await rows(),[...Array(8).fill("00000e"),...Array(8).fill("000000")]);
    await capture("bit-shift");
    await click("auto");
    assert.equal((await rows())[4],"070707");
    await click("test");
    await page.locator('[data-look="split"]').click();
    await click("demo");
    assert.equal(await page.locator("#sp-demo").textContent(),"Stop demo");
    await page.keyboard.press("a");
    assert.equal(await page.locator("#sp-demo").textContent(),"Play demo");
    await page.emulateMedia({colorScheme:"dark"});
    for(const width of [1050,820,650,386,320]){
      await page.setViewportSize({width,height:890});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.ok(await page.locator("#sp-lcd").isVisible());
      if(width===386||width===1050)await capture("width-"+width);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

// SPDX-License-Identifier: MIT
// Optional isolated, local-only browser integration. No physical devices.
"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const path=require("node:path");
const {pathToFileURL}=require("node:url");

test("Pad audition, demo, multiple owners, tempo, bank and release",{
  skip:!process.env.LIVE_FX_PAD_HTML&&"Set LIVE_FX_PAD_HTML to the bundled page",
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
    const file=path.resolve(process.env.LIVE_FX_PAD_HTML);
    await page.goto(pathToFileURL(file).href);
    const panel=page.locator("#smk-pad-study");
    const pad=i=>panel.locator(".sp-pad").nth(i);
    const mode=k=>panel.locator('[data-look="'+k+'"]');
    const active=()=>panel.locator('.sp-pad[aria-pressed="true"]').count();
    const color=i=>pad(i).evaluate(el=>el.lastColor);
    const text=()=>panel.locator("#sp-status").textContent();
    assert.equal(await panel.locator(".sp-pad").count(),16);
    assert.equal(await panel.locator(".sp-mini i").count(),64);
    assert.equal(await panel.locator("#sp-source").textContent(),"D1 simulator");
    const phase=await color(1);
    await page.waitForFunction(initial=>document.querySelectorAll(".sp-pad")[1].lastColor!==initial,
      phase,{timeout:4200});
    await panel.locator("#sp-freeze").click();
    const before=await color(0);
    await page.waitForTimeout(140);assert.equal(before,await color(0));
    await mode("together").click();
    assert.equal(await color(2),await color(11));
    await mode("steady").click();
    const palette=await panel.locator(".sp-pad").evaluateAll(pads=>pads.map(p=>p.lastColor));
    assert.deepEqual(palette.slice(0,8),palette.slice(8));
    await mode("d1").click();
    assert.deepEqual(await panel.locator(".sp-pad").evaluateAll(pads=>pads.map(p=>p.lastColor)),palette);
    assert.ok(await panel.locator("#sp-glint").isDisabled());
    await mode("split").click();
    await panel.locator("#sp-velocity").press("End");
    await panel.locator("#sp-cycle").press("Home");
    assert.equal(await panel.locator("#sp-speed").textContent(),"2.4 s");
    const point=await pad(2).boundingBox();
    await page.mouse.move(point.x+7,point.y+7);await page.mouse.down();
    assert.match(await text(),/03.*127/);assert.notEqual(await color(2),before);
    await page.keyboard.down("e");await page.keyboard.down("d");
    assert.equal(await active(),2);
    await page.mouse.move(0,0);await page.mouse.up();
    assert.equal(await active(),2);
    await page.keyboard.up("e");assert.equal(await active(),1);
    await page.keyboard.down("b");
    assert.equal(await panel.getAttribute("data-bank"),"yes");
    assert.equal(await color(0),0x183030);
    await page.keyboard.press("t");assert.equal(await color(4),0x183030);
    await page.keyboard.press("a");assert.equal(await color(8),0x301008);
    await page.keyboard.up("b");assert.equal(await panel.getAttribute("data-bank"),"no");
    assert.notEqual(await color(10),await color(9));
    await page.keyboard.up("d");
    await page.waitForTimeout(450);assert.equal(await color(2),before);
    assert.equal(await color(10),await color(9));
    await panel.locator("#sp-glint").check();
    await page.keyboard.down("a");await page.keyboard.down("b");
    await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
    assert.equal(await active(),0);assert.equal(await panel.getAttribute("data-bank"),"no");
    await page.keyboard.up("a");await page.keyboard.up("b");
    await panel.locator("#sp-demo").click();
    assert.match(await text(),/03.*24/);
    await panel.getByText("Pad 03 · velocity 124",{exact:true}).waitFor({timeout:3000});
    await mode("d1").click();
    await panel.locator('#sp-bank[aria-pressed="true"]').waitFor({timeout:7000});
    await panel.getByText("Play demo",{exact:true}).waitFor({timeout:6500});
    assert.equal(await active(),0);assert.equal(await panel.getAttribute("data-bank"),"no");
    for(const width of [320,375,535,682,812,964,1280]){
      await page.setViewportSize({width,height:1024});
      const fits=await panel.evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        return Array.from(el.querySelectorAll("button,input,.sp-hints,.sp-readout")).every(x=>{
          const box=x.getBoundingClientRect();
          return box.right<=bounds.right+1&&box.left>=bounds.left-1&&x.scrollWidth<=x.clientWidth+2;
        })&&document.documentElement.scrollWidth<=innerWidth;
      });
      assert.ok(fits,"Responsive width "+width);
    }
    assert.deepEqual(errors,[]);
  } catch(error) {
    if(errors.length)console.error(errors);
    throw error;
  } finally {await browser.close();}
});

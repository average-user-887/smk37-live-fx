// SPDX-License-Identifier: MIT
// Optional offline camera integration. Both "devices" are generated canvases.
// Set LIVE_FX_CAMERA_TEST=1 with Playwright available. No camera permission.
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

test("D1 vertical camera, two automatic passes, a neighbor, intermittent gap and local JSON", {
  skip: process.env.LIVE_FX_CAMERA_TEST !== "1" && "Set LIVE_FX_CAMERA_TEST=1 to run the synthetic camera",
  timeout: 95000
}, async () => {
  const { chromium } = require("playwright");
  const browser = await chromium.launch({
    executablePath: process.env.LIVE_FX_CHROME || undefined, headless: true,
    args: ["--disable-background-networking","--disable-sync","--mute-audio"]
  });
  try {
    const page = await browser.newPage({viewport:{width:1250,height:950},permissions:[]});
    const errors = [];
    page.on("pageerror", e=>errors.push(e.message));
    await page.route(/^https?:/, route=>{errors.push("Network access");return route.abort();});
    await page.addInitScript(()=>{
      window.testTracks=[];
      const canvas=document.createElement("canvas");
      canvas.width=360;canvas.height=840;
      const ctx=canvas.getContext("2d",{alpha:false});
      const proj=(u,v)=>[(105+64*u+109*v)/(1+.29*u-.05*v),(58+871*u+20*v)/(1+.29*u-.05*v)];
      window.cornersForTest=[proj(0,0),proj(1,0),proj(1,1),proj(0,1)];
      window.startPattern=()=>{window.trigger=performance.now()+1400;};
      function tick() {
        const step=window.trigger?Math.floor((performance.now()-window.trigger)/1024):-1;
        const phase=step<0?-1:step%22;
        ctx.fillStyle="#151a20";ctx.fillRect(0,0,canvas.width,canvas.height);
        for(let i=0;i<16;++i){
          const [x,y]=proj((i%8)/7,i>>3);
          let color="#363639";
          if(phase<0&&i===0)color="#efefef";
          if(phase>=0&&phase<5)color=["#ededed","#df3535","#37e440","#3737e4","#d8ab25"][phase];
          const target=phase===10?5:phase-6;
          if(i===target&&!(step>=22&&i===12))color="#ececec";
          if(i===2||i===10)color="#363639";
          ctx.fillStyle=color;ctx.fillRect(x-19,y-19,38,38);
        }
      }
      tick();setInterval(tick,42);
      Object.defineProperty(navigator,"mediaDevices",{value:{
        async getUserMedia(constraints){
          if(constraints.audio!==false)throw Error("Audio requested");
          const stream=canvas.captureStream(24);
          window.testTracks.push(...stream.getTracks());tick();return stream;
        },
        async enumerateDevices(){
          return ["Sim A","Sim B"].map(label=>({kind:"videoinput",label,deviceId:label}));
        }
      }});
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,"../pad-camera.html")).href);
    assert.equal(await page.evaluate(()=>window.testTracks.length),0);
    await page.locator("#start").click();
    await page.locator("#device").selectOption("Sim B");
    await page.waitForFunction(()=>window.testTracks.length===2&&document.querySelector("#screen").height===840);
    assert.equal(await page.evaluate(()=>window.testTracks[0].readyState),"ended");
    await page.locator("#rotate").click();
    await page.waitForFunction(()=>document.querySelector("#screen").width===840);
    const box=await page.locator("#screen").boundingBox();
    for(const [x,y] of await page.evaluate(()=>window.cornersForTest)){
      await page.mouse.click(box.x+(840-y)*box.width/840,box.y+x*box.height/360);
    }
    await page.locator("#auto").check();
    const exported=page.waitForEvent("download",{timeout:65000});
    await page.locator("#watch").click();
    await page.evaluate(()=>window.startPattern());
    const file=await exported;
    const result=JSON.parse(fs.readFileSync(await file.path(),"utf8"));
    assert.equal(result.sync,"white");
    assert.equal(result.passes.length,2);
    assert.deepEqual(result.unstable,[13]);
    assert.equal(result.consistent,12);
    assert.equal(result.passes[0].consistent,13);
    assert.equal(result.passes[1].consistent,12);
    assert.deepEqual(result.rows[4].seen,[6]);
    for(const i of [2,10])assert.deepEqual(result.rows[i].seen,[]);
    assert.doesNotMatch(JSON.stringify(result),/Sim A|Sim B|deviceId|data:image/);
    await page.locator("#stop").click();
    assert.ok(await page.evaluate(()=>window.testTracks.every(t=>t.readyState==="ended")));
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

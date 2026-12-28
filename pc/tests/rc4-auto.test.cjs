// SPDX-License-Identifier: MIT
// A second independent instance of the bundled WASM acts as the Pro.
// No audio, camera, keyboard or physical MIDI access. No real device IDs.
"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {pathToFileURL}=require("node:url");

function mockHardware(realTime) {
  const mock=window.mock={tracks:[],probes:[],leds:[],ports:0,bad:[],frames:0,stamp:0};
  // Drive the real canvas and scoring pipeline with simulated Pro pixels.
  // Optional wall-clock mode exercises browser video playback as well.
  const source=document.createElement("canvas");
  source.width=800;source.height=380;
  const ctx=source.getContext("2d",{alpha:false});
  const nativeTimeout=window.setTimeout.bind(window);
  let vm,buf,rendered=0,last=null,input,output;
  function encode(cmd,body) {
    const b=[240];
    let acc=0,n=0;
    for(const v of [0,89,cmd,body.length,0,0,...body,255-(body.reduce((a,b)=>a+b,0)&255)]){
      acc|=v<<n;n+=8;
      while(n>=7){b.push(acc&127);acc>>>=7;n-=7;}
    }
    if(n)b.push(acc);
    return Uint8Array.from([...b,247]);
  }
  function respond(data){
    const event=new Event("midimessage");
    event.data=data;
    input.dispatchEvent(event);
  }
  function tick(ms){
    const step=1000*vm.sim_block_frames()/44100;
    rendered+=ms;
    while(rendered>=step){
      vm.sim_render();rendered-=step;
      for(let n;(n=vm.sim_midi_output());) {
        const size=n&255;
        if(size===1&&buf[0]===248)continue;
        if(buf[0]===240&&buf[5]===126)respond(Uint8Array.from(buf.slice(0,size)));
        else mock.bad.push(size);
      }
    }
  }
  function launch(){
    const bytes=Uint8Array.from(atob(document.getElementById("firmware").textContent),c=>c.charCodeAt(0));
    vm=new WebAssembly.Instance(new WebAssembly.Module(bytes),{}).exports;
    vm._initialize();vm.sim_boot(3);
    buf=new Uint8Array(vm.memory.buffer,vm.sim_file(),256);
    tick(2800);vm.sim_midi_capture(1);
    mock.storage=vm.sim_flash_revision();
    const port={name:"USB-Midi",state:"connected",open:async()=>{mock.ports++;},
      close:async()=>{mock.ports--;mock.revision=vm.sim_flash_revision();}};
    input=Object.assign(new EventTarget(),port);
    output={...port,send(b){
      if(b[1]===125){
        // Record command order from the 7-bit packed LED4 body.
        const mode=(b[12]>>4) | (b[13]<<3);
        mock.leds.push(mode);
        if(mock.lose===mode)return;
        buf.set(b);vm.sim_midi_from(1,b.length);tick(12);
        return;
      }
      const cmd=[17,49].find(v=>encode(v,[]).join()===b.join());
      if(!cmd)throw Error("Unexpected MIDI output");
      mock.probes.push(cmd);
      const id=Array.from("SMK-37 Pro_8000001".padEnd(27,"\0"),c=>c.charCodeAt(0));
      const hash=RC4_BUILD.match(/../g).map(x=>parseInt(x,16));
      if(mock.mismatch)hash[31]^=1;
      respond(encode(cmd,cmd===17?id:[70,77,67,49,1,8,0,1,0,2,0,0,16,0,...hash,0]));
    }};
  }
  function frame(){
    if(!vm)return;
    const now=performance.now();
    if(last!==null)tick(Math.min(500,now-last));
    last=now;
    mock.frames++;
    ctx.fillStyle="#151a20";ctx.fillRect(0,0,source.width,source.height);
    for(let i=0;i<16;++i){
      let rgb=vm.sim_live_pad_rgb(i);
      if(mock.stray&&mock.leds.at(-1)===24&&i===8&&vm.sim_live_pad_rgb(0))rgb=0x00e000;
      const model=x=>Math.round(27+Math.min(222,28*Math.sqrt(x&255)));
      ctx.fillStyle="rgb("+[model(rgb>>16),model(rgb>>8),model(rgb)].join(",")+")";
      ctx.fillRect(70+86*(i%8),115+82*(i>>3),38,38);
    }
  }
  if(!realTime) {
    // Advance only after a frame has been rendered so CPU load cannot cause skips.
    Object.defineProperty(performance,"now",{value:()=>mock.stamp});
    window.requestAnimationFrame=cb=>nativeTimeout(()=>{
      mock.stamp+=65;frame();cb(mock.stamp);
    },0);
    window.setTimeout=(cb,ms,...a)=>nativeTimeout(cb,ms===50||ms===1000?1:ms,...a);
    const original=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(img,...a){
      return original.call(this,img instanceof HTMLVideoElement?source:img,...a);
    };
  }
  Object.defineProperty(navigator,"mediaDevices",{value:{
    async getUserMedia(options) {
      if(options.audio!==false)throw Error("Audio requested");
      if(!vm)launch();
      frame();
      const stream=source.captureStream(30);
      if(realTime)setInterval(frame,32);
      else {
        const video=document.getElementById("video");
        Object.defineProperty(video,"currentTime",{get:()=>mock.stamp/1000,configurable:true});
      }
      mock.tracks.push(...stream.getTracks());return stream;
    },
    async enumerateDevices(){return [{label:"Not for export",deviceId:"private-id",kind:"videoinput"}];}
  }});
  Object.defineProperty(navigator,"requestMIDIAccess",{value:async options=>{
    if(!options.sysex)throw Error("Need SysEx");
    return {inputs:new Map([[1,input]]),outputs:new Map([[1,output]])};
  }});
  Object.defineProperty(window,"AudioContext",{value:function(){throw Error("No sound expected");}});
}
const file=process.env.LIVE_FX_RC4_BENCH;
const realTime=process.env.LIVE_FX_REAL_TIME==="1";
test("USB bench runs and releases a simulated Pro without a keypress",{
  skip:!file&&"Set LIVE_FX_RC4_BENCH to the --bench bundle",
  timeout:realTime?345000:435000
},async()=>{
  const {chromium}=require("playwright");
  const browser=await chromium.launch({
    executablePath:process.env.LIVE_FX_CHROME||undefined,headless:true,
    args:["--disable-background-networking","--disable-sync","--mute-audio"]
  });
  const errors=[];
  try {
    async function open(){
      const page=await browser.newPage({viewport:{width:1250,height:950},permissions:[]});
      page.on("pageerror",e=>errors.push(e.message));
      await page.route(/^https?:/,r=>{errors.push("Network access");return r.abort();});
      await page.addInitScript(mockHardware,realTime);
      await page.goto(pathToFileURL(path.resolve(file)).href);
      assert.equal(await page.evaluate(()=>mock.tracks.length),0);
      if(process.env.LIVE_FX_PANEL_CAPTURE)await page.screenshot({
        path:path.join(process.env.LIVE_FX_PANEL_CAPTURE,"bench-start.png"),fullPage:true});
      return page;
    }
    const clean=async page=>{
      const state=await page.evaluate(()=>({
        packets:mock.leds,probes:mock.probes,error:mock.bad,ports:mock.ports,
        ended:mock.tracks.every(t=>t.readyState==="ended"),persisted:mock.storage!==mock.revision
      }));
      assert.deepEqual(state.error,[]);
      assert.equal(state.ports,0);assert.ok(state.ended);assert.ok(!state.persisted);
      assert.deepEqual(state.probes,[17,49]);
      return state.packets;
    };
    for(const fault of realTime?[false]:[false,true]) {
      const page=await open();
      await page.evaluate(f=>{mock.stray=f;},fault);
      const done=page.waitForEvent("download",{timeout:realTime?270000:180000});
      await page.locator("#runBench").click();
      const download=await done.catch(async e=>{
        const state=await page.evaluate(()=>[mock.leds,document.getElementById("verdict").textContent,document.getElementById("stage").textContent]);
        throw Error(e.message+" "+JSON.stringify([state,errors.slice(0,2)]));
      });
      const receipt=JSON.parse(fs.readFileSync(await download.path(),"utf8"));
      const message=await page.locator("#verdict").textContent();
      console.log(message,"·",await page.locator("#rounds").innerText());
      if(receipt.glow)console.log("glow lag",receipt.glow.lagMs,"ms, blue carryover frames",receipt.glow.strikes[0].carried,
        "unmatched probes",JSON.stringify(receipt.glow.strikes.filter(v=>!v.matched)));
      assert.equal(receipt.result,fault?"review":"pass",message);
      assert.deepEqual(receipt.check,fault?["Bit shift"]:[]);
      assert.equal(receipt.complete,true);assert.equal(receipt.usbClosed,true);
      assert.deepEqual(receipt.exit,receipt.initial);
      assert.equal(receipt.chase.matched,64);assert.equal(receipt.chase.responses,320);
      assert.equal(receipt.chase.calibration,"green");assert.equal(receipt.chase.simulation.padStrikes,144);
      assert.equal(receipt.parity.windows.length,8);assert.equal(receipt.parity.flagged,fault);
      assert.equal(receipt.glow.matched,32);assert.equal(receipt.glow.stronger,16);
      assert.equal(receipt.tracks.matched,true);assert.equal(receipt.rows.matched,true);
      assert.doesNotMatch(JSON.stringify(receipt),/Not for export|data:image|deviceId|private-id/);
      assert.deepEqual(await clean(page),[1,24,28,29,30,0]);
      if(process.env.LIVE_FX_PANEL_CAPTURE&&!fault)await page.screenshot({
        path:path.join(process.env.LIVE_FX_PANEL_CAPTURE,"bench-complete.png"),fullPage:true});
      await page.close();
    }
    for(const scenario of ["mismatch","cancel","lost","lostExit"]) {
      const page=await open();
      await page.evaluate(s=>{mock.mismatch=s==="mismatch";mock.lose=s==="lost"?1:s==="lostExit"?0:-1;},scenario);
      await page.locator("#runBench").click();
      if(scenario==="cancel"||scenario==="lostExit"){
        await page.waitForFunction(()=>mock.leds[0]===1);
        await page.locator("#stopCheck").click();
      }
      await page.waitForFunction(()=>!document.body.classList.contains("running"));
      assert.deepEqual(await clean(page),scenario==="mismatch"?[]:[1,0]);
      assert.doesNotMatch(await page.locator("#verdict").textContent(),/passed/i);
      if(scenario==="lostExit") {
        assert.match(await page.locator("#verdict").textContent(),/confirm exit/);
        assert.doesNotMatch(await page.locator("#counter").textContent(),/ACKNOWLEDGED/);
      }
      await page.close();
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
});

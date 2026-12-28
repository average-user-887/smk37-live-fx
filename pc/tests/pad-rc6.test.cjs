// SPDX-License-Identifier: MIT
// Set LIVE_FX_RC6_PANEL to a locally bundled panel. Exercise the real WASM
// in a deterministic DOM with no browser, network or device APIs.
"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const read = name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8").replaceAll("\r\n","\n");
const source = read("pad-rc6.js");
const template = read("pad-rc6.html");
const file = process.env.LIVE_FX_RC6_PANEL;
const html = file ? fs.readFileSync(file,"utf8") : "";
const built = (label,fn)=>test(label,{skip:!file && "Set LIVE_FX_RC6_PANEL to the bundled simulator"},fn);
const hash = data=>crypto.createHash("sha256").update(data).digest("hex");

class Element {
  constructor() {
    this.children=[];
    this.attrs=new Map();
    this.handlers={};
    this.style={setProperty:(name,value)=>{this.style[name]=value;}};
    this.dataset={};
  }
  append(node){this.children.push(node);}
  setAttribute(name,value){this.attrs.set(name,String(value));}
  getAttribute(name){return this.attrs.get(name);}
  addEventListener(name,fn){(this.handlers[name] ||= []).push(fn);}
  emit(name,props={}){
    const event={target:this,preventDefault(){this.defaultPrevented=true;},...props};
    for(const fn of this.handlers[name]||[])fn(event);
  }
  focus(){}
  setPointerCapture(n){this.captured=n;}
  click(){if(!this.disabled)this.onclick();}
}
function fixture(bundle) {
  const elements=new Map(Array.from(template.matchAll(/\bid="([^"]+)"/g),m=>[m[1],new Element()]));
  const $=id=>elements.get(id);
  const modes=Array.from(template.matchAll(/data-mode="(\d+)"/g),m=>{
    const button=new Element();
    button.dataset.mode=m[1];
    return button;
  });
  const window=new Element(),document=new Element();
  document.createElement=()=>new Element();
  document.getElementById=$;
  document.querySelectorAll=selector=>{
    assert.equal(selector,"[data-mode]");
    return modes;
  };
  $("velocity").value="96";
  $("panel").disabled=true;
  $("warning").hidden=true;
  let script=source;
  if(bundle) {
    const [,build,sha,payload]=bundle.match(/id="rc6" data-build="([a-f0-9]{64})" data-sha256="([a-f0-9]{64})">([A-Za-z0-9+/=]+)<\/script>/);
    assert.equal(hash(Buffer.from(payload,"base64")),sha);
    const module=new Element();
    module.dataset.build=build;
    module.textContent=payload;
    elements.set("rc6",module);
    script=bundle.match(/<script>\n([\s\S]*?)<\/script>/)[1];
    assert.equal(script.trim(),source.trim());
  }
  let lcd,engine,refresh,now=0;
  const timers=new Set(),edges=[];
  $("lcd").getContext=()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:frame=>{lcd=frame.data.slice();}
  });
  const world={
    document,window,atob,Uint8ClampedArray,Uint16Array,Uint8Array,
    requestAnimationFrame(fn){refresh=fn;},
    setTimeout(fn){timers.add(fn);return fn;},
    clearTimeout(fn){timers.delete(fn);},
    WebAssembly:{
      Module:WebAssembly.Module,
      Instance:class {
        constructor(binary,imports) {
          engine=new WebAssembly.Instance(binary,imports).exports;
          // Expose only the local controls, clock and display.
          this.exports={};
          for(const name of ["_initialize","sim_block_frames","sim_render","sim_live_effects",
              "sim_smk37_state","sim_live_panel","sim_live_library","sim_frame_revision","sim_pixels","memory",
              "sim_state","sim_count_in","sim_smk37_session","sim_step_first","sim_knobs","sim_lcd_targets","sim_lcd_count",
              "sim_live_pad_mode","sim_smk37_instruments","sim_live_pad_rgb","sim_boot"]) {
            this.exports[name]=engine[name];
          }
          this.exports.sim_smk37=(...args)=>{edges.push(args);return engine.sim_smk37(...args);};
        }
      }
    }
  };
  vm.runInNewContext(script,world,{timeout:10000});
  if(bundle) {
    assert.equal($("panel").disabled,false,$("warning").textContent);
    refresh(0);
  }
  const key=(code,kind="keydown")=>document.emit(kind,{code});
  const up=code=>key(code,"keyup");
  const tap=code=>{key(code);up(code);};
  const tick=ms=>{for(let i=0;i<ms;i+=20)refresh(now+=20);};
  const pixelHash=()=>hash(lcd);
  const pads=$("pads").children,keys=$("piano").children;
  const colors=()=>pads.map(p=>p.dataset.rgb);
  const guide=()=>(engine.sim_live_panel()&3)|((engine.sim_live_panel()>>>24)&4);
  const shift=()=>((engine.sim_live_panel()>>2)&31)-12;
  const pressed=node=>node.getAttribute("aria-pressed")==="true";
  return {$,window,document,key,up,tap,tick,pixelHash,engine,pads,keys,modes,colors,guide,shift,edges,pressed,timers};
}

test("RC6D unbundled source fails closed without an embedded module",()=>{
  const {$}=fixture();
  assert.ok($("panel").disabled);
  assert.equal($("warning").hidden,false);
  assert.match($("warning").textContent,/bundle-rc6/);
  assert.doesNotMatch(source,/fetch\(|XMLHttpRequest|WebSocket|mediaDevices|AudioContext|requestMIDIAccess|sim_midi|localStorage|sessionStorage/);
});
built("RC6D isolated bundle renders the real LCD, two rows and 37 keys",()=>{
  assert.doesNotMatch(html,/<script src=|<link |https?:\/\/|<!-- RC6-MODULE -->/);
  assert.match(html,/default-src 'none'; script-src 'wasm-unsafe-eval' 'unsafe-inline'/);
  assert.ok(html.includes(read("pad-rc6.css")));
  const {$,pads,keys,colors,engine,pixelHash,tap,tick}=fixture(html);
  assert.equal(pads.length,16);
  assert.equal(keys.length,37);
  assert.equal($("patch").textContent,"PATCH ON");
  assert.equal(new Set(colors()).size,2);
  assert.deepEqual(colors(),pads.map((_,i)=>engine.sim_live_pad_rgb(i).toString(16).padStart(6,"0")));
  const before=pixelHash();
  tap("KeyQ");tick(180);
  assert.notEqual(pixelHash(),before);
  const raw=new Uint16Array(engine.memory.buffer,engine.sim_pixels(),240*240);
  const data=new Uint8ClampedArray(raw.length*4);
  raw.forEach((v,i)=>data.set([(v>>11)*255/31,((v>>5)&63)*255/63,(v&31)*255/31,255],i*4));
  assert.equal(pixelHash(),hash(data));
});
built("RC6D reads all 16 positions, alternate 808 pitches and velocities back from firmware",()=>{
  const {$,key,up,pads,pressed,engine,colors}=fixture(html);
  const peak=p=>Math.max(...p.match(/../g).map(x=>parseInt(x,16)));
  const notes=[36,38,41,45,48,37,39,56,49,46,42,35,40,43,51,44];
  assert.equal(engine.sim_smk37_pad_notes(),65535);
  for(let i=0;i<16;++i) {
    const powers=[];
    const code="Key"+"QWERTYUIASDFGHJK"[i];
    for(const velocity of [1,64,127]) {
      $("velocity").value=String(velocity);
      $("velocity").oninput();
      key(code);
      assert.ok(pressed(pads[i]));
      const value=engine.sim_live_panel();
      assert.equal((value>>7)&31,i+1);
      assert.equal((value>>12)&127,notes[i]);
      assert.equal((value>>19)&127,velocity);
      assert.equal($("level").textContent,"Pitch "+notes[i]+" · Velocity "+velocity);
      powers.push(peak(colors()[i]));
      up(code);
      assert.equal(pressed(pads[i]),false);
    }
    assert.ok(powers[0]<powers[1]&&powers[1]<powers[2]);
    if(i>=11)assert.ok($("lastPad").textContent.endsWith(["01","02","03","09","11"][i-11]));
  }
});
built("RC6D guide pins, cycles all five pages, accepts pads and exits without leaving PATCH",()=>{
  const {$,guide,key,tap,up,tick,pixelHash,colors}=fixture(html);
  key("KeyB");
  assert.equal(colors()[0],"183030");
  tap("ArrowLeft");up("KeyB");
  const screens=new Set();
  for(const n of [1,2,3,4,5]) {
    tick(150);screens.add(pixelHash());
    assert.equal(guide(),n);
    tap("KeyK");assert.equal(guide(),n);
    tap("ArrowRight");
  }
  assert.equal(screens.size,5);
  assert.equal(guide(),1);
  tap("ArrowLeft");assert.equal(guide(),0);
  $("guide").click();$("next").click();assert.equal(guide(),2);
  $("guide").click();assert.equal(guide(),0);
  assert.equal($("patch").textContent,"PATCH ON");
});
built("RC6D jointly held OCT buttons reset the semitone shift, with signed bounds and independent keys",()=>{
  const {$,shift,key,tap,up,keys,pressed,edges}=fixture(html);
  for(let i=0;i<14;i++)$("minus").click();
  assert.equal(shift(),-12);
  for(let i=0;i<28;i++)$("plus").click();
  assert.equal(shift(),12);
  key("KeyB");key("Minus");assert.equal(shift(),11);
  key("Equal");assert.equal(shift(),0);
  up("KeyB");up("Equal");up("Minus");
  $("minus").click();assert.equal(shift(),-1);
  $("zero").click();assert.equal(shift(),0);
  key("Digit1");tap("Digit3");
  assert.ok(pressed(keys[12]));
  assert.equal(pressed(keys[16]),false);
  up("Digit1");assert.deepEqual(edges.at(-1),[1,12,0]);
});
built("RC6D supports saved lighting layouts and the return from a non-PATCH track",()=>{
  const {$,modes,tap,pressed,colors}=fixture(html);
  for(const i of [1,3,2,0]) {
    modes[i].click();
    assert.ok(pressed(modes[i]));
    $("restart").click();
    assert.ok(pressed(modes[i]));
    assert.equal(new Set(colors()).size,[2,1,8,8][i]);
  }
  $("bank").click();tap("KeyI");$("bank").click();
  assert.equal($("patch").textContent,"PATCH OFF");
  assert.ok($("guide").disabled&&$("plus").disabled&&modes.every(b=>b.disabled));
  assert.equal($("home").hidden,false);
  $("home").click();
  assert.equal($("patch").textContent,"PATCH ON");
  assert.equal($("home").hidden,true);
  $("guide").click();assert.ok(pressed($("guide")));
});
built("RC6D releases shared owners, lost captures, keyboard holds, hidden pages and delayed activations",()=>{
  const {$,key,up,tap,window,document,pads,keys,edges,pressed,timers}=fixture(html);
  const down=(node,n)=>node.emit("pointerdown",{button:0,pointerId:n});
  key("KeyQ");
  down(pads[0],8);
  assert.equal(edges.length,1);
  up("KeyQ");assert.ok(pressed(pads[0]));
  window.emit("pointercancel",{pointerId:8});
  pads[0].emit("lostpointercapture",{pointerId:8});
  assert.deepEqual(edges,[[3,0,96],[3,0,0]]);
  down(keys[25],1);
  keys[25].emit("lostpointercapture",{pointerId:1});
  assert.equal(pressed(keys[25]),false);
  down(pads[4],2);window.emit("pointerup",{pointerId:2});
  assert.equal(pressed(pads[4]),false);
  pads[2].emit("keydown",{key:" ",code:"Space"});
  assert.ok(pressed(pads[2]));up("Space");assert.equal(pressed(pads[2]),false);
  for(const cause of ["blur","hidden","pagehide","Escape"]) {
    key("KeyA");key("Digit4");$("bank").click();
    pads[6].emit("click",{detail:0});assert.equal(timers.size,1);
    if(cause==="hidden"){document.hidden=true;document.emit("visibilitychange");document.hidden=false;}
    else if(cause==="Escape")tap(cause);
    else window.emit(cause);
    assert.equal(timers.size,0);
    assert.ok([...pads,...keys,$("bank")].every(node=>!pressed(node)));
  }
});

built("RC6D master sends direct K8 detents and preserves bindings",()=>{
  const {$,engine,edges,key,up,tick}=fixture(html);
  const slider=$("master");
  const input=n=>{slider.value=String(n);slider.oninput();tick(100)};
  const adc=()=>engine.sim_smk37_state()>>>16;
  const before=engine.sim_live_effects();
  assert.equal(adc(),129);assert.equal($("volume").textContent,"016 / 127");
  input(32);assert.deepEqual(edges.at(-1),[4,7,16]);
  assert.equal(adc(),258);assert.equal($("volume").textContent,"032 / 127");
  assert.equal(engine.sim_live_effects(),before);
  input(0);assert.equal(adc(),0);
  key("KeyB");assert.ok(slider.disabled);input(127);assert.equal(adc(),0);up("KeyB");
  input(127);assert.equal(adc(),1023);
  $("restart").click();assert.equal(adc(),129);
  $("seqView").click();input(12);assert.deepEqual(edges.at(-1),[4,7,-4]);
});
built("RC6D sequencer controls reflect the actual engine, length, source choice and recorded tracks",()=>{
  const {$,engine,tap,tick}=fixture(html);
  const press=id=>$(id).click();
  const turn=(k,up)=>$("encoderStrip").children[k-1].children[up?3:2].click();
  const state=()=>new Uint8Array(engine.memory.buffer,engine.sim_state(),225);
  const filled=t=>Array.from(state().slice(20+(t-1)*20,28+(t-1)*20)).some(Boolean);
  assert.ok(!$("transport").hidden);press("seqView");assert.ok(!$("transport").hidden);
  assert.match($("instrumentLine").textContent,/T1 .*1\/3 PLAY/);
  turn(6,true);assert.match($("instrumentLine").textContent,/T2 .*303/);
  press("source");assert.equal(state()[1],11);turn(1,true);press("cancel");
  assert.equal(state()[1],1);assert.equal(state()[28],1);
  press("source");turn(1,true);press("apply");assert.equal(state()[28],2);
  turn(6,false);press("rhythm");assert.match($("instrumentLine").textContent,/RHYTHM/);
  for(let i=0;i<3;i++)turn(4,false);
  assert.equal(state()[209],16);assert.equal(state()[216],64);
  assert.equal($("encoderStrip").children[3].children[1].textContent,"16");
  turn(3,true);turn(2,true);press("rewind");press("rec");press("play");
  assert.match($("status").textContent,/CNT/);tick(2050);
  tap("Digit1");tick(120);tap("KeyQ");tick(160);
  assert.ok(filled(1)&&filled(8));
  press("rec");assert.equal(state()[4],0);assert.equal(state()[14],1);
  press("play");assert.equal(state()[14],0);press("kitView");assert.equal(state()[0],7);
  assert.match($("rowName").textContent,/808 PADS/);
  press("grid");assert.match($("rowName").textContent,/GRID/);
  press("rec");tap("KeyW");tick(170);press("rec");assert.ok(filled(8));
  press("seqView");assert.equal(state()[0],0);press("patchView");
  assert.ok(!$("transport").hidden);assert.equal($("patch").textContent,"PATCH ON");
});

built("RC6D direct K5 pages, dedicated EFFECTS, PATCH return and master",()=>{
  const {$,engine,tick}=fixture(html);
  const rotate=(k,up=true)=>$("encoderStrip").children[k-1].children[up?3:2].click();
  const field=k=>$("encoderStrip").children[k-1].children[1].textContent;
  const title=()=> $("instrumentLine").textContent;
  assert.equal(field(1),"A01");assert.match(title(),/BANKS/);
  rotate(5);assert.match(title(),/SOUND/);
  const start=+field(1);rotate(1);assert.equal(+field(1),start+1);
  $("fxView").click();assert.match(title(),/ASSIGNED/);
  assert.equal($("patch").textContent,"EFFECTS");
  rotate(5);assert.match(title(),/SHARED/);rotate(5);assert.match(title(),/DELAY/);
  $("master").value="28";$("master").oninput();tick(100);
  assert.equal(engine.sim_smk37_state()>>>16,226);
  $("fxView").click();assert.match(title(),/BANKS/);
});
built("RC6D Quick REC layers and PLAY + REC gates input until step one",()=>{
  const {$,engine,tick,tap}=fixture(html);
  const state=()=>new Uint8Array(engine.memory.buffer,engine.sim_state(),225);
  const active=t=>Array.from(state().slice(20+(t-1)*20,28+(t-1)*20)).some(Boolean);
  $("rec").click();assert.equal(state()[4],1);assert.equal(state()[14],1);
  tap("Digit1");tick(100);$("swap").click();assert.equal(state()[0],7);
  tap("KeyQ");tick(150);assert.ok(active(1)&&active(8));$("rec").click();
  $("play").click();$("kitView").click();$("take").click();
  assert.match($("status").textContent,/CNT/);assert.equal($("steps").dataset.count,"true");
  tick(2200);assert.equal($("status").textContent,"● REC T8");
  assert.equal($("steps").dataset.count,"false");assert.equal($("grid").disabled,true);
  tap("KeyW");tick(150);$("swap").click();assert.equal(state()[0],0);
  assert.equal($("status").textContent,"● REC T1");
  $("rec").click();assert.equal(state()[4],0);assert.equal(state()[14],1);
});

built("RC6D take recovers a LIVE drum track and MIDI clock using the visible controls",()=>{
  const {$,engine,tick,tap}=fixture(html);
  const state=()=>new Uint8Array(engine.memory.buffer,engine.sim_state(),225);
  const turn=(k,up=true)=>$("encoderStrip").children[k-1].children[up?3:2].click();
  const field=k=>$("encoderStrip").children[k-1].children[1].textContent;
  const press=id=>$(id).click();
  const fired=()=>state()[20+7*20];
  const idle=()=>assert.deepEqual([state()[4],state()[14],fired()],[0,0,0]);
  press("kitView");
  for(let i=0;i<2;i++)turn(5);
  turn(1);assert.equal(field(1),"MIDI");
  press("source");turn(2);press("cancel");
  assert.equal(state()[0],7);assert.equal(field(2),"LIVE");
  assert.match($("position").textContent,/Length unavailable/);
  idle();press("take");idle();assert.equal(state()[1],11);
  assert.match($("coach").textContent,/K2 left to PROJECT/);assert.ok($("take").disabled);
  turn(1);turn(2,false);assert.equal(field(2),"PROJECT");
  assert.equal($("take").disabled,false);press("take");idle();
  assert.equal(state()[8+7*20],2,"unconfirmed engine change must not be applied");
  assert.equal(field(1),"MIDI");assert.match($("coach").textContent,/K1 left to INT/);
  turn(1,false);assert.equal(field(1),"INT");
  assert.match($("coach").textContent,/Internal clock is ready/);
  for(let i=0;i<2;i++)turn(5,false);
  for(let i=0;i<3;i++)turn(2,false);
  assert.equal(field(2),"16");press("take");assert.ok($("take").disabled);
  tap("KeyQ");assert.equal(fired(),0);
  tick(2080);assert.equal($("status").textContent,"● REC T8");
  tap("KeyQ");tick(40);press("rec");assert.ok(fired());
  assert.equal(state()[4],0);assert.equal(state()[14],1);
});
built("RC6D makes OFF explicit, keeps K1 pending and returns to length with SEQ",()=>{
  const {$,engine}=fixture(html);
  const state=()=>new Uint8Array(engine.memory.buffer,engine.sim_state(),225);
  const turn=(k,up=true)=>$("encoderStrip").children[k-1].children[up?3:2].click();
  const press=id=>$(id).click();
  press("seqView");press("source");turn(2);turn(2);press("cancel");
  assert.match($("position").textContent,/unavailable .*OFF/);
  press("take");assert.equal(state()[1],11);assert.ok($("apply").disabled);
  assert.ok($("take").disabled);turn(1);turn(2,false);turn(2,false);press("cancel");
  assert.equal(state()[8],0);assert.equal(state()[1],1);assert.equal(state()[4],0);
  assert.match($("instrumentLine").textContent,/PROJECT .*1\/3 PLAY/);
  turn(2,false);assert.equal(state()[209],48);
});

built("RC6D ordinary and advanced groups use the same K5 detents as the panel",()=>{
  const {$,pressed,tap,engine}=fixture(html);
  const title=match=>assert.match($("instrumentLine").textContent,match);
  const next=()=>$("encoderStrip").children[4].children[3].click();
  const press=id=>$(id).click();
  const stepMask=()=>new Uint8Array(engine.memory.buffer,engine.sim_state(),225)[20];
  assert.ok($("advanced").hidden);
  press("seqView");title(/1\/3 PLAY/);assert.ok(!$("advanced").hidden);
  next();title(/2\/3 RHYTHM/);assert.ok(pressed($("rhythm")));
  next();next();title(/3\/3 SYNC/);
  press("advanced");title(/A1\/4 MIDI TRK/);assert.ok(pressed($("advanced")));
  assert.match($("coach").textContent,/input channel/);
  next();title(/A2\/4 MIDI OUT/);
  for(const k of [3,4]) {
    const field=$("encoderStrip").children[k-1];
    assert.ok(field.children[2].disabled&&field.children[3].disabled);
    assert.match(field.children[0].textContent,/Unused/);
  }
  next();title(/A3\/4 STEP/);assert.match($("coach").textContent,/K7 picks/);
  assert.ok(!$("encoderStrip").children[3].children[3].disabled);
  press("grid");assert.match($("coach").textContent,/Pads select a step/);tap("KeyW");title(/A3\/4 STEP/);assert.equal(stepMask(),0);
  assert.equal($("rowName").textContent,"SELECT STEP");
  next();next();title(/A4\/4 LOCKS/);tap("KeyE");assert.equal(stepMask(),0);
  press("rhythm");title(/2\/3 RHYTHM/);assert.equal($("rowName").textContent,"STEP GRID");
  tap("KeyQ");assert.equal(stepMask(),1);
  next();title(/3\/3 SYNC/);assert.match($("coach").textContent,/Pads toggle steps/);
  press("grid");press("advanced");press("advanced");title(/1\/3 PLAY/);
  assert.ok(!pressed($("advanced")));
});
built("RC6D T5 shows the eight sample slots and tracks separate GRID and bank commands",()=>{
  const {$,tap,engine,pads}=fixture(html);
  const press=id=>$(id).click();
  const t5=()=>new Uint8Array(engine.memory.buffer,engine.sim_state(),225)[20+4*20];
  press("kitView");
  for(let i=0;i<3;i++)$("encoderStrip").children[5].children[2].click();
  assert.equal($("rowName").textContent,"SAMPLES · T5");
  assert.equal($("kitView").textContent,"Samples · T5");
  assert.match($("coach").textContent,/eight sample slots/);
  for(const [i,n] of [36,38,37,41,47,48,42,46].entries())assert.ok(pads[i].title.includes("Sample slot "+(i+1)+" · pitch "+n));
  for(let i=8;i<16;++i)assert.match(pads[i].title,/No sample assigned/);
  press("rec");
  for(const c of "QWERTYUI")tap("Key"+c);
  press("rec");assert.equal(t5(),255);
  press("grid");assert.equal($("rowName").textContent,"STEP GRID");
  press("grid");press("bank");assert.equal($("rowName").textContent,"TRACK / MUTE");
  press("bank");assert.equal($("rowName").textContent,"SAMPLES · T5");
  for(let i=0;i<3;i++)$("encoderStrip").children[5].children[3].click();
  assert.equal($("rowName").textContent,"808 PADS");assert.equal(t5(),255);
});

built("RC6D saves through the panel, protects the slot on restart and opens USER without starting playback",()=>{
  const {$,engine,tap,tick}=fixture(html);
  const state=()=>new Uint8Array(engine.memory.buffer,engine.sim_state(),225);
  const turn=(k,up=true)=>$("encoderStrip").children[k-1].children[up?3:2].click();
  const press=id=>$(id).click();
  const page=()=>state()[1];
  press("seqView"); press("rec");
  assert.ok($("rightArrow").disabled);
  tap("Digit1"); tick(120);press("rec"); assert.equal(state()[20],1);
  press("rightArrow");assert.equal(page(),8);turn(6);
  assert.match($("position").textContent,/User 02/);turn(2);
  press("rightArrow");tick(2600);assert.equal(page(),1);
  press("restart");assert.equal(page(),0);assert.equal(state()[20],0);
  assert.equal(state()[16],0);const rev=engine.sim_flash_revision();
  press("rightArrow");press("rightArrow");assert.equal(page(),8);
  assert.match($("rightArrow").textContent,/Replace 02/);
  assert.equal(rev,engine.sim_flash_revision());
  press("leftArrow");press("leftArrow");assert.equal(page(),16);
  turn(1,false);assert.equal(state()[20],1);
  press("editProject");assert.equal(page(),1);
  assert.equal(state()[14],0);assert.equal(state()[20],1);
  assert.equal(rev,engine.sim_flash_revision());
});

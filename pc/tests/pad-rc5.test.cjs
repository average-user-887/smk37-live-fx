// SPDX-License-Identifier: MIT
// Set LIVE_FX_RC5_PANEL to a locally bundled panel. Exercise the real WASM
// in a deterministic DOM with no browser, network or device APIs.
"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const read = name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8").replaceAll("\r\n","\n");
const source = read("pad-rc5.js");
const template = read("pad-rc5.html");
const file = process.env.LIVE_FX_RC5_PANEL;
const html = file ? fs.readFileSync(file,"utf8") : "";
const built = (label,fn)=>test(label,{skip:!file && "Set LIVE_FX_RC5_PANEL to the bundled simulator"},fn);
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
    const [,build,sha,payload]=bundle.match(/id="rc5" data-build="([a-f0-9]{64})" data-sha256="([a-f0-9]{64})">([A-Za-z0-9+/=]+)<\/script>/);
    assert.equal(hash(Buffer.from(payload,"base64")),sha);
    const module=new Element();
    module.dataset.build=build;
    module.textContent=payload;
    elements.set("rc5",module);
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
              "sim_smk37_state","sim_live_panel","sim_frame_revision","sim_pixels","memory",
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
  const guide=()=>engine.sim_live_panel()&3;
  const shift=()=>((engine.sim_live_panel()>>2)&31)-12;
  const pressed=node=>node.getAttribute("aria-pressed")==="true";
  return {$,window,document,key,up,tap,tick,pixelHash,engine,pads,keys,modes,colors,guide,shift,edges,pressed,timers};
}

test("RC5 unbundled source fails closed without an embedded module",()=>{
  const {$}=fixture();
  assert.ok($("panel").disabled);
  assert.equal($("warning").hidden,false);
  assert.match($("warning").textContent,/bundle-rc5/);
  assert.doesNotMatch(source,/fetch\(|XMLHttpRequest|WebSocket|mediaDevices|AudioContext|requestMIDIAccess|sim_midi|localStorage|sessionStorage/);
});
built("RC5 isolated bundle renders the real LCD, two rows and 37 keys",()=>{
  assert.doesNotMatch(html,/<script src=|<link |https?:\/\/|<!-- RC5-MODULE -->/);
  assert.match(html,/default-src 'none'; script-src 'wasm-unsafe-eval' 'unsafe-inline'/);
  assert.ok(html.includes(read("pad-rc5.css")));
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
built("RC5 reads all 16 positions, alternate 808 pitches and velocities back from firmware",()=>{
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
built("RC5 guide pins, cycles all three pages, accepts pads and exits without leaving PATCH",()=>{
  const {$,guide,key,tap,up,tick,pixelHash,colors}=fixture(html);
  key("KeyB");
  assert.equal(colors()[0],"183030");
  tap("ArrowLeft");up("KeyB");
  const screens=new Set();
  for(const n of [1,2,3]) {
    tick(150);screens.add(pixelHash());
    assert.equal(guide(),n);
    tap("KeyK");assert.equal(guide(),n);
    tap("ArrowRight");
  }
  assert.equal(screens.size,3);
  assert.equal(guide(),1);
  tap("ArrowLeft");assert.equal(guide(),0);
  $("guide").click();$("next").click();assert.equal(guide(),2);
  $("guide").click();assert.equal(guide(),0);
  assert.equal($("patch").textContent,"PATCH ON");
});
built("RC5 jointly held OCT buttons reset the semitone shift, with signed bounds and independent keys",()=>{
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
built("RC5 supports saved lighting layouts and the return from a non-PATCH track",()=>{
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
built("RC5 releases shared owners, lost captures, keyboard holds, hidden pages and delayed activations",()=>{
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

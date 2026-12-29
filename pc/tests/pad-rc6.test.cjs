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
    const event={target:this,type:name,preventDefault(){this.defaultPrevented=true;},stopPropagation(){},...props};
    for(const fn of this.handlers[name]||[])fn(event);
  }
  focus(){}
  setPointerCapture(n){this.captured=n;}
  click(){if(!this.disabled)this.emit("click",{detail:0});}
}
function fixture(bundle) {
  const elements=new Map(Array.from(template.matchAll(/\bid="([^"]+)"/g),m=>[m[1],new Element()]));
  const $=id=>elements.get(id);
  const buttons=Array.from(template.matchAll(/data-control="(\d+)" id="([^"]+)"/g),m=>{
    const button=$(m[2]);
    button.dataset.control=m[1];
    return button;
  });
  assert.equal(buttons.length,18);
  const window=new Element(),document=new Element();
  document.createElement=()=>new Element();
  document.getElementById=$;
  document.querySelectorAll=selector=>{
    assert.equal(selector,"[data-control]");return buttons;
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
          // Observe physical dispatch and keep the module private.
          this.exports={...engine,sim_smk37:(...args)=>{edges.push(args);return engine.sim_smk37(...args);}};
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
  const guide=()=>engine.sim_panel_stat(7);
  const shift=()=>((engine.sim_live_panel()>>2)&31)-12;
  const pressed=node=>node.getAttribute("aria-pressed")==="true";
  const hit=id=>{buttons[id].click();tick(60)};
  const hold=(id,ms=670)=>{buttons[id].emit('pointerdown',{button:0,pointerId:22});tick(ms);buttons[id].emit('pointerup',{pointerId:22});tick(60)};
  const turn=(k,n=1)=>{
    const dial=$('encoderStrip').children[k-1].children[1];
    for(let i=0;i<Math.abs(n);i++)dial.emit('wheel',{deltaY:-Math.sign(n)});
    tick(80);
  };
  const mask=t=>Buffer.from(new Uint8Array(engine.memory.buffer,engine.sim_state()+20+(t-1)*20,8)).readBigUInt64LE();
  const values=()=>new Uint8Array(engine.memory.buffer,engine.sim_state(),225);
  const channel=t=>(engine.sim_smk37_session(t-1)>>8)+1;
  return {$,window,document,key,up,tap,tick,pixelHash,engine,pads,keys,buttons,colors,guide,shift,edges,pressed,timers,turn,hit,hold,mask,values,channel};
}

test("RC6E unbundled source fails closed without an embedded module",()=>{
  const {$}=fixture();
  assert.ok($("panel").disabled);
  assert.equal($("warning").hidden,false);
  assert.match($("warning").textContent,/bundle-rc6/);
  assert.doesNotMatch(source,/fetch\(|XMLHttpRequest|WebSocket|mediaDevices|AudioContext|requestMIDIAccess|sim_midi|localStorage|sessionStorage/);
});
built("RC6E isolated bundle renders the real LCD, two rows and 37 keys",()=>{
  assert.doesNotMatch(html,/<script src=|<link |https?:\/\/|<!-- RC6-MODULE -->/);
  assert.match(html,/default-src 'none'; script-src 'wasm-unsafe-eval' 'unsafe-inline'/);
  assert.ok(html.includes(read("pad-rc6.css")));
  const {$,pads,keys,colors,engine,pixelHash,tap,tick}=fixture(html);
  assert.equal(pads.length,16);
  assert.equal(keys.length,37);
  assert.equal($("position").textContent,"PATCH");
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
built("RC6E reads all 16 positions, alternate 808 pitches and velocities back from firmware",()=>{
  const {$,key,up,pads,pressed,engine,colors}=fixture(html);
  const peak=p=>Math.max(...p.match(/../g).map(x=>parseInt(x,16)));
  const notes=[36,38,41,45,48,37,39,56,49,46,42,35,40,43,51,44];
  assert.equal(engine.sim_smk37_pad_notes(),65535);
  for(let i=0;i<16;++i) {
    const powers=[];
    const code="Key"+"QWERTYUIASDFGHJK"[i];
    for(const velocity of [1,64,127]) {
      $("velocity").value=String(velocity);
      $("velocity").emit("input");
      key(code);
      assert.ok(pressed(pads[i]));
      const value=engine.sim_live_panel();
      assert.equal((value>>7)&31,i+1);
      assert.equal((value>>12)&127,notes[i]);
      assert.equal($("lastPad").textContent,"PAD "+String(i+1).padStart(2,"0")+" · MIDI "+notes[i]+" · VEL "+velocity);
      assert.equal((value>>19)&127,velocity);
      powers.push(peak(colors()[i]));
      up(code);
      assert.equal(pressed(pads[i]),false);
    }
    if(i>=11)assert.ok(pads[i].children[1].textContent.endsWith("′"));
    assert.ok(powers[0]<powers[1] && powers[1]<powers[2]);
  }
});
built("RC6E releases shared owners, lost captures, keyboard holds, hidden pages and delayed activations",()=>{
  const {$,key,up,tap,window,document,pads,keys,edges,pressed,timers}=fixture(html);
  const down=(node,n)=>node.emit("pointerdown",{button:0,pointerId:n});
  assert.deepEqual(edges.splice(0),[0,1,2,3].map(i=>[7,i,0])); // fader pickup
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
    key("KeyA");key("Digit4");key("KeyB");
    pads[6].emit("click",{detail:0});assert.equal(timers.size,0);
    if(cause==="hidden"){document.hidden=true;document.emit("visibilitychange");document.hidden=false;}
    else if(cause==="Escape")tap(cause);
    else window.emit(cause);
    assert.equal(timers.size,0);
    assert.ok([...pads,...keys,$("guide")].every(node=>!pressed(node)));
  }
});

built("arrow-only page rings, K5 semitones, eleven help pages and a separate track hold",()=>{
  const {$,guide,turn,hit,shift,hold,values,tap,engine}=fixture(html);
  turn(5,-16);assert.equal(shift(),-12);
  turn(5,32);assert.equal(shift(),12);
  hit(3);assert.ok(engine.sim_live_panel()&1<<27);hit(12);
  assert.equal(engine.sim_live_panel()&(1<<27),0);
  hold(0);assert.equal(guide(),0);
  hit(0);for(let n=1;n<=11;n++){
    assert.equal(guide(),n);turn(5);assert.equal(shift(),12);
    tap("ArrowRight");
  }
  assert.equal(guide(),1);hit(2);assert.equal(guide(),11);hit(0);
  hit(15);
  for(const name of ["PLAY","RHYTHM","SYNC","MIDI TRK","MIDI OUT","LOCKS","STEP"]){
    turn(5);assert.equal($("position").textContent,"SEQ · "+name);
    assert.equal(values()[1],1);tap("ArrowRight");
  }
  assert.equal(engine.sim_panel_stat(3),0);
  hit(14);for(let i=0;i<7;++i){turn(5);assert.equal(engine.sim_panel_stat(4),i);hit(3);}
  hit(12);assert.equal(values()[1],0);
});
built("all printed channel settings, SYNC above PRE 1 and silent key ownership",()=>{
  const {keys,pads,engine,values,key,up,channel,hit}=fixture(html);
  hit(5);
  for(let i=0;i<16;++i){
    key("KeyZ");keys[i].click();up("KeyZ");
    assert.equal(channel(1),i+1);
    key("KeyZ");pads[i].click();up("KeyZ");
    assert.equal(channel(8),i+1);
    assert.equal(values()[1],0);assert.equal((engine.sim_live_panel()>>7)&31,0);
  }
  assert.equal(keys[16].children[0].textContent,"SYNC");
  assert.equal(keys[16].children[1].textContent,"PRE 1");
  key("KeyZ");keys[16].click();up("KeyZ");assert.equal(values()[16],1);
  key("KeyZ");keys[17].click();up("KeyZ");assert.equal(values()[16],1);
  key("KeyZ");keys[16].click();up("KeyZ");assert.equal(values()[16],0);
});
built("record a counted take, overdub the kit and leave the loop running",()=>{
  const {hit,tick,tap,engine,mask,values,hold}=fixture(html);
  hit(17);assert.ok(engine.sim_count_in());tap("Digit1");assert.equal(mask(1),0n);
  tick(2200);tap("Digit1");tick(50);assert.ok(mask(1));hit(17);
  assert.equal(values()[4],0);assert.equal(values()[14],1);
  hit(7);assert.equal(values()[0],7);hit(17);tap("KeyQ");tap("KeyW");tick(120);
  assert.ok(mask(8));hit(17);assert.equal(values()[14],1);
  hold(16);assert.equal(values()[14],0);assert.equal(values()[4],0);
});
built("16-step pages on three instruments and independent sample slots",()=>{
  const {$,hit,tap,mask,values,turn,hold,engine,pads,tick}=fixture(html);
  for(const [t,pitch] of [[1,"Digit1"],[8,"KeyQ"],[5,"KeyE"]]){
    if(t===8)hit(7);
    if(t===5)turn(6,-3);
    hit(15);assert.equal(values()[0],t-1);
    assert.equal(values()[208+t],16);turn(2,3);
    assert.equal(values()[208+t],64);
    if(t===5){
      assert.match($("rowName").textContent,/SAMPLES/);
      assert.equal(pads[7].children[1].textContent,"S8");
      assert.equal(pads[8].children[1].textContent,"—");
    }
    hit(2);turn(7,-24);assert.equal(values()[2],0);hit(17);tap(pitch);tick(120);hit(17);assert.equal(mask(t),1n);
    hit(15);hold(7);tap("KeyR");assert.equal(mask(t),9n);
    hit(5);assert.equal(engine.sim_step_first(),16);tap("KeyW");
    assert.equal(mask(t),9n|(1n<<17n));
    hit(2);tap("KeyI");assert.equal(values()[2],23);hold(7);
  }
});
built("guarded Save, lost GLOBE press, browser and persistent slots",()=>{
  const {$,engine,turn,hit,buttons,window,tick,values}=fixture(html);
  hit(10);hit(3);turn(4);turn(2);hit(10);tick(500);
  assert.equal(engine.sim_project_dirty(),0);$("restart").click();
  hit(10);hit(3);hit(10);assert.ok(engine.sim_live_library()&1024);
  const old=engine.sim_flash_revision();
  buttons[10].emit("pointerdown",{button:0,pointerId:6});window.emit("blur");tick(160);
  assert.equal(engine.sim_flash_revision(),old);assert.equal(values()[1],8);
  hit(12);hit(10);hit(2);assert.equal($("guidePage").textContent,"User 02");
  hit(10);assert.equal(values()[1],1);assert.equal(values()[14],0);
});
built("separate track role repair, internal clock, master and saved light settings",()=>{
  const {$,hit,key,keys,up,turn,values,engine,tick}=fixture(html);
  hit(7);hit(10);hit(3);hit(3);turn(2);
  assert.equal(engine.sim_smk37_session(7)&255,1);
  hit(15);hit(17);assert.equal(values()[1],11);assert.equal(values()[4],0);
  turn(2,-1);assert.equal(engine.sim_smk37_session(7)&255,0);
  hit(15);
  const master=()=>Math.round((engine.sim_smk37_state()>>>16)*127/1023);
  assert.equal(master(),16);turn(8,-18);assert.equal(master(),0);turn(8,21);assert.equal(master(),21);
  key("KeyZ");keys[16].click();up("KeyZ");assert.equal(values()[16],1);
  hit(10);
  for(let i=1;i<=3;i++){turn(7);assert.equal(engine.sim_live_pad_mode(),i);}
  tick(5200);$("restart").click();assert.equal(values()[16],0);assert.equal(master(),16);assert.equal(engine.sim_live_pad_mode(),3);
});

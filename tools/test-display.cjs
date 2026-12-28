// SPDX-License-Identifier: MIT
// Read pixels from the real OPEN band renderer. No display, MIDI or audio device.
"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
const mod = new WebAssembly.Module(fs.readFileSync(process.argv[2]));
assert.equal(WebAssembly.Module.imports(mod).length, 0);
const e = new WebAssembly.Instance(mod, {}).exports;
e._initialize();

const green=0x07e0, dim=0x738e, amber=0xfd20, cyan=0x07ff, white=0xef5d;
let events=[];
function tick(n=56) {
  while (n--) {
    e.sim_render();
    let msg;
    while ((msg=e.sim_midi_output())) {
      const bytes=new Uint8Array(e.memory.buffer,e.sim_file(),msg&255);
      if (bytes[0]!==0xf8) events.push([msg>>>8, ...bytes]);
    }
  }
}
function boot() {
  e.sim_boot(3);
  e.sim_midi_capture(1);
  tick(900);
  events=[];
}
function send(kind,id,value) {
  assert.equal(e.sim_smk37(kind,id,value),0);
  tick();
}
function tap(id) { send(0,id,1); send(0,id,0); }
function port(mask,busy=0) { e.sim_midi_ports(mask,busy); tick(); }
function edit(param,delta,expected) {
  e.sim_midi_edit(0,param,delta);
  tick();
  assert.equal(e.sim_midi_setting(0,param),expected);
}
function crop(x,y,width,height=7) {
  const panel=new Uint16Array(e.memory.buffer,e.sim_pixels(),240*240);
  const bytes=new Uint16Array(width*height);
  for(let i=0;i<height;++i)
    bytes.set(panel.subarray(240*(y+i)+x,240*(y+i)+x+width),width*i);
  return bytes;
}
function ink(data,color) {
  assert.deepEqual([...new Set(data)].sort(),[0,color].sort(),"Expected visible glyphs in the correct color");
}
const usb=()=>crop(32,132,30);
const ble=()=>crop(100,132,30);
const status=(onU,colorU,onB,colorB)=>{
  ink(crop(8,132,18),onU ? cyan : dim);
  ink(usb(),colorU);
  ink(crop(76,132,18),onB ? cyan : dim);
  ink(ble(),colorB);
};
const channel=()=>crop(212,39,12);
const queue=()=>crop(152,132,18);
const main=()=>crop(0,32,240,198);
boot();
status(true,green,true,green);
assert.deepEqual(usb(),ble());
const ready=usb(), start=main(), ch1=channel(), zero=queue();
ink(crop(212,59,6),white);
port(5);
status(false,dim,true,green);
const waiting=usb();
assert.deepEqual(ble(),ready);
port(3);
status(true,green,false,dim);
assert.deepEqual(usb(),ready);
const advertising=ble();
assert.notDeepEqual(advertising,waiting);
port(1);
status(false,dim,false,dim);
assert.deepEqual(usb(),waiting);
assert.deepEqual(ble(),advertising);
port(7);
assert.deepEqual(main(),start,"A port change alone must repaint without a key press");
// OPEN may send Stop and controller resets to a port that is returning.
assert.deepEqual(events.filter(([p,s])=>p===0 || (s & 224)===128),[],
  "Link changes must not panic the unaffected DIN output or invent notes");

edit(4,-1,0);
status(true,amber,true,amber);
assert.deepEqual(usb(),ble());
const muted=usb();
port(1);
status(false,amber,false,amber);
assert.deepEqual(usb(),muted);
port(7);
edit(4,1,1);
edit(2,-4,3);
status(true,green,true,amber);
assert.deepEqual(ble(),muted);
edit(2,4,7);
edit(1,2,2);
assert.notDeepEqual(channel(),ch1);
edit(1,-2,0);
assert.deepEqual(channel(),ch1);
status(true,green,true,green);
for(const bit of [2,4]) {
  port(7,bit);
  send(1,12,99);
  status(true,bit===2 ? amber : green,true,bit===4 ? amber : green);
  assert.notDeepEqual(bit===2 ? usb() : ble(),muted,"A recovering port is busy, not muted");
  send(1,12,0);
  port(7);
  status(true,green,true,green);
}
console.log("PASS independent virtual USB / BLE, routing, busy recovery, channel and idle LCD refresh");

boot();
const prompt=crop(8,150,224,14);
ink(prompt,dim);
ink(crop(8,8,144,14),cyan);
for(const id of [12,16,19]) send(1,id,91);
const held=main(), pitches=crop(8,150,224,14);
ink(pitches,white);
assert.notDeepEqual(queue(),zero);
assert.equal(events.length,9);
const before=e.sim_live_effects();
events=[];
send(0,0,1);
ink(crop(8,39,96,14),cyan); // RC6 HELP
ink(crop(112,42,18),dim); // VOL
ink(crop(136,42,18),cyan); // 3 digits
ink(crop(166,42,24),dim); // SEMI
ink(crop(202,42,18),cyan); // current shift
ink(crop(8,64,200,7),white);
const patchHelp=main();
assert.notDeepEqual(patchHelp,held);
send(0,0,0);
assert.deepEqual(main(),held,"KNOB BANK release restores held pitches, faders, values and labels");
assert.equal(e.sim_live_effects(),before);
assert.deepEqual(events,[],"Reading help changed external voices");
send(0,0,1);
port(5);
send(0,0,0);
status(false,dim,true,green);
assert.deepEqual(crop(8,150,224,14),pitches);
for(const id of [12,16,19]) send(1,id,0);
assert.deepEqual(crop(8,150,224,14),prompt,"Release must restore the note prompt");
for (const id of [13,14]) {
  boot();
  tap(id);
  tick(820);
  const surface=main();
  if(id===13)status(true,green,true,green);
  else ink(crop(8,40,84,14),cyan);
  send(0,0,1);
  assert.deepEqual(crop(0,58,240,154),patchHelp.slice(240*26,240*180));
  assert.notDeepEqual(main(),patchHelp,"Binding hint must match the active surface");
  send(0,0,0);
  assert.deepEqual(main(),surface);
}
boot();
tap(11);
ink(crop(8,39,220),green);
port(3);
ink(crop(8,39,220),amber);
port(7);
ink(crop(8,39,220),green);
console.log("PASS shortcut overlay, held chord, KNOB BANK release, Quick and FX hints, Bluetooth page");

boot();
for (const id of [12,16,19]) send(1,id,86);
send(3,0,96);send(3,0,0);
const playingStrip=()=>crop(8,150,224,30);
const refStrip=playingStrip();
tap(14);
for (let i=0;i<3;i++) {
  if(i)send(4,4,1);
  tick(125);
  assert.deepEqual(playingStrip(),refStrip,"FX page "+(i+1)+" lost held chord, last pad or master");
  send(4,7,2);tick(100);
  assert.notDeepEqual(playingStrip(),refStrip,"K8 did not update on page "+(i+1));
  send(4,7,-2);tick(100);
}
for (const id of [12,16,19]) send(1,id,0);
tick(125);
assert.deepEqual(crop(8,150,224,14),prompt);
console.log("PASS held chord, release, last pad and K8 level across all three EFFECTS pages");

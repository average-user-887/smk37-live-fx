// SPDX-License-Identifier: MIT
// Capture only the simulator framebuffer. No camera, keyboard or audio IO.
// node tools/render-rc6.cjs PATH/TO/simulator.wasm NEW_DIRECTORY
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const z = require("node:zlib");
const assert = require("node:assert/strict");
const d = path.resolve(process.argv[3]);
fs.mkdirSync(d, {recursive:false});
const bytes = fs.readFileSync(process.argv[2]);
const mod = new WebAssembly.Module(bytes);
assert.deepEqual(WebAssembly.Module.imports(mod), []);
const e = new WebAssembly.Instance(mod,{}).exports;
e._initialize();
e.sim_boot(3);
e.sim_midi_capture(1);
const render = (n=64) => { while (n--) { e.sim_render(); while(e.sim_midi_output()){} } };
const send = (k,i,v) => { assert.equal(e.sim_smk37(k,i,v),0); render(30) };
const u32 = n => {const a=Buffer.alloc(4);a.writeUInt32BE(n>>>0,0);return a};
const chunk = (id,data) => {
 const b=Buffer.concat([Buffer.from(id),data]); let crc=-1;
 for(const x of b) {crc^=x;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 return Buffer.concat([u32(data.length),b,u32(~crc)]);
}
function png(filename,list,scale=2) {
 const W=list.length * 240 * scale, H=240*scale;
 const out=Buffer.alloc(H*(3*W+1));
 for(let y=0;y<H;y++) for(let x=0;x<W;x++) {
  const pos=y*(3*W+1)+1+3*x;
  const ix=Math.floor(x/scale),iy=Math.floor(y/scale);
  const c=list[Math.floor(ix/240)][iy*240+ix%240];
  out[pos]=Math.round(255*(c>>>11)/31); out[pos+1]=Math.round(255*((c>>>5)&63)/63);out[pos+2]=Math.round(255*(c&31)/31)
 }
 fs.writeFileSync(path.join(d,filename+".png"),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",Buffer.concat([u32(W),u32(H),Buffer.from([8,2,0,0,0])])),chunk("IDAT",z.deflateSync(out)),chunk("IEND",Buffer.alloc(0))]));
}
const pixels=()=>new Uint16Array(e.memory.buffer,e.sim_pixels(),57600).slice();
const frames={};
const snap=name=>{render(95);const pic=pixels();frames[name]=pic;png(name,[pic]);};
const b=(i,v)=>send(0,i,v), tap=i=>{b(i,1);b(i,0)};

const en=(k,v=1)=>send(4,k-1,v);
const reset=()=>{e.sim_boot(3);render(1100)};
const part=(ids)=>{for(const i of ids)send(3,i-1,102);for(const i of ids)send(3,i-1,0)};
const chord=()=>{for(const i of [12,16,19])send(1,i,89)};
const off=()=>{for(const i of [12,16,19])send(1,i,0)};
render(1050);
snap("start");en(5);snap("sound");en(8,16);part([15]);chord();snap("played");off();
b(0,1);tap(2);b(0,0);snap("play");tap(3);snap("helpfx");tap(3);snap("pads");tap(3);snap("seq");tap(3);snap("saveHelp");tap(2);
tap(14);snap("fx");en(5);snap("fx2");en(5);snap("fx3");
reset();tap(17);snap("quick");chord();off();tap(7);snap("rec-drums");part([1,2,11]);snap("take");tap(17);snap("continue");tap(16);
reset();tap(7);tap(15);en(2,-3);render(500);snap("kit");tap(17);part([1,2,11]);part([1,10]);part([2,4,8]);part([1]);part([1,2,3,4,5,6,7,8,9,10,11]);snap("stack");tap(17);b(0,1);tap(7);b(0,0);en(3,-10);render(850);snap("grid");b(0,1);tap(7);b(0,0);tap(7);render(700);snap("basic");en(6);snap("track");en(5);en(2,1);en(3,1);en(4,-3);snap("rhythm");
reset();tap(15);tap(17);chord();off();snap("step");tap(17);tap(12);snap("back");
reset();tap(10);snap("mix");reset();tap(13);snap("quick-edit");reset();b(0,1);tap(12);b(0,0);snap("source");
reset();tap(7);tap(15);en(2,-3);b(16,1);b(17,1);b(16,0);b(17,0);snap("count");render(1970);snap("record");part([1,2,11]);snap("rhythm-hit");tap(17);snap("record-out");
for(const [id,names] of [["count-in",["count","record","record-out"]],["strip",["start","sound","played"]],["guide1",["play","helpfx"]],["guide2",["pads","seq","saveHelp"]],["effects",["fx","fx2","fx3"]],["sequencer",["basic","track","rhythm"]],["live",["quick","rec-drums","continue"]],["layers",["kit","stack","grid"]],["routes",["source","mix","quick-edit"]]])png(id,names.map(x=>frames[x]));

// Recover a saved live-only drum part and an absent external clock.
// K2 is the only gesture here that changes a role. Do not apply a source.
reset();tap(15);en(5,2);en(1,1);en(5,-2);tap(7);b(0,1);tap(12);b(0,0);
en(2,1);tap(15);render(500);snap("locked");
const both=()=>{b(16,1);tap(17);b(16,0)};
both();snap("role");
en(2,-1);tap(15);both();snap("sync");
en(1,-1);en(5,-2);en(2,-3);render(720);snap("unlocked");
both();snap("retry");
for (let i=0; i<1040 && e.sim_count_in(); i++) render(1);
assert.equal(e.sim_count_in(),0);
for (const v of [75,0]) {
  for (const id of [0,1]) assert.equal(e.sim_smk37(3,id,v),0);
  render(8);
}
snap("success");
png("recovery",["locked","role","sync"].map(name=>frames[name]));
png("ready",["unlocked","retry","success"].map(name=>frames[name]));

// The UI is navigated through physical gestures in the web build.
reset();tap(15);snap('perform');
en(5);snap('cueRhythm');render(460);snap('rhythmMain');
en(5);snap('cueSync');render(460);snap('syncMain');
b(0,1);tap(15);b(0,0);snap('midiTrack');en(5);snap('cueMidi');render(460);snap('midiOut');
en(5);render(460);snap('stepInfo');en(5);render(460);snap('locks');tap(15);snap('returnPlay');
reset();tap(15);en(2,-3);tap(17);chord();off();chord();off();tap(17);
snap('firstNotes');en(5);snap('cueNotes');render(460);snap('editNotes');tap(3);en(6);snap('save');
tap(3);render(1160);e.sim_boot(2);render(1100);
tap(3);tap(3);snap('replace');tap(2);tap(2);en(1,-1);snap('recalled');tap(15);snap('reopened');
reset();tap(15);tap(7);en(6,-3);snap('sampleTrack');
part([1]);tap(13);snap('sampleEdit');
b(13,1);render(245);b(13,0);en(5);snap('sampleMore');
for (const [file, names] of [
  ['titles', ['firstNotes', 'cueNotes', 'editNotes']],
  ['cues', ['cueRhythm', 'cueSync', 'cueMidi']],
  ['projects', ['save', 'replace', 'recalled']],
  ['simple', ['perform', 'rhythmMain', 'syncMain']],
  ['advanced', ['midiTrack', 'midiOut', 'stepInfo', 'locks']],
  ['sampler', ['sampleTrack', 'sampleEdit', 'sampleMore']]
]) png(file, names.map(k=>frames[k]));
console.log("LCD renders",Object.keys(frames));

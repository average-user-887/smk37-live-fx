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

const {panel}=require('./panel-rig.cjs');
const {e,labels,data,stats,boot,tap,wait,hold,key,pad,hit,turn,step,arrows,setup,
   save,source,user,press,release,playing,writing,steps,project}=panel();
const screens={};
function snap(id,ms=120){
  wait(ms);
  assert.equal(stats(0),0);
  assert.ok(!(id in screens));
  screens[id]=new Uint16Array(e.memory.buffer,e.sim_pixels(),57600).slice();
  console.log(id,labels().filter(x=>x.trim()).slice(0,8).join(' '));
}
function tones(ids,vel=80,percussion=false){
  const down=percussion?pad:key;
  for(const id of ids)down(id,vel);
  for(const id of ids)down(id,0);
}
function notes(){
  step();tap(17);
  tones([12],43);tones([15],83);tones([12,16,19],104);tones([6],54);
  turn(7,1);tones([20],87);tones([19],29);turn(7,4);tones([16],94);tones([13],58);
  tap(17);tap(15);
}
function kit(){
  tap(7);step();turn(7,-20);tap(17);
  for(const [ids,vel] of [[[1,6],85],[[1],120],[[6],55],[[],0],[[2,5,1],94],[[],0],[[],0],
      [[6],50],[[4],102],[[],0],[[],0],[[5,4],62],[[1,2,3,4,5],95],[[],0],[[1],100]]){
    if(ids.length)tones(ids,vel,true);else turn(7);
  }
  tap(17);tap(15);
}
snap('home');
for(const i of [12,16,19])key(i);
snap('chord');tap(3);snap('sound');
for(const i of [12,16,19])key(i,0);
tap(12);hit(16);snap('velocity',260);
tap(7);hit(1);snap('pads',1540);hit(2);snap('snare',720);
boot();tap(17);snap('count4',90);snap('count1',1480);snap('recording',390);
assert.ok(playing() && writing());
boot();tap(15);snap('empty');notes();snap('melody',1600);
assert.ok(steps(1));arrows(1);snap('bigRhythm');snap('rhythm',1380);
arrows(1);snap('bigSync');snap('internal',1320);arrows(1);snap('bigTrk');
setup(13);snap('channels',1610);
turn(3,-1);snap('ports');arrows(1);snap('status',1500);
arrows(1);snap('locks',1420);arrows(1);turn(7,-11);snap('step',1410);
tap(15);kit();snap('kit',1450);
assert.ok(steps(8));
hold(7);snap('padGrid',1440);arrows(-1);hit(13);snap('stack',1440);
hold(7);tap(15);turn(6,-3);assert.equal(data()[0],4);
turn(7,-18);arrows(-1);tap(17);tones([1],109,true);turn(7);tones([3],64,true);
turn(7,4);tones([5,2],96,true);tap(17);tap(15);snap('samples',1480);
assert.ok(steps(5));tap(7);tap(10);hit(2);hit(14);snap('mix',1600);
hit(2);hit(14);tap(3);turn(4);const name="NIGHT RUN   ", base="UNTITLED    ";
for(let i=0;i<name.length;++i){
  if(i)turn(1);
  const delta=(name[i]===" "?64:name.charCodeAt(i))-(base[i]===" "?64:base.charCodeAt(i));
  if(delta)turn(2,delta);
}
turn(1,-11);snap('save',1400);assert.ok(labels().includes(name));
const before=project();tap(10);snap('saved',265);wait(2300);
save();tap(10);snap('replace');tap(12);boot(2);
user();snap('open');tap(10);snap('reloaded',320);
assert.deepEqual(project(),before);
boot();tap(7);turn(6,-3);hit(1);snap('slots',1460);tap(13);snap('sampleEdit');
hold(13);arrows(1);snap('sampleMore');
boot();tap(14);snap('effects');arrows(1);snap('shared');arrows(1);snap('delay');
arrows(1);snap('mapF');arrows(1);snap('mapK');arrows(2);snap('mapFx');
tap(12);hold(13);hit(2);snap('operator');tap(9);snap('envelope');arrows(1);snap('lfo');
boot();tap(7);source();turn(2,1);tap(15);tap(17);snap('role');
turn(2,-1);snap('fixed');tap(15);setup();wait(2350);tap(17);snap('wait');
boot();tap(7);hold(17);wait(2020);hit(1);snap('pass',400);wait(2300);tap(16);
hold(15);turn(1);snap('dup',1500);
tap(12);save();turn(3);snap('copy',1600);
tap(12);tap(10);arrows(-2);tap(10);arrows(2);hit(1);arrows(-2);turn(1);tap(10);
tap(16);wait(350);hit(1);snap('scenes',80);
boot();tap(0);for(let n=1;n<=11;++n){assert.equal(stats(7),n);snap('guide'+n);tap(3);}
for(const [file,ids] of Object.entries({
  ready:'home chord sound',
  'count-in':'count4 count1 recording',
  sequencer:'empty melody kit',
  layers:'melody kit samples',
  simple:'melody rhythm internal',
  titles:'bigRhythm bigSync bigTrk',
  advanced:'channels ports status',
  grid:'padGrid stack step',
  projects:'save replace open',
  memories:'mix saved reloaded',
  sampler:'slots sampleEdit sampleMore',
  recovery:'role fixed wait',
  strip:'velocity pads snare',
  effects:'effects shared delay',
  assignments:'mapF mapK mapFx',
  tone:'operator envelope lfo',
  guide1:'guide1 guide2 guide3',
  guide2:'guide4 guide5 guide6',
  guide3:'guide7 guide8 guide9',
  create:'pass dup copy',
  scenes:'scenes guide10 guide11'
})) png(file,ids.split(' ').map(k=>screens[k]));

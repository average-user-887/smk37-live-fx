// SPDX-License-Identifier: MIT
// Compare an ordinary Web build to a Web-only test build. In the latter,
// set refresh=1 in draw() before commit_list(). Both engines
// receive the same complete control history and the same number of blocks.
// Never use this reference change in a hardware image.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const input = process.argv.slice(2);
assert.equal(input.length,2,'provide the production and forced-repaint WASM');
const hashes=new Set();
function make(file){
  const payload = fs.readFileSync(file);
  hashes.add(createHash('sha256').update(payload).digest('hex'));
  const m = new WebAssembly.Module(payload);
  assert.deepEqual(WebAssembly.Module.imports(m),[]);
  const e=new WebAssembly.Instance(m,{}).exports;
  e._initialize();
  return e;
}
const pair=input.map(make);
assert.equal(hashes.size,2,'identical fixtures');
const wait=ms=>{
  for(let i=0;i<Math.ceil(ms*44.1/pair[0].sim_block_frames());++i)
    for(const v of pair)v.sim_render();
};
const reboot=(n=3)=>{for(const v of pair)v.sim_boot(n);wait(2700);};
const send=(kind,id,value,delay=54)=>{
  for(const v of pair)assert.equal(v.sim_smk37(kind,id,value),0);
  wait(delay);
};
const tap=n=>{send(0,n,1);send(0,n,0)};
const hold=n=>{send(0,n,1,700);send(0,n,0);};
const turn=(n,d=1)=>send(4,n-1,d,88);
const strike=(pad,id)=>{send(pad?3:1,id,65);send(pad?3:1,id,0);};
let frames=0;
function compare(note,delay=155){
  wait(delay);
  const [a,b]=pair.map(v=>new Uint16Array(v.memory.buffer,v.sim_pixels(),57600));
  let x0=240,x1=0,y0=240,y1=0,n=0;
  for(let i=0;i<a.length;++i)if(a[i]!==b[i]){
    x0=Math.min(i%240,x0);x1=Math.max(i%240,x1);
    y0=Math.min(i/240|0,y0);y1=Math.max(i/240|0,y1);++n;
  }
  for(const v of pair)assert.equal(v.sim_panel_stat(0),0);
  ++frames;
  assert.equal(n,0,'frame '+frames+' at '+note+' x '+x0+'..'+x1+' y '+y0+'..'+y1);
}
for (const track of [1,5,8]) {
  reboot();tap(15);if(track!==1)tap(7);if(track===5)turn(6,-3);
  assert.equal(new Uint8Array(pair[0].memory.buffer,pair[0].sim_state(),1)[0],track-1);
  tap(17);compare('T'+track+' count');wait(2280);
  strike(track!==1,track===1?10:1);strike(track!==1,track===1?15:2);tap(17);
  compare('T'+track+' play');turn(2,2);compare('length queued');
  for(const direction of [3,2])for(let n=0;n<7;++n){
    tap(direction);
    const label='T'+track+' dir '+direction+' arrow '+n;
    compare(label+' title');
    compare(label+' settled',1220);
  }
  hold(16);compare('rewound');
  hold(7);compare('grid');turn(3,1);
  for (let i=0;i<16;++i) {
    strike(true,i);compare('cell '+i);
  }
  tap(2);compare('step selection');strike(true,3);turn(1,-21);compare('velocity');
  tap(2);turn(2,1);compare('lock');turn(2,-1);compare('unlock');
  tap(15);for(let n=0;n<7;++n)tap(3);
  compare('rapid return'); compare('restored',1300);
  tap(10);compare('mix');strike(true,1);compare('mute');strike(true,10);compare('solo');
  tap(3);compare('open SAVE');turn(1,1);turn(2);compare('rename');
  tap(10);compare('save',3120);reboot(2);
  tap(10);tap(3);tap(10);compare('replace');turn(1);compare('cancel prompt');tap(2);
  tap(2);turn(1,1);compare('factory');turn(1,-1);compare('user');tap(10);compare('recall');
}
reboot();tap(0);
for(let i=0;i<11;++i){compare('guide '+i);tap(3);}
tap(0);compare('back to PATCH');
for(const [id,count,isHold] of [[14,7],[13,6,1],[9,3],[6,2,1],[11,2],[10,5]]){
  tap(12);if(isHold)hold(id);else tap(id);
  for(let n=0;n<count;++n){compare('button '+id+' page '+n);tap(3)}
}
tap(12);send(1,12,100);send(1,16,92);send(1,19,89);compare('chord');
for(const i of [19,12,16]){send(1,i,0);compare('release '+i)}
console.log('PASS',frames,'full 240 x 240 RGB565 frames against independent forced redraws');

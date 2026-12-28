// SPDX-License-Identifier: MIT
"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
require("../rc4-optics.js");
const dark=[37,45,56],blue=[44,60,205],orange=[217,101,63],green=[68,175,84];
const ref={dark:Array(16).fill(dark),threshold:Array(16).fill(28)};
const capture=(ms,f,step=40)=>Array.from({length:Math.floor(ms/step)+1},(_,n)=>
  [n*step,Array.from({length:16},(_,i)=>f(n*step,i))]);
function crest(lag,fault=false) {
  return capture(32768,(t,i)=>{
    const x=t-lag,slot=Math.floor(x/1024);
    if(slot<0||x%1024>410)return dark;
    if(fault&&slot===2&&i===0)return blue;
    if(i!==(slot>>1))return dark;
    return slot%2?blue:[42,52,132];
  });
}
test("single glow keeps optical lag separate from pad identity",()=>{
  for(const lag of [0,90,195,282]){
    const v=RC4Optics.glow(crest(lag),ref);
    assert.equal(v.matched,32);assert.equal(v.stronger,16);
    assert.equal(v.strikes[2].pad,2);
  }
  const bad=RC4Optics.glow(crest(80,true),ref);
  assert.equal(bad.matched,31);assert.deepEqual(bad.strikes[2].neighbors,[1]);
  const missing=RC4Optics.glow(capture(32768,()=>dark),ref);
  assert.equal(missing.matched,0);assert.equal(missing.stronger,0);
});
test("reject only leading full blue-row video carryover, never hide one neighbor",()=>{
  for(const row of [0,1]){
    const f=crest(30);
    for(const [t,points] of f)if(t<100)for(let i=row*8;i<row*8+8;i++)points[i]=blue;
    const clean=RC4Optics.glow(f,ref);
    assert.ok(clean.strikes[0].carried>=1);
    assert.equal(clean.matched,32);
    for(const [t,points] of f)if(t<245)for(let i=row*8;i<row*8+8;i++)points[i]=blue;
    assert.equal(RC4Optics.glow(f,ref).matched,31);
  }
  const neighbor=crest(20);
  neighbor.find(([t])=>t===80)[1][1]=blue;
  const bad=RC4Optics.glow(neighbor,ref);
  assert.equal(bad.matched,31);
  assert.equal(bad.strikes[0].carried,0);
  assert.deepEqual(bad.strikes[0].neighbors,[2]);
});
test("track recognition requires a stable, distinct upper-row winner",()=>{
  const bank=(t,i)=>i===4?blue:dark;
  assert.ok(RC4Optics.tracks(capture(2600,bank),ref,5).matched);
  assert.ok(!RC4Optics.tracks(capture(2600,bank),ref,6).matched);
  assert.ok(!RC4Optics.tracks(capture(2600,()=>blue),ref,1).matched);
  const flash=RC4Optics.tracks(capture(2600,(t,i)=>t<950&&i===15?orange:bank(t,i)),ref,5);
  assert.ok(!flash.matched);assert.deepEqual(flash.unstable,[16]);
});
test("row test distinguishes edge crossover, weak light and mismatched hue",()=>{
  const split=(t,i)=>((i>>3)===Math.floor(t/2400)%2)?blue:dark;
  const good=RC4Optics.rows(capture(38400,split),ref);
  assert.ok(good.adequate&&good.matched);assert.deepEqual(good.cycles,[8,8]);
  const faults=new Set([0,7,8]);
  const wrong=RC4Optics.rows(capture(38400,(t,i)=>faults.has(i)?split(t,i^8):split(t,i)),ref);
  assert.ok(wrong.adequate&&!wrong.matched);
  assert.deepEqual(wrong.crossed,[1,8,9]);
  const other=RC4Optics.rows(capture(38400,(t,i)=>i===5?green:split(t,i)),ref);
  assert.deepEqual(other.flagged,[6]);assert.deepEqual(other.crossed,[]);
  for(const flat of [dark,blue]) {
    const v=RC4Optics.rows(capture(38400,()=>flat),ref);
    assert.ok(!v.adequate&&!v.matched);
  }
});
test("stale, malformed, incomplete or gapped frames cannot yield a pass",()=>{
  const rows=capture(38400,()=>blue);
  for(const frames of [[],rows.slice(8),rows.slice(0,-6),rows.filter(([t])=>t<1000||t>1300),
      capture(38400,()=>[1,2,NaN]),capture(38400,()=>[7,8,256]),[rows[0],...rows]]) {
    assert.throws(()=>RC4Optics.rows(frames,ref),/continuous video/);
  }
});

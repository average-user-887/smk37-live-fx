// SPDX-License-Identifier: MIT
"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {create,reference,row,glow,bytes,IDLE,MAX,RELEASE_MS}=require("../pad-audition/engine.js");
const slots=Array.from({length:16},(_,i)=>i);
test("Each palette entry changes in a dark window even with dropped frames",()=>{
  for(const ms of [2400,4800,9600]){
    for(const lower of [false,true]){
      const seen=new Set();
      for(let j=1;j<=8;j++){
        const zero=j-(lower?.5:0);
        const before=row(zero-32/ms,lower,true),at=row(zero,lower,true);
        const after=row(zero+32/ms,lower,true);
        assert.notEqual(before.color,at.color);assert.equal(at.color,after.color);
        assert.equal(before.pwm,0);assert.equal(at.pwm,0);assert.equal(after.pwm,0);
        assert.equal(before.rgb|at.rgb|after.rgb,0);
        assert.equal(row(zero+.5,lower,true).pwm,255);
        seen.add(at.color);
      }
      assert.equal(seen.size,8);
    }
  }
});
test("All 256 logical levels are visited and split rows never black out together",()=>{
  const values=new Set(),rendered=new Set();
  for(let i=0;i<9600;i++){
    const a=row(i/9600,false,true),b=row(i/9600,true,true);
    values.add(a.pwm);
    rendered.add(Math.max(...a.linear));
    assert.ok(a.rgb||b.rgb);
    assert.notEqual(a.color,b.color);
    assert.deepEqual(row(i/9600,true,false),a);
    assert.ok(Math.max(...bytes(a.rgb),...bytes(b.rgb))<=IDLE);
  }
  assert.equal(values.size,256);
  assert.equal(rendered.size,256);
});
test("A full 8-bit breath stays smooth, and the steady option starts on the D1 palette",()=>{
  const sim=create();
  const f=sim.frame();
  assert.deepEqual(f.steady,f.d1);
  const levels=new Set();
  for(let n=0;n<4800;n+=2){
    const x=sim.frame();
    levels.add(Math.max(...x.optical.together[0]));
    assert.deepEqual(x.optical.split[0],x.optical.split[7]);
    sim.advance(2);
  }
  assert.equal(levels.size,256);
  sim.press(2,127);sim.advance(128);
  assert.notEqual(sim.frame().steady[2],sim.frame().d1[2]);
});
test("Velocity accents are monotonic, bounded, and stronger than an idle peak",()=>{
  for(let j=0;j<8;j++){
    const color=row(j+.25,false,true).color;
    let prev=0;
    for(let v=1;v<=127;v++){
      const peak=Math.max(...bytes(glow(color,v,0,false)));
      assert.ok(peak>=prev&&peak>IDLE&&peak<=MAX);prev=peak;
      let previous=peak;
      for(let t=0;t<310;t+=10){
        const level=Math.max(...bytes(glow(color,v,t,false)));
        assert.ok(level<=previous&&level>IDLE);
        assert.ok(Math.max(...bytes(glow(color,v,t,true)))<=MAX);
        previous=level;
      }
    }
  }
});
test("All 16 hits stay on their pad, lock color across zero and release into the moving row",()=>{
  for(const pad of slots){
    const a=create(),b=create();
    a.press(pad,108);
    let held;
    for(const ms of [0,48,240,530,700,2450,3120,4070]){
      a.advance(ms);b.advance(ms);
      const x=a.frame(),y=b.frame();
      for(const mode of ["split","together","steady"]){
        for(const i of slots)if(i!==pad)assert.equal(x[mode][i],y[mode][i]);
        assert.notEqual(x[mode][pad],y[mode][pad]);
      }
      if(ms===240)held=x.split[pad];
      if(ms>240)assert.equal(x.split[pad],held);
    }
    a.release(pad);assert.equal(a.frame().split[pad],held);
    a.advance(RELEASE_MS);b.advance(RELEASE_MS);assert.deepEqual(a.frame(),b.frame());
  }
});
test("KNOB BANK overrides all three views immediately and keeps control releases separate",()=>{
  const p=create(),q=create();p.press(10,55);q.press(10,55);
  p.setBank(true);let f=p.frame();
  assert.equal(f.split[0],0x183030);assert.equal(f.split[13],0x301008);
  assert.deepEqual(f.steady,f.d1);
  assert.deepEqual(f.split,f.together);assert.deepEqual(f.d1,f.split);
  p.press(5,70);p.press(13,80);f=p.frame();
  assert.equal(f.split[5],0x183030);assert.equal(f.split[13],0x081808);
  p.advance(89);q.advance(89);
  p.setBank(false);p.release(5);p.release(13);
  assert.deepEqual(p.frame().split,q.frame().split);
  p.stop();assert.ok(p.frame().held.every(v=>!v));
});
test("Idle freeze, speed change and quick retrigger preserve continuity",()=>{
  const a=create(),f=a.frame();
  a.setPeriod(2400);assert.deepEqual(a.frame().first,f.first);
  a.advance(4780,true);assert.deepEqual(a.frame().split,f.split);
  a.press(0,1);a.release(0);a.advance(14,true);
  assert.notDeepEqual(a.frame().split,f.split);
  a.press(0,127);a.press(1,88);a.release(0);a.advance(410,true);
  assert.equal(a.frame().split[0],f.split[0]);assert.notEqual(a.frame().split[1],f.split[1]);
  a.release(1);a.advance(500,true);assert.deepEqual(a.frame().split,f.split);
  for(const n of [0,10000,NaN])assert.throws(()=>a.setPeriod(n));
  assert.throws(()=>a.press(16,25));assert.throws(()=>a.press(1,0));
});
test("Bundled D1 LCD and palette match the verified simulation on all 16 pads",{
  skip:!process.env.LIVE_FX_D1_WASM&&"Set LIVE_FX_D1_WASM to the D1 WebAssembly build"
},()=>{
  const ref=reference(fs.readFileSync(process.env.LIVE_FX_D1_WASM));
  const baseline=create(),actual=create(ref);
  assert.equal(ref.lcd().length,240*240);
  function compare(){assert.deepEqual(actual.frame().d1,baseline.frame().d1);}
  function both(fn,...args){baseline[fn](...args);actual[fn](...args);}
  compare();both("setBank",true);compare();
  both("press",4,127);compare();both("release",4);
  both("press",14,64);compare();both("release",14);
  both("setBank",false);compare();
  for(const i of slots)for(const velocity of [1,32,64,96,127]){
    both("press",i,velocity);compare();
    both("advance",88);compare();
    both("advance",48);compare();
    both("advance",176);compare();
    both("release",i);both("advance",56);compare();
    both("advance",300);compare();
  }
});

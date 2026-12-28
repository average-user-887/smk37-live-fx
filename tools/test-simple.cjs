// SPDX-License-Identifier: MIT
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const mod = new WebAssembly.Module(fs.readFileSync(process.argv[2]));
assert.deepEqual(WebAssembly.Module.imports(mod), []);
const e = new WebAssembly.Instance(mod, {}).exports;
e._initialize();
const data = () => Uint8Array.from(new Uint8Array(e.memory.buffer,e.sim_state(),225));
const held = () => e.sim_smk37_instruments();
const keys = () => (held() & 7) + 1;
const pads = () => (held() >> 3 & 7) + 1;
const isPad = () => Boolean(held() & (1<<20));
const stepPads = () => Boolean(e.sim_smk37_state() & 2);
const steps = n => Buffer.from(data().slice(20+(n-1)*20,28+(n-1)*20)).readBigUInt64LE();
let on=[],off=[],wire=[];
const wait = (ms=45) => {
  for (let b=Math.ceil(44.1*ms/e.sim_block_frames()); b > 0; --b) {
    e.sim_render();
    for(let n;(n=e.sim_midi_output());){
      const [s,p,v]=new Uint8Array(e.memory.buffer,e.sim_file(),3);
      if(!(n>>8)&&(s&240)===144&&v)on.push(p);
      if(!(n>>8) && ((s&240)===128 || (s&240)===144))
        wire.push([(s&15)+1,p,(s&240)===144?v:0]);
      if(!(n>>8)&&((s&240)===128||((s&240)===144&&!v)))off.push(p);
    }
  }
};
const dispatch=(kind,id,v,ms)=>{assert.equal(e.sim_smk37(kind,id,v),0);wait(ms)};
const turn=(i,steps=1)=>dispatch(4,i-1,steps,70);
const press=i=>dispatch(0,i,1),release=i=>dispatch(0,i,0);
const tap=i=>{press(i);release(i)};
const bank = cb => { press(0); cb(); release(0); };
const key=(id,v=88)=>dispatch(1,id,v);
const pad=(n,v=98)=>dispatch(3,n-1,v);
const hit=n=>{pad(n);pad(n,0)};
const play=n=>{key(n);key(n,0)};
const reset=()=>{e.sim_boot(3);wait(2650)};

const ons = () => [data()[14],data()[4]];
const val = () => {
  wait(115);
  const a=new Uint8Array(e.memory.buffer,e.sim_knobs(),128);
  return Array.from({length:8},(_,i)=>String.fromCharCode(...a.slice(i*16,i*16+16)).split('\0')[0]);
};
const names=()=>val().filter((_,i)=>!(i&1));

const seqName=()=>{
  wait(105);
  const a=e.sim_lcd_targets(), n=e.sim_lcd_count();
  const b=Buffer.from(new Uint8Array(e.memory.buffer,a,n*64));
  const str=i=>b.subarray(i,i+16).toString('ascii').split('\0')[0];
  for(let off=0;off<b.length;off+=64)if(str(off+32)==='SEQ PAGE')return str(off+48);
  throw Error('Missing SEQ page '+data()[1]);
};
const pages=['1/3 PLAY','2/3 RHYTHM','3/3 SYNC','A1/4 MIDI TRK','A2/4 MIDI OUT','A3/4 STEP','A4/4 LOCKS'];
const selectAdvanced = (reverse=false) => {
  press(0);press(15);
  release(reverse ? 0 : 15);release(reverse ? 15 : 0);
};
const fields = [
  ["LEVEL","LENGTH","VOICE","BPM"], ["SWING","CLICK","COUNT IN","LENGTH"],
  ["CLOCK","BPM","LENGTH","CLK IN"], ["IN CH","OUT CH","SEQ","OUT PORT"],
  ["SEQ OUT","KEY OUT","",""], ["VELOCITY","GATE","PROB","CHORD"], ["TIE","LOCK","VALUE","NOTE"]
];
const cleanFields = () => names().map(v=>v.trim());
for(const reverse of [false,true]) {
  reset();
  tap(15);
  for(const [offset,width] of [[0,3],[3,4]]){
    if(offset) selectAdvanced(reverse);
    for(const dir of [1,-1]){
      for(let j=0;j<width;++j){
        const index=offset+(dir>0?j:width-1-j);
        assert.equal(seqName(),pages[index]);
        assert.deepEqual(cleanFields(),fields[index],pages[index]);
        assert.deepEqual(ons(),[0,0]);assert.equal(steps(1),0n);
        if(j+1<width)turn(5,dir);
      }
      turn(5,dir*22);
      assert.equal(seqName(),pages[offset+(dir>0?width-1:0)],"overshoot stays in group");
    }
  }
  tap(15);assert.equal(seqName(),pages[0]);
  assert.deepEqual([keys(),pads(),isPad(),stepPads()],[1,8,false,false]);
}
console.log("PASS SEQ 3 + advanced 4, every title and K1-K4, encoder limits and both modifier release orders");
reset();tap(15);tap(7);
selectAdvanced();
turn(5,2);assert.equal(seqName(),pages[5]);
bank(()=>tap(7));assert.ok(stepPads());
hit(7);assert.equal(data()[2],6);assert.equal(steps(8),0n,"select only on STEP");
turn(5);hit(11);assert.equal(data()[2],10);assert.equal(steps(8),0n,"select only on LOCKS");
tap(15);assert.equal(seqName(),pages[0]);turn(5);hit(6);assert.equal(steps(8),32n);
turn(5);assert.equal(seqName(),pages[2]);hit(8);assert.equal(steps(8),160n);
bank(()=>tap(7));assert.ok(!stepPads());
console.log("PASS advanced GRID selects steps without toggling, ordinary RHYTHM and SYNC still toggle");
const pitches=[36,38,37,41,47,48,42,46];
function drain(){
  wait(150);
  assert.deepEqual(on,pitches);assert.deepEqual(off,pitches);
  on=[];off=[];
}
reset();tap(15);tap(7);turn(6,-3);
assert.deepEqual([data()[0],keys(),pads(),isPad(),data()[8+4*20]],[4,1,5,true,5]);
assert.equal(names()[2],"SLOT");
tap(13);assert.deepEqual(names(),["Level","Tune","Length","Choke"]);
press(13);wait(800);release(13);turn(5);
assert.deepEqual(cleanFields(),["Variation","Vel LPF","",""]);
tap(15);assert.equal(seqName(),pages[0]);
e.sim_midi_capture(1);
for(let i=1;i<=16;i++)hit(i);
drain();assert.equal(steps(5),0n);
tap(17);for(let i=1;i<=8;i++)hit(i);tap(17);
drain();assert.equal(steps(5),255n);assert.equal(steps(8),0n);
tap(16);wait(1800);tap(16);drain();
tap(7);turn(6,4);for(let i=0;i<37;i++)play(i);drain();
assert.equal(steps(5),255n);
console.log("PASS eight T5 sample triggers from 16 pads, 37 keys and STEP playback, plus both PARA views");

// Count two passes through the simulated Pro panel. The kit and sampler
// share pads and a downbeat. Both play note 36 on separate MIDI channels.
const SEQ=15, PLAY=16, REC=17, REPEAT=7;
const until=(ok,ms)=>{
  for(let n=Math.ceil(44.1*ms/e.sim_block_frames());n>0&&!ok();--n) wait(1);
  assert.ok(ok(),"timeout waiting for the transport");
};
const strikeTogether=(ids,velocity)=>{
  for(const v of [velocity,0]){
    for(const n of ids)assert.equal(e.sim_smk37(3,n-1,v),0);
    wait(38);
  }
};
const take=(part,downbeat,at,secondHit)=>{
  assert.equal(pads(),part);assert.ok(isPad()&&!stepPads());
  assert.equal(data()[216+part],16,"requested length");
  press(PLAY);tap(REC);release(PLAY);
  assert.deepEqual(ons(),[1,1]);
  assert.ok(e.sim_count_in()>8);
  hit(3);assert.equal(steps(part),0n,"ignore input during count");
  until(()=>!e.sim_count_in(),2300);
  const position=()=>data()[15+20*(part-1)]+1;
  assert.equal(position(),1);
  assert.equal(data()[208+part],16,"active length after count-in");
  strikeTogether(downbeat,82);
  until(()=>position()===at,1500);
  strikeTogether(secondHit,93);
  tap(REC);
  assert.deepEqual(ons(),[1,0]);
  assert.equal(steps(part),1n|(1n<<BigInt(at-1)));
};
reset();e.sim_midi_capture(1);
tap(SEQ);tap(REPEAT);turn(2,-3);assert.equal(names()[2],"DRUM");
take(8,[1],5,[2,11]);
turn(6,-3);turn(2,-3);assert.equal(names()[2],"SLOT");
assert.deepEqual([data()[208+5],data()[216+5]],[64,16],"T5 length queued during T8 playback");
take(5,[1,4],9,[2]);
const masks=()=>Array.from({length:8},(_,i)=>steps(i+1));
const expected=[0n,0n,0n,0n,0x101n,0n,0n,0x11n]; // T5 steps 1+9, T8 steps 1+5.
assert.deepEqual(masks(),expected);
turn(5,2);assert.equal(seqName(),pages[2]);
selectAdvanced();turn(5,3);assert.equal(seqName(),pages[6]);
tap(SEQ);assert.equal(seqName(),pages[0]);
assert.deepEqual(ons(),[1,0]);assert.deepEqual(masks(),expected);
tap(PLAY);
press(2);tap(PLAY);release(2); // Rewind with left arrow + PLAY.
assert.deepEqual(ons(),[0,0]);
wire=[];
tap(PLAY);wait(1650);tap(PLAY);wait(250); // After step 9 and before wrap at 2 s.
const notes=[[5,36,82],[5,41,82],[10,36,82],[10,38,93],[10,42,93],[5,38,93]];
assert.deepEqual(wire.filter(row=>row[2]),notes,"preserve slots, kit layers and dynamics");
assert.deepEqual(wire.filter(row=>!row[2]).sort(),notes.map(([ch,n])=>[ch,n,0]).sort());
assert.deepEqual(ons(),[0,0]);assert.deepEqual(masks(),expected);
console.log("PASS counted T8 then T5 over a running loop, deferred length, menu return and six paired notes");

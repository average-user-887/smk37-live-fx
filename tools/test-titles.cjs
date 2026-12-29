// SPDX-License-Identifier: MIT
'use strict';
const {assert,panel}=require('./panel-rig.cjs');
const {e,data,turn,press,release,tap,wait,hold,key,pad,hit,play,steps,step,arrows,boot,status,labels,has,stats,box,guide,patch}=panel();
const ranks=[0,2,4,5,6,3,1];
const titles=['PLAY','RHYTHM','SYNC','MIDI TRK','MIDI OUT','LOCKS','STEP'];
const lcd=()=>new Uint16Array(e.memory.buffer,e.sim_pixels(),57600).slice();
function check(rank) {
  const title=titles[rank];
  assert.equal(stats(6),ranks[rank]+1);assert.equal(stats(3),ranks[rank]);
  has(title,'< '+(rank+1)+'/7 >');
  const big=lcd();
  wait(955);assert.equal(stats(6),ranks[rank]+1);
  wait(300);assert.equal(stats(6),0);has('SEQ  '+title);
  const settled=lcd();
  assert.deepEqual(settled.slice(0,20*240),big.slice(0,20*240));
  assert.deepEqual(settled.slice(50*240),big.slice(50*240));
  let marks=0;
  for(let y=0;y<7;y++)for(let x=0;x<title.length*6;x++){
    const ink=settled[(28+y*2)*240+67+x*2];
    assert.ok(ink===0xff9a||ink===0x0841);
    if(ink===0xff9a)marks++;
    for(let i=0;i<2;++i)for(let j=0;j<2;++j)
      assert.equal(settled[(28+y*2+j)*240+67+x*2+i],ink);
    for(let i=0;i<3;++i)for(let j=0;j<3;++j)
      assert.equal(big[(24+y*3+j)*240+7+x*3+i],ink===0xff9a?0xfd64:0x0841,title);
  }
  assert.ok(marks>28);
}
tap(15);const revision=e.sim_flash_revision();
for(const direction of [1,-1])for(let n=1;n<=7;n++){
  arrows(direction);check((7+direction*n)%7);
}
assert.equal(e.sim_flash_revision(),revision);
tap(3,5);assert.equal(stats(6),4);turn(1);assert.equal(stats(6),0);
tap(2);tap(14);assert.equal(stats(6),0);has('FX  LIVE');
tap(15);tap(2);tap(17);status(0,1);play(12);tap(17);status(0,0);
tap(15);tap(16);tap(3);assert.equal(stats(6),3);tap(17);status(1,1);
arrows(3);status(1,1);play(13);tap(17);status(1,0);tap(16);
assert.ok(steps(1)>1n);
console.log('PASS all seven 3x titles via both arrows, 2x steady titles, timeout, transport and recording');
boot();tap(15);turn(2,3);step();tap(17);play(12);turn(7,4);play(13);tap(17);
tap(15);wait(1500);has('C4','C#4');
const masks=[0o75557,0o26227,0o71747,0o71717,0o55711,0o74717,0o74757,0o71111,0o75757,0o75717];
for(let band=0;band<4;band++){
  if(band)tap(5);
  for(let i=0;i<16;++i){
    const x=6+29*(i%8),y=i<8?80:120, n=band*16+i+1;
    const bg=box(x+1,y+1,1,1)[0];
    for(const [j,c] of [...String(n)].entries()){
      const ink=box(x+3+4*j,y+3,3,5).reduce((a,v)=>2*a+Number(v!==bg),0);
      assert.equal(ink,masks[+c],'corner digit in step '+n);
    }
    const marks=new Set(box(x+1,y+11,23,20));
    if(n===1 || n===6){
      assert.ok(marks.size>=2);
      assert.notEqual(box(x+3,y+29,1,1)[0],bg);
    }else assert.deepEqual([...marks],[bg],'empty center of step '+n);
  }
}
console.log('PASS 64 tiny corner addresses, empty centers, natural and sharp pitches, velocity strips');
boot();tap(0);assert.equal(e.sim_live_guide_pages(),11);
const guides=['PLAY','REC','PADS','FX','SAVE','MIDI','GRID','TONE','MIX','CREATE','SCENES'];
for(let i=0;i<11;++i){
  has('HELP  '+guides[i],'< '+(i+1)+'/11 >');
  assert.equal(guide(),i+1);turn(5,127);assert.equal(guide(),i+1);tap(3);
}
assert.equal(guide(),1);tap(2);assert.equal(guide(),11);tap(0);
assert.ok(patch());hold(0);assert.equal(guide(),0);
console.log('PASS arrow-only HELP wrap and return, KNOB BANK hold leaves help closed');

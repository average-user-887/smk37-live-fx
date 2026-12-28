// SPDX-License-Identifier: MIT
// Drive the compiled keyboard through ordinary panel events. Input is local
// to this WebAssembly instance. No firmware communication or host persistence.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const mod = new WebAssembly.Module(fs.readFileSync(process.argv[2]));
assert.deepEqual(WebAssembly.Module.imports(mod), []);
const e = new WebAssembly.Instance(mod, {}).exports;
e._initialize();
const data = () => Buffer.from(new Uint8Array(e.memory.buffer, e.sim_state(), 225));
function wait(ms = 46) {
  const count = Math.ceil(44.1 * ms / e.sim_block_frames());
  for (let b = count; b > 0; --b) e.sim_render();
}
const boot = (mode = 3) => { e.sim_boot(mode); wait(2680); };
function event(kind, key, value, ms) {
  assert.equal(e.sim_smk37(kind, key, value), 0);
  wait(ms);
}
const button = (n, v) => event(0, n, v);
const tap = n => { button(n, 1); button(n, 0); };
const bank = n => { button(0, 1); tap(n); button(0, 0); };
const turn = (n, ticks) => event(4, n - 1, ticks, 78);

const lcd = () => new Uint16Array(e.memory.buffer,e.sim_pixels(),57600).slice();
const area = (frame, from, to) => frame.slice(240 * from, 240 * to);
const same = (left,right,why) => {
  const pos = left.findIndex((v,i)=>v!==right[i]);
  assert.equal(pos,-1,why+' at '+(pos%240)+','+Math.floor(pos/240));
};
const name = () => {
  const d=Buffer.from(new Uint8Array(e.memory.buffer,e.sim_lcd_targets(),e.sim_lcd_count()*64));
  const read=(i)=>d.subarray(i,i+16).toString('ascii').split('\0')[0];
  for(let i=0;i<d.length;i+=64) if(read(i+32)==='SEQ PAGE') {
    assert.deepEqual([0,4,8,12].map(j=>d.readInt32LE(i+j)),[6,178,228,17]);
    return read(i+48);
  }
  assert.fail('missing SEQ title hit area');
};
const main=['1/3 PLAY','2/3 RHYTHM','3/3 SYNC'];
const advanced=['A1/4 MIDI TRK','A2/4 MIDI OUT','A3/4 STEP','A4/4 LOCKS'];
const seq=15;
const fillA=0x07ff,fillB=0xfd20;
function title(text) {
  assert.equal(name(),text);
  const a=lcd(), color=text.startsWith('A')?fillB:fillA;
  const w=text.length*6, start=120-9*text.length;
  assert.ok(start>=0&&6+w*2<167);
  const at=(x,y)=>a[y*240+x];
  let marks=0;
  for(let y=0;y<7;++y)for(let x=0;x<w;++x) {
    const ink=at(6+x*2,179+y*2);
    assert.ok(ink===0||ink===color);
    if(ink)++marks;
    for(let i=0;i<2;++i)for(let j=0;j<2;++j)
      assert.equal(at(6+x*2+i,179+y*2+j),ink,'persistent type');
    for(let i=0;i<3;++i)for(let j=0;j<3;++j)
      assert.equal(at(start+x*3+i,44+y*3+j),ink?0:color,'inverted title '+text);
  }
  assert.ok(marks>40);
  for(const x of [0,239])for(let y=43;y<66;++y)assert.equal(at(x,y),color);
}
for (const list of [main,advanced]) {
  boot(); tap(seq); if(list===advanced)bank(seq); wait(200);
  assert.equal(name(),list[0]);
  const base=lcd(), rev=e.sim_flash_revision();
  for(let p=1;p<list.length*2-1;++p) {
    const index=p<list.length?p:2*list.length-2-p;
    turn(5,p<list.length?1:-1);wait(90); title(list[index]); const active=lcd();
    same(area(base,0,43),area(active,0,43),'transport or track changed');
    same(area(base,66,178),area(active,66,178),'steps changed');
    wait(920);title(list[index]);
    wait(310);
    const settled=lcd();
    same(area(settled,43,66),area(base,43,66),'restore bar range');
    same(area(active,178,240),area(settled,178,240),'footer moves on expiry');
    if(!index)same(settled,base,'round trip');
  }
  turn(5,-9);wait(160);same(lcd(),base,'clamped turn should not flash');
  turn(5,1);wait(900);turn(5,1);wait(530);title(list[2]);
  turn(5,-1);turn(5,-1);title(list[0]);
  tap(15); wait(180);assert.equal(name(),main[0]);
  const returned=lcd();wait(1600); same(lcd(),returned,'page banner leaked');
  assert.equal(e.sim_flash_revision(),rev);
}
console.log('PASS all seven persistent titles, 3x cue glyphs, strip boundaries, clamping, rapid changes and timeout');
boot();tap(seq);turn(5,1);turn(2,1);wait(220);
assert.notEqual(lcd()[43*240],fillA,'parameter change leaves banner visible');
turn(5,1);tap(14);wait(190);const fx=lcd(); wait(1400);same(lcd(),fx,'SEQ cue leaked into FX');
boot();tap(seq);tap(17);event(1,12,63);event(1,12,0);
const before=area(lcd(),72,178);
turn(5,1);wait(190);title(main[1]);same(area(lcd(),72,178),before,'recorded grid changed');
assert.equal(data()[4],1);
event(1,14,54);event(1,14,0);assert.equal(data()[20],3);
tap(17);tap(16);tap(17);assert.equal(name(),main[0],'overdub opens PLAY');
turn(5,1);wait(170);title(main[1]);assert.equal(data()[4],1);
const step=data()[15];wait(1350);assert.notEqual(data()[15],step);
assert.deepEqual([data()[14],data()[4]],[1,1]);
tap(17);tap(16);
console.log('PASS control dismissal, FX departure, step entry, running transport and live overdub during the cue');

boot();bank(2);
const guide=()=> (e.sim_live_panel()&3)|((e.sim_live_panel()>>>24)&4);
assert.equal(e.sim_live_guide_pages(),5);
const first=lcd();let target=1;
for(const step of [1,1,1,1,1,-1,-5,2,-3,4,7,-8,2]) {
  turn(5,step); target=1+(((target-1+step)%5)+5)%5;
  assert.equal(guide(),target);assert.equal(data()[1],0);
}
for(let i=0;i<5&&guide()!==1;i++)tap(3);
assert.equal(guide(),1);
same(lcd(),first,'guide wrap');
tap(2);assert.equal(guide(),0);
console.log('PASS five guide pages, signed K5 travel, wrap and return to PATCH');

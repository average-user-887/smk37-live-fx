// SPDX-License-Identifier: MIT
// Output selection, consent, and physical control parity. No hardware.
'use strict';
const {assert,panel}=require('./panel-rig.cjs');
const {e,events,data,turn,press,release,tap,wait,hold,key,pad,hit,play,steps,boot,
  status,labels,has,stats,box,guide,patch,setup,user,save,project,arrive,knobs,source,step}=panel(true);
const ports=[1,2,0];
const names=['USB','BLE','DIN'];
tap(15);tap(3,3);
for (let mask=0;mask<8;++mask) {
  for (const [i,id] of ports.entries()) {
    const before=e.sim_midi_setting(0,2);
    const enabled=!!(mask & (1<<id));
    turn(2+i,enabled?20:-20);
    const want=enabled?before|(1<<id):before&~(1<<id);
    for(let t=0;t<8;++t)assert.equal(e.sim_midi_setting(t,2),want);
    has(names[i]+' OUT '+(enabled?'ON':'OFF')+'    ALL TRACKS');
    assert.equal(knobs()[3+2*i],enabled?'ON':'OFF');
    assert.equal(e.sim_midi_setting(0,0),1);
  }
  tap(3);
  const title=labels();
  for(const [i,id] of ports.entries()){
    const output=title.indexOf(names[i]);
    assert.ok(output>=0);
    assert.equal(title[output+1],(mask & (1<<id))?'READY':'MUTE');
  }
  events.length=0;play(12);
  for(let id=0;id<3;++id) {
    const stream=events.filter(([route,s])=>route===id && (s&224)===128);
    assert.deepEqual(stream,mask&(1<<id)?[[id,144,60,88],[id,128,60,0]]:[]);
  }
  tap(2);
}
turn(1,-1);assert.equal(e.sim_midi_setting(0,0),0);
assert.equal(e.sim_midi_setting(1,0),1);
assert.equal(e.sim_midi_setting(0,2),7);
turn(1,1);tap(16);turn(2,-1);has('STOP BEFORE MIDI SETUP');
assert.equal(e.sim_midi_setting(0,2),7);
console.log('PASS all eight USB, BLE and DIN combinations with actual simulator note output, per-track modes and playing lockout');

boot();turn(1);save();tap(10);wait(800);
const saved=project();
step();tap(17);play(12);tap(17);assert.notDeepEqual(project(),saved);
for(const cancel of [()=>hit(1),()=>play(12),()=>turn(2,1),()=>{tap(2);tap(3)},()=>{tap(0);tap(0)}]){
  tap(12);save();tap(10);has('REPLACE SLOT?');
  cancel();assert.ok(!labels().includes('REPLACE SLOT?'));
  const check=project();tap(10);has('REPLACE SLOT?');
  assert.deepEqual(project(),check);
}
tap(12);user();tap(10);assert.ok(e.sim_live_library()&1024);
hit(9);assert.equal(e.sim_live_library()&1024,0);tap(10);tap(10);wait(500);
assert.deepEqual(project(),saved);
console.log('PASS fresh confirmation required after intervening pad, note, encoder, arrow and guide actions');

boot();
const drag=(index,n,context=e.sim_lcd_context(),action=0,owner=0)=>{
  const reply=e.sim_lcd(context,action,index,owner,n);wait(110);return reply;
};
const start=e.sim_lcd_context();
assert.equal(drag(1,1),0);assert.equal(data()[9],33);
tap(3);const unchanged=project();assert.equal(drag(1,1,start),0);
assert.deepEqual(project(),unchanged);
assert.equal(drag(8,1),-1);assert.equal(drag(1,0),-1);
const old=+knobs()[1];assert.equal(drag(0,1),0);assert.equal(+knobs()[1],old+1);
tap(15);assert.equal(drag(1,1),0);assert.equal(data()[209],32);
tap(3,4);assert.equal(drag(3,-1),-1);
tap(10);const context=e.sim_lcd_context();const mix=+knobs()[1];
assert.equal(drag(0,-1,context,2),0);assert.equal(+knobs()[1],mix-1);
tap(0);assert.equal(drag(0,1),-1);
console.log('PASS LCD hit testing, actual K1-K4 dispatch, disabled controls and stale messages');

// SPDX-License-Identifier: MIT
'use strict';
const {assert,panel}=require('./panel-rig.cjs');
const {e,events,data,turn,press,release,tap,wait,key,pad,hit,play,steps,boot,status,labels,has,stats,box,guide,patch,setup,user,save,project,arrive}=panel(true);
const port=(mask,busy=0)=>{e.sim_midi_ports(mask,busy);wait(140)};
const edit=(param,delta,expected)=>{
  e.sim_midi_edit(0,param,delta);wait(140);assert.equal(e.sim_midi_setting(0,param),expected);
};
const links=(usb,ble)=>{
  const words=labels();
  for(const [name,state,x] of [['USB',usb,7],['BLE',ble,85]]){
    assert.equal(words[words.indexOf(name)+1],state,name+' route indication');
    const ink=new Set(box(x+24,144,30,7));
    assert.deepEqual(ink,new Set([0x0841,state==='READY'?0xfd64:0xb596]));
  }
};
const screen=()=>box(0,0,240,240);
links('READY','READY');
const ready=screen();
port(5);links('WAIT','READY');port(3);links('READY','ADV');
port(1);links('WAIT','ADV');port(7);links('READY','READY');
assert.deepEqual(screen(),ready);
assert.deepEqual(events.filter(([p,s])=>p===0||(s&224)===128),[]);
edit(4,-1,0);links('MUTE','MUTE');port(1);links('MUTE','MUTE');
port(7);edit(4,1,1);edit(2,-4,3);links('READY','MUTE');edit(2,4,7);
const channel=()=>box(55,120,12,7);const ch1=channel();
setup(2);assert.notDeepEqual(channel(),ch1);setup(0);assert.deepEqual(channel(),ch1);
for(const bit of [2,4]){
  port(7,bit);key(12,99);links(bit===2?'BUSY':'READY',bit===4?'BUSY':'READY');
  key(12,0);port(7);links('READY','READY');
}
console.log('PASS USB, BLE, clock routing, transient busy, idle LCD repaint and channel text');
boot();
key(12);key(16);key(19);has('C MAJ','C4 E4 G4');
tap(0);has('HELP  PLAY');tap(3,5);has('HELP  MIDI','SYNC KEY','PRE 1');
tap(0);has('C MAJ','C4 E4 G4');
tap(13);has('PARA','C MAJ','C4 E4 G4');
key(12,0);key(16,0);key(19,0);has('PLAY A NOTE OR CHORD');
hit(16);has('PAD    MIDI      VEL','16','044','098');
tap(11);has('BLUETOOTH','BONDS','KEEP');tap(3);has('BT  HOST','SCAN');
tap(2);has('BLUETOOTH','KEEP');tap(12);
const old=e.sim_flash_revision();
tap(14);has('FX  LIVE','CUTOFF','DRIVE');
const fxNames=['FX  LIVE','FX  SHARED','FX  DELAY'];
for(let i=0;i<3;i++){
  if(i)tap(3);has(fxNames[i]);
  key(12);key(16);key(19);turn(8,1);has('VOL 0'+(17+i));
  key(12,0);key(16,0);key(19,0);hit(i+1);has(fxNames[i]);
}
tap(12);has('PAD    MIDI      VEL','03','041','098');
assert.equal(e.sim_flash_revision(),old);
console.log('PASS help, chord return, pad and velocity, PARA, BT, master and notes across three FX pages');
boot();tap(17);arrive();play(12);tap(17);tap(16);
tap(7);tap(15);turn(2,1);tap(2);tap(17);tap(5);hit(1);tap(17);
const snapshot=project();save();tap(10);tap(12);user();
has('OPEN','120','BPM','PREVIEW');
const pattern=(t,j)=>box(7+16*(t-1),105+9*j,12,6);
assert.ok(pattern(1,0).every(v=>v===0xfd64));assert.ok(pattern(8,0).every(v=>v===0x39c8));
assert.ok(pattern(8,1).every(v=>v===0xfd64));assert.ok(pattern(1,1).every(v=>v===0x0841));
turn(4,1);has('EMPTY','NO PREVIEW');turn(4,-1);has('120','BPM');
assert.deepEqual(project(),snapshot);status(0,0);
tap(3);has('MIX','FM','808');
const volume=box(6,75,16,48),silence=box(24,75,7,48);
key(12);assert.notDeepEqual(box(24,75,7,48),silence);
assert.deepEqual(box(6,75,16,48),volume);key(12,0);
turn(1,-80);assert.notDeepEqual(box(6,75,16,48),volume);
tap(1);has('T5','T6','T7','T8');
console.log('PASS tempo and bar preview, blank slot, unchanged project, separate level and fader on MIX');

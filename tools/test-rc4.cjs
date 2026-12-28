// SPDX-License-Identifier: MIT
// Full USB check against the actual RC4 WASM dispatcher. The only modeled
// responses are the board SDK's read-only identity and capability queries.
"use strict";
const fs=require("node:fs"), assert=require("node:assert/strict");
require("../pc/rc4-link.js");
const binary=new WebAssembly.Module(fs.readFileSync(process.argv[2]));
assert.equal(WebAssembly.Module.imports(binary).length,0);
const e=new WebAssembly.Instance(binary,{}).exports;
e._initialize();
const data=new Uint8Array(e.memory.buffer,e.sim_file(),256);
const build="12".repeat(32);
let events=[], requests=[], source=1, stale=null;
function tick(ms) {
  for(let i=Math.ceil(44.1*ms/e.sim_block_frames());i>0;i--) {
    e.sim_render();
    // Ignore the continuous single-byte timing clock, including outside bench mode.
    for(let n;(n=e.sim_midi_output());)if((n&255)!==1 || data[0]!==248)events.push([n>>>8,...data.slice(0,n&255)]);
  }
}
function rgb(){return Array.from({length:16},(_,i)=>e.sim_live_pad_rgb(i));}
function lastGlyph(){
  const p=new Uint16Array(e.memory.buffer,e.sim_pixels(),57600);
  let ink=0;
  for(let y=8;y<22;y++)for(let x=164;x<176;x++)ink+=!!p[240*y+x];
  return ink;
}
function feed(frame) {
  data.set(frame); e.sim_midi_from(source,frame.length); tick(55);
  const responses=events.splice(0);
  assert.ok(responses.every(p=>p[0]===source && p[1]===240 && p[6]===126));
  return responses.map(p=>Uint8Array.from(p.slice(1)));
}
function vendor(cmd,payload){
  const out=[240];let acc=0,n=0;
  for(const x of [0,89,cmd,payload.length,0,0,...payload,255-(payload.reduce((a,b)=>a+b,0)&255)]){
    acc|=x<<n;n+=8;
    while(n>=7){out.push(acc&127);acc>>>=7;n-=7;}
  }
  if(n)out.push(acc);
  out.push(247);return Uint8Array.from(out);
}
const ports=new EventTarget();
function respond(b){const ev=new Event("midimessage");ev.data=b;ports.dispatchEvent(ev);}
const base={name:"USB-Midi",state:"connected",open:async()=>{},close:async()=>{}};
const input=Object.assign(ports,base);
const id=[...Buffer.from("SMK-37 Pro_8000001".padEnd(27,"\0"))];
const cap=[70,77,67,49,1,8,0,1,0,2,0,0,16,0,...Buffer.from(build,"hex"),0];
const output={...base,send(b){
  requests.push(b);
  if(b[1]===125){
    if(stale)respond(stale);
    const replies=feed(b);
    assert.equal(replies.length,1);
    stale=replies[0];respond(stale);
  } else if (Buffer.compare(b,vendor(17,[]))===0)respond(vendor(17,id));
  else {assert.deepEqual(b,vendor(49,[]));respond(vendor(49,cap));}
}};
const access=Object.assign(new EventTarget(),{inputs:new Map([[1,input]]),outputs:new Map([[1,output]])});
const button=(id,v)=>{assert.equal(e.sim_smk37(0,id,v),0);tick(70);};
const tap=id=>{button(id,1);button(id,0);};
async function run(){
  e.sim_boot(3);e.sim_midi_capture(1);tick(2850);events=[];
  const storage=e.sim_flash_revision(), fx=e.sim_live_effects(), mode=e.sim_live_pad_mode();
  await assert.rejects(RC4Link.connect(access,"00".repeat(32)),/exact RC4/);
  cap[5]=9;await assert.rejects(RC4Link.connect(access,build),/exact RC4/);cap[5]=8;
  cap[6]=1;await assert.rejects(RC4Link.connect(access,build),/exact RC4/);cap[6]=0;
  id[0]=69;await assert.rejects(RC4Link.connect(access,build),/running SMK/);id[0]=83;
  access.inputs.set(2,{...base});
  await assert.rejects(RC4Link.connect(access,build),/unique MIDI/);
  access.inputs.delete(2);
  output.manufacturer="Other";input.manufacturer="Test";
  await assert.rejects(RC4Link.connect(access,build),/do not match/);
  delete input.manufacturer;delete output.manufacturer;
  assert.equal(requests.filter(b=>b[1]===125).length,0);
  console.log("PASS wrong build, Elite, busy, wrong identity and ambiguous USB fail before LED commands");
  const link=await RC4Link.connect(access,build);
  await assert.rejects(link.stage("glow"));
  await assert.rejects(link.stage("firmware"));
  assert.deepEqual(await link.stage("chase"),{track:1,preset:0});
  assert.deepEqual(rgb(),Array(16).fill(0x070707));tick(150);assert.ok(lastGlyph());
  const first=requests.at(-1);
  tick(1024);assert.deepEqual(rgb(),Array(16).fill(0x0f0000));
  const cached=feed(first);assert.deepEqual(cached,[stale]);assert.equal(rgb()[0],0x0f0000);
  await link.stage("parity");tick(155);assert.equal(lastGlyph(),0);
  for(let k=0;k<8;++k){
    assert.deepEqual(rgb(),Array.from({length:16},(_,i)=>(i>>3)===((k>>1)&1)?14+(k&1):0));
    tick(2048);
  }
  const parity=requests.at(-1);
  assert(!events.length);
  console.log("PASS USB D1, cached retry, 8 parity windows, LCD repaint clears the terminal S");
  await link.stage("glow");
  for(let i=0;i<32;i++){
    const frame=rgb();
    assert.ok(frame[i>>1]>0);
    assert.equal(frame.filter(Boolean).length,1);
    tick(600);assert.ok(rgb().every(x=>!x));tick(424);
  }
  assert.ok(rgb().every(x=>!x));
  await link.stage("tracks");const tracks=rgb();
  assert.equal(tracks[0],0x183030);assert.equal(tracks[8],0x081808);
  await link.stage("rows");
  for(let i=0;i<385;i++){
    const frame=rgb();
    assert.equal(new Set(frame.slice(0,8)).size,1);assert.equal(new Set(frame.slice(8)).size,1);
    assert.notEqual(frame[0],frame[8]); tick(100);
  }
  await link.stage("exit");
  assert.equal(e.sim_live_effects(),fx);
  assert.equal(e.sim_live_pad_mode(),mode);
  button(0,1);assert.deepEqual(rgb(),tracks);button(0,0);
  assert.equal(e.sim_flash_revision(),storage);
  assert.deepEqual(events,[]);
  console.log("PASS 32 silent probes, KNOB BANK output, 38.4 s split cycle, exit, storage and MIDI unchanged");
  for(source of [0,2])assert.deepEqual(feed(first),[]);
  source=1;
  const corrupt=Uint8Array.from(first);corrupt[9]^=1;assert.deepEqual(feed(corrupt),[]);
  assert.notDeepEqual(rgb(),Array(16).fill(0x070707));
  assert.equal(feed(parity)[0][8] & 127,65);
  await link.stage("chase");
  assert.deepEqual(await link.close(),{track:1,preset:0});
  assert.throws(()=>link.connected(),/connection changed/);
  assert.notDeepEqual(rgb(),Array(16).fill(0x070707));
  const fresh=await RC4Link.connect(access,build);
  const count=requests.length;
  const event=new Event("statechange");event.port=input;
  input.state="disconnected";access.dispatchEvent(event);
  input.state="connected";access.dispatchEvent(event);
  await assert.rejects(fresh.stage("chase"),/USB connection changed/);
  await assert.rejects(fresh.close(),/USB connection changed/);
  assert.equal(requests.length,count);
  console.log("PASS quick USB re-enumeration cannot resume LED commands on a recycled port");
  button(0,1);tap(2);button(0,0);tap(3);
  assert.equal(rgb()[0],14);
  e.sim_smk37(4,0,-1);tick(4300);assert.equal(rgb()[8],15);
  tap(1);assert.equal(rgb()[0],0x070707);tap(2);
  assert.equal(e.sim_flash_revision(),storage);
  assert.deepEqual(events,[]);
  console.log("PASS non-USB and corrupt packets discarded, no orphan stage, automatic cleanup, manual D1 fallback");
}
run().catch(e=>{console.error(e);process.exitCode=1;});

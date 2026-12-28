// SPDX-License-Identifier: MIT
// Test two consecutive starts after copying only virtual user storage.
// The first module must be RC6C. Additional modules supply earlier storage layouts.
'use strict';
const fs = require('node:fs');
const eq = require('node:assert/strict');
const { createHash } = require('node:crypto');
const modules = process.argv.slice(2);
if (!modules.length) throw Error('Usage: node packaging/test-startup.cjs rc6.wasm [older.wasm ...]');
eq.equal(createHash('sha256').update(fs.readFileSync(modules[0])).digest('hex'),
  '6c3bf0080022e86939ee5a3d97f7a4cf1ed4ebcd12ba7e0e99c27c3e07c07b73',
  'Expected the reference RC6C simulator as the first argument');

function make(file) {
  const wasm = new WebAssembly.Module(fs.readFileSync(file));
  eq.deepEqual(WebAssembly.Module.imports(wasm),[]);
  let e = new WebAssembly.Instance(wasm,{}).exports;
  e._initialize();
  function tick(ms=62) {
    for(let i=0;i<Math.ceil(ms*44.1/e.sim_block_frames());++i) {
      e.sim_render();
      let n;
      while((n=e.sim_midi_output())) {
        const status=new Uint8Array(e.memory.buffer,e.sim_file(),1)[0];
        eq.notEqual(status&0xf0,144,'Unexpected notes at boot or during navigation');
        eq.ok(![250,251].includes(status),'Unexpected transport start');
      }
    }
  }
  function boot(clear) { e.sim_boot(clear?3:2);e.sim_midi_capture(1);tick(3700);}
  const state=()=>new Uint8Array(e.memory.buffer,e.sim_state(),168);
  const flash=()=>new Uint8Array(e.memory.buffer,e.sim_flash(),536576);
  const send=(kind,id,v)=>{eq.equal(e.sim_smk37(kind,id,v),0);tick()};
  const tap=id=>{send(0,id,1);send(0,id,0);};
  return {e,state,boot,tick,send,tap,flash};
}
const setups=[
  ['STEPS',b=>b.tap(15)],['PRESETS',b=>b.tap(2)],['MIX',b=>b.tap(10)],
  ['drum track',b=>{b.send(0,0,1);b.send(3,7,87);b.send(3,7,0);b.send(0,0,0)}],
  ['patch off',b=>b.tap(12)],
  ['step pads',b=>{b.send(0,0,1);b.tap(7);b.send(0,0,0)}]];
let checked=0;
for (const [i, file] of modules.entries()) {
  const parent = i === 0 ? 'RC6C' : 'input ' + (i + 1);
  const a=make(file);
  const b=make(modules[0]);
  for(const [page,start] of setups) {
    a.boot(true);a.send(4,0,3);a.tap(5);start(a);a.tick(3200);
    const saved=a.flash().slice();
    b.flash().set(saved);
    b.boot(false);
    for(let pass=0;pass<2;pass++) {
      eq.equal(b.state()[1],0,parent+' / '+page+' page');
      eq.ok(b.e.sim_live_effects() & 65536,parent+' / '+page+' PATCH OFF');
      eq.equal(b.state()[9],0,'slot');
      eq.equal(b.state()[4],0,'stopped');
      eq.equal(b.state()[14],0,'no recording');
      eq.equal(b.e.sim_live_panel() & (3 | (1 << 26)),0,'guide');
      eq.equal(b.e.sim_smk37_state()>>>16,129,'volume 016');
      eq.equal(((b.e.sim_live_panel()>>2)&31)-12,0,'SEMI');
      eq.equal(Buffer.compare(b.flash(),saved),0,'startup modified storage');
      ++checked;
      if (!pass) b.boot(false);
    }
    console.log('PASS',parent,page,'2x boot with saved settings');
  }
}
eq.equal(checked,2 * setups.length * modules.length);
console.log('PASS',checked,'virtual starts. All returned to PATCH ON A01 without playing or writing.');

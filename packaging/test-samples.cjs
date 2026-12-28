// SPDX-License-Identifier: MIT
// Runs in a fresh offline browser context. Devices and audio output are disabled.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

// An isolated, low-amplitude test impulse in a 250 ms stereo container.
function wave() {
  const hz = 48000, frames = hz / 4, size = 4 * frames;
  const w = Buffer.alloc(44 + size);
  w.write('RIFF'); w.writeUInt32LE(36 + size,4); w.write('WAVEfmt ',8);
  w.writeUInt32LE(16,16); w.writeUInt16LE(1,20); w.writeUInt16LE(2,22);
  w.writeUInt32LE(hz,24); w.writeUInt32LE(hz * 4,28);
  w.writeUInt16LE(4,32); w.writeUInt16LE(16,34);
  w.write('data',36); w.writeUInt32LE(size,40);
  w.writeInt16LE(1000,44 + 4 * 4800); w.writeInt16LE(500,46 + 4 * 4800);
  return w;
}

function readBank(b) {
  assert.equal(b.toString('ascii',0,4),'FM1S');
  assert.equal(b.readUInt32LE(8),b.length);
  assert.equal(b.readUInt32LE(20),32000);
  return Array.from({length:8},(_,i) => {
    const p = 32 + 28*i, off = b.readUInt32LE(p);
    const frames = b.readUInt32LE(p+4), n = b.readUInt32LE(p+8);
    assert.ok(off >= 512 && off+n <= b.length);
    assert.equal(n,Math.ceil(frames/320)*228);
    return {name:b.toString('ascii',p+12,p+28).split('\0')[0],frames,
            body:b.subarray(off,off+n)};
  });
}

async function main() {
  const file = path.resolve(process.argv[2]);
  const browser = await chromium.launch({executablePath:process.env.LIVE_FX_CHROME || undefined,
    headless:true,args:['--mute-audio','--disable-background-networking']});
  try {
    const ctx = await browser.newContext({locale:'en-US',offline:true,permissions:[],acceptDownloads:true});
    await ctx.addInitScript(() => {
      Object.defineProperty(navigator,'requestMIDIAccess',{value:undefined});
    });
    const page = await ctx.newPage(), errors = [];
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',d=>{errors.push('unexpected prompt');return d.dismiss()});
    const byId = id => page.locator('#sample-'+id);
    const ready = () => page.waitForFunction(()=>!document.querySelector('#sample-export').disabled);
    const status = () => byId('status').textContent();
    await page.goto(pathToFileURL(file).href);
    await page.locator('#language').selectOption('en');
    await page.locator('#mode-library').click();
    const open = async selector=>{
      const el=page.locator(selector);
      if(!await el.evaluate(d=>d.open))await el.locator(':scope > summary').click();
    };
    await open('#sample-section');
    await open('#sample-section details.technical-details:has(#sample-export)');
    await ready();
    assert.equal(await byId('slot').locator('option').count(),8);
    assert.ok(await byId('write').isDisabled() && await byId('read').isDisabled());
    async function backup() {
      const [file]=await Promise.all([page.waitForEvent('download'),byId('export').click()]);
      assert.match(file.suggestedFilename(),/\.fm1s$/);
      return fs.readFile(await file.path());
    }
    const original = await backup(), before = readBank(original);
    const slot = 4;
    await byId('slot').selectOption(String(slot));
    await byId('wav').setInputFiles({name:'Pulse.wav',mimeType:'audio/wav',buffer:wave()});
    await byId('name').fill('PULSE');
    await byId('start').fill('0.05');
    await byId('end').fill('0.18');
    await byId('replace').click();
    await ready();
    assert.match(await status(),/slot 5/i);
    const after = readBank(await backup());
    for (let i=0;i<8;i++) {
      if(i!==slot)assert.deepEqual(after[i],before[i],'unselected slot changed');
      else {
        assert.equal(after[i].name,'PULSE');
        assert.equal(after[i].frames,4160);
      }
    }
    await byId('sim').click();
    await ready();
    assert.match(await status(),/simulat/i);
    const bad=Buffer.from(original);bad[bad.length-1]^=1;
    const restore=async buf=>{
      await byId('bank-file').setInputFiles({name:'bank.fm1s',mimeType:'application/octet-stream',buffer:buf});
      await ready();
    };
    await restore(bad);
    assert.match(await status(),/check|checksum|invalid|fail/i);
    assert.deepEqual(readBank(await backup()),after);
    await restore(original);
    assert.ok(original.equals(await backup()),'restored bank differs');
    assert.deepEqual(errors,[]);
    console.log('PASS 8 slots, 48 kHz stereo WAV to 4160 mono frames, seven unchanged payloads, preview, invalid bank rejection and byte-exact restore. Browser memory only.');
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e.message.slice(0,320),e.stack.split('\n').filter(l=>l.includes('test-samples')).join('\n'));process.exitCode=1;});

// SPDX-License-Identifier: MIT
// Verify .fm1 exchange with the pinned OPEN reader, in a disconnected browser.
// Usage: node packaging/test-loop-project.cjs panel.html prepared/sdk/WebUpdate.js
'use strict';
const fs=require('node:fs');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
async function run(){
  const updater=fs.readFileSync(process.argv[3]);
  assert.equal(createHash('sha256').update(updater).digest('hex'),'3cb80b5a91350d4465054d0b6e011676a6f609a28aa14480a48a7dca53a87f14');
  require(path.resolve(process.argv[3]));
  const sdk=globalThis.FM1Web;
  const browser=await chromium.launch({executablePath:process.env.LIVE_FX_CHROME||undefined,
    headless:true,args:['--disable-background-networking','--mute-audio']});
  try {
    const ctx=await browser.newContext({offline:true,permissions:[],acceptDownloads:true});
    const p=await ctx.newPage(),errors=[];
    p.setDefaultTimeout(5800);
    p.on('pageerror',err=>errors.push(err.message));
    p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('external request')});
    await p.goto(pathToFileURL(path.resolve(process.argv[2])).href);
    const click=id=>p.locator('#'+id).click();
    const read=id=>p.locator('#'+id).textContent();
    const act=(n,d=1)=>p.locator('#encoderStrip>div').nth(n-1).locator('button').nth(d>0?1:0).click();
    const file=async()=>{
      const receive=p.waitForEvent('download');await click('download');
      const dl=await receive;
      assert.match(dl.suggestedFilename(),/\.fm1$/);
      const data=fs.readFileSync(await dl.path());
      assert.equal(data.length,4280);
      assert.deepEqual(Buffer.from(sdk.projectFile(sdk.readProjectFile(data))),data);
      return data;
    };
    const load=async data=>p.locator('#file').setInputFiles({name:'practice.fm1',mimeType:'application/octet-stream',buffer:data});
    await p.waitForSelector('#panel:enabled');
    const original=await file();
    await click('seqView');await click('leftArrow');await click('rec');
    assert.match(await read('guidePage'),/STEP IN/);
    await p.keyboard.press('1');await p.keyboard.press('2');await click('rec');
    assert.notEqual(await read('guidePage'),'STEP IN');
    await click('noteRepeat');
    await click('seqView');await click('leftArrow');await click('rec');
    await p.keyboard.press('q');await p.keyboard.press('w');await click('rec');
    const loop=await file();assert.notDeepEqual(loop,original);
    await act(7,-1);await act(1,-1);
    const alternate=await file();assert.notDeepEqual(alternate,loop);
    for(const [index,bad] of [Buffer.from('x'),Buffer.from(loop),Buffer.from(loop)].entries()){
      if(bad.length>1){
        if(index===1)bad[16]^=1;
        else {
          bad[16+4064]^=3;
          bad.writeUInt32LE(sdk.crc32(bad.subarray(16)),12);
        }
      }
      await load(bad);await p.waitForFunction(()=>document.querySelector('#fileStatus').textContent.startsWith('Invalid project.'));
      assert.ok(!await p.locator('#decision').isVisible());assert.deepEqual(await file(),alternate);
    }
    await load(loop);await p.locator('#decision').waitFor();
    await p.keyboard.press('Escape');assert.deepEqual(await file(),alternate);
    await load(loop);await click('proceed');await p.waitForFunction(()=>document.querySelector('#fileStatus').textContent.includes('Project opened'));
    assert.deepEqual(await file(),loop);
    await click('globe');await click('rightArrow');await act(4);
    assert.equal(await read('guidePage'),'User 02');
    await click('globe'); // Immediate restart includes the idle settings checkpoint.
    assert.equal(await read('position'),'PATCH');
    await click('restart');
    if(await p.locator('#decision').isVisible())await click('proceed');
    await click('globe');await click('leftArrow');
    assert.equal(await read('guidePage'),'User 02');
    await click('globe');await p.waitForTimeout(350);
    assert.deepEqual(await file(),loop);
    await click('play');await click('download');
    assert.match(await read('fileStatus'),/stop playback/);
    assert.deepEqual(errors,[]);
    console.log('PASS official .fm1 reader, keys and drums, 3 invalid files, cancel, open, save slot 02, warm restart, exact export and transport guard');
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,720));process.exitCode=1;});

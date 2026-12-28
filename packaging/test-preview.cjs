// SPDX-License-Identifier: MIT
// Playwright smoke test for the packaged guide and silent preview. No hardware.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
async function run(){
  const folder=path.resolve(process.argv[2]);
  const captures=process.argv[3];
  if(captures)fs.mkdirSync(captures,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.LIVE_FX_CHROME || undefined,
    headless:true,args:['--disable-background-networking','--mute-audio']});
  try {
    const ctx=await browser.newContext({offline:true,permissions:[],deviceScaleFactor:1});
    const p=await ctx.newPage(),errors=[];
    p.setDefaultTimeout(7500);
    p.on('pageerror',err=>errors.push(err.message));
    p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('network request')});
    const open=async filename=>p.goto(pathToFileURL(path.join(folder,filename)).href);
    const shot=async label=>{if(captures)await p.screenshot({path:path.join(captures,label+'.png')})};
    const layout=async name=>{
      const stats=await p.evaluate(()=>({
        overflow:document.documentElement.scrollWidth-window.innerWidth,
        clipped:Array.from(document.querySelectorAll('p,button,li,h1,h2,h3,small,summary,#coach,figcaption,.line'))
          .filter(e=>e.clientWidth>0&&e.scrollWidth-e.clientWidth>2)
          .map(e=>[e.id||e.tagName,e.scrollWidth-e.clientWidth,e.textContent.trim().slice(0,20)])
      }));
      console.log(name,JSON.stringify(stats));
      assert.ok(stats.overflow<=1,name);
      assert.deepEqual(stats.clipped,[],name);
    };
    const click=id=>p.locator('#'+id).click();
    const read=id=>p.locator('#'+id).textContent();
    const turn=(n,inc=true)=>p.locator('#encoderStrip>div').nth(n-1).locator('button').nth(inc?1:0).click();
    for(const [w,h] of [[1366,850],[1024,720],[820,1100],[640,870],[390,844],[320,760]]){
      await p.setViewportSize({width:w,height:h});
      await open('00-Start-here.html');
      const n=await p.evaluate(async()=>{
        const imgs=Array.from(document.images);
        await Promise.all(imgs.map(el=>{el.loading='eager';return el.decode()}));
        return imgs.filter(e=>e.naturalWidth&&e.naturalHeight).length;
      });
      assert.equal(n,14);
      assert.equal(await p.locator('#play-and-load-samples').count(),1);
      assert.equal(await p.locator('#layer-samples-over-drums').count(),1);
      assert.match(await p.locator('body').innerText(),/T5 PADS/);
      assert.equal(await p.locator('a[href="#layer-samples-over-drums"]').count(),1);
      assert.match(await p.locator('article').innerText(),/Still seeing 16 squares/);
      await layout('guide-'+w);
      if(w===1366||w===390)await shot('guide-'+w);
      await open('01-Loop-Studio.html');
      await p.waitForSelector('#panel:enabled');
      await click('seqView');
      await layout('play-'+w);
      await turn(5);
      assert.match(await read('instrumentLine'),/2\/3 RHYTHM/);
      await turn(5);
      assert.match(await read('instrumentLine'),/3\/3 SYNC/);
      await layout('sync-'+w);
      await click('advanced');
      assert.match(await read('instrumentLine'),/A1\/4 MIDI TRK/);
      await turn(5);
      assert.match(await read('instrumentLine'),/A2\/4 MIDI OUT/);
      await turn(5);
      await click('grid');
      assert.match(await read('instrumentLine'),/A3\/4 STEP/);
      assert.equal(await read('rowName'),'SELECT STEP');
      await layout('step-'+w);
      if(w===1366||w===390){await p.evaluate(()=>window.scrollTo(0,0));await shot('step-'+w)}
      await turn(5);
      assert.match(await read('instrumentLine'),/A4\/4 LOCKS/);
      assert.equal(await read('rowName'),'SELECT STEP');
      await click('grid');await click('advanced');
      assert.match(await read('instrumentLine'),/1\/3 PLAY/);
      await click('kitView');
      if(w===1366||w===390){
        await turn(5);await turn(5);await turn(1);
        await click('source');await turn(2);await click('cancel');
        assert.match(await read('position'),/unavailable .*LIVE/);
        await click('take');assert.match(await read('coach'),/K2 left to PROJECT/);
        await turn(2,false);await click('take');
        assert.match(await read('coach'),/K1 left to INT/);
        await turn(1,false);assert.match(await read('coach'),/Internal clock is ready/);
        await turn(5,false);await turn(5,false);
        assert.match(await read('instrumentLine'),/T8 .*PROJECT.*1\/3 PLAY/);
      }
      for(let j=0;j<3;j++)await turn(6,false);
      assert.equal(await read('rowName'),'SAMPLES · T5');
      assert.match(await read('coach'),/eight sample slots/);
      await layout('samples-'+w);
      if(w===1366||w===390){await p.evaluate(()=>window.scrollTo(0,0));await shot('samples-'+w)}
      await click('patchView');await click('guide');
      for(let tick=0;tick<3;tick++)await click('next');
      assert.match(await read('guidePage'),/4\/5.*SEQ/);
      await click('next');
      assert.match(await read('guidePage'),/5\/5.*Save/);
      await layout('help-'+w);
      await click('guide'); await click('restart');
      await click('seqView'); await click('rec');
      await p.keyboard.press('1'); await click('rec');
      await click('rightArrow');await turn(6);
      assert.match(await read('position'),/User 02/);
      await layout('save-'+w);await click('rightArrow');await click('restart');
      await click('rightArrow');await click('rightArrow');
      assert.match(await read('rightArrow'),/Replace 02/);
      await layout('confirm-'+w);
      if(w===1366||w===390){await p.evaluate(()=>window.scrollTo(0,0));await shot('confirm-'+w)}
      await click('leftArrow');await click('leftArrow');await turn(1,false);
      assert.match(await read('position'),/User 02/);
      await click('editProject');assert.match(await read('instrumentLine'),/1\/3 PLAY/);
      assert.ok(await p.locator('#steps .filled').count()>=1);
      await layout('recall-'+w);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS guide, three ordinary pages, advanced controls, T5, five help pages and save / restart / recall at six widths');
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e.message.slice(0,350));process.exitCode=1;});

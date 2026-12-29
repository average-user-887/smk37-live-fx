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
      assert.equal(n,21);
      const body=await p.locator('article').innerText();
      for(const token of ['PRE 1','K8','WAIT MIDI','T5 PADS','01–08','09–16','K2','T8 PADS','FX','0.6 seconds','GRID'])
        assert.ok(body.includes(token),token);
      for(const id of ['play-and-load-samples','set-midi-and-sync','read-the-grid','mix-save-and-reopen'])
        assert.equal(await p.locator('a[href="#'+id+'"]').count(),1);
      assert.equal(await p.locator('script,object,iframe').count(),0);
      assert.doesNotMatch(body,/KNOB BANK \+|PLAY \+ REC|K5 for pages|K5 right/);
      await layout('guide-'+w);
      if(w===1366||w===390)await shot('guide-'+w);
      await open('01-Loop-Studio.html');
      await p.waitForSelector('#panel:enabled');
      const check=async (id,expected)=>{
        await p.waitForFunction(([id,value])=>document.getElementById(id).textContent.includes(value),
          [id,expected],{timeout:1700}).catch(async()=>assert.fail(id+' expected '+expected+' got '+await read(id)));
      };
      const where=txt=>check('position',txt);
      const knob=async(n,what)=>{
        const el=p.locator('#encoderStrip>div').nth(n-1);
        await el.getByText(what,{exact:true}).waitFor({timeout:2000});
      };
      const home=()=>p.evaluate(()=>window.scrollTo(0,0));
      await where('PATCH');
      await check('build','d92ccecf');
      assert.equal(await p.locator('#piano>button').count(),37);
      assert.equal(await p.locator('#pads>button').count(),16);
      await turn(5);
      await knob(5,'Semi +1');
      assert.equal(await read('position'),'PATCH');
      await turn(5,false);
      await click('rightArrow');await where('PATCH · SOUND');
      await click('seqView');await where('SEQ · PLAY');
      await layout('play-'+w);
      for(const name of ['RHYTHM','SYNC','MIDI TRK','MIDI OUT','LOCKS','STEP','PLAY']){
        await click('rightArrow');await where('SEQ · '+name);
      }
      await turn(5);assert.equal(await read('position'),'SEQ · PLAY');
      await click('leftArrow');await where('SEQ · STEP');
      await click('rec');await check('guidePage','STEP IN');
      await p.keyboard.press('1');await click('rec');
      await click('seqView');await click('noteRepeat');
      await check('instrumentLine','T8 PADS');
      await layout('drums-'+w);
      const longPress=async id=>{
        const el=p.locator('#'+id);await el.scrollIntoViewIfNeeded();
        await el.hover();await p.mouse.down();await p.waitForTimeout(760);await p.mouse.up();
      };
      await longPress('noteRepeat');await where('SEQ · MATRIX');
      await p.keyboard.press('q');await turn(3);await layout('matrix-'+w);
      await longPress('noteRepeat');
      for(let j=0;j<3;j++)await turn(6,false);
      await check('instrumentLine','T5 PADS');await check('rowName','SAMPLES');
      await p.keyboard.press('q');await check('lastPad','PAD 01');
      await layout('sample-'+w);
      await click('fx');
      for(const name of ['LIVE','SHARED','DELAY','PATCH F','SOUND K','PARA F','FX K']){
        if(name!=='LIVE')await click('rightArrow');
        await where('FX · '+name);
      }
      await click('guide');
      for(const [idx,name] of ['Play','Rec','Pads','FX','Save','MIDI','Grid','Tone','Mix','Create','Scenes'].entries()){
        if(idx)await click('rightArrow');
        await where('HELP · '+name);
        assert.equal(await read('guidePage'),(idx+1)+'/11');
      }
      await layout('help-'+w);
      await click('guide');await where('FX · FX K');
      await click('patchView');await click('globe');await where('MIX');
      await click('leftArrow');await click('leftArrow');await where('SCENES');
      await click('globe');await layout('scene-'+w);
      await click('rightArrow');await click('rightArrow');
      await click('rightArrow');await where('SAVE');await turn(3);await where('SAVE AS');
      await check('guidePage','User 02');await layout('save-'+w);
      await click('globe');await where('PATCH');
      await click('restart');await where('PATCH');
      await click('globe');await click('rightArrow');await where('SAVE');
      await check('guidePage','User 02');
      await click('globe');await check('coach','Replace this saved slot');
      await layout('confirm-'+w);
      await click('patchView');await click('globe');await click('leftArrow');await where('OPEN');
      await check('guidePage','User 02');
      await click('globe');await where('SEQ · PLAY');
      await layout('recall-'+w);
      await click('more');await layout('tips-'+w);await click('more');
      if(w===1366||w===390){await home();await shot('recall-'+w)}
    }
    assert.deepEqual(errors,[]);
    console.log('PASS all 21 strips, arrow rings, K5 pitch, drum and sample focus, all FX and help pages, save, restart, cancel and recall at six widths');
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e.message.slice(0,430));process.exitCode=1;});

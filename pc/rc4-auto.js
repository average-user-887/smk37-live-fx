// SPDX-License-Identifier: MIT
// Included only in the USB bench. The camera-only bundle has no MIDI code.
(function(root) {
  "use strict";
  const list=[...document.querySelectorAll("#rounds li")];
  const initial=list.map(li=>li.querySelector("span").textContent);
  const title=list.map(li=>li.querySelector("strong").textContent);
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let job=null,last=null;
  function summary(i,text,status){
    list[i].dataset.status=status;
    list[i].querySelector("span").textContent=text;
  }
  function verdict(message,bad=false) {
    $("verdict").textContent=message;
    $("verdict").className=bad?"bad":"ok";
  }
  function ensure(ok,why){if(!ok)throw Error(why);}
  function safeMessage(e) {
    return e?.constructor===Error?e.message.slice(0,200):
      "The device or permission was unavailable. Check USB and camera access.";
  }
  function still(j) {
    ensure(!j.canceled,j.canceled);
    if(j.link)j.link.connected();
    ensure(stream && stream.active && !document.hidden,"Keep the camera active and this page visible.");
  }
  function phase(j,n) {
    still(j);
    j.index=n;
    summary(n,initial[n],"active");
    statusAuto(title[n]+" · starting");
    $("meter").max=1;$("meter").value=0;
    $("counter").textContent=(n+1)+" / 5";
  }
  function result(j,ok,message) {
    summary(j.index,message,ok?"ok":"check");
    if(!ok)j.record.check.push(title[j.index]);
  }
  function save() {
    if(!last)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:"application/json"}));
    const a=document.createElement("a");
    a.href=url;a.download="RC4-Pro-lights.json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),4000);
  }
  root.rc4Sample=(time,values)=>{
    const capture=job?.capture;
    if(!capture)return;
    const t=Math.round(time-capture.start);
    if(t<0 || t<=capture.last || video.currentTime===capture.clock)return;
    capture.clock=video.currentTime;
    capture.last=t;
    capture.frames.push([t,values]);
    $("meter").value=Math.min(1,t/capture.duration);
    const left=Math.max(0,Math.ceil((capture.duration-t)/1000));
    statusAuto(title[job.index]+" · "+left+" s left");
  };
  async function checkUntil(j,ms,condition,error) {
    const until=performance.now()+ms;
    for(;;) {
      still(j);
      if(condition())return;
      ensure(performance.now()<until,error);
      await sleep(50);
    }
  }
  async function select(j,name) {
    still(j);
    const state=await j.link.stage(name);
    still(j);
    if(!j.record.initial)j.record.initial=state;
    else ensure(state.track===j.record.initial.track && state.preset===j.record.initial.preset,
      "The current track or pad preset changed.");
    return state;
  }
  async function measure(j,n,name,duration) {
    phase(j,n);
    const state=await select(j,name);
    const c=j.capture={start:performance.now(),duration,frames:[],last:-1};
    await checkUntil(j,duration+1800,()=>c.last>=duration,"The camera stopped delivering frames.");
    j.capture=null;
    return RC4Optics[name](c.frames,j.ref,state.track);
  }
  async function run(j) {
    const r=j.record;
    ensure(navigator.requestMIDIAccess,"This browser has no Web MIDI. Use Chrome or Edge.");
    ensure(!document.hidden,"Bring the page to the foreground.");
    verdict("Waiting for camera and USB MIDI access…");
    if(!stream)await camera("");
    still(j);
    const access=await navigator.requestMIDIAccess({sysex:true});
    still(j);
    j.link=await RC4Link.connect(access,RC4_BUILD);
    still(j);
    for(let i=3;i>0;i--) {
      verdict("RC4 Pro verified. Keep the rig still. Starting in "+i+"…");
      await sleep(1000);still(j);
    }
    verdict("Checking the lights. Leave this page visible.");
    phase(j,0);
    $("passes").value="4";
    await select(j,"chase");
    await autoStart();
    await checkUntil(j,157000,()=>!automation,"Chase did not finish in time.");
    ensure(report?.observations===64,$("stage").textContent||"Chase incomplete.");
    r.chase=report;
    j.ref=shiftBase;
    const colorOK=report.passes.every(p=>!p.quality.length);
    result(j,report.matched===64 && report.responses===320 && colorOK,
      report.matched+"/64 positions · "+report.responses+"/320 colors"+(colorOK?"":" · review hue/exposure"));
    ensure(report.simulation?.padStrikes===144,"The silent simulator check failed.");
    ensure(j.ref,"The chase could not verify all 16 centers and the blue and green references.");
    phase(j,1);
    await select(j,"parity");
    let done=null;
    ensure(beginShift(value=>{done=value;}),"Blue check could not start.");
    const start=performance.now();
    await checkUntil(j,25700,()=>{
      $("meter").value=Math.min((performance.now()-start)/20700,1);
      statusAuto("Bit shift · "+$("shiftStatus").textContent);
      return !!done;
    },"Blue row timeout.");
    ensure(done.done,done.error||"Blue check incomplete.");
    r.parity=done.done;
    result(j,!r.parity.flagged,shiftSummary(r.parity));
    r.glow=await measure(j,2,"glow",32768);
    result(j,r.glow.matched===32 && r.glow.stronger===16,
      r.glow.matched+"/32 isolated · "+r.glow.stronger+"/16 visibly stronger");
    r.tracks=await measure(j,3,"tracks",2600);
    result(j,r.tracks.matched,"Selected "+r.tracks.track+" · seen "+(r.tracks.seen||"unclear")+
      (r.tracks.unstable.length?" · unstable "+r.tracks.unstable.join(", "):""));
    r.rows=await measure(j,4,"rows",38400);
    const suspect=[...new Set([...r.rows.flagged,...r.rows.crossed])];
    result(j,r.rows.matched,!r.rows.adequate?"Insufficient row contrast":
      suspect.length?"Review pads "+suspect.join(", "):r.rows.clear+" distinct frames · rows consistent");
    r.complete=true;
  }
  function release(j){
    if(j.closing)return j.closing;
    if(!j.link)return;
    j.closing=(async()=>{
      try {
        const r=j.record;
        r.exit=await j.link.close();
        r.usbClosed=true;
        if(r.initial && (!r.exit || r.initial.track!==r.exit.track || r.initial.preset!==r.exit.preset))
          r.error="Track or preset did not match at exit. Check the keyboard.";
      } catch {
        j.record.usbClosed=false;
        j.record.error="Could not confirm exit. Use ← or wait for the keyboard timeout.";
      }
    })();
    return j.closing;
  }
  function abort(why){
    const j=job;
    if(!j||j.canceled)return;
    j.canceled=why;
    j.capture=null;
    stop();
    release(j);
  }
  async function start(){
    if(job)return;
    const record={format:"RC4-Pro-lights-1",build:RC4_BUILD,complete:false,check:[],result:"incomplete"};
    const j=job={record,index:-1};
    last=null;
    document.body.classList.add("running");
    $("receipt").disabled=$("runBench").disabled=true;
    $("stopCheck").disabled=false;
    list.forEach((li,i)=>summary(i,initial[i],""));
    $("report").hidden=true;
    try {
      await run(j);
    } catch (e) {
      const reason=j.canceled||safeMessage(e);
      if(!record.error)record.error=reason;
      if(j.index>=0 && list[j.index].dataset.status==="active")summary(j.index,reason,"check");
    } finally {
      j.capture=null;
      const sim=$("testState").textContent;
      await release(j);
      stop();
      if(record.chase)$("testState").textContent=sim;
      if(record.complete&&record.usbClosed&&!record.error)record.result=record.check.length?"review":"pass";
      const message=record.error||(record.check.length?"Review "+record.check.join(", ")+".":"Optical checks passed.");
      verdict(message,record.result!=="pass");
      $("stage").textContent=record.complete?"Measurements complete":"Check stopped";
      $("counter").textContent=record.exit?"EXIT ACKNOWLEDGED":"CAMERA OFF";
      $("meter").max=5;$("meter").value=record.complete?5:Math.max(0,j.index);
      document.body.classList.remove("running");
      $("runBench").disabled=false;$("stopCheck").disabled=true;
      $("receipt").disabled=!record.initial;
      job=null;
      if(record.initial){
        last=record;
        statusText("Camera released. One numeric report is available. No images or sound saved.");
        if(!document.hidden&&!j.canceled)save();
      }else statusText("Camera released. No readings saved.");
    }
  }
  $("runBench").onclick=start;
  $("stopCheck").onclick=()=>abort("Stopped by operator.");
  $("receipt").onclick=save;
  window.addEventListener("pagehide",()=>abort("Page closed."),true);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&job?.link)abort("Page hidden. Keep the check visible.");
  },true);
  statusText("Preview is optional. The green field locates the pads automatically.");
})(globalThis);

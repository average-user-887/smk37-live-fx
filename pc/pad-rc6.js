// SPDX-License-Identifier: MIT
// Only the embedded Pro firmware draws the LCD and supplies the logical pad colors.
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const module = $("rc6");
  function unavailable(message) {
    $("panel").disabled = true;
    $("warning").hidden = false;
    $("warning").textContent = message;
    $("build").textContent = "Simulator unavailable";
  }
  if (!module) {
    unavailable("Open the bundled RC6E panel or build it with tools/bundle-rc6.py.");
    return;
  }
  let vm, binary;
  try {
    const data = Uint8Array.from(atob(module.textContent.trim()), c => c.charCodeAt(0));
    binary = new WebAssembly.Module(data);
    if (WebAssembly.Module.imports(binary).length) throw Error();
    vm = new WebAssembly.Instance(binary, {}).exports;
    if (typeof vm.sim_panel_stat !== "function") throw Error();
    vm._initialize();
  } catch {
    unavailable("The RC6E simulator could not start. Check the bundle and WebAssembly support.");
    return;
  }

  const padKeys="QWERTYUIASDFGHJK";
  const drums=["Kick","Snare","Low","Mid","High","Rim","Clap","Bell","Cym","Open","Hat","Kick′","Snare′","Low′","Cym′","Hat′"];
  const voices=["FM","303","808","PSG","Pluck","Samples"];
  const roles=["PROJECT","LIVE","OFF"];
  const pages=["PATCH","SEQ","FM EDIT","ENVELOPE","LFO","SOUND","MIX","BT","SAVE","NAME","FX","SOURCE","TOOLS","STEP","RHYTHM","PARA","OPEN","ARP","STARTUP","SCENES"];
  const seq=["PLAY","STEP","RHYTHM","LOCKS","SYNC","MIDI TRK","MIDI OUT"];
  const effects=["LIVE","SHARED","DELAY","PATCH F","SOUND K","PARA F","FX K"];
  const help=["","Play","Rec","Pads","FX","Save","MIDI","Grid","Tone","Mix","Create","Scenes"];
  const digits=[12,14,16,17,19,21,23,24];
  const ctx=$("lcd").getContext("2d",{alpha:false});
  const screen=ctx.createImageData(240,240);
  const number=n=>String(n).padStart(2,"0");
  const text=(node,value)=>{ if(node.textContent!==value) node.textContent=value; };
  const attr=(node,name,value)=>{ if(node.getAttribute(name)!==String(value))node.setAttribute(name,String(value)); };
  function add(host,tag,css,value){
    const node=document.createElement(tag);
    node.className=css;
    if(value)node.textContent=value;
    host.append(node);
    return node;
  }
  const stat=n=>vm.sim_panel_stat(n);
  const state=()=>new Uint8Array(vm.memory.buffer,vm.sim_state(),225);
  const pressed=(node,on)=>attr(node,"aria-pressed",on);
  const status=msg=>text($("fileStatus"),msg);

  // The host discards the PCM output. Timing and pad colors still come from
  // the DSP clock. Avoid charging a full 33 ms redraw per finger or knob turn.
  let debt=0, revision, previousTime=null;
  const block=vm.sim_block_frames();
  function advance(ms) {
    debt+=ms*44.1;
    while(debt>=block){vm.sim_render();debt-=block;}
  }
  function send(kind,id,value) {
    if(vm.sim_smk37(kind,id,value))throw Error("Rejected virtual panel event");
    // One scan separates synthetic quick taps. Keep the wall clock in sync.
    if(kind===0 && !value){
      vm.sim_render();
      debt=Math.max(-block*2,debt-block);
    }
  }
  function lcd() {
    const v = vm.sim_frame_revision();
    if (revision === v) return;
    revision = v;
    const pixels = new Uint16Array(vm.memory.buffer,vm.sim_pixels(),240*240);
    const out = screen.data;
    for (let i=0,j=0; i<pixels.length; ++i,j+=4) {
      const c = pixels[i];
      out[j] = (c>>11)*255/31;
      out[j+1] = ((c>>5)&63)*255/63;
      out[j+2] = (c&31)*255/31;
      out[j+3] = 255;
    }
    ctx.putImageData(screen,0,0);
  }
  function illuminate(node,rgb) {
    // Preserve the exact pixel for inspection. Only scale its on-screen diffusion.
    if (node.lastRGB === rgb) return;
    node.lastRGB = rgb;
    node.dataset.bright=String((rgb>>16)*.3+((rgb>>8)&255)*.59+(rgb&255)*.11>12);
    node.dataset.rgb = rgb.toString(16).padStart(6,"0");
    const channels = [rgb>>16,(rgb>>8)&255,rgb&255], peak = Math.max(...channels);
    const power = Math.sqrt(peak/48);
    const hue = channels.map(v => peak ? Math.round(255*Math.pow(v/peak,.71)) : 0);
    node.style.setProperty("--light",hue.join(","));
    node.style.setProperty("--power",Math.min(.99,1.34*power).toFixed(3));
    node.style.setProperty("--halo",(.78*power).toFixed(3));
  }


  // A pointer and a key can own the same sound. Only its last release
  // produces a note-off. Capture is also retired when the tab loses focus.
  const owners=new Map(), controls=[],pads=[],keys=[],knobs=[],faders=[];
  const held=c=>c.owners>0;
  let dragging=null;
  function down(owner,c){
    if(owners.has(owner) || !c || $("decision").open || $("panel").disabled) return;
    owners.set(owner,c);
    if(c.owners++===0) {
      send(c.kind,c.id,c.kind===0?1:Number($("velocity").value));
      pressed(c.node,true);
      paint();
    }
  }
  function up(owner){
    const c=owners.get(owner);
    if(!c) return;
    owners.delete(owner);
    if(--c.owners===0){
      send(c.kind,c.id,0);
      pressed(c.node,false);
      paint();
    }
  }
  function releaseAll(){
    dragging=null;
    if(!owners.size)return;
    // A lost GLOBE press must not confirm a pending overwrite on blur.
    vm.sim_release();
    for(const c of owners.values()) {c.owners=0;pressed(c.node,false);}
    owners.clear();paint();
  }
  function pointerEnd(e){
    const owner="p"+e.pointerId;
    if(e.type!=="pointerup" && owners.get(owner)?.kind===0)releaseAll();
    else up(owner);
  }
  function playable(node,kind,id){
    const c={node,kind,id,owners:0};
    pressed(node,false);
    node.addEventListener("pointerdown",e=>{
      if(e.button!==0)return;
      e.preventDefault();
      node.setPointerCapture(e.pointerId);
      down("p"+e.pointerId,c);
    });
    for(const ev of ["pointerup","pointercancel","lostpointercapture"])
      node.addEventListener(ev,pointerEnd);
    node.addEventListener("keydown",e=>{
      if(e.code!=="Space" && e.code!=="Enter")return;
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)down("a"+e.code,c);
    });
    // Keyboard and assistive activation without pointerdown.
    node.addEventListener("click",e=>{
      if(e.detail!==0 || e.pointerType || c.owners)return;
      down("click",c);up("click");
    });
    return c;
  }
  for(const node of document.querySelectorAll("[data-control]")){
    const id=Number(node.dataset.control);
    controls[id]=playable(node,0,id);
  }
  for(let i=0;i<16;++i){
    const node=add($("pads"),"button","pad");
    const c=playable(node,3,i);
    c.index=add(node,"small","slot",number(i+1));
    c.label=add(node,"b","",drums[i]);
    pads.push(c);
  }
  const notes=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
  let whites=0;
  for(let i=0;i<37;++i){
    const black=[1,3,6,8,10].includes(i%12);
    const node=add($("piano"),"button","piano"+(black?" black":""));
    node.style.setProperty("--key",whites);
    if(!black)++whites;
    const mark=i<16?(black?"":"CHN ")+(i+1):i===16?"SYNC":"";
    const note=notes[i%12]+(3+Math.floor(i/12));
    node.setAttribute("aria-label",note+(i<16?" · channel "+(i+1):i===16?" · SYNC above PRE 1":""));
    node.dataset.setting=String(i<=16);
    node.title=note+(i<16?" · Hold Z for CHN "+(i+1):i===16?" · Hold Z for SYNC":"");
    if(mark)add(node,"span","",mark);
    if(!black)add(node,"small","",i===16?"PRE 1":note);
    keys.push(playable(node,1,i));
  }

  function turn(i,delta){
    delta=Math.max(-127,Math.min(127,Math.trunc(delta)));
    if(!delta)return;
    const k=knobs[i];
    send(4,i,delta);
    k.angle=(k.angle+delta*8)%360;
    k.dial.style.setProperty("--angle",k.angle+"deg");
    paint();
  }
  for(let i=0;i<8;i++){
    const name="K"+(i+1);
    const host=add($("encoderStrip"),"div","rotary");
    add(host,"span","knob-name",name);
    const dial=add(host,"div","dial");
    dial.tabIndex=0;
    dial.setAttribute("role","group");
    dial.setAttribute("aria-label",name+" · drag or use up and down arrows");
    dial.addEventListener("keydown",e=>{
      if(e.code!=="ArrowUp" && e.code!=="ArrowDown")return;
      e.preventDefault();turn(i,e.code==="ArrowUp"?1:-1);
    });
    dial.addEventListener("wheel",e=>{
      if(e.ctrlKey||!e.deltaY)return;
      e.preventDefault();turn(i,-Math.sign(e.deltaY));
    },{passive:false});
    dial.addEventListener("pointerdown",e=>{
      if(e.button!==0 || dragging)return;
      e.preventDefault();dial.setPointerCapture(e.pointerId);
      dragging={id:e.pointerId,y:e.clientY,node:dial};
    });
    dial.addEventListener("pointermove",e=>{
      if(!dragging||dragging.id!==e.pointerId||dragging.node!==dial)return;
      const steps=Math.trunc((dragging.y-e.clientY)/5);
      if(steps){dragging.y-=steps*5;turn(i,steps)}
    });
    for(const ev of ["pointerup","pointercancel","lostpointercapture"])
      dial.addEventListener(ev,e=>{if(dragging?.id===e.pointerId)dragging=null;});
    const pair=add(host,"div","detents");
    for(const d of [-1,1]){
      const tick=add(pair,"button","",d<0?"−":"+");
      tick.setAttribute("aria-label",name+(d<0?" decrease":" increase"));
      tick.addEventListener("click",()=>turn(i,d));
    }
    const label=add(host,"output","knob-value");
    knobs.push({dial,label,angle:0});
  }
  for(let i=0;i<4;i++){
    const host=add($("faders"),"label","fader");
    add(host,"span","","F"+(i+1));
    const input=add(add(host,"div",""),"input","");
    input.type="range";input.min="0";input.max="127";input.value="0";
    input.setAttribute("aria-label","Fader "+(i+1));
    const level=add(host,"output","","0");
    input.addEventListener("input",()=>{
      text(level,input.value);send(7,i,Number(input.value));paint();
    });
    faders.push({input,level});
  }
  $("velocity").addEventListener("input",()=>text($("strength"),$("velocity").value));
  const short={Space:16,Digit0:17,KeyB:0,KeyZ:10,KeyP:12,ArrowLeft:2,ArrowRight:3};
  document.addEventListener("keydown",e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||$("decision").open||e.defaultPrevented)return;
    if(e.code==="Escape"){releaseAll();return;}
    if(e.target?.tagName==="INPUT" && (e.code.startsWith("Arrow")||e.code==="Space"))return;
    if(e.target?.tagName==="BUTTON" && e.code==="Space" && e.target.matches(":focus-visible"))return;
    let c=controls[short[e.code]];
    if(/^Key[A-Z]$/.test(e.code) && !c)c=pads[padKeys.indexOf(e.code.slice(3))];
    if(/^Digit[1-8]$/.test(e.code))c=keys[digits[+e.code.slice(5)-1]];
    if(c) {e.preventDefault();down("k"+e.code,c);}
  });
  document.addEventListener("keyup",e=>{up("k"+e.code);up("a"+e.code);});
  for(const ev of ["pointerup","pointercancel"])
    window.addEventListener(ev,pointerEnd,true);
  for(const ev of ["blur","pagehide"])window.addEventListener(ev,releaseAll);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)releaseAll();
    previousTime=null;
  });

  function explain(v){
    if(held(controls[10]))return "Keep GLOBE down. Tap CHN 1–16 for keys, a pad for pads, or the second E for SYNC. Release both.";
    if(held(controls[0]))return "The upper row marks the current track. The lower row shows track mute states. A short tap opens Help.";
    if(v.guide)return "Browse Help with ← and →. Tap KNOB BANK again to return to the same controls.";
    if(v.count)return "Wait for the count to finish. Start playing on 01. Tap REC or PLAY to cancel the count.";
    if(v.pass===1)return "Armed for T"+v.track+". Start on the next step 01. Tap REC to cancel.";
    if(v.pass)return "One loop on T"+v.track+". REC ends at the loop boundary and playback continues.";
    if(v.rec)return v.running ? "Recording T"+v.track+". Tap SEQ REC to keep the loop running, or SEQ PLAY to pause." :
      "Step entry on T"+v.track+". Play a note or hit a pad. K7 skips a step. Tap SEQ REC to finish.";
    if(v.page===8 || v.page===16){
      if(v.confirm)return v.page===8 ? "Replace this saved slot? Tap GLOBE again to replace it, or PATCH to cancel." :
        "Discard unsaved edits? GLOBE confirms. PATCH cancels.";
      if(v.page===8)return "K1 moves the cursor. K2 changes a letter. K3 right finds free space while stopped, left returns home. K4 picks manually. GLOBE saves.";
      return "K1 switches User and Factory. K4 selects a slot. Stop playback and tap GLOBE to open. PATCH cancels.";
    }
    if(v.page===11)return stat(11) ? "GLOBE confirms the sound replacement. PATCH cancels." :
      "K1 previews the engine. K2 selects PROJECT, LIVE or OFF. Set PROJECT to record. Tap GLOBE to apply.";
    if(v.page===6)return "Pads 01–08 mute and 09–16 solo. FADER BANK switches track groups. K7 sets the lights. ← Open · → Save.";
    if(v.page===19)return "K1 picks a slot. GLOBE stores mutes and solos in RAM. Pads 01–08 recall on the next bar during play. Repeat to cancel.";
    if(v.page===12&&stat(5)===15)return "Stop. K2 selects the source bar. Tap GLOBE twice to append 16 steps. Four bars maximum.";
    if(v.page===12)return "K1 chooses a tool. K2 sets the destination. GLOBE applies the command. Read the LCD before confirming.";
    if(v.page===7)return "Bluetooth screens are simulated. No scan or connection reaches a physical device.";
    if(v.page===10)return v.fx>2 ? "Turn K1–K4 to assign this row. The real Pro can accept a profile while FADER BANK is held here." :
      v.fx===2 ? "Set the delay grid with K2. In internal clock mode tap FX to set the tempo." :
      "Move F3 and F4 across their pickup levels for reverb and delay sends. → visits shared effects, delay and assignments.";
    if(v.page===2)return "Pads 01–06 pick an operator. Hold one to toggle it. Use ← and → to browse the operator’s settings.";
    if([3,4,5,15,17].includes(v.page))return "Turn K1–K4 to change the labeled controls. Arrows browse related pages. PATCH returns to the keyboard.";
    if(v.page===1){
      if(v.matrix)return "K3 moves the highlighted lane. Pads 01–16 toggle its steps. O marks a hit. Hold NOTE REPEAT to return to sounds.";
      if(v.grid)return v.select ? "Tap a pad to select its step. Turn K1–K4 to edit. Hold NOTE REPEAT to return the pads to playing." :
        "Tap pads to add or remove hits. K3 chooses the note or part. Hold NOTE REPEAT to leave GRID.";
      if(v.seq===4 || v.seq===5)return "Stop and release the notes. Hold Z or GLOBE and tap a printed channel key, a pad for pad channel, or SYNC above PRE 1.";
      if(v.seq===6)return "K1 controls sequencer output. K2 controls played notes. The switches for USB, BLE and DIN are one page to the left.";
      if(v.seq===1)return "Stopped, tap SEQ REC for step entry. K7 moves the cursor. OCTAVE moves 16 steps. → returns to PLAY.";
      if(v.seq===3)return "K7 picks the step. K2 selects a parameter lock and K3 changes its value.";
      if(v.seq===2)return "K1 sets swing, K2 the click, K3 the count-in and K4 the track length. The time grid is sixteenths.";
    }
    if(v.role)return "This track cannot record. From MIX, tap → twice for SOURCE. Stop and turn K2 left to PROJECT.";
    if(v.wait)return "Waiting for MIDI. Stop, hold Z or GLOBE and tap the second E marked SYNC to return to the internal clock.";
    if(v.pads && v.sample)return "The upper row plays eight sample slots on T"+v.track+". K6 selects the track. Press SEQ REC to record.";
    if(v.pads && v.kit)return "The kit has 11 drum lanes. The last five pads share sounds. Record several drums on a step or hold NOTE REPEAT for GRID.";
    if(v.running)return "Tap NOTE REPEAT for pads, then SEQ REC to overdub. Hold SEQ PLAY to rewind.";
    if(v.page===1)return "K2 sets length. K3 selects the voice or drum. K4 sets BPM. ← Step · → Rhythm. Tap SEQ REC to start.";
    if(v.sound)return "Change the sound with K1–K4. The faders stay on effects. Tap ← to choose a bank.";
    return "Play the keys or pads. Hold SEQ REC for one loop. NOTE REPEAT selects the pads. Tap KNOB BANK for Help.";
  }
  function view(){
    const a=state(), t=a[0], row=8+t*20, routes=vm.sim_smk37_instruments(), panel=vm.sim_live_panel();
    const page=a[1], seq=stat(3), fx=stat(4), mode=vm.sim_smk37_state(), padTrack=routes>>3&7;
    const library=vm.sim_live_library();
    return {a,track:t+1,page,seq,pass:stat(12),matrix:page===1&&seq===0&&!!(mode&2)&&[2,5].includes(a[row]),fx,t,row,guide:stat(7),panel,mode,routes,pads:!!(routes&1<<20),
      role:vm.sim_smk37_session(t)&255, bank:!!(mode&8),sound:!!(panel&1<<27),padTrack,
      kit:a[8+20*padTrack]===2,sample:a[8+20*padTrack]===5,grid:page===1 && !!(mode&2),
      first:page===1?vm.sim_step_first():0,select:seq===1||seq===3,rec:!!a[4],running:!!a[row+6],
      wait:!!a[row+8] && !(a[row+10]|a[row+11]),count:vm.sim_count_in(),
      confirm:!!(library&1024),slot:library&31,factory:!!(library&32)};
  }
  const statName = (buf,off)=>{
    let v="";
    for(let i=off;i<off+16&&buf[i];i++)v+=String.fromCharCode(buf[i]);
    return v;
  };
  function paint(){
    if(stat(0))return unavailable("The display has exceeded a layout limit. Reopen this preview.");
    lcd();
    const v=view();
    const {a,page,track,guide,bank,grid,sample,kit,routes,first,row,mode,seq:sub,fx}=v;
    const semis=(v.panel>>2&31)-12;
    const shift=(semis>0?"+":"")+semis;
    const level=Math.round((mode>>>16)*127/1023);
    const title=guide ? "HELP · "+help[guide] : v.matrix?"SEQ · MATRIX":page===8&&stat(15)?"SAVE AS":page===1 ? "SEQ · "+seq[sub] :
      page===10 ? "FX · "+effects[fx] : page===0&&v.sound?"PATCH · SOUND":pages[page];
    const library=[8,16].includes(page);
    const rank=library?(v.factory?"Factory ":"User ")+number(v.slot):guide?guide+"/"+vm.sim_live_guide_pages():
      v.count?"COUNT "+Math.ceil(v.count/4):v.pass===1?"ARMED":v.pass?"ONE LOOP":v.rec?v.running?"RECORD":"STEP IN":v.running?"PLAY":"STOPPED";
    text($("position"),title);
    text($("guidePage"),rank);
    text($("coach"),explain(v));
    text($("instrumentLine"),"T"+track+" "+(grid?"GRID":v.pads?"PADS":"KEYS")+" · "+voices[a[row]]+" · "+roles[v.role]);
    const setup=held(controls[10]);
    attr($("frame"),"data-setup",setup);
    const kc=1+((routes>>6)&15), pc=1+((routes>>10)&15);
    text($("legend"),setup?"Keys CH "+kc+" · Pads CH "+pc+" · "+(a[row+8]?"MIDI":"INT"):"Hold Z or GLOBE for CHN and SYNC");
    const pad=(v.panel>>7)&31;
    text($("lastPad"),pad?"PAD "+number(pad)+" · MIDI "+(v.panel>>12&127)+" · VEL "+(v.panel>>19&127):"KEYS CH "+kc+" · PADS CH "+pc);
    const flag=vm.sim_live_effects();
    text($("faderMode"),page===6?(mode&1?"LEVELS 5–8":"LEVELS 1–4"):flag&1<<25?"DAW CC":page===15?"PARA":"LIVE FX");
    const label=setup?"PAD CHANNEL":bank?"TRACK COLORS":guide?"HELP":grid?(v.select?"STEP SELECT":"GRID"):
      page===19?"LIVE SCENES":page===6?"MUTE / SOLO":library?"PROJECTS":page===2?"FM EDIT":sample?"SAMPLES · T"+(v.padTrack+1):
      kit?"808 KIT · T"+(v.padTrack+1):"PADS · T"+(v.padTrack+1);
    text($("rowName"),label);
    text($("padHelp"),setup?"Tap pad 01–16":grid?"Steps "+number(first+1)+"–"+number(first+16):"Q – I / A – K");
    const panelKeys={2:13,3:9,4:9,5:13,6:10,7:11,8:10,9:13,10:14,11:10,12:15,15:13,16:10,17:6,19:10};
    const lit=new Set(guide ? [0] : [page===1?15:page===0?12:panelKeys[page]]);
    if(v.running)lit.add(16);
    if(v.rec)lit.add(17);
    if(v.pads||grid)lit.add(7);
    if(page===6?mode&1:flag&1<<25)lit.add(1);
    controls.forEach(({node},i)=>attr(node,"data-active",lit.has(i)));
    keys.slice(0,17).forEach(({node},i)=>attr(node,"data-selected",setup && (i===kc-1||i===16&&a[row+8])));
    const data=new Uint8Array(vm.memory.buffer,vm.sim_knobs(),128);
    const k7=guide?"—":page===1?"Step "+number(a[2]+1):page===6?["Split","Unison","Rainbow","Shimmer"][vm.sim_live_pad_mode()]:
      page===0&&a[row]===0?"Voice":page===15?"Voice":"—";
    const globals=[(flag&1<<16)?"Semi "+shift:"—",[2,4,5,7,8,9,11,12,16,19].includes(page)?"—":"Track "+track,k7,"Vol "+level];
    knobs.forEach(({dial,label},i)=>{
      const name=i<4?statName(data,i*32):globals[i-4];
      const value=i<4?statName(data,i*32+16):"";
      const cap=guide&&i<7?"—":name||"—";
      text(label,cap);
      attr(dial,"title","K"+(i+1)+"  "+cap+(value?"  "+value:""));
      attr(dial,"aria-label","K"+(i+1)+" "+cap+" "+value+" · drag or use up and down arrows");
    });
    pads.forEach((c,i)=>{
      const {node}=c, at=first+i;
      illuminate(node,vm.sim_live_pad_rgb(i));
      const heldCell=v.matrix?!!(stat(16)&1<<i):!!(a[row+12+(at>>3)] & 1<<(at&7));
      const blocked=library||[7,9,11,12].includes(page);
      const index=grid?number(at+1):number(i+1);
      const name=setup?"CH"+(i+1):bank?(i<8?"T":"M")+(i%8+1):guide?"—":
        page===19?(i>=8?"—":stat(13)===i+1?"NEXT":stat(17+i)?"S"+(i+1):"—"):
        grid?(heldCell?"●":""):page===6?(i<8?"M":"S")+(i%8+1):page===2&&i<10?
        (i<6?"Op "+(i+1):["Main","Pitch","Mono","Poly"][i-6]):blocked?"—":
        sample?(i<8?"S"+(i+1):"—"):kit?drums[i]:"Pad";
      text(c.index,index);
      text(c.label,name);
      attr(node,"aria-label","Pad "+index+" "+(grid?"step "+index:name)+" · "+padKeys[i]);
      attr(node,"data-set",grid&&heldCell);
      attr(node,"data-head",grid&&v.running&&a[row+7]===at);
    });
  }

  // FM1P V4 stores the 4,064-byte arrangement and 200-byte tuning block.
  // Never send a project or a settings command to any external interface.
  const bytes=4264, header=16;
  function crc32(body){
    let result=0xffffffff;
    for(const octet of body){
      result^=octet;
      for(let i=0;i<8;i++)result=(result>>>1)^((result&1)?0xedb88320:0);
    }
    return (~result)>>>0;
  }
  function stopped(){
    const a=state();
    if(owners.size || a[4] || a[14]) {
      status("End recording, stop playback and release the controls first.");
      return false;
    }
    return true;
  }
  function current(){
    if(vm.sim_export())throw new Error("Cannot export this project.");
    return new Uint8Array(vm.memory.buffer,vm.sim_file(),bytes).slice();
  }
  function saveFile(){
    if(!stopped())return;
    try{
      const data=current();
      const buf=new ArrayBuffer(header+bytes);
      const head=new DataView(buf);
      head.setUint32(0,0x464d3150);
      head.setUint8(4,4);
      head.setUint32(8,bytes,true);
      head.setUint32(12,crc32(data),true);
      new Uint8Array(buf,header).set(data);
      const link=document.createElement("a");
      const url=URL.createObjectURL(new Blob([buf],{type:"application/octet-stream"}));
      link.href=url;
      const title=statName(new Uint8Array(vm.memory.buffer,vm.sim_project_name(),16),0)
        .trim().replace(/[^a-z0-9 _-]/gi,"").slice(0,12);
      link.download=(title||"Live FX")+".fm1";
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
      status("Export requested. Check Downloads for "+link.download+". Sample audio stays separate.");
    }catch{status("Could not export. The current loop is still here.");}
  }
  function ask(title,copy,button,action){
    const dialog=$("decision");
    if(dialog.open)return;
    text($("decisionTitle"),title);
    text($("decisionText"),copy);
    text($("proceed"),button);
    dialog.returnValue="cancel";
    dialog.addEventListener("close",()=>{
      previousTime=null;
      if(dialog.returnValue==="continue")action();
    },{once:true});
    dialog.showModal();
  }
  async function importFile(){
    const file=$("file").files[0];
    $("file").value="";
    if(!file || !stopped())return;
    try{
      if(file.size!==header+bytes)throw Error();
      const buf=await file.arrayBuffer();
      const head=new DataView(buf), data=new Uint8Array(buf,header);
      if(head.getUint32(0)!==0x464d3150 || head.getUint32(4,true)!==4 ||
         head.getUint32(8,true)!==bytes || head.getUint32(12,true)!==crc32(data) || data[3852]!==4)throw Error();
      // Validate the full sound and tuning data in a disposable instrument.
      const probe=new WebAssembly.Instance(binary,{}).exports;
      probe._initialize();probe.sim_boot(1);
      new Uint8Array(probe.memory.buffer,probe.sim_file(),bytes).set(data);
      if(probe.sim_import(bytes))throw Error();
      if(!stopped())return;
      ask("Open project?","This replaces the current loop in this tab. The saved slots stay intact. Export your current work first if you need it.","Open project",()=>{
        if(!stopped()) return;
        new Uint8Array(vm.memory.buffer,vm.sim_file(),bytes).set(data);
        if(vm.sim_import(bytes))return status("The virtual Pro declined this project.");
        send(0,12,1);send(0,12,0);
        advance(120);paint();
        status("Project opened in this tab. Use MIX → SAVE to keep a virtual slot.");
      });
    }catch{status("Invalid project. Choose a 4,280-byte .fm1 file exported by this panel. The current loop is unchanged.");}
  }
  function restart(fresh){
    releaseAll();
    // The slot contents are committed on Save. The engine checkpoints its
    // slot selection and panel preferences after 1.5 s of musical inactivity.
    // Finish that idle interval before restarting a stopped virtual instrument.
    if(!fresh)advance(2100);
    debt=0;previousTime=null;revision=undefined;
    vm.sim_boot(fresh?3:2);
    advance(2650);
    faders.forEach(({input},i)=>send(7,i,Number(input.value)));
    advance(60);paint();
    if(!fresh)status("Restarted. From MIX, tap ← to browse saved slots.");
  }
  $("download").addEventListener("click",saveFile);
  $("openFile").addEventListener("click",()=>{if(stopped())$("file").click();});
  $("file").addEventListener("change",importFile);
  $("restart").addEventListener("click",()=>{
    if(!stopped())return;
    if(vm.sim_project_dirty())ask("Restart the virtual Pro?","Unsaved edits will be lost. Project slots saved in this tab will stay available.","Restart",()=>restart(false));
    else restart(false);
  });
  $("more").addEventListener("click",()=>{
    const tips=$("tips");tips.hidden=!tips.hidden;
    attr($("more"),"aria-expanded",!tips.hidden);
    text($("more"),tips.hidden?"Quick guide ＋":"Close guide −");
    if(!tips.hidden)tips.scrollIntoView({block:"nearest"});
  });
  function animate(now){
    if(previousTime===null)previousTime=now;
    if(!document.hidden && !$("decision").open && now-previousTime>=15){
      advance(Math.min(100,now-previousTime));
      previousTime=now;
      paint();
    }
    requestAnimationFrame(animate);
  }
  restart(true);
  text($("build"),"LIVE FX  /  RC6E  ·  "+module.dataset.build.slice(0,8));
  for (const id of ["panel","openFile","download","restart"])$(id).disabled=false;
  requestAnimationFrame(animate);
})();

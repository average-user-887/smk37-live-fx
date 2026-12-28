// SPDX-License-Identifier: MIT
// Only the embedded RC4 module renders pads, overlays, LCD and virtual storage.
(function () {
  "use strict";
  const host = document.getElementById("smk-pad-study");
  const one = q => host.querySelector(q);
  const all = q => Array.from(host.querySelectorAll(q));
  const module = document.getElementById("rc3");
  const source = one("#sp-source"), status = one("#sp-status");
  if (!module) {
    source.textContent = "Simulator missing";
    status.textContent = "Use tools/bundle-rc3.py with the RC4 simulator to build this page.";
    for (const el of all("button,input")) el.disabled = true;
    return;
  }
  const bytes = Uint8Array.from(atob(module.textContent.trim()), c => c.charCodeAt(0));
  const wasm = new WebAssembly.Module(bytes);
  if (WebAssembly.Module.imports(wasm).length) throw Error("Unexpected simulator imports");
  const vm = new WebAssembly.Instance(wasm,{}).exports;
  vm._initialize();
  const views = all("[data-look]"), pads = [], keys = new Map(), held = new Set();
  const demoButton = one("#sp-demo"), bankButton = one("#sp-bank"), velocity = one("#sp-velocity");
  const globe = one("#sp-globe"), test = one("#sp-test"), auto = one("#sp-auto");
  const prev = one("#sp-prev"), next = one("#sp-next"), boot = one("#sp-boot");
  const ctx = one("#sp-lcd").getContext("2d", {alpha:false});
  const screen = ctx.createImageData(240,240);
  const letters = "QWERTYUIASDFGHJK";
  const num = i => String(i+1).padStart(2,"0");
  const txt = (el,v) => { if(el.textContent !== v) el.textContent = v; };
  const pressed = (el,on) => {
    if (el.getAttribute("aria-pressed") !== String(on)) el.setAttribute("aria-pressed",on);
  };
  const make = (parent,tag,cls) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    parent.append(node);
    return node;
  };
  const bankKey = 16;
  let lastFrame, debt = 0, page = "patch", time = 0, last = null, show = null;
  let lastPad = 0, lastV = 0, noticed = -1000;
  const plan = [
    [0,2,24],[180,2,0],[860,2,124],[1030,2,0],
    [1760,4,36],[1760,5,117],[2080,4,0],[2300,5,0],
    [2860,2,96],[2920,10,120],[3560,2,0],[4030,10,0],
    [4600,bankKey,1],[5980,bankKey,0],
    [6440,12,105],[6540,12,0],[7100,-1,0]
  ];
  for(const angle of [-90,-47,9,42,-7,68,-65,86]){
    const knob=make(one(".sp-knobs"),"i");
    knob.style.setProperty("--angle",angle+"deg");
  }
  for(let i=0;i<17;i++)make(one(".sp-piano"),"i",i<16&&[0,1,3,4,5].includes(i%7)?"sp-black":"");
  for(let i=0;i<16;i++){
    const p=make(one(".sp-pads"),"button","sp-pad cursor-interaction");
    p.type="button";p.setAttribute("aria-pressed","false");
    p.setAttribute("aria-label","Pad "+num(i)+", key "+letters[i]);
    p.setAttribute("aria-keyshortcuts",letters[i]);
    make(p,"span");pads.push(p);
  }
  function advance(ms) {
    debt += ms * 44.1;
    const block = vm.sim_block_frames();
    while (debt >= block) {
      vm.sim_render();
      debt -= block;
    }
  }
  function panel(kind,id,value) {
    if (vm.sim_smk37(kind,id,value)) throw Error("Refused virtual control");
  }
  function button(id,value) { panel(0,id,value); advance(55); }
  function tap(id) { button(id,1); button(id,0); }
  function turn(id,delta) {
    if (delta) { panel(4,id,delta); advance(70); }
  }
  function lcd() {
    const revision = vm.sim_frame_revision();
    if (lastFrame === revision) return;
    lastFrame = revision;
    const rgb = new Uint16Array(vm.memory.buffer,vm.sim_pixels(),240*240);
    const out = screen.data;
    for (let i=0,j=0; i<rgb.length; i++,j+=4) {
      const c=rgb[i];
      out[j]=(c>>11)*255/31;
      out[j+1]=((c>>5)&63)*255/63;
      out[j+2]=(c&31)*255/31;
      out[j+3]=255;
    }
    ctx.putImageData(screen,0,0);
  }
  // Diffusion is illustrative. data-rgb holds the exact firmware pixel.
  function color(pad, rgb) {
    if (pad.lastColor === rgb) return;
    pad.lastColor = rgb;
    pad.dataset.rgb = rgb.toString(16).padStart(6,"0");
    const c = [rgb>>16,(rgb>>8)&255,rgb&255], peak = Math.max(...c);
    const f = Math.sqrt(peak/48);
    const light = c.map(x=>peak?Math.round(255*Math.pow(x/peak,.71)):0);
    pad.style.setProperty("--light",light.join(","));
    pad.style.setProperty("--power",Math.min(.99,1.42*f).toFixed(3));
    pad.style.setProperty("--shine",(.07*f+.49*f**4).toFixed(3));
    pad.style.setProperty("--transfer",(.98*f).toFixed(3));
    pad.style.setProperty("--level",(.72*f**2).toFixed(3));
  }
  function paint() {
    const index = vm.sim_live_pad_mode(), name = views[index].textContent;
    const bank = held.has(bankKey), diag = page === "test", mix = page === "mixer";
    views.forEach((v,i)=>pressed(v,i===index));
    pressed(globe,mix); pressed(test,diag); pressed(bankButton,bank); pressed(demoButton,!!show);
    if (host.dataset.bank !== (bank?"yes":"no")) host.dataset.bank = bank?"yes":"no";
    if (host.dataset.page !== page) host.dataset.page = page;
    txt(globe, mix ? "Back to PATCH" : "GLOBE · K6");
    txt(test, diag ? "← Exit test" : "D1 pad test");
    txt(demoButton,show?"Stop demo":"Play demo");
    for (const b of [prev,next]) b.hidden = !(diag || mix);
    txt(prev,diag?"K1 −":"K6 −"); txt(next,diag?"K1 +":"K6 +");
    one("#sp-bits").hidden = auto.hidden = !diag;
    bankButton.disabled = diag || mix;
    for (let i=0;i<16;i++) {
      const p=pads[i], rgb=vm.sim_live_pad_rgb(i);
      color(p,rgb);
      pressed(p,held.has(i));
      const mark = diag ? num(i) : bank || mix ?
        (i<8 ? (bank?"T":"M")+(i+1) : (bank?"M":"S")+(i-7)) : "";
      txt(p.firstElementChild,mark);
    }
    const recent = time-noticed<890 || held.size>0;
    const label = diag ? "Pad test · Tap a pad to hold its light" :
      mix ? "K6 · "+name+" · Mute above, solo below" :
      bank ? "Select track above · Mute below" :
      recent && lastV ? "Pad "+num(lastPad)+" · velocity "+lastV :
      name+(index===3?" · shimmer":" · single glow");
    txt(status,label);
    txt(one("#sp-rgb"),"Pad "+num(lastPad)+" · RGB "+pads[lastPad].dataset.rgb.toUpperCase());
    lcd();
  }
  function send(i,value) {
    if (i===bankKey && page!=="patch") return;
    if (value) held.add(i);
    else if (!held.delete(i)) return;
    if (i===bankKey) panel(0,0,value);
    else {
      panel(3,i,value);
      if (value) { lastPad=i; lastV=value; noticed=time; }
    }
  }
  function cancel() {
    keys.clear();
    show=null;
    for (const i of [...held]) send(i,0);
    noticed=-1000;
  }
  function patch() {
    cancel();
    if (page==="test") tap(2);
    if (page==="mixer") { tap(10); tap(12); }
    page="patch";
  }
  function mixer() {
    if (page!=="mixer") { patch(); tap(10); page="mixer"; }
    else cancel();
  }
  views.forEach((v,i)=>v.onclick=()=>{
    mixer(); turn(5,i-vm.sim_live_pad_mode()); patch(); advance(100); paint();
  });
  globe.onclick=()=>{ if (page==="mixer") patch(); else mixer(); paint(); };
  test.onclick=()=>{
    const active=page==="test";
    patch();
    if (!active) { button(0,1); tap(2); button(0,0); page="test"; }
    paint();
  };
  prev.onclick=()=>{ cancel(); turn(page==="test"?0:5,-1); paint(); };
  next.onclick=()=>{ cancel(); turn(page==="test"?0:5,1); paint(); };
  one("#sp-bits").onclick=()=>{ cancel(); tap(3); paint(); };
  auto.onclick=()=>{ cancel(); tap(1); paint(); };
  function restart(clear) {
    cancel();
    if (!clear) advance(2500);
    vm.sim_boot(clear?3:2);
    lastFrame=undefined;
    page="patch";
    advance(2600);
    paint();
  }
  boot.onclick=()=>restart(false);
  velocity.oninput=()=>txt(one("#sp-strength"),velocity.value);
  demoButton.onclick=()=>{
    const active=!!show;
    patch();
    if (!active) show={index:0,start:time};
    paint();
  };
  function down(owner,i){
    if(show)cancel();
    if(keys.has(owner))return;
    if(!Array.from(keys.values()).includes(i))send(i,i===bankKey?1:Number(velocity.value));
    keys.set(owner,i);paint();
  }
  function up(owner){
    if(!keys.has(owner))return;
    const i=keys.get(owner);keys.delete(owner);
    if(!Array.from(keys.values()).includes(i))send(i,0);
    paint();
  }
  function playControl(button,i) {
    button.addEventListener("pointerdown",e=>{
      if(e.button!==0)return;
      e.preventDefault();button.focus({preventScroll:true});button.setPointerCapture(e.pointerId);
      down("p"+e.pointerId,i);
    });
    for(const ev of ["pointerup","pointercancel","lostpointercapture"]){
      button.addEventListener(ev,e=>up("p"+e.pointerId));
    }
    button.addEventListener("contextmenu",e=>e.preventDefault());
    button.addEventListener("click",e=>{
      if(e.detail||e.pointerType||e.isTrusted&&e.timeStamp-(button.lastKey??-10000)<250)return;
      const owner="tap"+i;
      down(owner,i);setTimeout(()=>up(owner),i===bankKey?1600:250);
    });
    button.addEventListener("keydown",e=>{
      if(e.key!==" "&&e.key!=="Enter")return;
      e.preventDefault();if(!e.repeat){button.lastKey=e.timeStamp;down("native"+e.code,i);}
    });
  }
  pads.forEach(playControl);playControl(bankButton,bankKey);
  document.addEventListener("keydown",e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.repeat||e.isComposing)return;
    if(e.target?.matches?.("input:not([type=range]):not([type=checkbox]),textarea,select,[contenteditable=true]"))return;
    if(!e.code?.startsWith("Key"))return;
    const c=e.code.slice(3),i=c==="B"?bankKey:letters.indexOf(c);
    if(i<0)return;
    e.preventDefault();down("k"+e.code,i);
  });
  document.addEventListener("keyup",e=>{up("k"+e.code);up("native"+e.code);});
  window.addEventListener("blur",()=>{if(keys.size||show){cancel();paint();}});
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)cancel();last=null;
  });
  function refresh(stamp) {
    if (last===null) last=stamp;
    if (!document.hidden && stamp-last>=15) {
      const end = time + Math.min(85,stamp-last);
      last=stamp;
      while (show && show.index<plan.length && show.start+plan[show.index][0]<=end) {
        const [when,i,value]=plan[show.index++];
        const target=show.start+when;
        advance(target-time); time=target;
        if (i<0) { show=null; noticed=-1000; break; }
        send(i,value);
      }
      advance(end-time); time=end;
      paint();
    }
    requestAnimationFrame(refresh);
  }
  restart(true);
  txt(source,"RC4 · 1bfa29e8");
  requestAnimationFrame(refresh);
})();

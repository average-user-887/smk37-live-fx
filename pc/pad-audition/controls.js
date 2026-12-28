// SPDX-License-Identifier: MIT
(function() {
  "use strict";
  const host = document.getElementById("smk-pad-study");
  const one = q => host.querySelector(q);
  const all = q => Array.from(host.querySelectorAll(q));
  const engine=globalThis.SmkLightBench;
  const names={split:"Split rows",together:"Together",steady:"Rainbow glow",d1:"D1 original"};
  const letters="QWERTYUIASDFGHJK";
  const num=i=>String(i+1).padStart(2,"0");
  const txt=(el,v)=>{if(el.textContent!==v)el.textContent=v;};
  const pressed=(el,on)=>{if(el.getAttribute("aria-pressed")!==String(on))el.setAttribute("aria-pressed",on);};
  const make=(parent,tag,cls)=>{
    const node=document.createElement(tag);if(cls)node.className=cls;
    parent.append(node);return node;
  };
  const pads=[],strips={},keys=new Map();
  const status=one("#sp-status"),demoButton=one("#sp-demo"),bankButton=one("#sp-bank");
  const cycle=one("#sp-cycle"),velocity=one("#sp-velocity"),glint=one("#sp-glint");
  const freeze=one("#sp-freeze"),views=all("[data-look]"),meters=all(".sp-readout div");
  const lcd=one("#sp-lcd"),ctx=lcd.getContext("2d",{alpha:false});
  const screen=ctx.createImageData(240,240);
  let vm=null;
  const module=document.getElementById("sp-d1-module");
  if(module){
    try{
      const data=Uint8Array.from(atob(module.textContent.trim()),c=>c.charCodeAt(0));
      vm=engine.reference(data);
      txt(one("#sp-source"),"D1 simulator");
    }catch{txt(one("#sp-source"),"Light model");}
  }
  const sim=engine.create(vm);
  let look="split", paused=matchMedia("(prefers-reduced-motion: reduce)").matches,second=false;
  let time=0,last=null,lastPad=-1,lastV=0,noticed=-9999,show=null;
  const bankKey=16;
  const plan=[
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
  for(const button of views){
    const box=button.querySelector(".sp-mini");
    strips[button.dataset.look]=pads.map(()=>make(box,"i"));
  }

  function display(frame){
    if(vm){
      const pixels=vm.lcd();if(!pixels)return;
      const out=screen.data;
      for(let i=0,j=0;i<pixels.length;i++,j+=4){
        const c=pixels[i];
        out[j]=(c>>11)*255/31;out[j+1]=((c>>5)&63)*255/63;
        out[j+2]=(c&31)*255/31;out[j+3]=255;
      }
      ctx.putImageData(screen,0,0);
    }else{
      ctx.fillStyle="#091216";ctx.fillRect(0,0,240,240);
      const screenText=(s,y,size,color)=>{
        ctx.font="bold "+size+"px monospace";ctx.fillStyle=color;ctx.fillText(s,12,y,216);
      };
      screenText("LIVE FX   /   PRO",34,19,"#71efd8");
      screenText(frame.bank?"KNOB BANK":names[look].toUpperCase(),86,30,"#eafff8");
      screenText(frame.bank?"TRACK "+(frame.track+1):lastPad>=0?"PAD "+num(lastPad):"IDLE",142,39,"#ffdb98");
      screenText(frame.bank?"SELECT / MUTE":lastPad>=0?"VELOCITY "+lastV:"PAD LIGHTS",194,23,"#71efd8");
    }
  }
  // Diffused silicone and a small halo. Display transfer is illustrative.
  const cache=new Map();
  function surface(c) {
    if(cache.has(c))return cache.get(c);
    const peak=Math.max(...c);
    const f=Math.sqrt(peak/engine.MAX);
    const light=c.map(x=>peak?Math.round(255*Math.pow(x/peak,.71)):0);
    const tone={
      light:light.join(","), power:Math.min(.99,1.42*f).toFixed(3),
      shine:(.07*f+.49*f**4).toFixed(3),transfer:(.98*f).toFixed(3),level:(.72*f**2).toFixed(3),
      chip:"rgb("+light.map(x=>Math.round(39+(x-39)*Math.min(1,f*1.72))).join(",")+")"
    };
    cache.set(c,tone);return tone;
  }
  function paint(frame){
    cache.clear();
    const bank=frame.bank,steady=look==="d1"||look==="steady";
    if(host.dataset.bank!==(bank?"yes":"no"))host.dataset.bank=bank?"yes":"no";
    pressed(bankButton,bank);
    for(const mode of Object.keys(strips)){
      const strip=strips[mode];
      for(let i=0;i<16;i++){
        const tone=surface(frame.optical[mode][i]),mini=strip[i];
        if(mini.lastChip!==tone.chip){mini.style.backgroundColor=tone.chip;mini.lastChip=tone.chip;}
      }
    }
    for(let i=0;i<16;i++){
      const pad=pads[i],rgb=frame[look][i];
      const tone=surface(frame.optical[look][i]);
      const id=tone.light+"-"+tone.power+"-"+tone.shine;
      if(pad.lastTone!==id){
        for(const key of ["light","power","shine","transfer","level"])pad.style.setProperty("--"+key,tone[key]);
        pad.lastTone=id;
      }
      pad.lastColor=rgb;
      const mark=bank?(i<8?(frame.track===i?"✓":"")+"T"+(i+1):frame.mute&(1<<(i-8))?"M"+(i-7):""):"";
      txt(pad.firstElementChild,mark);pressed(pad,frame.held[i]);
      if(pad.dataset.bank===undefined||pad.dataset.bank!==host.dataset.bank){
        pad.dataset.bank=host.dataset.bank;
        pad.setAttribute("aria-label",(bank?(i<8?"Select track "+(i+1):"Toggle mute "+(i-7)):"Pad "+num(i))+", key "+letters[i]);
      }
    }
    const lastHit=lastPad>=0&&(time-noticed<890||frame.held.some(Boolean));
    const label=bank?"Tracks above · mute below":lastHit?"Pad "+num(lastPad)+" · velocity "+lastV:
      names[look]+(steady?" · steady":paused?" · paused":" · breathing");
    txt(status,label);
    for(let i=0;i<2;i++){
      const meter=meters[i],value=steady||bank?null:(i&&look==="split"?frame.second:frame.first);
      const fraction=value?value.pwm/255:0;
      const bar=meter.querySelector("b");
      bar.style.transform="scaleX("+fraction+")";
      txt(meter.querySelector("output"),value?String(value.pwm):"—");
    }
    display(frame);
  }
  function update(){
    for(const b of views)pressed(b,b.dataset.look===look);
    const ref=look==="d1",steady=ref||look==="steady";
    cycle.disabled=freeze.disabled=steady;
    glint.disabled=ref;
    glint.checked=ref||second;
    pressed(freeze,paused&&!steady);
    txt(freeze,steady?"Steady idle":paused?"Resume idle":"Pause idle");
    txt(one("#sp-mode"),ref?"D1 · original shimmer":steady?"Static rainbow · new glow":"Color changes at zero");
    txt(one("#sp-strength"),velocity.value);
    txt(one("#sp-speed"),(Number(cycle.value)/10).toFixed(1)+" s");
    sim.setPeriod(Number(cycle.value)*100);
    sim.setGlint(second);
    paint(sim.frame());
  }
  function save() {
    const modelContent={layout:look,periodMs:Number(cycle.value)*100,velocity:Number(velocity.value),secondGlint:second};
    if(window.openai?.setWidgetState)window.openai.setWidgetState({modelContent,privateContent:{paused}}).catch(()=>{});
  }
  function restore(snapshot) {
    const s=snapshot?.modelContent;
    if(s){
      if(Object.hasOwn(names,s.layout))look=s.layout;
      if(Number.isInteger(s.periodMs)&&s.periodMs>=2400&&s.periodMs<=9600)cycle.value=String(s.periodMs/100);
      if(Number.isInteger(s.velocity)&&s.velocity>=1&&s.velocity<=127)velocity.value=String(s.velocity);
      if(typeof s.secondGlint==="boolean")second=s.secondGlint;
    }
    if(typeof snapshot?.privateContent?.paused==="boolean")paused=snapshot.privateContent.paused;
    update();
  }
  function send(i,value){
    if(i===bankKey){sim.setBank(!!value);noticed=-9999;return;}
    if(value){
      sim.press(i,value);lastPad=i;lastV=value;noticed=time;
    }else sim.release(i);
  }
  function demoLabel(){
    txt(demoButton.querySelector("span"),show?"Stop demo":"Play demo");
    demoButton.querySelector("path").setAttribute("d",show?"M2 2H14V14H2Z":"M3 1.5v13L14 8z");
  }
  function cancel(){
    keys.clear();sim.stop();show=null;noticed=-9999;demoLabel();paint(sim.frame());
  }
  function advance(ms) {
    const end=time+ms;
    while(show&&show.index<plan.length&&show.start+plan[show.index][0]<=end){
      const [when,i,value]=plan[show.index++];
      const target=show.start+when;
      sim.advance(target-time,paused);time=target;
      if(i<0){show=null;demoLabel();noticed=-9999;break;}
      send(i,value);
    }
    sim.advance(end-time,paused);time=end;
    paint(sim.frame());
  }
  function down(owner,i){
    if(show)cancel();
    if(keys.has(owner))return;
    if(!Array.from(keys.values()).includes(i))send(i,i===bankKey?1:Number(velocity.value));
    keys.set(owner,i);paint(sim.frame());
  }
  function up(owner){
    if(!keys.has(owner))return;
    const i=keys.get(owner);keys.delete(owner);
    if(!Array.from(keys.values()).includes(i))send(i,0);
    paint(sim.frame());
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
  window.addEventListener("blur",()=>{if(keys.size)cancel();});
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)cancel();last=null;
  });
  demoButton.onclick=()=>{
    if(show){cancel();return;}
    cancel();show={index:0,start:time};demoLabel();advance(0);
  };
  views.forEach(button=>button.onclick=()=>{look=button.dataset.look;update();save();});
  velocity.oninput=cycle.oninput=update;
  velocity.onchange=cycle.onchange=save;
  glint.onchange=()=>{second=glint.checked;update();save();};
  freeze.onclick=()=>{paused=!paused;update();save();};
  restore(window.openai?.widgetState);
  window.addEventListener("openai:set_globals",e=>{
    if(e.detail?.globals?.widgetState)restore(e.detail.globals.widgetState);
  });
  function tick(stamp){
    if(last===null)last=stamp;
    if(!document.hidden&&stamp-last>=15){
      // Keep at least one dark frame at the fastest setting, even after a stall.
      advance(Math.min(80,stamp-last));last=stamp;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();

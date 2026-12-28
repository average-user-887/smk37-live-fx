// SPDX-License-Identifier: MIT
// Host-only LED audition. The browser never connects to a MIDI or USB device.
(function(root) {
  "use strict";
  const PALETTE = [
    ["Lagoon", 0x00e2ff], ["Orchid", 0xa646ff], ["Tangerine", 0xff6309],
    ["Mint", 0x14ff98], ["Rose", 0xff236c], ["Ocean", 0x2860ff],
    ["Honey", 0xffb512], ["Iris", 0x624bff]
  ];
  const RAINBOW = [0x0f0001,0x0f0500,0x0e0c00,0x030f00,0x000d0f,0x01040f,0x08000f,0x0f0009];
  const SHAPE = [32,32,31,27,23,21,23,27,29,27,24,21,19,18];
  const IDLE = 15, MAX = 48;
  const HOLD_MS = 48, SETTLE_MS = 192, RELEASE_MS = 288;
  const padIndices = Array.from({length:16}, (_,i)=>i);
  const bytes = rgb => [(rgb>>>16)&255, (rgb>>>8)&255, rgb&255];
  const pack = ([r,g,b]) => (Math.round(r)<<16)|(Math.round(g)<<8)|Math.round(b);
  const mix = (a,b,f) => {
    const x=bytes(a),y=bytes(b);
    return pack(x.map((v,i)=>v+(y[i]-v)*f));
  };
  const clamp = f => Math.max(0, Math.min(1, f));
  const ease = f => f*f*(3-2*f);
  const scaled = (color,peak) => pack(bytes(color).map(x=>x*peak/255));

  // The 8-bit envelope is separate from the proposed per-channel drive limits.
  // Change the palette index at the cycle boundary, even if a frame was skipped.
  // The first and last 2% are black. At the fastest tempo this is a 96 ms seam.
  function row(cycles,bottom,split) {
    const offset=bottom && split;
    const pos=cycles+(offset?0.5:0);
    const turn=Math.floor(pos), phase=pos-turn;
    const index=(turn+(offset?4:0))%PALETTE.length;
    const [name,color]=PALETTE[index];
    const part=clamp((phase-.02)/.96);
    const pwm=Math.round(255*Math.sin(Math.PI*part)**2);
    // Keep all 256 envelope values for the optical preview. Rounding to the
    // current D1 idle budget too early would leave just 16 brightness levels.
    const linear=bytes(color).map(x=>x*IDLE*pwm/(255*255));
    return {turn,phase,pwm,color,name,linear,rgb:pack(linear)};
  }
  function glow(hue,v,age,glint) {
    const force=(v-1)/126;
    const peak=20+28*force;
    const hold=16+14*force;
    const attack=1-ease(clamp((age-HOLD_MS)/SETTLE_MS));
    const second=glint?Math.max(0,1-Math.abs(age-152)/58):0;
    const amount=Math.min(1,attack+second*.46);
    const gain=hold+(peak-hold)*amount;
    // Keep the hue, add a small pale core only on stronger strokes.
    const lift=.48*force*force*amount;
    return scaled(mix(hue,0xffffff,lift),gain);
  }
  // Bit-compatible reference to the Live FX D1 host logic, used without WASM.
  function referenceGain(v,age) {
    const tick=Math.floor(age/16);
    const wave=(tick-SHAPE.length)&63;
    const env=SHAPE[tick]??(18+((wave<32?wave:63-wave)>>2));
    return ((8+((v*24+64)>>7))*env+16)>>5;
  }
  function rainbow(i,hit,t) {
    const rgb=RAINBOW[i%8];
    if(!hit)return rgb;
    const age=(hit.release??t)-hit.start;
    let gain=referenceGain(hit.velocity,age);
    if(hit.release!==null){
      const ticks=Math.floor((t-hit.release)/16);
      gain=ticks>=16?0:((gain*(16-ticks)+8)>>4);
    }
    const add=Math.max(0,gain-20)>>2;
    return pack(bytes(rgb).map(c=>((c*(16+gain))>>4)+add));
  }
  function create(native=null) {
    let now=0,cycles=.25,period=4800,glint=false,bank=false,track=0;
    let mute=(1<<5)|(1<<6);
    const voices=Array(16).fill(null), controls=new Set();
    function advance(ms,paused=false) {
      if(!Number.isFinite(ms)||ms<0)throw RangeError("Invalid time");
      now+=ms;
      if(!paused)cycles+=ms/period;
      for(let i=0;i<16;i++){
        const h=voices[i];
        if(h&&h.release!==null&&now-h.release>=RELEASE_MS)voices[i]=null;
      }
      if(native)native.step(ms);
    }
    function setPeriod(ms) {
      if(!Number.isFinite(ms)||ms<2400||ms>9600)throw RangeError("Breath length");
      period=ms;
    }
    function setBank(pressed) {
      if(!!pressed===bank)return;
      bank=!!pressed;
      if(native)native.event(0,0,bank?1:0);
    }
    function press(i,v) {
      if(!Number.isInteger(i)||i<0||i>15||!Number.isInteger(v)||v<1||v>127)throw RangeError("Pad or velocity");
      if(controls.has(i)||(voices[i]&&voices[i].release===null))release(i);
      if(native)native.event(3,i,v);
      if(bank){
        controls.add(i);
        voices[i]=null;
        if(i<8)track=i;
        else mute^=1<<(i-8);
        return;
      }
      const base=bytes(RAINBOW[i%8]);
      voices[i]={velocity:v,start:now,release:null,glint,
        steady:pack(base.map(c=>255*c/Math.max(...base))),
        split:row(cycles,i>=8,true).color,together:row(cycles,false,false).color};
    }
    function release(i) {
      if(!Number.isInteger(i)||i<0||i>15)throw RangeError("Pad");
      if(controls.delete(i)){
        if(native)native.event(3,i,0);
        return;
      }
      const hit=voices[i];
      if(!hit||hit.release!==null)return;
      if(native)native.event(3,i,0);
      hit.release=now;
    }
    function stop() {
      padIndices.forEach(release);
      setBank(false);
    }
    function frame() {
      const first=row(cycles,false,true),second=row(cycles,true,true);
      const live=native?native.colors():null;
      const overlay=bank?(live||padIndices.map(i=>i<8?
        (i===track?0x183030:0x041010):
        (mute&(1<<(i-8))?0x301008:0x081808))):null;
      function color(i,key) {
        const idle=key==="steady"?bytes(RAINBOW[i%8]):key==="split"&&i>=8?second.linear:first.linear;
        const h=voices[i];
        if(!h)return idle;
        const lit=bytes(glow(h[key],h.velocity,(h.release??now)-h.start,h.glint));
        if(h.release===null)return lit;
        const amount=ease(clamp((now-h.release)/RELEASE_MS));
        return lit.map((c,j)=>c+(idle[j]-c)*amount);
      }
      const d1=overlay||live||padIndices.map(i=>rainbow(i,voices[i],now));
      const optical={d1:d1.map(bytes)};
      for(const key of ["split","together","steady"])
        optical[key]=overlay?optical.d1:padIndices.map(i=>color(i,key));
      return {now,period,bank,track,mute,first,second,
        optical,d1,split:optical.split.map(pack),together:optical.together.map(pack),
        steady:optical.steady.map(pack),
        held:voices.map((h,i)=>controls.has(i)||!!(h&&h.release===null))};
    }
    return {press,release,setBank,setPeriod,advance,stop,frame,setGlint:v=>{glint=!!v;}};
  }
  // Optional local D1 simulator. No imports, host audio, device MIDI or storage.
  function reference(bytes) {
    const module=new WebAssembly.Module(bytes);
    if(WebAssembly.Module.imports(module).length)throw Error("Expected an isolated module");
    const e=new WebAssembly.Instance(module,{}).exports;
    e._initialize();e.sim_boot(3);
    const samples=e.sim_block_frames();
    if(samples!==128)throw Error("Unexpected simulation block");
    let fraction=0,lastRevision=-1;
    function step(ms) {
      fraction+=44.1*ms;
      while(fraction>=samples){e.sim_render();fraction-=samples;}
    }
    step(2600);
    function event(kind,id,value) {
      if(e.sim_smk37(kind,id,value)!==0)throw Error("Input rejected");
    }
    function colors(){return padIndices.map(i=>e.sim_live_pad_rgb(i));}
    if(colors().some((rgb,i)=>rgb!==RAINBOW[i%8]))throw Error("Expected D1 boot palette");
    function lcd() {
      const rev=e.sim_frame_revision();
      if(lastRevision===rev)return null;
      lastRevision=rev;
      return new Uint16Array(e.memory.buffer,e.sim_pixels(),240*240);
    }
    return {step,event,colors,lcd};
  }
  const api={create,reference,row,glow,bytes,RAINBOW,RELEASE_MS,IDLE,MAX};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.SmkLightBench=api;
})(globalThis);

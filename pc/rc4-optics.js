// SPDX-License-Identifier: MIT
// Numeric RGB means only. Timing, focus, camera exposure and occlusion
// affect optical evidence. A measured response cannot certify a pad sensor.
(function(root) {
  "use strict";
  const median=a=>{const b=a.slice().sort((i,j)=>i-j);return (b[(b.length-1)>>1]+b[b.length>>1])/2;};
  const any=p=>Math.max(...p);
  const delta=(p,d)=>p.map((x,k)=>Math.max(0,x-d[k]));
  const channels=group=>[0,1,2].map(k=>Math.round(median(group.map(p=>p[k]))));
  const dist=(a,b)=>Math.max(...a.map((v,j)=>Math.abs(v-b[j])));
  const numbers=(a,threshold)=>a.flatMap((n,i)=>n>=threshold?[i+1]:[]);
  function samples(frames,ms) {
    if (!Array.isArray(frames) || frames.length<ms/125 || frames[0][0]>260 ||
        frames.at(-1)[0]<ms-190 || frames.some(([t,f],i)=>{
          const gap=i?t-frames[i-1][0]:0;
          return !Number.isFinite(t) || t<0 || (i&&gap<=0) || gap>225 || f.length!==16 ||
            f.some(p=>p.length!==3||p.some(x=>!Number.isInteger(x)||x<0||x>255));
        }))throw Error("Not enough continuous video for an optical result.");
  }
  function glow(frames,ref) {
    samples(frames,32768);
    // Anchor to the USB acknowledgment. Estimate capture lag from the
    // all-pad brightness envelope, independent of which pad won.
    const raw=frames.map(([t,f])=>[t,f.map((p,i)=>delta(p,ref.dark[i]))]);
    let lag=0,best=-Infinity;
    for(let d=-50;d<=400;d+=10){
      let hi=0,lo=0,n=0,m=0;
      for(const [t,f] of raw){
        const dt=(t-d+1024)%1024;
        const peak=Math.max(...f.map(any));
        if(dt>=10 && dt<220){hi+=peak;n++;}
        if(dt>=540 && dt<990){lo+=peak;m++;}
      }
      if(n&&m&&hi/n-lo/m>best){best=hi/n-lo/m;lag=d;}
    }
    const strikes=[];
    for(let k=0;k<32;k++){
      const expected=k>>1;
      const window=raw.filter(([t])=>t>=k*1024+lag&&t<(k+1)*1024+lag);
      const slice=(a,b)=>window.filter(([t])=>t-k*1024-lag>=a && t-k*1024-lag<b);
      // The blue-row test ends on a row change. A camera may still have
      // that entire row queued when the first glow is acknowledged. Only
      // reject the leading full-row signature, never an isolated neighbor.
      const rise=slice(0,270), off=slice(660,970);
      let carried=0;
      if(k===0)for(const [t,f] of rise) {
        if(t-lag>=140)break;
        const row=[0,0];
        f.forEach(([r,g,b],i)=>{
          if(b>=ref.threshold[i] && b-Math.max(r,g)>=12)row[i>>3]++;
        });
        if(Math.max(...row)<6 || Math.min(...row)>1)break;
        carried++;
      }
      const on=rise.slice(carried);
      if(on.length<2||off.length<2)throw Error("Missing glow samples. Check the camera frame rate.");
      const base=Array.from({length:16},(_,i)=>channels(off.map(([,f])=>f[i])));
      const peaks=base.map((p,i)=>Math.max(...on.map(([,f])=>any(delta(f[i],p)))));
      const peakEnergy=Math.max(...on.map(([,f])=>delta(f[expected],base[expected]).reduce((a,b)=>a+b,0)));
      const threshold=Math.max(24,.65*Math.max(...peaks));
      const seen=numbers(peaks,threshold);
      const neighbors=peaks.flatMap((v,i)=>i!==expected&&v>=Math.max(32,peaks[expected]*.48)?[i+1]:[]);
      const returns=any(base[expected])<=Math.max(ref.threshold[expected],.35*peaks[expected]);
      strikes.push({pad:expected+1,velocity:k%2?120:24,peakEnergy,peaks,seen,neighbors,returns,carried,
        matched:seen.length===1 && seen[0]===expected+1 && !neighbors.length && returns});
    }
    const stronger=strikes.filter((v,k)=>k%2&&v.peakEnergy>strikes[k-1].peakEnergy+12).length;
    return {lagMs:lag,matched:strikes.filter(s=>s.matched).length,stronger,observations:32,strikes};
  }
  function tracks(frames,ref,track) {
    samples(frames,2600);
    const stable=frames.filter(([t])=>t>=500 && t<2400);
    const rgb=ref.dark.map((p,i)=>channels(stable.map(([,f])=>f[i])));
    const values=rgb.slice(0,8).map((p,i)=>delta(p,ref.dark[i]).reduce((a,b)=>a+b,0));
    const ranked=values.slice().sort((a,b)=>b-a);
    const winner=ranked[0]-ranked[1]>=24?values.indexOf(ranked[0])+1:null;
    const unsteady=rgb.map((p,i)=>stable.filter(([,f])=>dist(p,f[i])>=55).length);
    const unstable=numbers(unsteady,Math.max(2,stable.length*.12));
    return {track,seen:winner,unstable,rgb,matched:winner===track&&!unstable.length};
  }
  function rows(frames,ref) {
    samples(frames,38400);
    const opposite=Array(16).fill(0), different=Array(16).fill(0);
    const counts=[0,0], cycles=[new Set(),new Set()];
    let clear=0;
    for(const [t,f] of frames){
      if(t<350 || t>=38400)continue;
      const lit=f.map((p,i)=>delta(p,ref.dark[i]));
      const refs=[channels(lit.slice(0,8)),channels(lit.slice(8))];
      // The median remains stable with one or two bad edge positions.
      const contrast=dist(...refs);
      if(contrast<50)continue;
      clear++;
      const top=any(refs[0]),bottom=any(refs[1]);
      if(Math.abs(top-bottom)>=42) {
        const row=+(bottom>top); counts[row]++;cycles[row].add(Math.floor(t/4800));
      }
      lit.forEach((v,i)=>{
        const own=dist(v,refs[i>>3]),other=dist(v,refs[1-(i>>3)]);
        if(own>=Math.max(45,.53*contrast))different[i]++;
        if(own>=50 && other<=Math.max(30,.37*contrast) && own-other>=32)opposite[i]++;
      });
    }
    const adequate=clear>=75 && counts.every(n=>n>=24) && cycles.every(c=>c.size>=5);
    const flagged=numbers(different,Math.max(4,clear*.06));
    const crossed=numbers(opposite,Math.max(3,clear*.02));
    return {frames:frames.length,clear,dominant:counts,cycles:cycles.map(c=>c.size),opposite,different,flagged,crossed,
      adequate,matched:adequate&&!flagged.length&&!crossed.length};
  }
  root.RC4Optics=Object.freeze({glow,tracks,rows});
})(globalThis);

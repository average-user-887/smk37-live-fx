// SPDX-License-Identifier: MIT
'use strict';
const {assert,panel}=require('./panel-rig.cjs');
const {e,data,turn,press,release,tap,wait,hold,key,pad,hit,play,steps,step,arrows,boot,status,labels,has,stats,box,guide,patch,setup,user,save,project,arrive,knobs,source,track,page,role,keys,pads,isPad,stepPads,cursor,playing,writing,length,pending}=panel();
// Touch all families and all source engines through the actual button stream.
let maxOps=0,maxText=0,frames=0;
function bounds(){
  ++frames;maxOps=Math.max(maxOps,stats(1));maxText=Math.max(maxText,stats(2));
  assert.equal(stats(0),0,labels().join('|'));
}
function sweep(n,repeat=1){
  for(let i=0;i<n;++i){
    const original=page(),start=labels()[5];
    for(let k=1;k<=4;k++){
      turn(k,-127);bounds();turn(k,127);bounds();
    }
    turn(5,-16);bounds();assert.equal(page(),original);
    tap(3);bounds();
  }
}
for(const t of [1,2,3,4,5,8]){
  boot();
  if (t===5 || t===8) {tap(7);if(t===5)turn(6,-3)}
  else if (t>1)turn(6,t-1);
  assert.equal(track(),t);bounds();
  if(isPad())for(let n=1;n<=16;++n){hit(n);bounds()}
  tap(13);bounds();hold(13);
  if(t===1){
    for(let part=1;part<=8;++part){
      hit(part);bounds();sweep(part<7?6:part===7?2:1);
    }
  }else if(t===8 || t===5){
    for(let part=1;part<=(t===5?8:11);++part){
      hit(part);bounds();sweep(t===5?2:5);
    }
    if(t===8){turn(7,15);sweep(5)}
  }else sweep(6);
  tap(9);sweep(t===1?3:2);hold(6);sweep(2);
  tap(15);sweep(7);tap(14);sweep(7);
  tap(10);sweep(1);bounds();tap(12);bounds();
}
console.log('PASS',frames,'knob extremes on six engines and FM operators, largest scene',maxOps,'commands,',maxText,'bytes');
let seed=0x5ca1001;
const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>10)%n};
const operations=Number(process.argv[3]||2000),trace=[];
for(let i=0;i<operations;i++){
  if(i%240===0)boot();
  const kind=rand(16),id=rand(18),value=rand(2)?127:-127;
  trace.push([kind,id,value,page(),track(),stats(3)]);
  try{
    if(kind<5)tap(id);
    else if(kind===5)hold([6,7,13,15,16][id%5]);
    else if(kind===6)hit(id%16+1);
    else if(kind===7)play(id*2);
    else if(kind===8)setup(id);
    else if(kind===9)tap(3,1+id%3);
    else turn(1+id%8,kind===10?1:value);
    bounds();
  } catch(err){ console.log(trace.slice(-12));throw err; }
}
console.log('PASS',operations,'seeded operations and bounds, largest scene',maxOps,maxText);

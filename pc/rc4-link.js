// SPDX-License-Identifier: MIT
// Pro bench only. Two read-only OPEN probes and six volatile light selections.
// No updater dependency. No general-purpose MIDI output function is exported.
(function (root) {
  "use strict";
  const stages = Object.freeze({chase:1, parity:24, glow:28, tracks:29, rows:30, exit:0});
  const header = [240,125,70,77,2];
  const check = (v,reason) => { if (!v) throw Error(reason); };
  function pack(bytes) {
    const out = [];
    let value = 0, bits = 0;
    for (const b of bytes) {
      value |= b << bits;
      bits += 8;
      while (bits >= 7) { out.push(value & 127); value >>>= 7; bits -= 7; }
    }
    if (bits) out.push(value);
    return out;
  }
  function unpack(bytes) {
    const out = [];
    let value = 0, bits = 0;
    for (const b of bytes) {
      if (b > 127) return null;
      value |= b << bits;
      bits += 7;
      if (bits >= 8) { out.push(value & 255); value >>>= 8; bits -= 8; }
    }
    return bits >= 7 || value ? null : out;
  }
  const total = a => a.reduce((x,y) => x+y,0);
  const bytes = a => Uint8Array.from(a);
  function probe(cmd) {
    check(cmd===17 || cmd===49,"Unexpected query");
    return bytes([240,...pack([0,89,cmd,0,0,0,255]),247]);
  }
  function reply(cmd,b) {
    if (b.length<10 || b.length>80 || b[0]!==240 || b[b.length-1]!==247) return null;
    const r=unpack(b.slice(1,-1));
    if (!r || r[0] || r[1]!==89 || r[2]!==cmd || r[3]!==r.length-7 || r[4] || r[5] ||
        (total(r.slice(6))&255)!==255) return null;
    return r.slice(6,-1);
  }
  function ledFrame(mode,token) {
    const b=[...header,62,token&127,token>>7,...pack([76,69,68,52,mode])];
    return bytes([...b,(-total(b.slice(1)))&127,247]);
  }
  function ack(token,b) {
    if (b.length<12 || b.length>16 || !header.every((n,i)=>b[i]===n) || b[5]!==126 ||
        b[6] !== (token&127) || b[7] !== token>>7 || b[b.length-1]!==247 ||
        b[b.length-2]>127 || (total(b.slice(1,-1))&127)) return null;
    return unpack(b.slice(8,-2));
  }
  const candidate=p=>p.state==="connected" &&
    /^(?:(?:USB|SINCO)[ -]?MIDI|SMK[ -]?37 Pro(?:[ -]?(?:USB|MIDI))?)(?: \d+)?$/i.test(p.name||"");
  function unique(access) {
    const ins=[...access.inputs.values()].filter(candidate);
    const outs=[...access.outputs.values()].filter(candidate);
    check(ins.length===1 && outs.length===1,
      "Connect one Pro over USB and close the updater. No unique MIDI pair.");
    const [input,output]=[ins[0],outs[0]];
    const norm=p=>p.name.toLowerCase().replace(/[- ]/g,"").replace(/\d+$/,"");
    check(norm(input)===norm(output) && (!input.manufacturer||!output.manufacturer||
      input.manufacturer===output.manufacturer),"The USB MIDI ports do not match.");
    return [input,output];
  }
  async function connect(access,build) {
    check(/^[0-9a-f]{64}$/.test(build),"Missing RC4 build ID");
    const [input,output]=unique(access);
    let active=false, closed=false, pending=null, token=(Date.now()%16000)+1;
    // Do not resume a diagnostics session across a reboot. A browser can
    // recycle the port object, and the loader has a different SysEx protocol.
    let detached=false;
    const lost=p=>p.state!=="connected" || (p.connection && p.connection!=="open");
    function onState(event) {
      if((event.port===input || event.port===output) && lost(event.port)) {
        detached=true;
        if(pending)pending();
      }
    }
    function connected(){
      check(!detached && !lost(input) && !lost(output),"USB connection changed. Recheck the Pro build.");
      const now=unique(access);
      check(!closed && now[0]===input && now[1]===output,"USB connection changed");
    }
    function exchange(data,match) {
      connected();
      check(!pending,"Previous USB request still pending");
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>end(null,Error("USB reply timed out")),1600);
        const end=(result,err)=>{
          clearTimeout(timer);
          input.removeEventListener("midimessage",receive);
          pending=null;
          if (err) reject(err);
          else resolve(result);
        };
        function receive(event) {
          const result=match(event.data);
          if (result) end(result);
        }
        pending=()=>end(null,Error("USB check canceled"));
        input.addEventListener("midimessage",receive);
        try { output.send(data); } catch (e) { end(null,e); }
      });
    }
    async function stage(name) {
      check(Object.hasOwn(stages,name) && (name==="chase" ? !active : active),"Invalid test transition");
      const mode=stages[name];
      token=token%16383+1;
      const t=token;
      // The first acknowledgement can be lost after the keyboard has started.
      // Keep exit armed in that case as well.
      if (name==="chase") active=true;
      const a=await exchange(ledFrame(mode,t),b=>ack(t,b));
      if (a[0] && name==="chase") active=false;
      check(a.length===4 && !a[0] && a[1]===mode && a[2]<=3 && a[3]<8,
        "RC4 declined the test. Start at PATCH ON with the pads released and step mode off.");
      if (name==="exit") active=false;
      return {preset:a[2],track:a[3]+1};
    }
    async function close() {
      if(closed)return;
      if(pending)pending();
      let error=null,exit=null;
      try { if(active)exit=await stage("exit"); } catch(e) { error=e; }
      closed=true;
      access.removeEventListener?.("statechange",onState);
      await Promise.allSettled([input.close(),output.close()]);
      if(error)throw error;
      return exit;
    }
    try {
      await input.open();
      await output.open();
      access.addEventListener?.("statechange",onState);
      const id=await exchange(probe(17),b=>reply(17,b));
      check(id.length===27 && /^SMK-37 Pro_8000001\0*$/.test(String.fromCharCode(...id)),
        "This is not a running SMK-37 Pro OPEN application");
      const cap=await exchange(probe(49),b=>reply(49,b));
      check(cap.length===47 && [70,77,67,49,1,8,0,1,0,2,0,0,16,0].every((v,i)=>cap[i]===v) &&
        !cap[46] && cap.slice(14,46).map(x=>x.toString(16).padStart(2,"0")).join("")===build,
        "Expected the exact RC4 Pro build in its normal state. No lights were started.");
      return {stage,close,connected};
    } catch (error) { await close(); throw error; }
  }
  root.RC4Link=Object.freeze({connect});
})(globalThis);

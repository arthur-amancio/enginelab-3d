// Instrumentação nativa exclusiva dos testes: associa WAV decodificado ao seu RPM
// e observa playbackRate + ganho reais. Não lê a implementação nem inventa áudio.
export async function installAudioProbe(page,key){
  await page.addInitScript(key=>{
    const C=window.AudioContext,fetchOriginal=window.fetch;
    const bytes=new WeakMap(),decoded=new WeakMap();
    const probe={context:null,analysers:[],sources:[],listeningTest:false};window[key]=probe;
    window.fetch=async(...args)=>{
      const response=await fetchOriginal(...args),url=response.url;
      const match=url.match(/audio\/([^/]+)\/rpm_(\d+)\/load_(\d+)\.wav/);
      if(match){const original=response.arrayBuffer.bind(response);response.arrayBuffer=async()=>{const buffer=await original();bytes.set(buffer,{profileId:match[1],rpm:Number(match[2]),load:Number(match[3])/100});return buffer;};}
      return response;
    };
    window.AudioContext=class extends C{
      constructor(...args){super(...args);probe.context=this;}
      createAnalyser(){const node=super.createAnalyser();probe.analysers.push(node);return node;}
      async decodeAudioData(buffer){const meta=bytes.get(buffer),result=await super.decodeAudioData(buffer);if(meta)decoded.set(result,meta);return result;}
      createBufferSource(){const node=super.createBufferSource(),start=node.start.bind(node),connect=node.connect.bind(node),stop=node.stop.bind(node);const record={node,gain:null,meta:null,stop:Infinity};
        node.connect=(dest,...args)=>{if(dest instanceof GainNode)record.gain=dest;return connect(dest,...args);};
        node.start=(...args)=>{record.meta=decoded.get(node.buffer);probe.sources.push(record);return start(...args);};
        node.stop=(when=0)=>{record.stop=when;return stop(when);};return node;
      }
    };
    probe.snapshot=n=>{
      const now=probe.context?.currentTime??0,active=probe.sources.filter(v=>v.meta&&v.stop>now&&v.gain?.gain.value>.005);
      const total=active.reduce((s,v)=>s+v.gain.gain.value,0),rpm=active.reduce((s,v)=>s+v.meta.rpm*v.node.playbackRate.value*v.gain.gain.value,0)/Math.max(total,1e-9);
      return {profileId:active.sort((a,b)=>b.gain.gain.value-a.gain.gain.value)[0]?.meta.profileId,firingFrequency:rpm*n/120,activeSources:active.length,pitchRPM:rpm,sourceGains:total};
    };
  },key);
}

// Check the actual terrain grids, Blender pivots and aircraft paths after an offline restart.
const {chromium,webkit}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const safari=process.argv.includes('--webkit');
  const browser=safari?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const p=await browser.newPage({viewport:{width:1024,height:768},isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(process.argv.find(arg=>arg.startsWith('http'))||'http://127.0.0.1:4197/');
    await p.waitForFunction(()=>navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    await p.locator('#volcano').tap();
    await p.locator('[data-id="mustang"]').tap();
    await p.waitForSelector('#hud');
    const result=await p.evaluate(async()=>{
      const {heightAt}=await import('./world.js');
      const {airports,wrapX,wrapZ}=await import('./routes.js');
      const {lap,circuit,patrol,airway,parallel,makeSkyTraffic}=await import('./sky.js');
      const {Scene,Vector3}=await import('./engine.js');
      function check(ok,label){if(!ok)throw new Error(label)}
      const distance=(a,b)=>Math.hypot(wrapX(a.x-b.x),wrapZ(a.z-b.z),a.y-b.y);
      let samples=0;
      for(const port of airports){
        const paths=[t=>circuit(t*72),t=>patrol(t,false),t=>patrol(t,true),
          ...[0,1,2].map(n=>airway(port,n,heightAt))];
        for(const [i,path] of paths.entries()){
          let last=path(0);
          for(let j=1;j<=2600;j++){
            const state=path(j*.05),{x,y,z}=state;
            check(distance(last,state)<12,'Discontinuous path '+i);
            check(Object.values(state).every(Number.isFinite),'Non-finite pose');
            const hill=heightAt(x,port.z+z);
            check(hill===0||y-hill>45,port.id+' terrain conflict '+i);
            if(i===0&&y<1){
              check(x===parallel&&z<100&&z> -1850,'Runway alignment');
              check(state.gear===1,'Gear retracted during touchdown');
            }
            if(i===1&&x< -410)check(y>95,'Helicopter over skyline');
            if(i===2)check(y>170&&z> -2840,'Cable clearance');
            last=state;samples++
          }
        }
      }
      check(distance(circuit(0),circuit(lap))<.001,'Circuit seam');
      check(circuit(1050).y===0&&circuit(4100).gear===0,'Takeoff');
      const scene=new Scene(),position=new Vector3(0,142,-1100);
      const step=await makeSkyTraffic(scene,heightAt);
      step({position},0);
      const snapshot=()=>{
        const data=[];
        scene.traverseVisible(o=>{
          if(!o.isMesh)return;
          data.push(...o.position.toArray(),...o.rotation.toArray().slice(0,3));
          if(!o.frustumCulled)data.push(...o.geometry.attributes.position.array.slice(0,18))
        });
        return JSON.stringify(data)
      };
      for(const name of ['MainRotor','TailRotor','Undercarriage'])check(scene.getObjectByName(name),name);
      const first=snapshot();
      step({position},0);check(snapshot()===first,'Movement with no elapsed time');
      step({position},.12);check(snapshot()!==first,'Traffic did not animate');
      return samples
    });
    fs.mkdirSync('.qa',{recursive:true});
    const b=await p.locator('#slot').boundingBox();
    await p.touchscreen.tap(b.x+b.width/2,b.y);
    await p.waitForSelector('#land',{state:'visible',timeout:60000});
    await p.waitForTimeout(1400);
    await p.screenshot({path:'.qa/traffic.jpg',quality:94});
    await p.locator('#pause').tap();
    const before=await p.locator('#view').screenshot();
    await p.waitForTimeout(330);
    assert.deepEqual(await p.locator('#view').screenshot(),before);
    await p.locator('#resume').tap();
    assert.deepEqual(errors,[]);
    console.log(result+' offline traffic positions, gear, rotors, takeoff and pause passed')
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

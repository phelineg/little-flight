// A real-time, hands-off circuit with no steering. Every leg crosses an airport boundary.
const {chromium,webkit}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const safari=process.argv.includes('--webkit');
  const browser=safari?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    fs.mkdirSync('.qa',{recursive:true});
    const p=await browser.newPage({viewport:{width:1024,height:768},isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await p.goto(process.argv.find(arg=>arg.startsWith('http'))||'http://127.0.0.1:4197/');
    await p.waitForFunction(()=>navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    const tap=id=>p.locator('#'+id).tap();
    const shot=n=>p.screenshot({path:'.qa/route-'+n+'.jpg',quality:92});
    const select=async id=>p.locator('[data-id="'+id+'"]').tap();
    await p.waitForSelector('#ports');
    await p.setViewportSize({width:768,height:1024});
    await tap('snow');
    assert.equal(await p.getAttribute('#snow','aria-pressed'),'true');
    await shot('menu');
    await select('mustang');
    await p.waitForSelector('#hud');
    assert.equal(await p.getAttribute('#place','data-port'),'snow');
    await shot('snow-portrait');
    await tap('pause');await tap('change');
    await p.setViewportSize({width:1024,height:768});
    await tap('volcano');
    await select('blackbird');
    for(const [from,to] of [['volcano','snow'],['snow','harbour'],['harbour','volcano']]){
      await p.waitForSelector('#hud');
      await p.waitForFunction(id=>document.querySelector('#place').dataset.port===id,from);
      await shot(from+'-start');
      const b=await p.locator('#slot').boundingBox();
      await p.touchscreen.tap(b.x+b.width/2,b.y);
      await p.waitForSelector('#land',{state:'visible',timeout:60000});
      await shot(from+'-flight');
      await p.waitForSelector('#pin[data-port="'+to+'"]',{timeout:60000});
      await p.waitForSelector('#place[data-port="'+to+'"]',{timeout:60000});
      await shot(to+'-arrival');
      await tap('land');
      await p.waitForSelector('#arrived',{state:'visible',timeout:75000});
      assert.equal(await p.innerText('#arrived'),await p.innerText('#'+to+' span'));
      assert.equal(await p.innerText('#altitude'),'0');
      assert.equal(await p.innerText('#speed'),'0');
      await shot(to+'-landed');
      assert.deepEqual(errors,[]);
      console.log('Offline flight from '+from+' to '+to+' passed');
      await tap('restart')
    }
    await tap('pause');await tap('change');
    assert.equal(await p.getAttribute('#volcano','aria-pressed'),'true');
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

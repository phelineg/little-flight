// End-to-end assisted flight for each plane, switching through the landing menu.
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
    await p.waitForSelector('.pick');
    await p.waitForFunction(()=>navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    const tap=id=>p.locator('#'+id).tap();
    const shot=(id,state)=>p.screenshot({path:'.qa/'+id+'-'+state+'.jpg',quality:90});
    for(const id of ['mustang','blackbird','b52','concorde']){
      const button=p.locator('[data-id="'+id+'"]');
      const name=(await button.innerText()).trim();
      await button.tap();
      await p.waitForSelector('#hud');
      assert.equal(await p.textContent('#aircraft'),name);
      assert.equal(await p.getAttribute('#throttle','aria-valuenow'),'0');
      await shot(id,'ready');
      const b=await p.locator('#slot').boundingBox();
      await p.touchscreen.tap(b.x+b.width/2,b.y);
      await p.waitForSelector('#land',{state:'visible',timeout:60000});
      assert.ok(Number(await p.innerText('#altitude'))>=125);
      assert.equal(await p.getAttribute('#gear','aria-pressed'),'false');
      await p.waitForTimeout(1700);
      await shot(id,'cruise');
      await tap('gear');assert.equal(await p.getAttribute('#gear','aria-pressed'),'true');
      await tap('land');
      await p.waitForSelector('#menu',{state:'visible',timeout:75000});
      assert.equal(await p.innerText('#title'),'Nice landing!');
      assert.equal(await p.innerText('#altitude'),'0');
      assert.equal(await p.innerText('#speed'),'0');
      await tap('change');
      await p.waitForSelector('#hangar');
      assert.deepEqual(errors,[]);
      console.log(name+' completed an offline flight and returned to the chooser.');
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

// Run against a local HTTP server rooted at docs.
const {chromium,webkit}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const wk=process.argv.includes('--webkit');
 const browser=wk?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  fs.mkdirSync('.qa',{recursive:true});
  const p=await browser.newPage({viewport:{width:1024,height:768},isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,320))});
  p.setDefaultTimeout(30000);
  const shot=async n=>p.screenshot({path:'.qa/concorde-'+n+'.jpg',quality:94});
  const tap=id=>p.locator('#'+id).tap();
  const ready=async()=>p.waitForSelector('#loading',{state:'hidden'});
  await p.goto(process.argv.find(arg=>arg.startsWith('http'))||'http://127.0.0.1:4197/');
  await p.waitForSelector('.pick');
  assert.equal(await p.title(),'Little Flight');
  await shot('hangar');
  await p.waitForFunction(()=>navigator.serviceWorker.controller);
  await p.context().setOffline(true);
  await p.reload();
  await ready();
  for(const name of ['islands.js','rail.js','rail.bin','sky.js','rescue.glb','airliner.glb']){
    assert.ok(await p.evaluate(async url=>(await fetch(url)).ok,name),name+' unavailable offline');
  }
  await p.waitForSelector('.pick');
  assert.equal(await p.locator('.pick').count(),4);
  await p.setViewportSize({width:768,height:1024});
  await shot('hangar-portrait');
  const planes=['mustang','b52','blackbird','concorde'];
  for(const id of planes){
    const button=p.locator('[data-id="'+id+'"]');
    assert.ok(await button.locator('img').evaluate(async el=>{await el.decode();return el.naturalWidth>0}));
    const name=await button.innerText();
    await button.tap();
    await p.waitForSelector('#hud');
    assert.equal(await p.textContent('#aircraft'),name.trim());
    assert.equal(await p.innerText('#speed'),'0');
    await shot('ready-'+id);
    if(id==='concorde')break;
    await tap('pause');
    await tap('change');
  }
  await shot('portrait');
  await p.setViewportSize({width:1024,height:768});
  await tap('sound');
  await tap('camera');await p.waitForTimeout(2100);await shot('side');
  await tap('pause');await tap('restart');
  const box=await p.locator('#throttle').boundingBox();
  await p.touchscreen.tap(box.x+box.width*.5,box.y+box.height*.16);
  await p.waitForFunction(()=>+document.getElementById('speed').innerText>150);
  await shot('roll');
  await p.waitForSelector('#land',{state:'visible',timeout:60000});
  await shot('flight');
  assert.equal(await p.getAttribute('#gear','aria-pressed'),'false');
  await tap('gear');assert.equal(await p.getAttribute('#gear','aria-pressed'),'true');
  await tap('pause');
  const speed=await p.innerText('#speed');
  await p.waitForTimeout(280);
  assert.equal(await p.innerText('#speed'),speed);
  await tap('resume');
  const j=await p.locator('#stick').boundingBox();
  const initial=await p.innerText('#altitude');
  const compass=()=>p.locator('#ribbon').evaluate(n=>n.style.transform);
  const heading=await compass();
  if(!wk){
    const c=await p.context().newCDPSession(p);
    const send=(type,touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
    const right={x:box.x+box.width/2,y:box.y+box.height*.62,id:0};
    await send('touchStart',[right,{x:j.x+j.width/2,y:j.y+j.height/2,id:1}]);
    await send('touchMove',[right,{x:j.x+j.width*.8,y:j.y+j.height*.2,id:1}]);
    await p.waitForTimeout(1500);await shot('turn');
    await send('touchEnd',[]);
    assert.ok(+await p.getAttribute('#throttle','aria-valuenow')<50);
  }else{
    await p.keyboard.down('ArrowUp');await p.keyboard.down('ArrowRight');
    await p.waitForTimeout(1200);await p.keyboard.up('ArrowUp');await p.keyboard.up('ArrowRight');
  }
  assert.notEqual(await compass(),heading);
  assert.ok(+await p.innerText('#altitude')>+initial);
  await tap('land');await p.waitForTimeout(2700);await shot('approach');
  await p.waitForSelector('#menu',{state:'visible',timeout:75000});
  assert.equal(await p.innerText('#title'),'Nice landing!');
  assert.equal(await p.innerText('#speed'),'0');
  await tap('restart');
  assert.equal(await p.innerText('#altitude'),'0');
  assert.deepEqual(errors,[]);
  console.log('Offline selection of all four aircraft, camera, takeoff, pause, steering, gear, landing and restart passed.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

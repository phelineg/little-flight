// Fly the Blackbird towards Sky Harbour. Sweep the airport marker across
// the HUD, then check for stale pixels where the marker used to be.
const {chromium,webkit}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const safari=process.argv.includes('--webkit');
  const browser=safari?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    fs.mkdirSync('.qa',{recursive:true});
    const p=await browser.newPage({viewport:{width:1024,height:768},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(process.argv.find(arg=>arg.startsWith('http'))||'http://127.0.0.1:4197/');
    await p.waitForFunction(()=>navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await p.reload();
    await p.locator('#snow').tap();
    await p.locator('[data-id="blackbird"]').tap();
    await p.waitForSelector('#hud');
    const slot=await p.locator('#slot').boundingBox();
    await p.touchscreen.tap(slot.x+slot.width/2,slot.y);
    const pin=p.locator('#pin');
    await p.waitForSelector('#pin[data-port="harbour"]',{timeout:60000});
    await p.touchscreen.tap(slot.x+slot.width/2,slot.y+slot.height);
    const shot=n=>p.screenshot({path:'.qa/pin-'+n+'.jpg',quality:92,scale:'css'});
    await shot('centre');
    const style=await pin.evaluate(el=>[getComputedStyle(el).filter,el.style.left,el.style.top,el.style.transform]);
    assert.deepEqual(style.slice(0,3),['none','','']);
    assert.match(style[3],/^translate3d/);
    await p.keyboard.down('ArrowLeft');
    await p.waitForFunction(()=>document.querySelector('#pin').getBoundingClientRect().x>685);
    await p.keyboard.up('ArrowLeft');
    await shot('turn');
    // Keep the 3D scene running and put a uniform test background below the pin.
    const backdrop=await p.addStyleTag({content:'#hud{background:#16436b}'});
    await p.keyboard.down('ArrowRight');
    await p.waitForFunction(()=>{
      const el=document.querySelector('#pin');
      return !el.hidden&&el.getBoundingClientRect().right<370
    });
    const swept=await p.screenshot({clip:{x:420,y:89,width:600,height:166}});
    await pin.waitFor({state:'hidden',timeout:10000});
    await p.keyboard.up('ArrowRight');
    const strip=await p.screenshot({clip:{x:240,y:89,width:780,height:166}});
    const residue=buffer=>p.evaluate(async data=>{
      const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
      const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
      const pixels=ctx.getImageData(0,0,c.width,c.height).data;
      let count=0;
      for(let i=0;i<pixels.length;i+=4)if(pixels[i]>45||pixels[i+1]>90||pixels[i+2]>130)count++;
      return count
    },buffer.toString('base64'));
    assert.equal(await residue(swept),0,'Stale pixels behind the moving marker');
    assert.equal(await residue(strip),0,'Stale pixels after the airport marker left the screen');
    await backdrop.evaluate(el=>el.remove());
    await p.setViewportSize({width:768,height:1024});
    await p.keyboard.down('ArrowLeft');
    await pin.waitFor({state:'visible',timeout:10000});
    await p.keyboard.up('ArrowLeft');
    await shot('portrait');
    await p.locator('#land').tap();
    await pin.waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('Offline Blackbird turn, clear marker path, portrait return and landing transition passed.')
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

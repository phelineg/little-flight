import * as T from './engine.js';
import {makeWorld,heightAt,wrap} from './world.js';

import {home,airports,nearest,wrapZ,wrapX} from './routes.js';
import {fleet} from './fleet.js';
let aircraft,departure=home;

const $=id=>document.getElementById(id);
const {sin,cos,min,max,PI,hypot}=Math;
const clamp=(x,a=0,b=1)=>max(a,min(x,b));
const smooth=(a,b,t)=>a+(b-a)*(1-Math.exp(-t));
const rad=PI/180;
const keys=new Set();
let f,paused=true,transition=false,viewMode=0;
function reset(){
  f={x:0,z:departure.z,y:0,cruise:137,speed:0,heading:0,bank:0,pitch:0,lever:0,stickX:0,stickY:0,
    phase:'ready',gear:1,gearDown:true,angle:.82,elevation:.157,dist:78,focus:.064,time:0};
  viewMode=0;
  setStick(0,0);setLever(0);setGear(true);
}
function setLever(value){
  f.lever=clamp(value);
  $('throttle').style.setProperty('--value',100*f.lever+'%');
  $('throttle').setAttribute('aria-valuenow',Math.round(100*f.lever));
}
function setStick(x,y){
  if(hypot(x,y)<.11)x=y=0;
  const n=max(1,hypot(x,y));
  f.stickX=x/n;f.stickY=y/n;
  $('knob').style.transform='translate('+f.stickX*65+'%,'+f.stickY*65+'%)'
}
function setGear(down){
  f.gearDown=down;
  $('gear').setAttribute('aria-pressed',down)
}
function updateFlight(dt){
  f.time+=dt;
  if(f.phase==='landing'){
    f.speed=max(0,f.speed-dt*(f.y>0?1.8:14));
    f.z-=dt*f.speed;
    f.y=max(0,(f.z-departure.z+185)*.108);
    f.pitch=smooth(f.pitch,f.y>0?.045:0,dt*3);
    setLever(f.speed/aircraft.cruiseMax);
    if(!f.speed){f.phase='parked';pause(true)}
  }else{
    if(keys.has('w')||keys.has('s'))setLever(f.lever+dt*(keys.has('w')?1:-1)*.84);
    if(f.lever>.01&&f.phase==='ready')f.phase='takeoff';
    if(f.phase==='takeoff'&&f.speed>=aircraft.rotationSpeed)f.phase='climb';
    if(f.phase==='climb'&&f.y>=125){f.phase='free';setGear(false)}
    // Once rolling, any positive setting can lift off. Idle in the air is a safe glide.
    const target=f.phase==='ready'?0:aircraft.cruiseMin+f.lever*(aircraft.cruiseMax-aircraft.cruiseMin);
    f.speed+=clamp(target-f.speed,-32*dt,dt*(f.speed<76?18:23));
    const flying=f.phase==='free';
    const turn=flying?f.stickX:0;
    f.bank=smooth(f.bank,-turn*.61,dt*3);
    f.heading-=sin(f.bank)*dt*.59*(aircraft.turnRate||1);
    f.x=wrap(f.x+sin(f.heading)*dt*f.speed);
    f.z=wrapZ(f.z-cos(f.heading)*dt*f.speed);
    let pitch=clamp((f.speed-aircraft.rotationSpeed+17)/17)*.165;
    if(f.phase==='climb'){
      f.y+=max(20,f.speed*.24)*dt;pitch=.21
    }
    if(flying){
      const vx=sin(f.heading),vz=-cos(f.heading);
      let floor=70;
      for(let i=0;i<11;i++){
        const d=i*105;
        floor=max(floor,heightAt(f.x+vx*d,f.z+vz*d)+137-d*.27)
      }
      const dy=-f.stickY*min(92,f.speed*.52);
      const old=f.y;
      // After an assisted climb, gently return to the child's chosen altitude.
      if(dy)f.cruise=clamp(f.y+dt*dy,137,2800);
      const descent=min(80,f.speed*.31)*dt;
      f.y=clamp(dy?f.cruise:max(f.cruise,f.y-descent),max(floor-82,smooth(f.y,floor,dt*2)),2800);
      pitch=clamp((f.y-old)/(dt*f.speed),-.29,.32)+.025;
    }
    f.pitch=smooth(f.pitch,pitch,dt*3.2);
  }
  f.gear=clamp(f.gear+dt*(f.gearDown?.74:-.74));
}
let audio,volume,whine,filter,muted=false;
function soundStart(){
  if(muted)return;
  if(audio){if(audio.state!=='running')audio.resume();return}
  if(!window.AudioContext)return;
  audio=new AudioContext();
  volume=audio.createGain();volume.gain.value=0;volume.connect(audio.destination);
  const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  filter=audio.createBiquadFilter();filter.type='lowpass';filter.Q.value=.4;
  const noise=audio.createBufferSource();noise.buffer=buffer;noise.loop=true;
  noise.connect(filter).connect(volume);noise.start();
  whine=audio.createOscillator();const gain=audio.createGain();gain.gain.value=.026;
  whine.connect(gain).connect(volume);whine.start()
}
function soundUpdate(){
  if(!audio||!aircraft)return;
  const now=audio.currentTime;
  const power=f.speed/aircraft.cruiseMax;
  whine.frequency.setTargetAtTime(aircraft?.propeller?44+power*96:82+power*326,now,.24);
  filter.frequency.setTargetAtTime(aircraft?.propeller?270+power*470:350+power*1360,now,.27);
  volume.gain.setTargetAtTime(paused||muted||!f.speed?0:.19+.32*power,now,.17)
}
function pause(stop){
  paused=stop;
  $('menu').hidden=!stop;
  $('arrived').hidden=f.phase!=='parked';
  $('arrived').textContent=departure.name;
  $('hud').inert=stop;
  $('title').textContent=f.phase==='parked'?'Nice landing!':'Paused';
  $('resume').hidden=f.phase==='parked';
  keys.clear();setStick(0,0);soundUpdate()
}
function approach(){
  if(f.phase!=='free'||transition||paused)return;
  chooseAirport(nearest(f.z));
  transition=true;
  $('transition').style.opacity=1;
  setTimeout(()=>{
    const speed=Math.min(108,aircraft.cruiseMin+23),distance=speed*8.3;
    reset();Object.assign(f,{phase:'landing',z:departure.z+distance-185,y:distance*.108,speed,angle:0,pitch:.045,elevation:.264,focus:.031});
    $('transition').style.opacity=0;
    transition=false
  },480)
}
function pointer(id,move,end){
  const node=$(id);
  let owner=null;
  node.onpointerdown=e=>{
    if(owner!==null||paused||transition)return;
    soundStart();
    owner=e.pointerId;node.setPointerCapture(owner);move(e)
  };
  node.onpointermove=e=>{if(e.pointerId===owner&&!paused&&!transition)move(e)};
  node.onlostpointercapture=node.onpointerup=node.onpointercancel=e=>{
    if(owner===e.pointerId){owner=null;end?.()}
  }
}
function controls(){
  pointer('stick',e=>{
    const b=$('stick').getBoundingClientRect(),r=b.width*.28;
    setStick((e.clientX-b.left-b.width/2)/r,(e.clientY-b.top-b.height/2)/r)
  },()=>setStick(0,0));
  pointer('throttle',e=>{
    if(f.phase==='landing')return;
    const b=$('slot').getBoundingClientRect();
    setLever((b.bottom-e.clientY)/b.height)
  });
  $('pause').onclick=()=>{if(!transition)pause(true)};
  $('resume').onclick=()=>{soundStart();pause(false)};
  $('restart').onclick=()=>{reset();pause(false)};
  $('camera').onclick=()=>{viewMode=(viewMode+1)%3};
  $('gear').onclick=()=>{if(f.phase==='free')setGear(!f.gearDown)};
  $('land').onclick=approach;
  $('sound').onclick=()=>{
    muted=!muted;$('sound').setAttribute('aria-pressed',!muted);
    soundStart();soundUpdate()
  };
  function key(e){
    const k=e.key.toLowerCase();
    if(!$('hangar').hidden||!$('loading').hidden)return;
    if(e.type==='keydown'){
      if(!e.repeat&&k==='escape'&&!transition&&f.phase!=='parked')pause(!paused);
      if(paused)return;
      if(!e.repeat&&k==='c')$('camera').click();
      if(!e.repeat&&k==='g')$('gear').click();
      if(!e.repeat&&k==='l')approach();
      keys.add(k);
      if(k==='w'||k==='s')soundStart()
    }else keys.delete(k);
    if(k.startsWith('arrow')){
      e.preventDefault();
      setStick(keys.has('arrowright')-keys.has('arrowleft'),keys.has('arrowdown')-keys.has('arrowup'))
    }
  }
  window.addEventListener('keydown',key);window.addEventListener('keyup',key);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&f.phase!=='ready')pause(true)});
  window.addEventListener('blur',()=>{keys.clear();setStick(0,0)});
  for(const name of ['gesturestart','gesturechange','contextmenu'])document.addEventListener(name,e=>e.preventDefault(),{passive:false});
  for(let i=-9;i<82;i++){
    const span=document.createElement('span');
    span.style.left=i*23+'px';
    const dir=(i+72)%72;
    if(dir%9===0){span.className='major';span.textContent=['N','NE','E','SE','S','SW','W','NW'][dir/9]}
    else if(dir%3===0)span.textContent=dir*5;
    $('ribbon').append(span)
  }
}
// Only show a distant airport pin when the camera faces its runway.
const marker=new T.Vector3();
function navigation(camera){
  const port=nearest(f.z),icon=$('place');
  if(icon.dataset.port!==port.id){
    icon.dataset.port=port.id;icon.innerHTML=badge(port);
    $('land').setAttribute('aria-label','Land at '+port.name)
  }
  const pin=$('pin');
  if(f.phase==='free'){
    const dx=wrapX(-f.x);
    for(const entry of airports){
      const dz=wrapZ(entry.z-f.z),distance=hypot(dx,dz);
      if(distance<1300||distance>8000)continue;
      marker.set(f.x+dx,235,f.z+dz).project(camera);
      if(marker.z>1||marker.z<0||Math.abs(marker.x)>.88||marker.y<-.65)continue;
      if(pin.dataset.port!==entry.id){
        pin.dataset.port=entry.id;pin.innerHTML=badge(entry);
        pin.setAttribute('aria-label',entry.name)
      }
      // Move one composited layer. Repainting a filtered pin via left/top
      // can leave old edges over the WebGL canvas on iPad.
      const narrow=innerWidth<541;
      const x=Math.round((.5+.5*marker.x)*innerWidth);
      const y=Math.round(clamp(.5-.5*marker.y,narrow?.27:.13,narrow?.29:.22)*innerHeight);
      pin.style.transform=`translate3d(${x}px,${y}px,0) translateX(-50%)`;
      if(pin.hidden)pin.hidden=false;
      return
    }
  }
  if(!pin.hidden)pin.hidden=true
}
function display(camera){
  navigation(camera);
  $('hint').hidden=f.phase!=='ready';
  $('arrows').toggleAttribute('hidden',f.phase!=='ready');
  $('land').hidden=f.phase!=='free';
  $('gear').disabled=f.phase!=='free';
  $('speed').textContent=Math.round(f.speed*3.6);
  $('altitude').textContent=Math.round(f.y);
  $('ribbon').style.transform='translateX('+ -((f.heading/rad%360+360)%360)*4.6+'px)'
}
function openHangar(){
  paused=true;
  keys.clear();soundUpdate();
  $('hud').hidden=true;$('hud').inert=true;
  $('menu').hidden=true;
  $('loading').hidden=true;
  $('hangar').hidden=false
}

function chooseAirport(port){
  departure=port;
  for(const entry of airports){
    $(entry.id).setAttribute('aria-pressed',entry===port)
  }
}
function badge(port){
  return '<svg viewBox="0 0 84 60" aria-hidden="true"><use href="#pic-'+port.id+'"/></svg>'
}
function choices(select){
  for(const entry of airports){
    const button=document.createElement('button');
    button.id=entry.id;
    button.innerHTML=badge(entry)+'<span>'+entry.name+'</span>';
    button.onclick=()=>chooseAirport(entry);
    $('ports').append(button)
  }
  chooseAirport(home);
  for(const entry of fleet){
    const button=document.createElement('button');
    button.className='pick';button.dataset.id=entry.id;
    const art=new Image();art.alt='';art.src=entry.id+'.webp';art.draggable=false;
    const text=document.createElement('strong');text.textContent=entry.name;
    const play=document.createElement('span');play.className='play';
    play.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 6q0-3 3-1.6l16 10q2 1.6 0 3.2l-16 10Q9 29 9 26Z"/></svg>';
    button.append(art,text,play);
    button.onclick=()=>select(entry);
    $('choices').append(button)
  }
  $('change').onclick=openHangar
}

// A soft, swept silhouette at speed keeps the four blades from strobing
// when the tablet's display rate falls below the blade passage frequency.
function movingBlades(){
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d');ctx.translate(128,128);
  const ink=ctx.createRadialGradient(0,0,20,0,0,127);
  ink.addColorStop(0,'#1b2436');ink.addColorStop(.85,'#273543');
  ink.addColorStop(.9,'#ffb82c');ink.addColorStop(1,'#ffdc6200');
  ctx.fillStyle=ink;
  for(let i=0;i<240;i++){
    const a=PI*i/120;
    ctx.globalAlpha=.13+.21*((1+cos(4*a))/2)**3;
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,127,a,a+PI/120+.002);ctx.fill()
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(3.42,3.42),
    new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide,depthWrite:false}))
}

function run(){
  const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.75,21000);
  const sun=new T.DirectionalLight(0xfff0dc,2.07);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:285});
  sun.shadow.normalBias=.042;sun.shadow.bias=-.0002;
  scene.add(sun,sun.target,new T.HemisphereLight(0xdfefff,0x958880,1.88));
  const models=new Map(),loader=new T.GLTFLoader();
  // Parked Concordes and the pilot's plane share geometry but have separate transforms.
  function load(entry){
    if(!models.has(entry)){
      const promise=loader.loadAsync(entry.file).then(gltf=>gltf.scene).catch(err=>{
        models.delete(entry);throw err
      });
      models.set(entry,promise)
    }
    return models.get(entry)
  }
  const body=new T.Group();scene.add(body);
  let world,wheels,propeller;
  const blur=movingBlades();
  const glow=document.createElement('canvas');
  glow.width=glow.height=64;
  const ctx=glow.getContext('2d'),gradient=ctx.createRadialGradient(32,32,1,32,32,32);
  gradient.addColorStop(0,'#ffecab');gradient.addColorStop(.33,'#ff823a');
  gradient.addColorStop(.54,'#ff4811a0');gradient.addColorStop(1,'#ff601000');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const reheat=new T.SpriteMaterial({map:new T.CanvasTexture(glow),depthWrite:false,blending:T.AdditiveBlending});
  async function select(entry){
    if(transition||$('hangar').hidden)return;
    $('selectionError').hidden=true;
    $('hangar').hidden=true;$('loading').hidden=false;
    try{
      soundStart();
      const [plane,airliner]=await Promise.all([load(entry),load(fleet[0])]);
      if(!world)world=await makeWorld(scene,airliner,fleet[0].apronMaterials);
      aircraft=entry;
      body.clear();
      body.add(plane);
      plane.position.y=-entry.centerHeight;
      plane.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
      wheels=entry.gear.map(([name])=>plane.getObjectByName(name));
      propeller=entry.propeller?plane.getObjectByName(entry.propeller):null;
      if(propeller){
        blur.position.copy(propeller.position);blur.position.y-=entry.centerHeight;
        body.add(blur)
      }
      for(const pos of entry.exhausts){
        const exhaust=new T.Sprite(reheat);
        exhaust.position.set(...pos);exhaust.position.y-=entry.centerHeight;
        exhaust.scale.setScalar(2.4);body.add(exhaust)
      }
      const extent=42*entry.cameraScale;
      Object.assign(sun.shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent});
      sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.042*entry.cameraScale;
      $('aircraft').textContent=entry.name;
      reset();draw(0);
      $('hud').hidden=false;$('loading').hidden=true;
      pause(false)
    }catch(error){
      console.error(error);
      openHangar();$('selectionError').hidden=false
    }
  }
  let scale=1;
  function resize(){
    camera.aspect=innerWidth/innerHeight;
    camera.fov=2*Math.atan(.52/min(1.63,camera.aspect))/rad;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(min(devicePixelRatio,1.8,Math.sqrt(2350000/(innerWidth*innerHeight)))*scale);
    renderer.setSize(innerWidth,innerHeight,false)
  }
  window.addEventListener('resize',()=>{resize();if(paused&&!$('hud').hidden)draw(0)});resize();
  reset();controls();choices(select);
  function draw(dt){
    const boost=f.phase==='takeoff'||f.phase==='climb';
    reheat.opacity=clamp(f.speed/45)*(boost?.88:clamp((f.lever-.55)*1.1))*(.91+.09*sin(f.time*34));
    // The Mustang rests on its tail wheel and levels as the pilot gathers speed.
    const pitch=f.pitch+(aircraft.tailAngle||0)*clamp(1-f.speed/35)*f.gear;
    const pivot=sin(pitch)*aircraft.mainAxle-(1-cos(pitch))*aircraft.centerHeight;
    body.position.set(f.x,f.y+aircraft.centerHeight+pivot*clamp(1-f.y/8),f.z);
    body.rotation.set(pitch,-f.heading,f.bank,'YXZ');
    if(propeller){
      blur.visible=f.speed>12;
      propeller.visible=!blur.visible;
      const spin=f.speed?(propeller.rotation.z+dt*min(9,f.speed*.88))%(PI*2):0;
      propeller.rotation.z=blur.rotation.z=spin
    }
    for(let i=0;i<wheels.length;i++){
      const g=wheels[i];
      g.visible=f.gear>0;
      const angle=aircraft.gear[i][1]*(1-f.gear)*PI/2;
      if(propeller&&i>0)g.rotation.z=angle;
      else g.rotation.x=angle;
      g.scale.setScalar(.05+.95*f.gear)
    }
    const start=f.phase==='ready';
    const angle=viewMode===1?1.54:viewMode===2?-.67:start?.82:0;
    const region=nearest(f.z),north=wrapZ(region.z-f.z);
    const vista=region===home?0:clamp((north+1600)/1300)*clamp((3300-north)/1100)*
      clamp((cos(f.heading)-.5)*2)*clamp((570-f.y)/270);
    const rise=viewMode===1?.085:viewMode===2?.22:start?.157:.213-.147*vista;
    const dist=viewMode===1?88:viewMode===2?75:start?78:79;
    f.angle=smooth(f.angle,angle,dt*1.65);
    f.elevation=smooth(f.elevation,rise,dt*1.64);
    f.dist=smooth(f.dist,dist,dt*1.5);
    f.focus=smooth(f.focus,start?.064:.031,dt*1.72);
    const az=f.angle-f.heading+f.bank*.24;
    const el=f.elevation-(start||viewMode?0:f.pitch*.68);
    const radius=aircraft.cameraScale*f.dist*max(1,camera.aspect/1.76);
    camera.position.set(sin(az)*cos(el),sin(el),cos(az)*cos(el)).multiplyScalar(radius).add(body.position);
    camera.position.y=max(camera.position.y,4*aircraft.cameraScale);
    const offset=-radius*(aircraft.framing??.119)*sin(f.angle)*cos(f.angle);
    camera.lookAt(f.x+offset*cos(az),body.position.y+radius*f.focus,f.z-offset*sin(az));
    camera.rotateZ(f.bank*.1);
    sun.position.copy(body.position).add(new T.Vector3(79,106,-49));
    sun.target.position.copy(body.position);
    world(camera,dt,body.position);
    renderer.render(scene,camera);display(camera)
  }

  let last=performance.now(),sample=last,frames=0;
  function loop(now){
    requestAnimationFrame(loop);
    let dt=clamp((now-last)/1000,0,.12);last=now;
    if(paused){sample=now;frames=0;return}
    if(!transition){
      let left=dt;
      while(left>0&&!paused){const step=min(left,1/60);updateFlight(step);left-=step}
    }
    draw(dt);soundUpdate();
    frames++;
    if(now-sample>3000){
      if(frames*1000/(now-sample)<27&&scale>.67){scale*=.81;resize()}
      sample=now;frames=0
    }
  }
  requestAnimationFrame(loop)
}
try{run()}catch(e){
  $('hangar').hidden=true;$('loading').hidden=false;
  console.error(e);
  $('status').textContent='Could not load the 3D view. Try reloading in a browser with WebGL 2.'
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('./worker.js').catch(console.warn);

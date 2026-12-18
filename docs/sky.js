import * as T from './engine.js';
import {airports,wrapX,wrapZ} from './routes.js';

const {sin,cos,hypot,abs,min,max,PI,atan2,floor}=Math,turn=2*PI;
const clamp=t=>max(0,min(1,t));
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const cycle=(v,length)=>v-length*floor(v/length);
export const parallel=76;
const radius=444,north=-2100,south=710,straight=south-north,arc=PI*radius;
export const lap=2*(straight+arc);

// Continuous touch-and-go circuit. Distances are measured from the approach end
// of the straight, not the threshold. Only the east strip carries traffic.
export function circuit(distance){
  const u=cycle(distance,lap),v=cycle(distance-1360,lap);
  let x=parallel,z=south-u,heading=0,bank=0;
  if(u>straight){
    const outbound=u<straight+arc;
    const a=outbound?(u-straight)/radius:PI+max(0,u-2*straight-arc)/radius;
    x+=radius*(1-cos(a));heading=a;
    z=outbound?north-radius*sin(a):u<2*straight+arc?north+u-straight-arc:south-radius*sin(a);
    bank=-.65*ease(min(a%PI,PI-a%PI)*3.2)
  }
  const altitude=t=>300*ease(t/1790)*ease((lap-500-t)/1940);
  const y=altitude(v);
  const pitch=atan2(altitude(v+4)-altitude(v-4),8)+.064*ease((v-20)/120)*ease((510-v)/245);
  const gear=1-ease((y-28)/63);
  return {x,z,y,pitch,bank,heading,gear}
}

// A rescue crew circles the terminal, a second one follows the waterfront.
export function patrol(time,coast){
  const a=coast?time*.079+.68:time*.113+.67;
  const rx=coast?488:191,rz=coast?295:382;
  const x=(coast?0:-401)+rx*cos(a);
  return {x,z:(coast?-2470:-521)+rz*sin(a),
    y:coast?226+12*sin(a*2):69+48*ease((-x-325)/103)+5*sin(a*2),heading:atan2(-rx*sin(a),-rz*cos(a)),
    bank:.09*sin(a),pitch:-.061+.027*cos(a)}
}

// A low crossing over the field, and a high lane above the clouds. Smooth the
// altitude envelope once per route, so the jets see ridges well before reaching them.
export function airway(zone,lane,heightAt){
  const high=lane===1,dir=lane===0?1:-1,speed=high?209:166;
  const path=x=>[-2370,-3810,-5540][lane]+480*sin(x*turn/10000);
  const samples=200,spacing=10000/samples;
  const levels=Array.from({length:samples},(_,i)=>{
    const x=i*spacing,z=zone.z+path(x);
    return high?1690:max(400,heightAt(x,z)+260)
  });
  const envelope=levels.map((h,i)=>{
    for(let j=0;j<samples;j++)h=max(h,levels[j]-.21*abs(wrapX((i-j)*spacing)));
    return h
  });
  const alt=i=>envelope[cycle(i,samples)];
  const smooth=envelope.map((_,i)=>(alt(i-2)+2*alt(i-1)+3*alt(i)+2*alt(i+1)+alt(i+2))/9);
  return time=>{
    const x=dir*speed*time+[-1720,2180,3010][lane],k=cycle(x/spacing,samples),i=floor(k);
    const a=smooth[i],b=smooth[(i+1)%samples];
    const dz=480*turn/10000*cos(x*turn/10000);
    return {x,z:path(x),y:a+(k-i)*(b-a),heading:atan2(dir,-dir*dz),pitch:dir*atan2(b-a,spacing)}
  }
}

// Flatten each rigid Blender assembly to one vertex-coloured draw. Rotor and
// undercarriage pivots stay separate. Clones reuse the same GPU geometry.
function model(source,tint){
  const group=new T.Group();
  function collect(root,target){
    const parts=[];
    for(const o of root.children){
      if(!o.isMesh){
        const child=new T.Group();child.position.copy(o.position);child.name=o.name;
        target.add(child);collect(o,child);continue
      }
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      o.updateMatrix();g.applyMatrix4(o.matrix);
      const c=o.material.name==='Livery'?new T.Color(tint):o.material.color;
      const rgb=new Float32Array(3*g.attributes.position.count);
      for(let j=0;j<rgb.length;j+=3)c.toArray(rgb,j);
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));parts.push(g)
    }
    if(parts.length)target.add(new T.Mesh(T.mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true})))
  }
  collect(source,group);
  return group
}

function rotorBlur(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');
  ctx.translate(64,64);
  const ink=ctx.createRadialGradient(0,0,1,0,0,64);
  ink.addColorStop(0,'#1c2834');ink.addColorStop(.86,'#33465a');
  ink.addColorStop(.9,'#ffffff');ink.addColorStop(.97,'#e63122');ink.addColorStop(1,'#e6312200');
  ctx.fillStyle=ink;
  for(let i=0;i<180;i++){
    const a=i*PI/90;ctx.globalAlpha=.085+.34*((1+cos(4*a))/2)**5;
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,64,a,a+PI/90+.005);ctx.fill()
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(16.6,16.6),
    new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide,depthWrite:false}))
}

// Two translucent streams start at the actual engine spacing. Each section
// samples where that jet was, so the wake stays behind through turns and climbs.
function contrails(scene,route,scale){
  const count=38,indices=[],verts=[],colors=[];
  for(const s of [-1,1])for(let i=0;i<=count;i++)for(let j=0;j<3;j++){
    const k=verts.length/3;
    verts.push(0,0,0);colors.push(1,1,1,0);
    if(i&&j)indices.push(k-4,k-3,k,k-4,k,k-1)
  }
  const g=new T.BufferGeometry();
  const pos=new T.Float32BufferAttribute(verts,3),tint=new T.Float32BufferAttribute(colors,4);
  g.setAttribute('position',pos);g.setAttribute('color',tint);g.setIndex(indices);
  const trail=new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,vertexColors:true,side:T.DoubleSide,
    depthWrite:false,fog:false}));
  trail.frustumCulled=false;scene.add(trail);
  return (time,plane,origin,p)=>{
    let k=0;
    trail.visible=hypot(origin.x-p.x,origin.z-p.z)<4750;
    if(!trail.visible)return;
    for(const s of [-1,1])for(let i=0;i<=count;i++){
      const t=i/count,age=t*8.6;
      const {x,y,z,heading:h}=route(time-age);
      const drift=age*(3.4+sin(x*.037+s)*.6),span=s*(7*scale+age*.88);
      const u=origin.x+(x-plane.x)+span*cos(h)+drift;
      const v=origin.z+(z-plane.z)+span*sin(h);
      const w=y+2.3*scale-age*1.6+t*3*sin(.025*x);
      const r=hypot(p.x-u,p.y-w,p.z-v);
      const alpha=.91*ease(i/2)*ease((1-t)*1.23)*ease((4740-r)/1780)*ease((r-80)/220);
      const phi=atan2((p.x-u)*cos(h)+(p.z-v)*sin(h),w-p.y);
      for(let j=-1;j<=1;j++){
        const d=j*(2.3+age*1.85)*(1+.09*sin(x*.073));
        pos.setXYZ(k,u+d*cos(phi)*cos(h),w+d*sin(phi),v+d*cos(phi)*sin(h));
        tint.setW(k++,j?0:alpha)
      }
    }
    pos.needsUpdate=tint.needsUpdate=true
  }
}

// Hand-shaped gulls with flexing wrists, dark primaries and individual glide
// phases. One dynamic mesh per flock keeps a dozen birds to a single draw.
function gulls(scene,zone,index,heightAt){
  const n=index===1?13:9,positions=[],colors=[],faces=[];
  for(let i=0;i<n;i++){
    const b=positions.length/3;
    for(let j=0;j<20;j++){
      const c=new T.Color(j===0?0xffb21a:j===3||j===11||j===19?0x1d2c3c:j%2?0x425366:0xf9fcff);
      positions.push(0,0,0);colors.push(c.r,c.g,c.b)
    }
    faces.push(b,b+1,b+3,b,b+2,b+1,b+1,b+2,b+3);
    for(const a of [b+4,b+12]){
      for(let j=0;j<6;j+=2)faces.push(a+j,a+j+1,a+j+2,a+j+2,a+j+1,a+j+3);
      faces.push(b,a,a+1,b,a+1,b+3,b+1,a,b+3)
    }
  }
  const geo=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(positions,3);
  geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(faces);
  const birds=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
  birds.frustumCulled=false;scene.add(birds);
  const [x,y,z,rx,rz,start]=[[0,159,-1360,323,193,-2.61],[0,143,-2670,508,226,.44],
    [0,175,780,602,280,.85],[0,181,-4750,426,228,2.16]][index];
  // Keep the entire V above slopes, including the trailing birds on turns.
  let cruise=y;
  for(let i=0;i<64;i++){
    const a=i*turn/64;
    for(const d of [-110,0,110])for(const e of [-110,0,110]){
      cruise=max(cruise,heightAt(x+rx*cos(a)+d,zone.z+z+rz*sin(a)+e)+85)
    }
  }
  return (time,p,pilot)=>{
    const a=start+time*24/rx;
    const dx=wrapX(x+rx*cos(a)-p.x),dz=wrapZ(zone.z+z+rz*sin(a)-p.z);
    const u=p.x+dx,v=p.z+dz,h=cruise+14*sin(a*2);
    const near=hypot(u-pilot.x,v-pilot.z,h-pilot.y);
    const r=hypot(dx,dz,h-p.y);
    birds.visible=r<1360;
    if(!birds.visible)return;
    const lift=108*ease((262-near)/192);
    birds.position.set(u,h+lift,v);
    birds.rotation.y=atan2(rx*sin(a),-rz*cos(a));
    const size=3.65*ease((1360-r)/570)*ease((birds.position.distanceTo(p)-30)/100);
    let k=0;
    for(let i=0;i<n;i++){
      const row=Math.ceil(i/2),side=i%2?1:-1,phase=time*(3+i%3*.38)+i*5.7;
      const bx=row*side*13+2*cos(time*.89+i),bz=row*9+4*sin(phase*.12);
      const by=4*sin(i*7+time*.47)+.4*sin(phase*3);
      const scale=size*(1+.14*sin(i*4));
      const point=(x,y,z)=>pos.setXYZ(k++,bx+x*scale,by+y*scale,bz+z*scale);
      point(0,0,-.63);point(.1,.13,-.05);point(-.1,-.12,-.05);point(0,0,.62);
      const flap=ease((sin(phase*.32)+.28)*2);
      const shoulder=.23+.66*flap*sin(phase*3.2);
      const wrist=-.28+.86*flap*sin(phase*3.2-.92);
      for(const d of [-1,1]){
        const Y=.59*sin(shoulder),X=.59*cos(shoulder);
        point(d*.065,0,-.23);point(d*.065,0,.39);
        point(d*X,Y,-.29);point(d*X,Y,.24);
        point(d*(X+.34*cos(wrist)),Y+.34*sin(wrist),-.11);
        point(d*(X+.34*cos(wrist)),Y+.34*sin(wrist),.17);
        point(d*(X+.78*cos(wrist)),Y+.78*sin(wrist),.16);
        point(d*(X+.78*cos(wrist)),Y+.78*sin(wrist),.21)
      }
    }
    pos.needsUpdate=true
  }
}

export async function makeSkyTraffic(scene,heightAt){
  const loader=new T.GLTFLoader();
  const [jet,heli]=await Promise.all(['airliner','rescue'].map(name=>loader.loadAsync(name+'.glb')));
  const blue=model(jet.scene,0x106ac8),orange=model(jet.scene,0xf04b1c),rescue=model(heli.scene);
  const main=rescue.getObjectByName('MainRotor'),tail=rescue.getObjectByName('TailRotor');
  const blur=rotorBlur();blur.rotation.x=-PI/2;main.clear();main.add(blur);
  const small=blur.clone();small.scale.setScalar(.2);small.rotation.set(0,PI/2,0);
  tail.clear();tail.add(small);
  const updates=[];
  const light=new T.SphereGeometry(1,6,4),beacon=new T.MeshBasicMaterial({color:0xff3211});
  function add(zone,source,size,route,kind){
    const craft=source.clone();
    const gear=craft.getObjectByName('Undercarriage');
    craft.name=kind;
    if(kind==='high')gear.visible=false;
    const rotor=craft.getObjectByName('MainRotor'),fan=craft.getObjectByName('TailRotor');
    const flash=new T.Mesh(light,beacon);
    flash.position.set(0,rotor?6.9:13.9,rotor?11.8:19);
    craft.add(flash);scene.add(craft);
    const wake=kind==='high'?contrails(scene,route,size):null;
    const shadow=kind==='local'?new T.Mesh(new T.CircleGeometry(1,20),
      new T.MeshBasicMaterial({color:0x102034,transparent:true,opacity:.35,depthWrite:false})):null;
    if(shadow){shadow.rotation.x=-PI/2;shadow.scale.set(18,9,1);scene.add(shadow)}
    return (t,p,pilot)=>{
      const state=route(t),{x,z,y,pitch,bank=0,heading}=state;
      const dx=wrapX(x-p.x),dz=wrapZ(zone.z+z-p.z),r=hypot(dx,dz,y-p.y);
      craft.position.set(p.x+dx,y,p.z+dz);
      wake?.(t,state,craft.position,p);
      if(shadow){
        shadow.visible=y<63&&r<1400;
        if(shadow.visible){
          shadow.position.set(craft.position.x-.55*y,.043,craft.position.z+.32*y);
          shadow.material.opacity=.33*(1-y/63)
        }
      }
      craft.visible=r<(wake?5000:3900);
      if(!craft.visible)return;
      // Give a child steering directly at traffic an unobstructed view.
      const separation=craft.position.distanceTo(pilot);
      craft.scale.setScalar(size*ease((separation-38)/36)*ease((r-35)/38));
      craft.rotation.set(pitch,-heading,bank,'YXZ');
      flash.visible=cycle(t+z*.0005,1.46)<.16;
      flash.scale.setScalar(rotor?.21:.59);
      if(rotor){
        rotor.rotation.y=t*8.3;
        fan.rotation.x=-t*12.7
      }else if(!wake){
        gear.visible=state.gear>.015;gear.scale.y=state.gear
      }
    }
  }
  for(const zone of airports){
    const planes=[],jets=[];
    for(const i of [0,1]){
      const liner=i?orange:blue;
      planes.push(add(zone,liner,1,t=>circuit(t*72+974+i*lap/2),'local'));
      planes.push(add(zone,rescue,1.47,t=>patrol(t,i),'heli'));
      jets.push(add(zone,liner,1.83,airway(zone,i,heightAt),'high'))
    }
    jets.push(add(zone,orange,1.83,airway(zone,2,heightAt),'high'));
    for(let i=0;i<4;i++)planes.push(gulls(scene,zone,i,heightAt));
    updates.push((time,p,pilot)=>{
      for(const fn of jets)fn(time,p,pilot);
      for(const fn of planes)fn(time,p,pilot)
    })
  }
  let time=0;
  return (camera,dt,pilot=camera.position)=>{
    time+=dt;
    for(const update of updates)update(time,camera.position,pilot)
  }
}

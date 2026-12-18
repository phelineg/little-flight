import * as T from './engine.js';

// Rounded rectangular double track. Distance along either loop is in metres.
const pi=Math.PI, turn=pi/2;
function railway(lane){
  const r=190+lane,x=548,z=1260,cz=-1060;
  const length=4*(x+z)+2*pi*r;
  const spans=[];
  let s=0;
  function step(a,b,t,d,curve=false){
    spans.push({a,b,t,start:s,end:s+d,curve});s+=d
  }
  step(-x,-z-r,0,2*x);step(x,-z-r,0,r*turn,true);
  step(x+r,-z,turn,2*z);step(x+r,z,turn,r*turn,true);
  step(x,z+r,pi,2*x);step(-x,z+r,pi,r*turn,true);
  step(-x-r,z,-turn,2*z);step(-x-r,-z,-turn,r*turn,true);
  function at(distance){
    const d=(distance%length+length)%length;
    const {a,b,t,start,curve}=spans.find(p=>d<p.end)||spans[0];
    const v=d-start,h=t+v/r;
    return curve?[a+r*(Math.sin(h)-Math.sin(t)),cz+b+r*(Math.cos(t)-Math.cos(h))]:
      [a+v*Math.cos(t),cz+b+v*Math.sin(t)]
  }
  return {length,at,spans}
}

function stock(buffer){
  const data=new DataView(buffer);
  let cursor=0;
  return Array.from({length:4},()=>{
    const n=data.getUint32(cursor,true),count=data.getUint32(cursor+4,true);
    cursor+=8;
    const pos=new Float32Array(n*3),norm=new Float32Array(n*3),tint=new Float32Array(n*3);
    for(let i=0;i<n;i++,cursor+=12)for(let k=0;k<3;k++){
      pos[i*3+k]=data.getInt16(cursor+2*k,true)/1000;
      norm[i*3+k]=data.getInt8(cursor+6+k)/127;
      tint[i*3+k]=(data.getUint8(cursor+9+k)/255)**2.2
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
    g.setIndex(Array.from(new Uint16Array(buffer,cursor,count)));
    cursor+=2*count;
    return g
  })
}

export async function makeRail(group,batch){
  const response=await fetch('./rail.bin');
  if(!response.ok)throw Error('Missing railway meshes');
  const shapes=stock(await response.arrayBuffer());
  const {box}=batch;
  const deck=railway(0);
  for(const span of deck.spans){
    const count=Math.ceil((span.end-span.start)/(span.curve?12:42));
    for(let i=0;i<count;i++){
      const d=span.start+(span.end-span.start)*i/count;
      const [x,z]=deck.at(d),[a,b]=deck.at(d+(span.end-span.start)/count);
      const h=Math.atan2(b-z,a-x),l=Math.hypot(a-x,b-z);
      function strip(offset,y,width,height,color){
        box((x+a)/2-Math.sin(h)*offset,y,(z+b)/2+Math.cos(h)*offset,l+.8,height,width,color,-h)
      }
      strip(0,8.65,16,2.4,0x939799);
      strip(-5,-.32,21,.1,0x506447);
      for(const side of [-1,1]){
        strip(7.7*side,10,.5,.75,0xe5e2d9);
        strip(3.9*side,9.95,5.9,.28,0x504a48);
        for(const k of [-1,1])strip(3.9*side+k*1.17,10.18,.36,.19,0xc0c4c6)
      }
      if(!span.curve||i%3===0)box(x,3.55,z,3.5,8,11,0x969da0,-h)
    }
  }
  // Platforms and canopies serve the west terminal and the east town.
  for(const side of [-1,1]){
    const x=738*side,z=side===1?-1500:-230;
    for(const dir of [-1,1]){
      const a=x+dir*13;
      box(a,9,z,10,5,220,0xc2bdb4);
      box(a-dir*4.2,11.58,z,1,.2,220,0xffcb38);
      for(let j=-80;j<=80;j+=20)box(a,7,z+j,1.4,16,1.4,0x4d6370);
      box(a,16,z,11,1.2,180,0x277496);
      box(a,16.7,z,3,.5,180,0xa6c8d1)
    }
  }
  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const trains=[{type:0,run:railway(3.9),lengths:[25.9,24.653,24.653,24.653,24.653,25.9],speed:64,front:-170},
    {type:2,run:railway(-3.9),lengths:[23.5,22,22,23.5],speed:-49,front:-2150}];
  const scale=1.48;
  for(const train of trains){
    train.cars=train.lengths.map((len,i)=>{
      const rear=i===train.lengths.length-1;
      const car=new T.Mesh(shapes[train.type+(i===0||rear?0:1)],paint);
      car.scale.setScalar(scale);group.add(car);
      return {car,rear,len:len*scale}
    })
  }
  return (time,px,pz)=>{
    for(const {run,front,speed,cars} of trains){
      let d=front+speed*time;
      for(const {car,rear,len} of cars){
        const [x,z]=run.at(d),[u,v]=run.at(d-=Math.sign(speed)*len);
        car.visible=Math.hypot(x-px,z-pz)<1750;
        if(!car.visible)continue;
        car.position.set(rear?u:x,10.26,rear?v:z);
        car.rotation.y=Math.atan2(v-z,x-u)+(rear?pi:0)
      }
    }
  }
}

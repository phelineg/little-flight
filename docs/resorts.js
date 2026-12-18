import * as T from './engine.js';
import {bay,alps} from './routes.js';
import {crater} from './relief.js';

const {sin,cos,PI,max,min,floor}=Math;
const ivory=0xfff9ea,glass=0x284760,red=0xe13724,snow=0xf5fbff,wood=0xb96d38;
export function resorts({heightAt,district,shoreline,turf,road,shoreLife,hip,post,conifer,disc,flat,paint,cube}){
  let seed=492;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const pick=list=>list[floor(rand()*list.length)];
  // District coordinates are relative to the centre of each island.
  const tropics=district(0,bay.z-980),valley=district(0,alps.z-980);
  const beach=shoreline(tropics.group,775,1930,1.9,turf);
  shoreline(valley.group,1160,2580,.5,turf,true);
  for(const area of [tropics,valley]){
    const {near,far,moving}=area;
    road(far,near,209,0,2540,false);
    moving.cars(209,0,2540,false,36);
    moving.cars(-114,660,935,false,11,{bus:true,speed:14});
    for(let i=0;i<5;i++){
      const x=-251,z=455-140*i;
      far.box(x,8,z,79,17,121,area===valley?0x5c758a:0x249caa);
      far.box(x+40,7,z,1,14,106,glass);
      for(let j=-4;j<=4;j++)near.box(x+41,7,z+j*12,.8,14,.7,ivory);
      far.box(x,18,z,82,4,126,ivory,0,hip)
    }
  }

  // Palm crowns are a single folded mesh per tree, with gently drooping tips.
  const leaves=new T.BufferGeometry(),verts=[];
  for(let i=0;i<10;i++){
    const a=PI*.2*i,dx=cos(a),dz=sin(a),h=.14+.15*(i%2);
    function point(r,y,w){return [dx*r-dz*w,y,dz*r+dx*w]}
    const root=point(0,0,0),rib=point(.29,h,0),tip=point(.64,h-.25,0);
    for(const s of [-1,1]){
      const flank=point(.35,h-.085,s*.105);
      verts.push(...root,...flank,...rib,...rib,...flank,...tip)
    }
  }
  leaves.setAttribute('position',new T.Float32BufferAttribute(verts,3));leaves.computeVertexNormals();
  const leafMat=new T.MeshLambertMaterial({side:T.DoubleSide});
  function palm(b,x,z,h){
    const dx=rand()*h*.23;
    b.beam(x,-1,z,x+dx,h,z,h*.072,0x855634);
    b.box(x+dx,h,z,h,h,h,pick([0x318640,0x659927,0x2a7135,0x75af32]),rand()*PI,leaves,leafMat);
    b.box(x-h*.32,-.4,z+h*.22,h*1.28,1,h*.69,0x47632e,.46,disc,flat)
  }
  const {near,far,moving}=tropics;
  for(let i=0;i<405;i++){
    const [x,z]=beach.point(rand()*PI*2,.72+rand()*.15);
    if(Math.abs(x)>100)palm(near,x,z,13+rand()*19)
  }
  for(let j=0;j<68;j++){
    const z=1270-j*37;
    palm(near,151+rand()*25,z,16+rand()*14);
    if(j%2)palm(near,-75,z,14+rand()*10)
  }
  for(const side of [0,PI])shoreLife(far,near,beach,side,1.94,58);
  // Courtyard hotels and pools beside the airport.
  for(let j=0;j<7;j++){
    const z=1110-j*350;
    far.box(346,14,z,61,29,206,ivory);
    for(let i=0;i<5;i++){
      far.box(346,4+5*i,z,62,3,202,0x36739a);
      near.box(346,2+5*i,z,69,1,209,ivory)
    }
    for(const s of [-1,1]){
      far.box(424,8,z+s*84,117,17,35,ivory);
      far.box(424,21,z+s*84,123,12,43,0xcf4f24,0,hip);
      for(let i=0;i<5;i++)palm(near,400+i*30,z+s*52,15+rand()*9)
    }
    far.box(346,35,z,66,14,212,0xd95129,0,hip);
    far.box(444,.02,z,98,.78,80,ivory);
    far.box(444,.55,z,89,.42,72,0x23ccd8,0,cube,flat)
  }

  // Villages at the far end of the strip, clear of the approach lights.
  for(const s of [-1,1])for(let i=0;i<90;i++){
    const x=s*(115+rand()*380),z=-1430+rand()*310;
    if(i<14){
      far.box(x,5,z,28,11,21,ivory);
      far.box(x,15,z,32,12,25,i%2?0xa64b26:0xdd863c,0,hip)
    }else palm(near,x,z,15+rand()*21)
  }
  // Two crescent piers with thatched cabins, decks and piles over the lagoon.
  for(const s of [-1,1]){
    const z=s*315-370;
    far.box(s*815,1,z,526,2,9,0xc58b50);
    for(let i=-9;i<=9;i++){
      const a=i*.146,x=s*(810+270*cos(a)),v=z+420*sin(a);
      far.box(x,1,v,67,2,9,0xc58b50,-PI/2-s*Math.atan(.64*Math.tan(a)));
      if(!i)continue;
      for(const side of [-1,1]){
        const u=x+s*side*36,w=v+side*22*sin(a);
        far.beam(x,1,v,u,1,w,5,0xb87e43);
        far.box(u,1,w,37,2,36,0xd79655);
        far.box(u,8,w,26,13,25,ivory);
        far.box(u,10,w,26.5,6,25.5,glass);
        far.box(u,20,w,35,15,34,0xae602a,0,hip);
        for(const k of [-1,1])for(const l of [-1,1])near.box(u+15*k,-6,w+14*l,2,15,2,wood)
      }
    }
    for(let j=0;j<6;j++)moving.boat(s*(1370+j*90),1600,105,1070+j*66,j*1.23,.026+j*.002,j%3===0)
  }
  for(const [x,z,r] of [[-1260,1080,330],[1240,880,240],[650,2360,410],[-710,2860,210],[650,-3550,270]]){
    const cay=district(x,bay.z+z);
    const rim=shoreline(cay.group,r,r*.75,rand()*8,turf);
    for(let i=0;i<73;i++)palm(cay.near,...rim.point(rand()*PI*2,rand()*.84),14+rand()*17);
    cay.moving.boat(0,0,r*1.34,r*1.12,1,.083,false)
  }

  // Alpine village. Steep roofs, bright shutters and chimney stacks.
  const town=valley.far,detail=valley.near;
  for(let i=0;i<8;i++){
    const z=1100-302*i;
    road(town,detail,504,z,594,true);
    valley.moving.cars(504,z,594,true,7);
    for(let j=0;j<7;j++)for(const s of [-1,1]){
      const x=296+j*80,v=z+s*(45+rand()*22),h=10+rand()*11;
      const tint=pick([wood,0x793725,0x935335,0xd3984f,0xb2472d]);
      town.box(x,h/2,v,41,h,31,tint);
      town.box(x,3,v,42,7,32,ivory);
      for(const d of [-1,1]){
        town.box(x,h+6,v+9*d,24,3,48,snow,-PI/2,cube,paint,-d*.61);
        detail.box(x,h-6,v+17*d,42,1.8,5,0x663525);
        for(let l=-1;l<=1;l++)detail.box(x+12*l,h-3,v+d*16,6,6,1,l===0?glass:0xffc15c)
      }
      detail.box(x+10,h+10,v+6,4,13,4,0x734238)
    }
  }
  town.box(520,19,-1480,123,39,56,ivory);
  town.box(520,52,-1480,144,31,76,red,0,hip);
  town.box(561,52,-1480,31,105,31,ivory);
  town.box(561,117,-1480,40,52,40,red,0,hip);
  town.box(561,91,-1464,18,18,1,glass);
  town.box(561,95,-1463,1.7,8,1,ivory);
  town.box(565,91,-1463,9,1.7,1,ivory);
  for(let j=0;j<1800;j++){
    const z=rand()*3520-1760;
    let x=j%2?808+rand()*150:-415-rand()*486;
    if(j%5===0)x=115+rand()*62;
    if(j%7===0&&z< -300)x=-139-rand()*204;
    if(heightAt(x,z+alps.z-980)>0)continue;
    const h=14+rand()*28;
    detail.box(x,h*.38,z,h*.67,h*.87,h*.67,0x195344,0,conifer);
    detail.box(x,h*.73,z,h*.55,h*.78,h*.55,0x277065,0,conifer);
    detail.box(x,h*.93,z,h*.32,h*.44,h*.32,0xcce7ff,0,conifer);
    detail.box(x-h*.44,-.38,z+h*.22,h*1.35,1,h*.68,0x91b4ca,.42,disc,flat)
  }
  for(const s of [-1,1])for(let j=0;j<175;j++){
    const x=s*(240+rand()*560),z=-1960+rand()*358,h=19+rand()*29;
    detail.box(x,h*.38,z,h*.67,h*.87,h*.67,0x195344,0,conifer);
    detail.box(x,h*.73,z,h*.55,h*.78,h*.55,0x277065,0,conifer);
    detail.box(x,h*.93,z,h*.32,h*.44,h*.32,0xcce7ff,0,conifer)
  }
  // Twin gondolas run in opposite directions, following the same cable spans.
  for(const s of [-1,1]){
    const z=-2030+s*88,base=171,end=1440;
    const ground=x=>heightAt(x*s,alps.z+z-980);
    const nodes=[];
    for(let i=0;i<=8;i++){
      const x=base+(end-base)*i/8;
      let top=56+i*9;
      for(let j=-80;j<=80;j+=10)top=max(top,ground(x+j)+60);
      nodes.push(top)
    }
    const cable=t=>{
      const i=min(7,floor(t*8)),a=t*8-i;
      return nodes[i]*(1-a)+nodes[i+1]*a-31*a*(1-a)
    };
    const x=t=>s*(base+t*(end-base));
    for(let i=0;i<=8;i++){
      const u=x(i/8),y=nodes[i];
      town.box(u,y/2-9,z,5,y+20,5,glass);
      town.box(u,y,z,6,4,39,red);
      if(!i||i===8){
        town.box(u,y/2-9,z,62,y-8,66,0x64737e);
        town.box(u,y-16,z,65,21,69,red);
        town.box(u,y-11,z,66,8,70,glass);
        town.box(u,y,z,75,12,78,snow,0,hip)
      }
    }
    for(const dir of [-1,1]){
      const v=z+dir*14;
      for(let i=0;i<64;i++)town.beam(x(i/64),cable(i/64),v,x((i+1)/64),cable((i+1)/64),v,1.4,glass);
      for(let j=0;j<5;j++)valley.moving.model((o,time)=>{
        const t=(time*.022+j/5)%1,a=dir===1?t:1-t;
        o.position.set(x(a),cable(a),v);o.rotation.set(0,0,.03*sin(time+j))
      },part=>{
        part(0,-6,0,1.8,13,1.8,glass);
        part(0,-19,0,22,17,17,j%2?0xffba12:red);
        part(0,-16,0,22.4,7,17.4,glass);
        part(0,-10,0,23,2,18,snow)
      })
    }
  }

  const haze=document.createElement('canvas');haze.width=haze.height=128;
  const ctx=haze.getContext('2d');
  for(let i=0;i<34;i++){
    const a=rand()*PI*2,r=rand()*36,x=64+cos(a)*r,y=64+sin(a)*r;
    const g=ctx.createRadialGradient(x,y,0,x,y,28);
    g.addColorStop(0,'#ffffffaa');g.addColorStop(1,'#ffffff00');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  }
  const map=new T.CanvasTexture(haze);
  const smoke=Array.from({length:14},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}));
    tropics.group.add(sprite);return sprite
  });
  return time=>{
    if(!tropics.group.visible)return;
    smoke.forEach((s,i)=>{
      const t=(time*.064+i/smoke.length)%1;
      s.position.set(crater.x-530*t*t+60*sin(i*7+t*4),685+690*t,crater.z+980+70*cos(i*4+t*8));
      s.scale.setScalar(188+575*t);
      s.material.rotation=sin(t*3+i);
      s.material.color.set(t<.09?0xff8c3c:0x626071);
      s.material.opacity=.86*(1-t)*min(1,t*21)
    })
  }
}

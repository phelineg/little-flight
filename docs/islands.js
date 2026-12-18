import * as T from './engine.js';
import {makeRail} from './rail.js';

const {PI,sin,cos,abs,min,max,hypot,floor,atan2}=Math,TAU=PI*2;
import {wrapX as wrap,wrapZ} from './routes.js';
import {resorts} from './resorts.js';
const cube=new T.BoxGeometry(),post=new T.CylinderGeometry(.5,.5,1,8);
const conifer=new T.ConeGeometry(.5,1,5),crown=new T.SphereGeometry(.5,5,3);
const hip=new T.CylinderGeometry(.057,.707,1,4).rotateY(PI/4);
const disc=new T.CircleGeometry(.5,6).rotateX(-PI/2);
const paint=new T.MeshLambertMaterial(),flat=new T.MeshBasicMaterial();
const ivory=0xf5f0dc,slate=0x415766,red=0xe3472f,blue=0x168cbd,yellow=0xffb526;
let seed=4071;
const random=()=> (seed=seed*16807%2147483647)/2147483647;
const pick=list=>list[floor(random()*list.length)];
const colors=[0xe85738,0xf5c24d,0x1d94b1,0xecefe9,0x235692,0x4a5564];

function texture(n,draw){
  const c=document.createElement('canvas');c.width=c.height=n;
  draw(c.getContext('2d'),n);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
}

// One instanced draw per shape and material, with a shorter range for small props.
function batch(parent,range=6000){
  const types=new Map(),tmp=new T.Object3D(),color=new T.Color();
  function box(x,y,z,w,h,d,c,ry=0,geo=cube,mat=paint,rz=0){
    const key=geo.id+':'+mat.id;
    if(!types.has(key))types.set(key,{geo,mat,matrices:[],colors:[]});
    const b=types.get(key);
    tmp.position.set(x,y,z);tmp.rotation.set(0,ry,rz,'YXZ');
    tmp.scale.set(w,h,d);tmp.updateMatrix();
    b.matrices.push(...tmp.matrix.elements);
    color.set(c);b.colors.push(color.r,color.g,color.b)
  }
  function beam(x,y,z,u,v,w,size,c){
    const a=atan2(z-w,u-x),l=hypot(u-x,w-z);
    box((x+u)/2,(y+v)/2,(z+w)/2,hypot(l,v-y)+.025,size,size,c,a,cube,paint,atan2(v-y,l))
  }
  function finish(){
    for(const {geo,mat,matrices,colors} of types.values()){
      const mesh=new T.InstancedMesh(geo,mat,matrices.length/16);
      mesh.instanceMatrix.array.set(matrices);
      mesh.setColorAt(0,color);mesh.instanceColor.array.set(colors);
      mesh.computeBoundingSphere();
      mesh.userData.range=range;
      if(mesh.count>80)mesh.userData.cells=partition(mesh);
      parent.add(mesh)
    }
    types.clear()
  }
  return {box,beam,finish}
}

// Pack visible cells into a single draw per material. Only repack on a change
// of the visible set, not every frame as the camera moves past the buildings.
function partition(mesh){
  const cells=new Map(),a=mesh.instanceMatrix.array,b=mesh.instanceColor.array;
  for(let i=0;i<mesh.count;i++){
    const x=a[16*i+12],z=a[16*i+14],key=floor(x/270)*100+floor(z/270);
    if(!cells.has(key))cells.set(key,{x:floor(x/270)*270+135,z:floor(z/270)*270+135,r:220,m:[],c:[]});
    const cell=cells.get(key);
    cell.r=max(cell.r,198+hypot(a[16*i],a[16*i+2],a[16*i+8],a[16*i+10])*.51);
    for(let k=0;k<16;k++)cell.m.push(a[i*16+k]);
    for(let k=0;k<3;k++)cell.c.push(b[i*3+k]);
  }
  return Array.from(cells.values(),c=>({...c,m:Float32Array.from(c.m),c:Float32Array.from(c.c)}))
}
function selectCells(mesh,u,v,cam){
  const cells=mesh.userData.cells,range=mesh.userData.range;
  if(!cells){
    const {center,radius}=mesh.boundingSphere;
    mesh.visible=hypot(center.x-u,center.z-v)<range+radius;
    return
  }
  const m=cam.matrixWorld.elements,tx=1/cam.projectionMatrix.elements[0],ty=1/cam.projectionMatrix.elements[5];
  const sx=hypot(1,tx),sy=hypot(1,ty);
  let changed=false;
  for(const c of cells){
    const x=c.x-u,y=20-cam.position.y,z=c.z-v;
    const d=-m[8]*x-m[9]*y-m[10]*z;
    const visible=d> -c.r&&x*x+z*z<(range+c.r)**2&&
      abs(x*m[0]+y*m[1]+z*m[2])<d*tx+sx*c.r&&abs(x*m[4]+y*m[5]+z*m[6])<d*ty+sy*c.r;
    if(visible!==c.visible){changed=true;c.visible=visible}
  }
  if(!changed)return;
  let n=0;
  for(const c of cells)if(c.visible){
    mesh.instanceMatrix.array.set(c.m,16*n);mesh.instanceColor.array.set(c.c,3*n);
    n+=c.c.length/3
  }
  mesh.count=n;mesh.visible=n>0;
  if(n){
    for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true
    }
  }
}

function groundTextures(){
  const turf=texture(512,(ctx,n)=>{
    ctx.fillStyle='#809f51';ctx.fillRect(0,0,n,n);
    for(let i=0;i<18000;i++){
      const s=random()**4*33+1;
      ctx.fillStyle=pick(['#cdda6415','#f8db6b19','#2d561a20','#4261211a']);
      ctx.fillRect(random()*n,random()*n,s,s*.57)
    }
    for(let i=0;i<n;i+=32){ctx.fillStyle='#4057200e';ctx.fillRect(0,i,n,16)}
  });
  const town=texture(256,(ctx,n)=>{
    ctx.fillStyle='#f1f0e9';ctx.fillRect(0,0,n,n);
    for(let y=6;y<256;y+=32)for(let x=6;x<256;x+=32){
      ctx.fillStyle='#8c8d88';ctx.fillRect(x-1,y-2,21,24);
      ctx.fillStyle=pick(['#305061','#456372','#5b8290','#7299ae','#dca669']);ctx.fillRect(x,y,19,18);
      ctx.fillStyle='#ffffff60';ctx.fillRect(x+8,y,2,18);
      ctx.fillStyle='#ffffffc7';ctx.fillRect(x-2,y+18,23,3)
    }
  });
  const facades=[2,4,8].map(n=>{
    const g=new T.BoxGeometry(),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){
      if(i>=8&&i<16)uv.setXY(i,.005,.005);
      else uv.setXY(i,uv.getX(i)*.75,uv.getY(i)*n/8)
    }
    return g
  });
  return {turf,facades,walls:new T.MeshLambertMaterial({map:town})}
}

// A continuous set of rings shares the same irregular contour from grass to surf.
// The sea lies at -12 m. Transparent bands fade the shoals into the open water.
function shoreline(group,rx,rz,k,turf,snow=false){
  const n=224;
  function point(a,f){
    const u=cos(a),v=sin(a),r=(1+.032*sin(5*a+k)+.024*sin(9*a)+.011*cos(19*a+k)+.005*sin(35*a))*f/
      (u**4+v**4)**.25;
    return [rx*u*r,rz*v*r]
  }
  function ribbon(rows,mat,water){
    const p=[],colors=[],indices=[],uv=[],col=new T.Color();
    rows.forEach(([f,y,c,opacity=1],j)=>{
      for(let i=0;i<=n;i++){
        const a=i*TAU/n,[x,z]=point(a,f);
        p.push(x,y,z);col.set(snow&&!water?(y>=-1?0xf6fcff:y>-8?0xb7d7e9:0x7094a8):c).multiplyScalar(j===0?1:.94+.06*sin(a*37));
        colors.push(col.r,col.g,col.b,opacity);uv.push(x/310,z/310);
        if(i<n&&j>0){
          const q=j*(n+1)+i,b=q-n-1;
          indices.push(b,q+1,q,b,b+1,q+1)
        }
      }
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();
    const m=new T.Mesh(g,mat);if(water)m.renderOrder=1;group.add(m);return m
  }
  ribbon([[0,-.55,0xffffff],[.72,-.55,0xffffff],[.863,-.55,0xe6e79f],[.88,-1,0xdcdc99]],
    new T.MeshLambertMaterial({map:snow?null:turf,vertexColors:true}));
  ribbon([[.88,-1,0xb1b561],[.895,-1.7,0xf0da96],[.951,-6.7,0xffe6aa],[.977,-9.6,0xecc890],
      [1,-11.94,0xf6e1ab],[1.004,-12.7,0xe1c38f]],new T.MeshLambertMaterial({vertexColors:true}));
  const surf=ribbon([[.999,-11.82,0xedffff,.92],[1.004,-11.78,0xffffff,.94],[1.008,-11.78,0xa7fbf0,.7],
    [1.025,-11.76,0x5de6d1,.82],[1.027,-11.76,0xd4fff3,.81],[1.030,-11.76,0x51e9db,.77],
    [1.1,-11.74,0x0ccbc9,.56],[1.23,-11.7,0x058db6,0]],
    new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}),true);
  surf.userData.surf=true;
  return {point}
}

function plant(b,x,z,h,pine=false,y=-.45){
  const c=pine?pick([0x144b3c,0x21583c,0x285e36,0x376f40,0x164634]):
    pick([0x487336,0x668d38,0x93aa48,0x438849,0x377144,0x729535]);
  const w=h*(pine?.59:.88);
  b.box(x-h*.29,y+.13,z+h*.19,h*1.17,1,w,0x405c35,.53,disc,flat);
  if(pine){
    b.box(x,y+.4*h,z,w,h*.75,w,c,0,conifer);
    b.box(x,y+.72*h,z,w*.73,h*.69,w*.73,c,.7,conifer)
  }else{
    b.box(x,y+.6*h,z,w,h*.85,w,c,random()*PI,crown)
  }
}
function forest(b,x,z,rx,rz,count,pine=true){
  for(let i=0;i<count;i++){
    const a=random()*TAU,r=Math.sqrt(random())*(.87+.09*sin(5*a)+.04*cos(9*a));
    const u=x+rx*r*cos(a),v=z+rz*r*sin(a);
    const h=(17+8*sin(u/48)*cos(v/55)+random()*17)*(1-r*.38);
    plant(b,u,v,h,pine&&random()>.18)
  }
}

function buildings(near,far,tex){
  const roofs=[0xba4b31,0xb65033,0xea814e,0x555e6d,0xad493a,0x38647a,0xe77345];
  function house(x,z,w,d,h,tower=false){
    const {box}=far;
    const c=pick(tower?[0xffecd4,0xf3ede1,0x96cee4,0xf7cb94,0xd3c0ac,0xb7dbe5]:
      [0xffecc9,0xf3ede1,0xfff9ee,0xf7cb94,0xffdbbd,0xdee6ea]);
    const g=tex.facades[h>31?2:h>15?1:0];
    box(x-h*.32,-.34,z+h*.21,w+h*.68,.08,d+h*.42,0x667061);
    box(x,h/2-.4,z,w,h,d,c,0,g,tex.walls);
    if(!tower){
      box(x,h+1.9,z,w+2.2,5,d+2.2,pick(roofs),0,hip);
      near.box(x+w*.24,h+4.3,z+1,2.1,4,2.4,0x884a37);
      near.box(x,h-.63,z,w+1,.7,d+1,ivory)
    }else{
      box(x,h,z,w+1.6,1.3,d+1.6,0xdedbcf);
      box(x,h+.78,z,w-1,.55,d-1,0x8d9594);
      near.box(x+w*.19,h+2,z,w*.35,3,d*.38,0xd9d8c8);
      for(let j=0;j<3;j++)near.box(x-w*.23,h+1.8,z+(j-1)*4,4,1.6,3,slate);
      for(let j=8;j<h;j+=11)near.box(x,j,z,w+1.4,1.2,d+1.4,ivory);
      if(h>48)box(x+6,h+9,z,1.1,18,1.1,slate)
    }
  }
  function block(x,z,cols,rows,city=false){
    for(let i=0;i<=cols;i++)road(far,near,x+i*96,z+rows*48,rows*96+14,false);
    for(let j=0;j<=rows;j++)road(far,near,x+cols*48,z+j*96,cols*96+14,true);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const a=x+i*96,b=z+j*96;
      far.box(a+48,-.46,b+48,82,.08,82,city?0xbbb5a2:0x9eae65);
      near.box(a+48,-.385,b+48,78,.06,78,city?0xd4cbb8:0x83a957);
      if(!city&&random()<.16){
        forest(near,a+48,b+48,36,36,24,false);continue
      }
      for(let u of [25,71])for(let v of [26,70]){
        const tower=city&&random()<.83;
        const h=tower?18+random()**1.5*56:7+random()*8;
        house(a+u,b+v,18+random()*12,17+random()*12,h,tower);
        plant(near,a+u+16,b+v+13,9+random()*8);
        if(random()<.63)near.box(a+u-9,.74,b+v-16,6.2,2.3,3,pick(colors))
      }
    }
  }
  return {house,block}
}

function road(b,detail,x,z,len,east){
  const a=east?0:PI/2;
  b.box(x,-.22,z,len,.34,15,0x60696c,a);
  for(const s of [-1,1])detail.box(x+(east?0:7*s),.026,z+(east?7*s:0),len,.1,.36,ivory,a);
  for(let i=8-len/2;i<len/2;i+=16)detail.box(x+(east?i:0),.038,z+(east?0:i),7,.1,.53,0xede3c2,a)
}

// Vehicles, rotors and boats share one dynamic instance buffer per district.
function traffic(group){
  const paths=[],parts=[],frame=new T.Object3D(),tmp=new T.Object3D(),color=new T.Color();
  function model(pose,draw){
    const from=parts.length;
    draw((x,y,z,w,h,d,c,ry=0,rz=0)=>{
      tmp.position.set(x,y,z);tmp.rotation.set(0,ry,rz,'YXZ');
      tmp.scale.set(w,h,d);tmp.updateMatrix();
      parts.push({matrix:tmp.matrix.clone(),c})
    });
    paths.push({pose,from,to:parts.length})
  }
  function cars(x,z,len,east,count,{speed=22,bus=false,y=()=>0}={}){
    for(let i=0;i<count;i++){
      const side=i%2?1:-1,start=(floor(i/2)+random()*.46)*len/Math.ceil(count/2);
      const c=pick(colors),long=bus||i%6===0,l=long?13.5:7;
      model((o,t)=>{
        const u=((start+speed*t)%len-len/2)*side;
        o.position.set(x+(east?u:-side*3.4),y(z+(east?0:u)),z+(east?side*3.4:u));
        o.rotation.set(0,(east?0:-PI/2)+(side<0?PI:0),0)
      },b=>{
        b(-.65,.08,.44,l+1,.13,4.3,0x394147);
        b(0,1.1,0,l,1.6,3.55,c);
        b(long?0:-.42,2.25,0,long?l-.65:l*.67,long?1.8:1,3.27,0x233d50);
        b(long?0:-.58,long?3.29:2.79,0,long?l:l*.58,.35,3.45,long?ivory:c);
        b(l/2,1.38,0,.2,.39,3,0xfffdcc);
        for(const a of [-1,1])b(a*l*.32,.56,0,1.24,1.08,3.68,0x212830)
      })
    }
  }
  function boat(x,z,rx,rz,a,speed,ferry){
    const c=pick([red,yellow,blue,0x075678]),s=ferry?1.65:1;
    model((o,t)=>{
      const h=a+t*speed;
      o.position.set(x+rx*cos(h),-11.54+.35*sin(t*2+a),z+rz*sin(h));
      o.rotation.set(.04*sin(t+a),atan2(-rz*cos(h),-rx*sin(h)),0,'YXZ');
    },b=>{
      b(0,1,0,24*s,3*s,7.2*s,c);
      b(1,2.7*s,0,23*s,1.1*s,7.7*s,ivory);
      b(-1,4*s,0,14*s,2.5*s,5.3*s,ivory);
      b(-1,5.3*s,0,13*s,1.2*s,5.6*s,slate);
      b(-1,6.1*s,0,14*s,.63*s,6*s,ivory);
      if(ferry){
        b(4,8*s,0,5*s,3.4*s,5*s,ivory);b(5,9*s,0,5*s,1.5*s,5.2*s,slate);
        b(-5,8*s,0,4*s,4*s,3.6*s,red);b(-5,10*s,0,4*s,1*s,3.6*s,slate)
      }else{
        b(2,15,0,.48,28,.48,slate);
        for(let i=0;i<10;i++)b(1-i*.6,26-i*2.15,0,1+i*1.12,2.18,.44,i===4?c:ivory,.13)
      }
      for(const d of [-1,1])for(let i=0;i<9;i++){
        b((-8-i*6)*s,.33,d*(4+i*1.85)*s,(7.3-i*.52)*s,.26,(2.3-.17*i)*s,i<4?0xecffff:0x9fe0dd,d*.28)
      }
    })
  }
  function turbine(x,z,y=-.5){
    model((o,t)=>{o.position.set(x,y+61,z+4);o.rotation.set(0,.35,t*.92+x,'YXZ')},b=>{
      for(let j=0;j<3;j++){
        const a=TAU*j/3;
        for(let i=0;i<3;i++){
          const r=6+i*11;
          b(cos(a)*r,sin(a)*r,0,11.4,4-i*1.32,1.55,i===2?0xdbe2e2:ivory,0,a)
        }
      }
      b(0,0,0,4,4,4,ivory)
    })
  }
  function wheel(b,x,z){
    // Each suspended gondola stays level as the hub turns.
    b.box(x,1,z,108,3,44,0xb89062);
    for(let d of [-1,1])for(let s of [-1,1])b.beam(x+d*21,2,z+s*13,x,55,z+s*8,3.8,red);
    for(let j=0;j<20;j++){
      const angle=t=>TAU*j/20+t*.145;
      model((o,t)=>{o.position.set(x,55,z);o.rotation.set(0,0,angle(t))},part=>{
        part(22,0,0,44,1.3,1.3,ivory);
        for(let side of [-1,1])part(43.5,0,side*4,1.65,14.4,1.65,ivory);
        part(44,0,0,1.6,1.6,11,slate)
      });
      model((o,t)=>{
        const a=angle(t);o.position.set(x+44*cos(a),52+44*sin(a),z);o.rotation.set(0,0,0)
      },part=>{
        part(0,0,0,8,7.8,7,colors[j%5]);part(0,1,0,8.2,3.2,7.2,slate);
        part(0,3.7,0,8.4,.8,7.4,ivory)
      })
    }
    model(o=>{o.position.set(x,55,z);o.rotation.set(0,0,0)},part=>part(0,0,0,8,8,19,yellow))
  }
  function finish(){
    const m=new T.InstancedMesh(cube,paint,parts.length);
    m.frustumCulled=false;
    parts.forEach(({c},i)=>m.setColorAt(i,color.set(c)));group.add(m);
    return (t,x,z)=>{
      let n=0;
      for(const {pose,from,to} of paths){
        pose(frame,t);
        if(hypot(frame.position.x-x,frame.position.z-z)>(frame.position.y>40?3850:2350))continue;
        frame.updateMatrix();
        for(let j=from;j<to;j++){
          tmp.matrix.multiplyMatrices(frame.matrix,parts[j].matrix);
          m.setMatrixAt(n,tmp.matrix);
          m.setColorAt(n++,color.set(parts[j].c))
        }
      }
      m.count=n;m.visible=n>0;
      if(n){m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}
    }
  }
  return {model,boat,cars,turbine,wheel,finish}
}

function boardwalk(b,x,z){
  b.box(x,-.34,z,502,.26,16,0xddb477);
  for(let i=-240;i<=240;i+=24){
    b.box(x+i,.01,z,1,.62,16,0x956c49);
    for(const s of [-1,1])b.box(x+i,1.6,z+s*7,.9,4,.9,ivory);
    b.box(x+i,1.6,z+7,24,1,1,ivory);
    if(i%48)continue;
    const u=x+i;
    b.beam(u,-2,z+16,u+3,18,z+16,2.4,0x875b37);
    for(let j=0;j<6;j++){
      const a=j*PI/3+i;
      const color=j%2?0x427844:0x5c9839;
      b.box(u+3+5*cos(a),19,z+16-5*sin(a),12,2.1,4.6,color,a,cube,paint,.21);
      b.box(u+3+12*cos(a),18,z+16-12*sin(a),6,1.65,3,color,a,cube,paint,-.63)
    }
  }
}

function pitch(b,x,z){
  b.box(x,-.34,z,157,.34,104,0x3c8b54);
  for(let i=-5;i<=5;i+=2)b.box(x+13*i,-.12,z,13,.18,95,0x52a161);
  for(let s of [-1,1]){
    b.box(x,.13,z+45*s,140,.18,1.1,ivory);
    b.box(x+70*s,.13,z,1.1,.18,90,ivory);
    b.box(x+51*s,.13,z,1.1,.18,45,ivory);
    b.box(x+73*s,2.4,z,6,5,14,ivory);
    b.box(x,3,z+52*s,132,7,9,blue);
    for(let d of [-1,1]){
      b.box(x+60*s,.13,z+22*d,20,.18,1.1,ivory);
      b.box(x+76*s,12,z+d*52,1,24,1,slate);
      b.box(x+76*s,25,z+d*52,9,3,1,ivory)
    }
  }
  b.box(x,.13,z,1,.18,90,ivory);
  for(let j=0;j<20;j++){
    const a=TAU*j/20;
    b.box(x+13*cos(a),.13,z-13*sin(a),1,.2,4.35,ivory,a)
  }
}

function castle(b){
  const cream=0xeed6aa;
  b.box(0,8,0,223,19,183,0x79786b);
  b.box(0,19,0,215,5,174,0xd4bea0);
  for(const s of [-1,1]){
    b.box(0,30,76*s,185,18,8,cream);
    b.box(93*s,30,0,8,18,159,cream);
    for(let i=-8;i<=8;i++){
      b.box(11*i,41,76*s,5,6,8,cream);
      b.box(93*s,41,9*i,8,6,5,cream)
    }
    for(const d of [-1,1]){
      const x=94*s,z=76*d;
      b.box(x,34,z,35,46,35,cream,0,post);
      b.box(x,58,z,39,7,39,0xe1b979,0,post);
      b.box(x,80,z,43,43,43,0x2a608b,0,conifer);
      b.box(x,102,z,1.4,13,1.4,slate);
      b.box(x+8,106,z,16,6,1.2,red);
      for(let j=0;j<8;j++){
        const a=j*PI/4;
        b.box(x+16*cos(a),48,z-16*sin(a),2.3,9,3,slate,a)
      }
    }
  }
  b.box(0,44,0,96,59,61,cream);b.box(0,81,0,106,38,72,0x2a608b,0,hip);
  b.box(0,60,0,42,87,42,cream);b.box(0,110,0,53,29,53,0x2a608b,0,hip);
  for(const d of [-1,1])for(let j=-4;j<=4;j++)b.box(j*10,53,d*31,5,13,2,slate);
  b.box(0,29,80,25,24,4,0x673b25);
  b.box(0,9,146,132,4,28,0xcfa874,-PI/2,cube,paint,-.155)
}

function shoreLife(b,detail,coast,angle,arc,n){
  for(let i=0;i<n;i++){
    const a=angle+arc*(i/n-.5);
    const f=.905+random()*.043;
    const [x,z]=coast.point(a,f),y=-1.7-(f-.895)*89;
    const color=pick(colors);
    detail.box(x,y+1,z,.52,8,.52,ivory);
    detail.box(x,y+5,z,10,3.2,10,color,0,conifer);
    detail.box(x,y+5.9,z,5,1.7,5,ivory,0,conifer);
    for(const s of [-1,1])detail.box(x+s*4,y+.6,z+3,2.9,.8,7,s===1?ivory:color,a);
    if(i%4===0){
      const [u,v]=coast.point(a,.87);
      b.box(u,2,v,12,6,9,ivory,-a);b.box(u,6,v,14,4,12,color,-a,hip)
    }
  }
}
function lighthouse(b,x,z){
  b.box(x,2,z,39,6,33,0x777c76,0,post);
  for(let i=0;i<7;i++)b.box(x,7+i*6,z,17-i,6.3,17-i,i%2?ivory:red,0,post);
  b.box(x,46,z,16,2,16,slate,0,post);b.box(x,50,z,10,6,10,0xffdb70,0,post,flat);
  b.box(x,56,z,16,7,16,red,0,conifer);
  b.box(x+15,4,z,15,9,19,ivory);b.box(x+15,11,z,18,6,22,red,0,hip)
}
function windFarm(b,motion,x,z,count,dx,dz,base=-.5){
  for(let i=0;i<count;i++){
    const u=x+dx*i,v=z+dz*i;
    b.box(u,base+30,v,4.2,62,4.2,ivory,0,post);
    b.box(u,base+61,v,5,5,10,ivory,.35);
    b.box(u,base+3,v,8,7,8,base< -1?yellow:0xbab9a7,0,post);
    motion.turbine(u,v,base)
  }
}
function bridge(b,details,motion){
  const x=310,north=-4320,south=-2210;
  const height=z=>min(21,(south-z)*.084,(z-north)*.084);
  for(let a=north;a<south;a+=10){
    const y=height(a+5),slope=atan2(height(a+10)-height(a),10);
    b.box(x,y-1.6,a+5,10.5,3.12,25,0x596572,-PI/2,cube,paint,slope);
    if(a%20===0)details.box(x,y+.13,a+5,9,.2,.85,0xf5eacb,-PI/2,cube,paint,slope);
    for(const dir of [-1,1])b.box(x+dir*12,y,a+5,10.5,2.8,1.3,red,-PI/2,cube,paint,slope);
    if(a%100===0&&abs(a+2510)>18)b.box(x,(y-16)/2,a,19,y+13,6,0x8e999b)
  }
  for(const z of [-3710,-3110]){
    b.box(x,-4,z,54,18,42,0x707c89,0,post);
    for(const side of [-1,1])b.box(x+side*16,51,z,7,113,10,0xcc3f26);
    for(const y of [15,64,99])b.box(x,y,z,36,6,8,0xda492c);
    for(const y of [38,77])for(let d of [-1,1])b.beam(x-14,y-11*d,z,x+14,y+11*d,z,2.8,red);
  }
  for(let s of [-1,1]){
    const a=x+s*16;
    const cable=z=>abs(z+3410)<300?29+78*((z+3410)/300)**2:107-83*(abs(z+3410)-300)/300;
    for(let z=-4010;z< -2810;z+=20){
      b.beam(a,cable(z),z,a,cable(z+20),z+20,2.3,red);
      b.beam(a,cable(z),z,x+s*12,21,z,1.2,0xd35838)
    }
  }
  motion.cars(x,(south+north)/2,south-north,false,42,{speed:31,y:height})
}

function farmland(b,x,z){
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const a=x+i*106,v=z+j*135,c=pick([0xd7b64f,0x8da845,0x9a7043,0xdac670,0x609047]);
    b.box(a,-.42,v,102,.14,130,c);
    for(let k=-45;k<=45;k+=10)b.box(a+k,-.28,v,3,.18,128,0x746533,0,cube,flat);
    if((i+j)%3===0){
      b.box(a,5,v,36,11,22,0xad4932);b.box(a,13,v,39,9,26,0x454e54,0,hip);
      b.box(a+25,8,v,10,18,10,0xddd4c2,0,post);b.box(a+25,18,v,11,5,11,slate,0,conifer)
    }
  }
}


// The same clock drives all routes so moving objects keep their positions after a wrap.
export async function makeIslands(scene,heightAt){
  const tex=groundTextures(),areas=[],updates=[];
  function district(x,z){
    const group=new T.Group();
    scene.add(group);
    const far=batch(group),near=batch(group,2180),moving=traffic(group);
    areas.push({group,x,z,far,near,moving});
    return {group,far,near,moving,...buildings(near,far,tex)}
  }

  const main=district(0,0);
  const {group,near,far,moving,block}=main;
  const coastGroup=new T.Group();coastGroup.position.z=-1060;group.add(coastGroup);
  const coast=shoreline(coastGroup,1290,2060,1.3,tex.turf);
  const huts=batch(coastGroup,2100);
  shoreLife(huts,huts,coast,0,1.4,88);
  shoreLife(huts,huts,coast,-PI/2,.83,54);
  huts.finish();

  // Terminal district, east residential streets, station and northern port.
  block(-698,-736,3,10,true);
  block(214,-900,5,12);
  block(214,-2012,5,9,true);
  block(-680,-2190,5,5);
  block(-484,-2460,8,2);
  road(far,near,214,-1012,224,false);
  road(far,near,-680,-1218,964,false);
  road(far,near,-437,-1380,480,true);
  road(far,near,310,-2109,194,false);
  road(far,near,-296,-2225,76,false);
  moving.cars(-506,-256,958,false,19);
  moving.cars(406,-324,1150,false,24);
  moving.cars(214,-874,2246,false,48);
  moving.cars(-584,-1950,469,false,12);
  moving.cars(-100,-2364,760,true,18);
  moving.cars(450,-1532,470,true,12);
  moving.cars(-114,-333,1000,false,10,{bus:true,speed:14});
  forest(near,-540,-1050,124,290,380);
  forest(near,-307,-1200,155,130,220,false);
  forest(near,-348,-1542,307,142,540);
  forest(near,443,-1010,202,105,230,false);
  forest(near,153,-1000,35,1140,770);
  forest(near,-134,-1840,53,373,230);
  forest(near,-895,-780,129,1170,1100);
  forest(near,900,-710,126,954,930);
  forest(near,-360,511,319,105,340,false);
  forest(near,520,487,223,86,248);
  forest(near,584,-2193,129,143,190);
  forest(near,-286,-2624,307,83,205);
  farmland(far,825,-2200);
  farmland(far,-1110,-2145);
  windFarm(far,moving,-795,-2490,5,96,-44);
  lighthouse(far,-270,-2760);
  pitch(near,407,-2126);
  boardwalk(near,-2,-2806);
  const crossing=district(0,0);
  bridge(crossing.far,crossing.near,crossing.moving);
  const rail=await makeRail(group,far);
  areas[0].rail=rail;

  // A second island lies directly across the strait for straight-ahead flights.
  const port=district(0,-4850),p=port.far;
  const bay=shoreline(port.group,1200,1070,2.1,tex.turf);
  shoreLife(p,port.near,bay,PI/2,1.33,91);
  shoreLife(p,port.near,bay,-PI/2,1.46,80);
  port.block(-458,-110,8,6,true);
  port.block(-750,-620,6,5);
  port.block(110,-600,6,4);
  port.block(414,-30,3,6);
  road(p,port.near,310,497,62,false);
  port.moving.cars(-74,178,760,true,20);
  port.moving.cars(-170,178,568,false,12);
  port.moving.cars(398,-408,570,true,14);
  port.moving.cars(-462,-380,470,false,10);
  forest(port.near,-710,292,190,360,763);
  forest(port.near,841,29,116,602,872);
  forest(port.near,-26,-594,109,170,219);
  forest(port.near,-83,614,355,102,374,false);
  port.moving.wheel(p,153,749);
  boardwalk(port.near,-56,829);
  pitch(port.near,-10,-339);
  lighthouse(p,-386,789);
  windFarm(p,port.moving,-560,-726,7,138,0);
  // Timber marina, blue yacht sheds, harbour cranes and stacked containers.
  p.box(562,-3,798,337,6,357,0x939791);
  for(let i=0;i<5;i++){
    const x=427+i*64;
    p.box(x,-4,1020,13,6,195,0xbb8151);
    p.box(x,6,650,51,13,66,0xe5dfda);p.box(x,16,650,54,10,69,blue,0,hip);
    for(let j=0;j<4;j++){
      const z=980+36*j;
      p.box(x-13,-10,z,9,5,24,ivory);p.box(x-13,-7,z,7,3,14,blue);
      p.box(x-13,1,z,1,19,1,slate);
    }
    for(let j=0;j<8;j++){
      const h=4+floor(random()*3)*4;
      p.box(x-12,h*.5,710+j*16,34,h,14,pick(colors));
    }
  }
  for(const z of [747,832,907]){
    p.box(712,23,z,6,54,7,yellow);p.box(739,42,z,108,5,6,yellow);
    p.beam(712,52,z,786,44,z,2,slate);p.beam(712,52,z,688,44,z,2,slate);
    p.box(774,32,z,1,19,1,slate)
  }
  // Ferries pass below the suspension bridge. Sailboats tack along the beaches.
  port.moving.boat(46,1419,1090,131,.018,.032,true);
  port.moving.boat(-119,1475,839,144,3.8,.028,true);
  for(let i=0;i<10;i++){
    port.moving.boat(-130,1396,780+i*41,106+i*12,i*.632,.016+i*.0006,false);
    moving.boat(1510+30*cos(i),-1000,110,700+i*61,i*.62,.016,false)
  }
  windFarm(p,port.moving,1480,415,6,44,130,-12);
  for(const side of [-1,1]){
    const village=district(side*2850,1020),b=village.far;
    const c=shoreline(village.group,894,614,side*3,tex.turf);
    village.block(-288,-274,5,5);
    shoreLife(b,village.near,c,-PI/2,.96,40);
    lighthouse(b,420,-345);
    forest(village.near,-481,-18,165,362,624);
    forest(village.near,430,119,187,264,415,false);
    windFarm(b,village.moving,-368,337,5,119,13);
    village.moving.cars(-49,14,474,true,12);
    village.moving.boat(0,-830,744,79,1,.038,true)
  }

  // The return leg crosses farms, a keep and a sheltered fishing bay.
  const keep=district(-92,2610);
  const cove=shoreline(keep.group,1075,818,.9,tex.turf);
  castle(keep.far);
  forest(keep.near,-256,-340,521,211,990);
  forest(keep.near,-721,47,146,304,512);
  forest(keep.near,394,-231,148,259,336);
  forest(keep.near,451,325,255,162,362,false);
  keep.block(-534,103,4,4);
  keep.moving.cars(-342,295,374,true,10);
  farmland(keep.far,574,-437);
  windFarm(keep.far,keep.moving,-387,549,7,120,0);
  shoreLife(keep.far,keep.near,cove,-PI/2,1.13,52);
  keep.moving.boat(0,-1230,933,175,2.1,.039,true);
  keep.moving.boat(0,1090,723,141,.6,.026,false);
  const animate=resorts({heightAt,district,shoreline,turf:tex.turf,road,shoreLife,hip,post,conifer,disc,flat,paint,cube});
  for(const area of areas){
    const {group,x,z,near,far,moving,rail}=area;
    far.finish();near.finish();
    const update=moving.finish();
    const bounded=[],surf=[];
    group.traverse(o=>{if(o.userData.range)bounded.push(o);if(o.userData.surf)surf.push(o)});
    updates.push((time,cam)=>{
      const camera=cam.position,offset=rail?-1060:group===crossing.group?-3265:0;
      const u=wrap(camera.x-x),v=wrapZ(camera.z-z-offset)+offset;
      group.visible=Math.abs(v-offset)<8400;
      if(!group.visible)return;
      group.position.set(camera.x-u,0,camera.z-v);
      for(const o of bounded){
        selectCells(o,u,v-(o.parent===group?0:o.parent.position.z),cam)
      }
      for(const band of surf){band.scale.x=1+.0022*sin(1.7*time+x);band.scale.z=1+.0017*cos(2.1*time+z)}
      update(time,u,v);rail?.(time,u,v)
    })
  }
  const skycraft=balloons(scene);
  let time=0;
  return (cam,dt)=>{
    time+=dt;
    cam.updateMatrixWorld();
    for(const fn of updates)fn(time,cam);
    skycraft(time,cam.position);animate(time,cam.position)
  }
}

function balloons(scene){
  const craft=[];
  for(const [x,y,z,accent] of [[-1100,244,-820,red],[808,328,-2014,blue],[-680,233,-3630,yellow],[1800,394,1030,red]]){
    const balloon=new T.Group(),b=batch(balloon);
    const g=new T.SphereGeometry(21,24,16),pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const v=pos.getY(i)/21;
      pos.setXYZ(i,pos.getX(i)*(1+.29*v),v*25,pos.getZ(i)*(1+.29*v))
    }
    const surface=g.toNonIndexed(),uv=surface.attributes.uv,tint=[],c=new T.Color();
    for(let j=0;j<uv.count;j+=3){
      const u=(uv.getX(j)+uv.getX(j+1)+uv.getX(j+2))/3;
      c.set(uv.getY(j)<.18?slate:floor(u*12)%2?ivory:accent);
      for(let k=0;k<3;k++)tint.push(c.r,c.g,c.b)
    }
    surface.setAttribute('color',new T.Float32BufferAttribute(tint,3));
    balloon.add(new T.Mesh(surface,new T.MeshLambertMaterial({vertexColors:true})));
    b.box(0,-32,0,7,5,7,0x9d542b);
    for(let a of [-1,1])for(let s of [-1,1])b.beam(3*a,-31,3*s,5*a,-22,5*s,.52,slate);
    b.finish();scene.add(balloon);craft.push({balloon,x,y,z})
  }
  return (time,p)=>{
    for(const {balloon,x,y,z} of craft){
      const dx=wrap(x+148*sin(time*.037+x)-p.x),dz=wrapZ(z+96*cos(time*.035+z)-p.z);
      balloon.visible=hypot(dx,dz)<5400;
      balloon.position.set(p.x+dx,y+14*sin(.18*time+z),p.z+dz);
      balloon.rotation.z=.063*sin(.4*time+x)
    }
  }
}

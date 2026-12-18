import * as T from './engine.js';
import {airports,home,alps,wrapZ,wrapX} from './routes.js';
import {relief} from './relief.js';
import {makeSkyTraffic,parallel} from './sky.js';
import {makeIslands} from './islands.js';

const {sin,cos,abs,PI,max,min,hypot,floor}=Math;
const period=20000;
export const wrap=v=>v-period*Math.round(v/period);
let seed=773;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const lattice=Float32Array.from({length:65536},()=>rand());
const sample=(x,y)=>lattice[(x&255)+((y&255)<<8)];
function noise(x,y){
  let a=floor(x),b=floor(y);
  x-=a;y-=b;x=x*x*(3-2*x);y=y*y*(3-2*y);
  return ((1-x)*sample(a,b)+x*sample(a+1,b))*(1-y)+((1-x)*sample(a,b+1)+x*sample(a+1,b+1))*y
}
function texture(w,h,draw){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');
  draw(c,w,h);
  const t=new T.CanvasTexture(canvas);
  t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
  return t
}
function pavement(grass){
  return texture(1024,1024,(ctx,w,h)=>{
    const im=ctx.createImageData(w,h),p=im.data;
    for(let i=0;i<w*h;i++){
      const x=i%w,y=i>>10;
      let v=(rand()-.5)*(grass?47:38)+9*noise(x/5,y/5)+17*noise(x/43,y/49)+8*noise(x/80,y/168);
      if(grass) v+=12*(floor(y/128)%2);
      p[i*4]=(grass?96:62)+v;p[i*4+1]=(grass?127:67)+v;p[i*4+2]=(grass?48:72)+v;p[i*4+3]=255;
    }
    ctx.putImageData(im,0,0);
    if(grass)return;
    for(let i=0;i<w;i+=128){
      ctx.fillStyle='#18223455';ctx.fillRect(i,0,1,h);ctx.fillRect(0,i,w,1);
      ctx.fillStyle='#dee5ee22';ctx.fillRect(i+1,0,1,h);ctx.fillRect(0,i+1,w,1);
    }
    for(let i=0;i<1100;i++){
      ctx.fillStyle='rgba(12,18,28,'+(rand()*.094)+')';
      const x=512+(rand()-.5)*270+(rand()-.5)*90;
      ctx.fillRect(x,rand()*1280-320,1+rand()*5,rand()*350)
    }
  })
}
const gates=[-6,-127,-274,-452];
function apron(){
  // Airport service lanes, gate guidance and static building shadows, in metres
  const map=texture(768,3072,(c,w,h)=>{
    c.fillStyle='#888d91';c.fillRect(0,0,w,h);
    const im=c.getImageData(0,0,w,h);
    for(let i=0;i<w*h;i++){
      const delta=(lattice[i%65536]-.5)*17;
      for(let j=0;j<3;j++)im.data[4*i+j]+=delta
    }
    c.putImageData(im,0,0);
    c.scale(w/303,h/1390);c.translate(387.5,1048);
    c.fillStyle='#343c491f';
    for(let x=-385;x<-84;x+=9)c.fillRect(x,-1048,.18,1390);
    for(let z=-1048;z<342;z+=9)c.fillRect(-388,z,304,.18);
    c.fillStyle='#d9dad9';
    for(let x of [-136,-120,-100])c.fillRect(x,-720,.46,928);
    for(let z=-720;z<205;z+=10)c.fillRect(-128,z,.4,5);
    c.fillStyle='#ecb028';
    for(let z=-510;z<180;z+=41.5){
      c.fillRect(-207,z,72,.5);
      c.fillRect(-207,z-4,.6,8);
      c.fillRect(-201,z-4,.6,8);
    }
    c.fillStyle='#35415690';
    for(let z=150;z> -600;z-=74){
      c.fillRect(-146,z+7,4.7,6);
      c.fillRect(-141,z+2,1.3,4);
      c.beginPath();c.moveTo(-125,z);c.lineTo(-140,z+9);c.lineTo(-140,z+10);c.lineTo(-125,z+.4);c.fill();
    }
    for(let z=-550;z<190;z+=41.5)c.fillRect(-233,z-7,37,5);
    c.fillRect(-305,-544,88,740);
    c.beginPath();c.moveTo(-178,-74);c.lineTo(-214,-55);c.lineTo(-204,-42);c.lineTo(-170,-60);c.fill();
    for(let z of gates){
      c.beginPath();
      for(let [x,d] of [[-207,1],[-174,-2],[-158,-9],[-151,-10],[-150,0],[-140,1],[-152,3],[-154,12],[-176,4]])c.lineTo(x,z+d);
      c.fill();
    }
  });
  const surface=new T.Mesh(new T.PlaneGeometry(303,1390),new T.MeshLambertMaterial({map}));
  surface.rotation.x=-PI/2;surface.position.set(-236,-.06,-353);return surface
}
function airfield(){
  const field=new T.Group();
  const asphalt=pavement(false);
  asphalt.repeat.set(1,36);
  const strip=new T.Mesh(new T.PlaneGeometry(64,2304),new T.MeshLambertMaterial({map:asphalt}));
  strip.rotation.x=-PI/2;strip.position.set(0,0,-1030);strip.receiveShadow=true;field.add(strip);
  const batches=new Map(),unit=new T.BoxGeometry(),pole=new T.CylinderGeometry(.5,.5,1,16),
    cab=new T.CylinderGeometry(.5,.38,1,12);
  const matte=new T.MeshLambertMaterial(),bright=new T.MeshBasicMaterial();
  function part(x,y,z,w,h,d,c,ry=0,geo=unit,unlit=false,rz=0){
    const key=geo.id+(unlit?'l':'m');
    if(!batches.has(key))batches.set(key,{geo,mat:unlit?bright:matte,items:[]});
    const o=new T.Object3D();
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,ry,rz);o.updateMatrix();
    batches.get(key).items.push([o.matrix,new T.Color(c)]);
  }
  const ivory=0xf5f4e9,gold=0xffbc28,red=0xe63822,iron=0x465366,glass=0x26485a;
  const mark=(x,z,w,d,c=ivory)=>part(x,.017,z,w,.026,d,c);
  for(let s of [-1,1]){
    mark(s*29.8,-1030,.52,2300);
    for(let i=0;i<8;i++)mark(s*(2.9+i*3.31),95,2,34);
    for(let i=0;i<96;i++){
      const z=110-24*i;
      part(s*31,.14,z,.45,.28,.45,iron,0,pole);
      part(s*31,.35,z,.29,.21,.29,0xfff9cd,0,pole,true);
      if(i%6===0){
        part(s*35,.42,z,1.9,.9,.42,0x151d27);
        part(s*35,.42,z+.22,1.48,.5,.04,gold);
      }
    }
    for(let i=0;i<6;i++)for(let j=0;j<3-floor(i/2);j++)mark(s*(9+2*j),-113-146*i,1.06,22);
    mark(s*12,-327,6,36);
    // light gantries
    for(let i=0;i<8;i++){
      part(s*25,1.2,-2200-i*22,.25,2.4,.25,red);
      part(s*25,2.43,-2200-i*22,3,.27,.25,red)
    }
  }
  for(let i=0;i<49;i++)mark(0,60-i*46,1.02,25);
  // A parallel runway gives the local jets their own touch-and-go lane.
  part(parallel,-.09,-879,42,.18,1974,0x535b64);
  for(const s of [-1,1]){
    mark(parallel+s*19,-879,.48,1968);
    for(let i=0;i<5;i++){
      mark(parallel+s*(2.5+i*3.1),70,1.8,27);
      mark(parallel+s*(2.5+i*3.1),-1820,1.8,27)
    }
    for(let i=0;i<50;i++)part(parallel+s*20,.32,95-i*39,.47,.48,.47,0xfff9cd,0,pole,true)
  }
  for(let i=0;i<43;i++)mark(parallel,37-i*43,.94,21);
  for(const z of [56,-397,-957,-1794]){
    part(43,-.095,z,40,.15,26,0x63696b);
    part(43,.036,z,40,.02,.36,gold)
  }
  field.add(apron());
  for(const z of [56,-397,-957,-1794]){
    part(-92,-.095,z,172,.15,36,0x63696b);
    part(-109,.036,z,160,.02,.36,gold);
    for(let j=0;j<14;j++){
      const t=(j+.5)*PI/28;
      part(-30+30*sin(t),.036,z-30+30*cos(t),3.62,.02,.36,gold,t)
    }
  }
  // Passenger concourse and window mullions
  for(let j=0;j<9;j++){
    const z=144-83*j,x=-256-rand()*12,h=11+rand()*5;
    part(x,h/2,z,62,h,82,0xb7bdc1);
    part(x+31,h*.68,z,2,h*.46,81,glass);
    part(x+31,h*.63,z,3,.39,82,ivory);
    part(x,h,z,71,1.37,83,ivory);
    part(x,h+1.5,z,12,2,29,iron);
    for(let i=-38;i<=38;i+=5)part(x+32,h*.67,z+i,.75,h*.63,.47,0x9caab1);
    for(let i of [-23,16]){
      part(x+46,5.1,z+i,32,3.8,4,0xc3cbd2);
      part(x+62,4.4,z+i,5,5,5,iron);
      part(x+60,1.8,z+i,1,3,1,iron);
      part(x+35,9,z+i,4,18,.27,ivory)
    }
  }
  // Control tower with flared glass cab, radar, antennas and observation deck
  function tower(x,z){
    const round=(y,r,h,c,g=pole)=>part(x,y,z,r,h,r,c,0,g);
    round(2.4,22,5,iron);round(17,9,32,0xc3c8c8);
    round(28,10,2,iron);round(31,15,4,ivory,cab);
    round(33,18,.85,iron);round(34.15,14,1.43,ivory);
    round(37.1,17,4.8,glass,cab);round(39.66,18,.71,iron);
    round(40.24,17,1,ivory);round(41.8,8,2.2,0xa9bbc0);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      part(x+7.58*cos(a),37.1,z-7.58*sin(a),.28,5.3,.28,iron,a,unit,false,-.39);
      part(x+4.49*cos(a),16,z-4.49*sin(a),.22,29,.26,0x8d999a,a);
    }
    for(let i=-1;i<=1;i++){
      part(x+4*i,44,z,.21,12-abs(i)*4,.21,iron);
      part(x+4*i,50-abs(i)*2,z,.49,.5,.49,red)
    }
    part(x,46,z,6,1.35,1,ivory);
    part(x,46,z+.51,5.9,.72,.07,red);
  }
  tower(-174,-54);
  for(let i=0;i<11;i++){
    const z=150-i*74;
    part(-125,10,z,.35,20,.35,iron);
    part(-125,20,z,1,1.2,4.8,iron);
    for(let j=-1;j<2;j++)part(-124.46,20,z+1.43*j,.15,.86,1.1,ivory);
    part(-145,1,z+9,3,2,6,i%2?gold:ivory);
    part(-145,2.4,z+11,3,1,2.2,iron);
    part(-145,3,z+11,3.3,.24,2.6,ivory);
    for(let s of [-1,1])part(-145,.45,z+9+s*1.95,3.5,.9,1,0x141d2a);
    for(let j=0;j<3;j++){
      part(-153,.84,z-12+j*4,2.6,1.38,3.3,j===1?gold:0xced1d2);
      part(-153,.32,z-12+j*4,2.9,.46,3.25,iron)
    }
  }
  for(const [x,z] of [[-60,-93],[48,-540],[-51,-1650]]){
    part(x,5,z,.21,10,.21,ivory,0,pole);
    for(let i=0;i<5;i++){
      part(x-.93*i,10-.18*i,z,1,1.68-i*.23,1.68-i*.23,i%2?ivory:red,0,pole,false,-1.38)
    }
  }
  for(const {geo,mat,items} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
    field.add(mesh)
  }
  const turf=pavement(true);turf.repeat.set(8,40);
  const lawn=new T.Mesh(new T.PlaneGeometry(490,2660),new T.MeshLambertMaterial({map:turf}));
  lawn.rotation.x=-PI/2;lawn.position.set(-142,-.25,-1030);lawn.receiveShadow=true;field.add(lawn);
  return field
}

const peaks=[];
export function heightAt(x,z){

  let y=0;
  for(const p of peaks){
    const dz=wrapZ(z-p.z);
    if(abs(dz)>p.d)continue;
    const dx=wrapX(x-p.x);
    if(p.cone&&hypot(dx,dz)<240)y=max(y,640);
    const u=floor((dx+p.w)*p.n/(2*p.w)),v=floor((dz+p.d)*p.n/(2*p.d));
    if(u<0||u>=p.n||v<0||v>=p.n)continue;
    const i=u+v*(p.n+1);
    y=max(y,p.coords.getY(i),p.coords.getY(i+1),p.coords.getY(i+p.n+1),p.coords.getY(i+p.n+2));
  }
  return y
}
function scenery(zone){
  const group=new T.Group();
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  const fir=new T.ConeGeometry(.5,1,5,1,true),green=new T.MeshLambertMaterial();
  // Place groves on triangles of the actual mountain mesh. Clusters follow the
  // slope without leaving a row of trunks suspended above a steep face.
  function woodland(x,z,w,d,n,p,k){
    const matrices=[],shades=[],tree=new T.Object3D();
    let state=1+floor(k*1e5);
    const sample=()=>(state=state*16807%2147483647)/2147483647;
    for(let i=0;i<850;i++){
      const u=sample()*n,v=sample()*n;
      const j=floor(u)+floor(v)*(n+1),y=p.getY(j);
      if(y<8||y>203||noise(u*.17+k,v*.17)<.44)continue;
      for(let m=0;m<8;m++){
        let a=u+sample()*1.7-.85,b=v+sample()*1.7-.85;
        if(a<0||b<0||a>=n||b>=n)continue;
        const tx=(a/n*2-1)*w,tz=(b/n*2-1)*d;
        let q=floor(a)+floor(b)*(n+1),sign=1;
        a-=floor(a);b-=floor(b);
        if(a+b>1){a=1-a;b=1-b;sign=-1;q+=n+2}
        const h=p.getY(q)*(1-a-b)+p.getY(q+sign)*a+p.getY(q+sign*(n+1))*b;
        if(h<2||h>227)continue;
        const size=12+sample()*23;
        tree.position.set(tx,h+size*.33,tz);tree.scale.set(size*.64,size*1.24,size*.64);
        tree.updateMatrix();matrices.push(tree.matrix.clone());
        shades.push(new T.Color([0x20533a,0x35623d,0x284735,0x467043][m%4]))
      }
    }
    const trees=new T.InstancedMesh(fir,green,matrices.length);
    matrices.forEach((v,i)=>{trees.setMatrixAt(i,v);trees.setColorAt(i,shades[i])});
    trees.position.set(x,0,z);trees.userData.range=1300+max(w,d)*.86;group.add(trees)
  }
  function island(x,z,w,d,h,n){
    const g=new T.PlaneGeometry(2*w,2*d,n,n);
    g.rotateX(-PI/2);
    const p=g.attributes.position,colors=[],c=new T.Color(),k=rand()*110;
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)/w,b=p.getZ(i)/d;
      const r=hypot(a,b);
      const f=noise(k+2*a,2*b),detail=noise(18*a,18*b),fine=noise(72*a,k+72*b);
      const ridge=1-abs(noise(a*3,b*3+k)-.5)*2;
      const y=(.64+.51*f-r*1.14)*h*.48*(.26+.54*ridge+.23*noise(k+a*9,b*9)+.19*detail+.107*fine)-60;
      p.setY(i,y);
      const snow=y*1.71+80*detail+70*fine;
      c.set(y< -5?0xd9c589:snow<295?0x285742:snow<465?0x435f53:snow<650?0x586573:snow<770?0x808594:0xe5f2fc);
      c.multiplyScalar(.32+.62*detail+.65*fine);
      colors.push(c.r,c.g,c.b)
    }
    woodland(x,z,w,d,n,p,k);
    peaks.push({x,z:z+zone.z,w,d,n,coords:p});
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const m=new T.Mesh(g,mat);m.position.set(x,0,z);group.add(m)
  }

  if(zone!==home){
    relief(zone,group,peaks,noise,woodland);
    return group
  }
  for(const args of [[-3700,-2250,2240,2680,1230],[-2320,-4100,1350,1700,970],
    [-4770,1260,1320,1650,1530],[3390,-1440,1600,2280,1100],[2970,3340,1870,1630,1450],
    [-2530,3030,1600,1100,880],[4050,-4300,1710,1630,780]]){
    island(...args,62)
  }
  return group
}

function atmosphere(scene){
  const noiseMap=texture(256,256,(c,w,h)=>{
    const im=c.createImageData(w,h);
    for(let i=0;i<lattice.length;i++){
      im.data[4*i]=lattice[i]*255;im.data[4*i+3]=255
    }
    c.putImageData(im,0,0)
  });
  noiseMap.colorSpace='';
  const vertexShader=`
    varying vec3 v;
    void main(){
      v=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
      gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+v,1.);
    }`;
  const uniforms={tex:{value:noiseMap},time:{value:0}};
  const sky=new T.Mesh(new T.SphereGeometry(16000,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,vertexShader,fragmentShader:`
    varying vec3 v;
    uniform sampler2D tex;
    void main(){
      vec3 dir=normalize(v);
      float y=max(0.,dir.y);
      vec3 col=mix(vec3(.82,.918,.975),vec3(.096,.483,.873),1.-exp(-y*7.6));
      col=mix(col,vec3(.038,.286,.677),smoothstep(.06,.89,y));
      vec2 uv=dir.xz/(y+.04)*.044;
      float cirrus=texture2D(tex,uv).r*.52+texture2D(tex,uv*2.7).r*.28+texture2D(tex,uv*9.).r*.20;
      col+=smoothstep(.49,.81,cirrus)*.08*smoothstep(0.,.15,y);
      float sun=max(0.,dot(dir,normalize(vec3(-.27,.39,-.95))));
      col+=vec3(1.,.86,.64)*(.22*pow(sun,9.)+.52*pow(sun,320.)+pow(sun,2400.));
      gl_FragColor=vec4(col,1.);
    }`
  }));
  sky.renderOrder=5;scene.add(sky);
  const ocean=new T.Mesh(new T.PlaneGeometry(28000,28000),new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader:`
    varying vec3 v;
    uniform sampler2D tex;
    uniform float time;
    void main(){
      vec3 dir=normalize(v);
      vec2 uv=(cameraPosition+v).xz;
      float depth=texture2D(tex,uv*.000024).r;
      vec2 p=uv*vec2(.00067,.0029);
      float waves=texture2D(tex,p+.007*time).r+.45*texture2D(tex,p*3.3-.009*time).r;
      vec3 c=mix(vec3(.038,.36,.56),vec3(.08,.72,.73),depth*depth);
      c+=.1*(waves-.52)+smoothstep(.99,1.37,waves)*.37;
      c+=pow(max(0.,dot(dir,normalize(vec3(-.27,-.39,-.95)))),16.)*.44*waves;
      c=mix(c,vec3(.82,.918,.975),1.-exp(-dot(v,v)*.000000049));
      gl_FragColor=vec4(c,1.);
    }`
  }));
  ocean.renderOrder=4;ocean.rotation.x=-PI/2;ocean.position.y=-12;scene.add(ocean);
  return (cam,dt)=>{
    uniforms.time.value+=dt;sky.position.copy(cam.position);
    ocean.position.x=cam.position.x;ocean.position.z=cam.position.z
  }
}
export async function makeWorld(scene,aircraft,apronMaterials){
  scene.fog=new T.FogExp2(0xbde2fa,.000265);
  const air=atmosphere(scene);
  const land=scenery(home),field=airfield(),tiles=[];
  for(const zone of airports){
    const base=zone===home?land:scenery(zone);
    const airport=field.clone();
    if(zone===alps){
      const lawn=airport.children.at(-1);
      lawn.material=new T.MeshLambertMaterial({color:0xe2eef5})
    }
    const terrain=[base,base.clone()];
    tiles.push({zone,terrain,airport});scene.add(...terrain,airport)
  }
  const [islands,traffic]=await Promise.all([makeIslands(scene,heightAt),makeSkyTraffic(scene,heightAt)]);
  // Batch the same Blender airframe at the gates and only draw it close to the terminal.
  const parked=new T.Group();
  scene.add(parked);
  aircraft.updateMatrixWorld(true);
  aircraft.traverse(o=>{
    if(!o.isMesh||!apronMaterials.includes(o.material.name))return;
    const copies=new T.InstancedMesh(o.geometry,o.material,gates.length);
    gates.forEach((z,i)=>{
      const transform=new T.Object3D();
      transform.rotation.y=PI/2;
      transform.position.set(-174,0,z);
      transform.updateMatrix();
      copies.setMatrixAt(i,transform.matrix.multiply(o.matrixWorld))
    });
    parked.add(copies)
  });
  const textures=await Promise.all([0,1,2,3].map(async i=>{
    const img=new Image();img.src='./cloud'+i+'.webp';await img.decode();
    const t=new T.CanvasTexture(img);t.colorSpace=T.SRGBColorSpace;return t
  }));
  const clouds=[];
  for(let i=0;i<100;i++){
    const a=rand()*2*PI,r=i<25?2200+rand()*2700:10000*rand()+1600;
    const x=sin(a)*r,z=cos(a)*r*(i<25?1:1.45),y=520+rand()*1080;
    const cloud=new T.Sprite(new T.SpriteMaterial({map:textures[i%4],depthWrite:false,fog:false}));
    const w=540+rand()*1610;
    cloud.scale.set(w,w*(.29+rand()*.21),1);scene.add(cloud);
    clouds.push({x,y,z,cloud})
  }
  return (camera,dt,pilot)=>{
    const p=camera.position;
    traffic(camera,dt,pilot);
    air(camera,dt);islands(camera,dt);
    parked.position.set(p.x-wrapX(p.x),0,p.z-wrapZ(p.z));
    parked.visible=parked.position.distanceTo(p)<1300;
    for(const {zone,terrain,airport} of tiles){
      const dz=wrapZ(zone.z-p.z);
      for(let i=0;i<2;i++){
        const dx=wrap(i*10000-p.x),tile=terrain[i];
        tile.position.set(p.x+dx,0,p.z+dz);
        tile.visible=hypot(dx,dz)<14200;
        if(!tile.visible)continue;
        for(const child of tile.children){
          const dist=hypot(dx+child.position.x,dz+child.position.z);
          child.visible=dist<(child.userData.range||8500)
        }
      }
      airport.position.set(p.x-wrapX(p.x),0,p.z+dz);
      airport.visible=hypot(wrapX(p.x),dz-1030)<4320
    }
    for(let item of clouds){
      const {x,y,z,cloud}=item,dx=wrap(x-p.x),dz=wrapZ(z-p.z),r=hypot(dx,dz);
      item.x+=dt*4;
      cloud.visible=r<8600;
      if(cloud.visible){
        cloud.position.set(p.x+dx,y,p.z+dz);
        cloud.material.opacity=min(1,(8600-r)/4000,r/440)
      }
    }
  }
}

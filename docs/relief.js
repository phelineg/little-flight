import * as T from './engine.js';
import {bay} from './routes.js';

const {sin,cos,hypot,abs,max,min,atan2,floor,PI}=Math;
const stone=new T.MeshLambertMaterial({vertexColors:true});
export const crater={x:-680,z:-3920,r:1460};

// Build a height grid per massif. The flight assist reads the same vertices as
// the renderer, including the near side of a ridge before the plane reaches it.
export function relief(zone,group,peaks,noise,woodland){
  if(!stone.map){
    // Repeating, multi-scale rock grain keeps close passes readable.
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d'),im=ctx.createImageData(512,512);
    for(let i=0;i<512*512;i++){
      const x=i%512,y=floor(i/512);
      const n=noise(x*.5,y*.5)*.49+noise(x*.125,y*.125)*.32+noise(x*.03,y*.06)*.19;
      im.data.set([165+110*n,166+110*n,171+108*n,255],i*4)
    }
    ctx.putImageData(im,0,0);
    stone.map=new T.CanvasTexture(canvas);stone.map.wrapS=stone.map.wrapT=T.RepeatWrapping;
    stone.map.repeat.set(7,7)
  }
  function mountain(x,z,w,d,h,n,seed,cone=false){
    const g=new T.PlaneGeometry(2*w,2*d,n,n).rotateX(-PI/2);
    const p=g.attributes.position,c=new T.Color(),colors=[];
    const tropical=zone===bay;
    function coneShape(a,b){
      const theta=atan2(b,a),r=hypot(a,b);
      const rib=sin(11*theta+r*3)*.035+sin(25*theta-r*6)*.02+cos(6*theta)*.06;
      const rim=.132+.011*sin(5*theta)+.009*cos(3*theta);
      const ridge=sin(9*theta)*13+sin(5*theta)*19;
      const radius=r*(1+rib)+.06*(noise(a*6,b*6)-.5);
      const outside=h*(max(0,1-(radius-rim)/.84)**1.56)+ridge*(1-r)+
        (noise(19*a,19*b)-.5)*51+(noise(48*a,48*b)-.5)*23-38;
      return min(585+(radius-rim+.033)*4900,outside)
    }
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)/w,b=p.getZ(i)/d,r=hypot(a,b);
      const fine=noise(a*49+seed,b*49),u=noise(a*6,b*6+seed);
      const ridge=1-abs(2*u-1);
      const rough=1-abs(2*noise(a*15+seed,b*16)-1);
      const fold=noise(3*a+seed,b*3);
      let y;
      if(cone)y=coneShape(a,b);
      else {
        const profile=max(0,1-r*1.14+.24*(fold-.49));
        y=h*profile*(.59+.24*ridge+.127*rough+.11*fine)+28*(fine-.5)-58;
      }
      // Leave a low pass between peaks on the straight airport-to-airport route.
      if(!tropical&&y>0)y*=.54+.46*min(1,abs(x+a*w)/760);
      p.setY(i,y);
      const level=y+90*fine+62*rough;
      if(tropical){
        c.set(y<-3?(cone?0x393844:0xffe6a9):level<173?0x638d37:level<285?0x28633a:
          level<352?0x385941:level<543?0x534446:level<723?0x42353a:0x682f26);
      }else{
        const snowLine=180+315*(1-ridge)+150*fold;
        c.set(y<3?0x7087a0:y<125?0x28514c:level<355?0x466165:
          level< snowLine?0x566578:level< snowLine+85?0x99b3ce:0xe9f7ff)
      }
      c.multiplyScalar(tropical?.55+.38*fine+.31*rough:.68+.35*fine+.19*rough);
      colors.push(c.r,c.g,c.b)
    }
    woodland(x,z,w,d,n,p,seed);
    peaks.push({x,z:z+zone.z,w,d,n,coords:p,cone});
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const mesh=new T.Mesh(g,stone);mesh.position.set(x,0,z);group.add(mesh);
    if(!cone)return;

    // Trace molten channels over the actual triangles, with a bright core and
    // cooler edges. Keep the streams on the upper caldera above the forest.
    const vertices=[],tints=[],indices=[];
    function vertex(a,b,y,c){
      vertices.push(a*w,y,b*d);
      const t=new T.Color(c);tints.push(t.r,t.g,t.b)
    }
    function surface(a,b){
      const u=(a+1)*n/2,v=(b+1)*n/2;
      const i=Math.floor(u)+(n+1)*Math.floor(v),m=u%1,k=v%1;
      return m+k<=1?p.getY(i)*(1-m-k)+p.getY(i+1)*m+p.getY(i+n+1)*k:
        p.getY(i+n+2)*(m+k-1)+p.getY(i+1)*(1-k)+p.getY(i+n+1)*(1-m)
    }
    for(let s=0;s<9;s++){
      const start=s*2*PI/9+.08,len=.26+.18*(.5+.5*cos(s*5));
      for(let j=0;j<=110;j++){
        const f=j/110,r=.098+len*f;
        const a=start+.09*sin(f*9+s)+.032*sin(f*35)+.011*sin(f*89+s);
        const width=(1-.99*f**3)*(.0105+.004*cos(f*21+s)+.002*sin(j));
        for(const k of [-1,-.38,.38,1]){
          const u=cos(a)*r-sin(a)*width*k,v=sin(a)*r+cos(a)*width*k;
          const i=vertices.length/3;
          vertex(u,v,surface(u,v)+6,abs(k)===1?0xdb2307:j%9<3?0xffd139:0xff8c10);
          if(j&&k!==-1)indices.push(i-5,i-4,i,i-5,i,i-1)
        }
      }
    }
    const grid=new T.BufferGeometry();
    grid.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    grid.setAttribute('color',new T.Float32BufferAttribute(tints,3));grid.setIndex(indices);
    const lava=new T.Mesh(grid,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
    lava.position.set(x,0,z);group.add(lava);
    const pool=new T.Mesh(new T.CircleGeometry(w*.126,64),new T.MeshBasicMaterial({color:0xff7412}));
    pool.rotation.x=-PI/2;pool.position.set(x,633,z);group.add(pool)
  }

  if(zone===bay){
    const {x,z,r}=crater;
    mountain(x,z,r,r,806,128,25,true);
    for(const args of [[2010,-2680,1230,1370,590],[2930,-3060,1210,1560,840],
      [-2790,-1760,1090,1280,690],[-2530,1920,1630,1470,670],
      [1580,2170,1240,1480,430],[3440,1070,1780,1360,820],
      [4220,-4810,1100,1200,410]])mountain(...args,48,args[0]/100)
  }else{
    for(const args of [[-1760,-3490,1540,1520,1270],[1580,-3460,1540,1460,1190],
      [-875,-5290,1510,1470,1440],[-2500,-1340,1760,1780,1140],[2500,-740,1720,2160,1230],
      [-1990,1210,1760,1620,1170],[2160,1720,1970,1880,1530],
      [-3430,3010,1970,1600,1340],[3800,-4010,2250,1980,1630],
      [-3450,-5140,1960,1540,1260],[1080,3630,1760,1650,1470]])
      mountain(...args,62,args[0]/100)
  }
}

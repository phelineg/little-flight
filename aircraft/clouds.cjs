// Bake four billboards from turbulent density volumes. Run once with node and sharp.
const sharp=require('sharp');
let seed=101;
function random(){seed=seed*16807%2147483647;return seed/2147483647}
const grid=Float32Array.from({length:64**3},()=>random()-.5)
function noise(x,y,z){
  const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);
  x-=X;y-=Y;z-=Z;
  x*=x*(3-2*x);y*=y*(3-2*y);z*=z*(3-2*z);
  const a=X&63,b=X+1&63,c=(Y&63)*64,d=(Y+1&63)*64,e=(Z&63)*4096,f=(Z+1&63)*4096;
  return ((grid[e+c+a]*(1-x)+grid[e+c+b]*x)*(1-y)+(grid[e+d+a]*(1-x)+grid[e+d+b]*x)*y)*(1-z)+
      ((grid[f+c+a]*(1-x)+grid[f+c+b]*x)*(1-y)+(grid[f+d+a]*(1-x)+grid[f+d+b]*x)*y)*z
}
async function bake(k){
 const W=640,H=320,D=116,A=W*H,vol=new Uint8Array(A*D),pixels=Buffer.alloc(A*4)
 const lobes=[];
 for(let i=0;i<28;i++){
   const x=random()*466+87,r=(1-Math.abs(x-320)/360)*(random()*67+29)+13;
   lobes.push([x,232-r*(.2+random()*.65),55+random()*15,r])
 }
 for(let z=0;z<D;z++)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   let f=-1000
   for(const [a,b,c,r] of lobes) f=Math.max(f,r-Math.sqrt((x-a)**2+(y-b)**2+((z-c)*2.65)**2))
   if(f< -50)continue
   f=Math.min(f,263-y,x*.72-24,(W-x)*.72-24,y*.65-22)
   for(let j=76;j>1;j*=.49)f+=j*1.10*noise(x/j,y/j,z*2.65/j)
   if(f>0)vol[z*A+y*W+x]=Math.min(255,f*5)
 }
 for(let i=0;i<A;i++){
   let tr=1,L=0;
   for(let z=0;z<D&&tr>.003;z++){
     let j=z*A+i,den=vol[j]/255;if(!den)continue
     let shade=0
     for(let l=0;l<25;l++){
       j+=-A-5*W+4
       if(j<0)break
       shade+=vol[j]/360
     }
     L+=den*tr*(.07+.96*Math.exp(-shade*.83))
     tr*=1-den
   }
   const a=1-tr
   if(a>0){
     let light=Math.min(1,L/a*.70+.34*(1-Math.floor(i/W)/H))
     pixels[i*4]=Math.min(255,155+light*155)
     pixels[i*4+1]=Math.min(255,185+light*116)
     pixels[i*4+2]=Math.min(255,216+light*65)
     pixels[i*4+3]=255*a
   }
 }
 await sharp(pixels,{raw:{width:W,height:H,channels:4}}).webp({quality:90}).toFile('docs/cloud'+k+'.webp')
}
(async()=>{for(let k=0;k<4;k++)await bake(k)})()

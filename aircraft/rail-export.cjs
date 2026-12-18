// Usage: node aircraft/rail-export.cjs path/to/little-rails/work/models.js
// Repack just two trains for aerial viewing. Preserve curved normals and livery,
// drop small fittings and interiors, and attach the sliding doors in closed position.
const fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(process.argv[2],'utf8');
const models=JSON.parse(src.slice(src.indexOf('{'),src.lastIndexOf('}')+1));
const chunks=[];
for(const [type,head,car] of [['ETR1000',[24.25],[1.721,22.932]],['X3',[5.6,21.5],[1.98,20.02]]]){
  for(const trailer of [false,true]){
    const vertices=[],indices=[],used=new Map();
    function add(name,offset=0,sign=1){
      const [v,f]=models[name].map(b=>typeof b==='string'?Buffer.from(b,'base64'):b);
      const points=[];
      for(let j=0;j<v.length;j+=12){
        const pane=v.readInt8(j+6)===-128;
        const p=[v.readInt16LE(j)*sign-Math.round(1000*offset),v.readInt16LE(j+2),v.readInt16LE(j+4)*sign,
          pane?0:v.readInt8(j+6)*sign,v.readInt8(j+7),v.readInt8(j+8)*sign,
          ...(pane?[22,49,73]:[v[j+9],v[j+10],v[j+11]])];
        points.push(p)
      }
      for(let j=0;j<f.length;j+=6){
        const tri=[0,2,4].map(k=>points[f.readUInt16LE(j+k)]);
        const [a,b,c]=tri;
        const u=b.map((x,i)=>x-a[i]),w=c.map((x,i)=>x-a[i]);
        const area=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]);
        if(area<11000||tri.every(p=>p[1]<180))continue;
        for(const p of tri){
          const key=p.join();
          if(!used.has(key)){
            used.set(key,vertices.length);
            const bytes=Buffer.alloc(12);
            for(let k=0;k<3;k++){
              bytes.writeInt16LE(p[k],k*2);bytes.writeInt8(p[k+3],6+k);bytes[9+k]=p[k+6]
            }
            vertices.push(bytes)
          }
          indices.push(used.get(key))
        }
      }
    }
    add(type+(trailer?'Car':''));
    for(const d of trailer?car:head)for(const dir of [-1,1])add(type+'Door',d,dir);
    console.log(type,trailer?'coach':'cab',vertices.length,indices.length/3);
    const header=Buffer.alloc(8);header.writeUInt32LE(vertices.length);header.writeUInt32LE(indices.length,4);
    chunks.push(header,...vertices,Buffer.from(new Uint16Array(indices).buffer))
  }
}
fs.writeFileSync(path.join(__dirname,'../docs/rail.bin'),Buffer.concat(chunks))

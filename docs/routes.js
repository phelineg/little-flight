// The same runways recur east/west. Northbound, the three islands form a loop.
export const home={id:'harbour',name:'Sky Harbour',z:0};
export const bay={id:'volcano',name:'Volcano Bay',z:-10000};
export const alps={id:'snow',name:'Snow Peaks',z:10000};
export const airports=[home,bay,alps];
export const wrapZ=v=>v-30000*Math.round(v/30000);
export const wrapX=v=>v-10000*Math.round(v/10000);
export function nearest(z){
  return airports.reduce((a,b)=>Math.abs(wrapZ(z-b.z))<Math.abs(wrapZ(z-a.z))?b:a)
}

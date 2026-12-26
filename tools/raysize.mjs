// node tools/raysize.mjs [WEB_DIR] : lit pixels, light and change per refresh of fx0 in four parts of the effect (mean per picture; the length of the light rays, RAYS in fx00.js)
import fs from 'fs';const web=process.argv[2] || new URL("../web", import.meta.url).pathname;const M=await import(web+'/fx/fx00.js');await M.init(fs.readFileSync(web+'/assets/fx00.bin'));
const c={idx:new Uint8Array(128000),pal:new Uint8Array(768)};let p,o=[];const L=i=>i&63;
for(let k=0;k<1400;k++){M.render(0.3+k/70.086,c);let lit=0,sum=0,ch=0;for(let i=6400;i<121600;i++){const v=L(c.idx[i]);if(v)lit++;sum+=v;if(p)ch+=Math.abs(v-p[i])}p=c.idx.map(L);o.push([lit,sum,ch])}
const av=(a,b,j)=>Math.round(o.slice(a,b).reduce((x,y)=>x+y[j],0)/(b-a));for(const [a,b] of [[100,400],[400,700],[700,1000],[1000,1390]])console.log('pictures',a,b,'lit',av(a,b,0),'light',av(a,b,1),'change per refresh',av(a,b,2));

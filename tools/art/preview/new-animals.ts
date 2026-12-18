import { PNG } from "pngjs"; import fs from "node:fs";
const s = PNG.sync.read(fs.readFileSync("public/assets/sprites/animals.png"));
const V = JSON.parse(fs.readFileSync("data/varieties/varieties.json","utf8")).varieties;
const start = V.findIndex((v:any)=>v.speciesId===(process.argv[3]||"duck")); const rows = V.length - start;
const k = 6, cols = 6, cw = 34;
const o = new PNG({ width: cols*cw*k/2, height: Math.ceil(rows/cols)*18*k });
for (let i=0;i<o.data.length;i+=4){o.data[i]=58;o.data[i+1]=66;o.data[i+2]=52;o.data[i+3]=255;}
for (let r=0;r<rows;r++){ const cx=(r%cols)*17*k, cy=Math.floor(r/cols)*18*k;
 for(let y=0;y<16*k;y++)for(let x=0;x<16*k;x++){const si=(((start+r)*16+Math.floor(y/k))*s.width+Math.floor(x/k))*4;const a=s.data[si+3]/255;if(!a)continue;const di=((cy+y)*o.width+cx+x)*4;for(let c=0;c<3;c++)o.data[di+c]=Math.round(s.data[si+c]*a+o.data[di+c]*(1-a));}}
fs.writeFileSync(process.argv[2], PNG.sync.write(o));

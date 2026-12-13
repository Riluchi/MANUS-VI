// Geometry by Riluchi. Output drawings are licensed under CC BY 4.0.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = new URL("../examples/", import.meta.url);
const { cos, sin, PI, round } = Math;
const tau = PI * 2;
function save(name, paths) {
  const text = paths.map(path => path.map((p, i) => (i ? "M " : "D ") + p.map(round).join(" ")).join("\n") + "\nU\n").join("");
  writeFileSync(fileURLToPath(new URL(name + ".txt", root)), text);
}

function snow() {
  const s = [];
  const around = (r, n, phase = 0) => Array.from({ length: n + 1 }, (_, i) => [r * Math.sin(i * tau / n + phase), r * Math.cos(i * tau / n + phase)]);
  for (let branch = 0; branch < 6; branch++) {
    const arm = (line, offset = 0) => {
      const a = branch * tau / 6 + offset;
      s.push(line.map(([x,y]) => [499 + x*cos(a) + y*sin(a), 500 + y*cos(a) - x*sin(a)]));
    };
    const symmetric = line => {
      arm(line);
      arm(line.map(([x,y]) => [-x,y]));
    };
    // Facets meet at a six-sided seed. Each fork has its own negative space.
    arm([[0,53],[36,82],[0,141],[-36,82],[0,53]]);
    arm([[0,73],[14,88],[0,113],[-14,88],[0,73]]);
    arm([[0,141],[0,389]]);
    arm([[0,346],[29,389],[0,464],[-29,389],[0,346]]);
    arm([[0,389],[0,437]]);
    arm([[-19,395],[19,395]]);
    symmetric([[17,136],[17,210],[92,285],[92,316],[17,242],[17,286],[57,327],[57,347],[17,309],[17,342]]);
    symmetric([[17,181],[54,216],[68,212],[68,198],[17,151]]);
    symmetric([[17,136],[58,164],[102-17*Math.sqrt(3),17+102*Math.sqrt(3)]]);
    symmetric([[35,90],[71,71*Math.sqrt(3)]]);
    arm([[0,142],[34,204],[0,261],[-34,204],[0,142]],PI/6);
    arm([[0,180],[12,204],[0,224],[-12,204],[0,180]],PI/6);
    arm([[0,267],[0,300]],PI/6);
    arm([[0,300],[10,332],[36,340],[10,348],[0,380],[-10,348],[-36,340],[-10,332],[0,300]],PI/6);
    arm([[0,392],[8,403],[0,414],[-8,403],[0,392]],PI/6);
    arm(around(7,6).map(([x,y])=>[x+95,y+363]));
    arm(around(7,6).map(([x,y])=>[x-95,y+363]));
    for (let k = -1; k <= 1; k+=2) {
      const arc = Array.from({length: 12},(_,i)=>[434*sin((4+i*2)*PI/180)*k,434*cos((4+i*2)*PI/180)]);
      arm(arc);
      arm(arc.slice(2,10).map(([x,y])=>[x*1.026,y*1.026]));
    }
  }
  for (const r of [23,53]) s.push(around(r,6).map(([x,y])=>[499+x,500+y]));
  save("Snow",s);
}
function armillary() {
  const paths=[];
  const point=(x,y,z)=>[x,y,z];
  function ring(r,y,a=0,b=0,n=44,cx=0,cz=0) {
    return Array.from({length:n+1},(_,i)=>{
      const t=i*tau/n, x=r*cos(t), z=r*sin(t);
      const u=x*cos(a)-y*sin(a), v=x*sin(a)+y*cos(a);
      return point(cx+u*cos(b)+z*sin(b),v,cz+z*cos(b)-u*sin(b));
    });
  }
  paths.push([point(0,0,0),point(0,110,0)]);
  for(const [r,y] of [[151,0],[151,17],[119,24],[60,38],[32,65],[32,89]])paths.push(ring(r,y,0,0,28));
  for(let i=0;i<8;i++){
    paths.push([[151,0],[151,17],[119,24],[60,38],[32,65],[32,89],[0,113]].map(([r,h])=>point(r*cos(i*PI/4),h,r*sin(i*PI/4))));
  }
  const frame=path=>paths.push(path.map(([x,y,z])=>[x,y+362,z]));
  for(const [r,a,b] of [[252,PI/2,.35],[240,PI/2,.35],[219,PI/2,-1.18],[205,.32,.2],[199,.32,.2],[165,-.72,1.55],[136,.88,.34]]){
    frame(ring(r,0,a,b));
  }
  for(let i=0;i<24;i++){
    const t=i*tau/24;
    frame([i%3===0?225:235,252].map(r=>[r*cos(t)*cos(.35),r*sin(t),-r*cos(t)*sin(.35)]));
  }
  for(let i=0;i<4;i++)frame(ring(65,0,PI/2,i*PI/4,24));
  for(let i=-1;i<=1;i++)frame(ring(i?49:65,i*42,0,0,22));
  for(const [r,a,b,k] of [[205,.32,.2,19],[165,-.72,1.55,36],[136,.88,.34,7]]) {
    const center=ring(r,0,a,b)[k];
    for (let j=0;j<2;j++) frame(ring(22,0,j*PI/2,.63,14).map(p=>p.map((v,i)=>v+center[i])));
  }
  save("Orbit",paths);
}
snow();
armillary();

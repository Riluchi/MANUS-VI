// Geometry in the viewer always comes from the validated integer paths.
export const initialPose = () => ({yaw: -.59, pitch: .27});
function projected(strokes, {yaw, pitch}) {
  const bounds = [0,1,2].map(i => {
    const values = strokes.flat().map(p => p[i]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  });
  let radius = 1;
  const paths = strokes.map(path => path.map(p => {
    const [x,y,z] = p.map((v,i)=> v - bounds[i]);
    const a=x*Math.cos(yaw) + z*Math.sin(yaw), c=z*Math.cos(yaw) - x*Math.sin(yaw);
    const b=y*Math.cos(pitch) - c*Math.sin(pitch);
    radius=Math.max(radius,Math.hypot(x,y,z));
    return [a,b];
  }));
  return paths.map(path => path.map(([x,y])=>[500+465*x/radius,500+465*y/radius]));
}

export function render(canvas,drawing,count,pose,small=false) {
  const {width,height} = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const dpi = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const w=Math.round(width*dpi),h=Math.round(height*dpi);
  if (canvas.width!==w) canvas.width=w;
  if (canvas.height!==h) canvas.height=h;
  const ctx=canvas.getContext("2d");
  ctx.resetTransform();
  ctx.clearRect(0,0,w,h);
  if (!drawing) return;
  const spatial = drawing.mode==="3d";
  const pad = small ? 5 : 4;
  const vpad = spatial && !small ? 18 : 0;
  const length=Math.max(1,Math.min(height-vpad,width) - 2*pad);
  const scale = length/1000;
  const paths=spatial ? projected(drawing.strokes,pose) : drawing.strokes;
  ctx.setTransform(scale*dpi,0,0,-scale*dpi,(w-length*dpi)/2,(h+length*dpi-vpad*dpi)/2);
  ctx.strokeStyle=small ? "#145647" : "#fff7e5";
  ctx.lineWidth=small ? Math.min(12,Math.max(3.8,.93/scale)) : Math.max(2.7,1.24/scale);
  ctx.lineJoin="round";
  ctx.lineCap="round";
  for (const path of paths.slice(0,count)) {
    ctx.beginPath();
    ctx.moveTo(...path[0]);
    for (let i=1;i<path.length;i++) ctx.lineTo(...path[i]);
    ctx.stroke();
  }
  if (!small && count>0 && count < paths.length) {
    ctx.fillStyle="#ffad70";
    ctx.beginPath();
    ctx.arc(...paths[count-1].at(-1),4/scale,0,Math.PI*2);
    ctx.fill();
  }
}

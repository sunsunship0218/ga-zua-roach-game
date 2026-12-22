// Restrained peripheral optical-flow streaks for the software renderer and
// a tiny atmospheric layer over the WebGL post-process. No HUD or reticle.
export function createFlightStreaks(root){
 const canvas=document.createElement('canvas');canvas.className='flight-streaks';canvas.setAttribute('aria-hidden','true');root.append(canvas);
 const ctx=canvas.getContext('2d');let w=0,h=0,visible=false;
 function resize(){
  const a=Math.round(root.clientWidth),b=Math.round(root.clientHeight);
  if(a===w&&b===h)return;w=a;h=b;canvas.width=w;canvas.height=h;visible=false;
 }
 function draw(flow,clock,roll,mobile){
  resize();if(!ctx)return;
  if(flow<.035){if(visible)ctx.clearRect(0,0,w,h);visible=false;return;}
  ctx.clearRect(0,0,w,h);visible=true;
  const cx=w*.5,cy=h*.47;ctx.lineCap='round';
  const n=mobile?14:20;
  for(let i=0;i<n;i++){
   const seed=(i*.61803398875)%1,angle=i*2.39996323+roll*.45;
   const time=(seed+clock*(.58+flow*1.75))%1;
   const dx=Math.cos(angle),dy=Math.sin(angle);
   const limit=Math.min((w*.5)/Math.max(.01,Math.abs(dx)),(h*.52)/Math.max(.01,Math.abs(dy)));
   const r=limit*(.65+time*.40),len=limit*(.04+flow*.12)*(.7+.3*seed);
   const alpha=flow*(mobile?.17:.19)*Math.sin(time*Math.PI);
   ctx.strokeStyle='rgba(232,243,245,'+alpha.toFixed(3)+')';ctx.lineWidth=.6+flow*.5;
   ctx.beginPath();ctx.moveTo(cx+dx*Math.max(limit*.62,r-len),cy+dy*Math.max(limit*.62,r-len));ctx.lineTo(cx+dx*r,cy+dy*r);ctx.stroke();
  }
 }
 return {draw};
}

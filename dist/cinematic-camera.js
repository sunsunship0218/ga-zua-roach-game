// Presentation only: never modify input yaw/pitch or physics coordinates.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export function stepImpulseStrength(distance,altitude,speed){
 const force=smooth(.18,1.65,speed);
 // Heavy footsteps travel through the floor; airborne insects feel much less.
 return (.14+.86*force)/(1+(distance/.60)**2)*Math.exp(-Math.max(0,altitude)*2.6);
}
export function fovTarget({flying,speed,vertical,flightAge,mobile}){
 const motion=smooth(.35,2.15,Math.hypot(speed,vertical*.7));
 const launch=flying?Math.exp(-Math.max(0,flightAge)*4.0):0;
 return (mobile?8.5:13.0)*clamp((flying?.30:.04)+motion*(flying?.60:.22)+launch*.48,0,1);
}
export function baseFov(aspect,overview=false){
 if(overview)return aspect<.9?Math.min(100,2*Math.atan(Math.tan(26*Math.PI/180)/aspect)*180/Math.PI):60;
 return aspect<.9?Math.min(108,Math.max(81,2*Math.atan(Math.tan(28*Math.PI/180)/aspect)*180/Math.PI)):73;
}
export function chooseFocus(eye,forward,targets,altitude){
 let selected=null,best=0;
 for(const t of targets){
  const dx=t.x-eye.x,dy=t.y-eye.y,dz=t.z-eye.z,d=Math.hypot(dx,dy,dz);
  if(d<.035||d>3.5)continue;
  const depth=dx*forward.x+dy*forward.y+dz*forward.z,alignment=depth/d;
  if(alignment<.80)continue;
  const score=(alignment-.80)*5/(.3+d*.3);
  if(score>best){best=score;selected=depth;}
 }
 return clamp(selected??(.88+Math.min(1.15,altitude*.48)),.20,3.6);
}
export function createCinematicCamera(){
 let fov=0,focus=1,impulses=[],serial=0;
 function footstep({distance,altitude,speed,side}){
  const strength=stepImpulseStrength(distance,altitude,speed);
  if(strength>.035){impulses.push({age:0,strength,sign:side==='l'?-1:1,phase:serial++%2*.35});if(impulses.length>8)impulses.shift();}
 }
 function reset(){fov=0;focus=1;impulses=[];}
 function tick(dt,state){
  const goal=state.enabled&&!state.overview?fovTarget(state):0;
  fov=mix(fov,goal,1-Math.exp(-dt*(goal>fov?9:5)));
  focus=mix(focus,state.focusTarget,1-Math.exp(-dt*6));
  let pitch=0,roll=0,vertical=0;
  if(!state.enabled||state.overview){impulses=[];fov=0;}
  for(const i of impulses){
   i.age+=dt;if(i.age>.38)continue;
   // Short damped impulse, rather than continuous head wobble.
   const wave=Math.sin(i.age*2*Math.PI*7.5+i.phase)*Math.exp(-i.age*10)*i.strength;
   pitch+=wave*.047;roll+=wave*.021*i.sign;vertical+=wave*.0026;
  }
  impulses=impulses.filter(i=>i.age<=.38);
  const scale=state.mobile?.75:1;
  return {fov,focus,shakePitch:clamp(pitch*scale,-.035,.035),shakeRoll:clamp(roll*scale,-.019,.019),
   shakeY:clamp(vertical*scale,-.0015,.0015),
   blur:state.enabled&&!state.overview?(state.mobile?3.2:4.7):0};
 }
 return {footstep,tick,reset};
}

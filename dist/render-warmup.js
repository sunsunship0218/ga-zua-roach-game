// Warm the actual first-person flight PBR variants before gameplay, without
// altering the asset, viewmodel lighting or flight animation.
export async function warmFirstPersonWings(renderer,scene,camera,fpModel){
 const rig=fpModel?.getObjectByName('FP rigid wing animation');
 if(!rig||!renderer.compileAsync)return;
 const materials=new Set();
 rig.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)});
 const originals=[...materials].map(m=>({m,transparent:m.transparent,depthWrite:m.depthWrite}));
 const fpCamera=camera.clone();fpCamera.layers.set(1);
 const visible=rig.visible,shadowUpdate=renderer.shadowMap?.autoUpdate,background=scene.background;
 try{
  const maps=new Set();
  for(const {m} of originals)for(const value of Object.values(m))if(value?.isTexture)maps.add(value);
  for(const texture of maps)renderer.initTexture(texture);
  rig.visible=true;scene.background=null;if(renderer.shadowMap)renderer.shadowMap.autoUpdate=false;
  for(const transparent of [true,false]){
   for(const {m} of originals){m.transparent=transparent;m.depthWrite=!transparent;m.needsUpdate=true;}
   await renderer.compileAsync(rig,fpCamera,scene);
   // First bind/upload must also take place before the start button, not on takeoff.
   renderer.render?.(scene,fpCamera);
  }
 }finally{
  rig.visible=visible;scene.background=background;if(renderer.shadowMap)renderer.shadowMap.autoUpdate=shadowUpdate;
  for(const {m,transparent,depthWrite} of originals){m.transparent=transparent;m.depthWrite=depthWrite;m.needsUpdate=true;}
 }
}
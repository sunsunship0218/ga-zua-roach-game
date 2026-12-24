// Low-cost, actual room prop: rubber footbed and curved upper strap.
export function createSlipperVisual(THREE,scene){
 const group=new THREE.Group(),rubber=new THREE.MeshStandardMaterial({color:0x283d48,roughness:.91}),
  soleMaterial=new THREE.MeshStandardMaterial({color:0x14272d,roughness:.86});
 const shape=new THREE.Shape();
 shape.moveTo(-.048,-.14);shape.bezierCurveTo(-.071,-.08,-.069,.095,-.042,.145);
 shape.bezierCurveTo(.015,.165,.065,.14,.065,.09);
 shape.bezierCurveTo(.059,.015,.053,-.08,.042,-.14);shape.quadraticCurveTo(0,-.16,-.048,-.14);
 const sole=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.016,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.004,bevelThickness:.004,curveSegments:10}),soleMaterial);
 sole.rotation.x=-Math.PI/2;group.add(sole);
 const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.051,.018,-.035),new THREE.Vector3(0,.102,-.035),new THREE.Vector3(.054,.018,-.035));
 const strap=new THREE.Mesh(new THREE.TubeGeometry(curve,12,.019,7,false),rubber);strap.scale.z=2.2;group.add(strap);
 for(const o of group.children){o.castShadow=true;o.receiveShadow=true;}
 scene.add(group);const hand=new THREE.Vector3();
 return {tick(world,models){
  const s=world.slipper,idx=world.npcs.findIndex(n=>n.profile.id===s.holder);
  if(idx<0){group.visible=true;group.position.set(s.position.x,.009,s.position.z);group.rotation.set(0,.28,0);return;}
  const actor=world.npcs[idx];group.visible=!actor.evacuated;
  models[idx].handPosition(hand);
  // Grip blends over a few frames from floor contact to the real right hand.
  const blend=THREE.MathUtils.smoothstep(world.time-(s.grippedAt??-100),0,.12);
  group.position.set(s.position.x,.009,s.position.z).lerp(hand,blend);const yaw=.28+Math.atan2(Math.sin(actor.yaw+.6-.28),Math.cos(actor.yaw+.6-.28))*blend;
  group.rotation.set(.50*blend,yaw,(actor.action==='attack'?-1.1:.9)*blend);
 }};
}

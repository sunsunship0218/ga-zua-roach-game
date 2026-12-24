// Shared physical grip / striking plane. Geometry is authored sole thickness
// Game coordinates: +Z toe, -Z heel, +Y upper. The authored asset child is rotated.
// Wrist sits behind the exposed heel, with the broad forefoot hitting the target.
export const SLIPPER_GRIP=Object.freeze([0,.033,-.153]);
export const SLIPPER_HIT=Object.freeze([0,-.005,.045]);
export function slipperGripOffset(THREE,rotation,out=new THREE.Vector3()){return out.set(...SLIPPER_GRIP).applyQuaternion(rotation);}
export function slipperContactFrame(THREE,actor,target){
 const pressure=target.y<.35?new THREE.Vector3(0,1,0):new THREE.Vector3(actor.x-target.x,Math.max(-.32,Math.min(.56,1.25-target.y)),actor.z-target.z);
 if(pressure.lengthSq()<1e-6)pressure.set(0,1,0);
 pressure.normalize();
 const forward=new THREE.Vector3(target.x-actor.x,0,target.z-actor.z);
 forward.addScaledVector(pressure,-forward.dot(pressure));
 if(forward.lengthSq()<1e-6){forward.set(0,0,1);forward.addScaledVector(pressure,-forward.dot(pressure));}
 if(forward.lengthSq()<1e-6){forward.set(1,0,0);forward.addScaledVector(pressure,-forward.dot(pressure));}
 forward.normalize();
 const across=new THREE.Vector3().crossVectors(pressure,forward).normalize();
 const rotation=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,pressure,forward));
 const grip=slipperGripOffset(THREE,rotation);
 const sole=new THREE.Vector3(target.x,target.y+.027,target.z).addScaledVector(forward,-SLIPPER_HIT[2]);
 return {rotation,grip,sole,wrist:sole.clone().add(grip)};
}

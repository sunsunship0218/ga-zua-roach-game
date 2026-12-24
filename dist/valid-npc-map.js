export const VALID_BONE_MAP=Object.freeze({
 pelvis:'Hips',spine_01:'Spine',spine_02:'Spine1',spine_03:'Spine2',neck_01:'Neck',Head:'Head',
 ...Object.fromEntries(['l','r'].flatMap(s=>{
  const p=s==='l'?'Left':'Right';
  const limbs={clavicle:'Shoulder',upperarm:'Arm',lowerarm:'ForeArm',hand:'Hand',thigh:'UpLeg',calf:'Leg',foot:'Foot',ball:'ToeBase'};
  return [...Object.entries(limbs).map(([a,b])=>[a+'_'+s,p+b]),
    ...['thumb','index','middle','ring','pinky'].flatMap(f=>[1,2,3,4].map(i=>[f+'_0'+i+(i===4?'_leaf':'')+'_'+s,p+'Hand'+f[0].toUpperCase()+f.slice(1)+i]))];
 }))
});
export const VALID_NPCS=['Asian_F_1_Casual','Asian_M_2_Casual','Asian_M_1_Casual'];

// Legacy pose rig uses a 0.53 group. VALID GLBs are already in metres.
export const NPC_POSE_GROUP_SCALE=.53;
export const npcModelScale=valid=>valid?1/NPC_POSE_GROUP_SCALE:1.9;

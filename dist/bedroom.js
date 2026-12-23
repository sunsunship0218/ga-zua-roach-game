// Bedroom level: every gameplay-relevant solid is authored once, in metres.
// Both rendered furniture and collision use these exact dimensions.
export const ROOM=Object.freeze({width:8,depth:7,height:2.7});
// The original bedroom keeps its coordinate system; kitchen adjoins its right wall.
export const KITCHEN=Object.freeze({x:6,z:0,width:4,depth:7});
export const HOUSE=Object.freeze({minX:-4,maxX:8,minZ:-3.5,maxZ:3.5,height:ROOM.height});
export const DOORWAY=Object.freeze({x:4,z:1.94,width:1.40,height:2.10});
export const COOK_STATION=Object.freeze({x:6.66,z:-2.34});
export const KITCHEN_EXIT=Object.freeze({x:6.1,z:2.35});
export const KITCHEN_REFUGE=Object.freeze({x:5.7,z:1.94});
export const inKitchen=p=>p.x>DOORWAY.x+.18;
export const DESK=Object.freeze({x:.80,z:-2.65,width:2.10,depth:1.10,top:.76,bottom:.715});
export const BED=Object.freeze({x:-2.60,z:-1.60,width:1.62,depth:2.14,clearance:.23,top:.58});
export const CHAIR=Object.freeze({x:.80,z:-1.55,top:.46});
export const NEST=Object.freeze({x:0,z:1.85,r:.25});
const part=(id,material,x,z,width,depth,bottom,top,{npc=true}={})=>({id,material,x,z,width,depth,bottom,top,npc});
const legs=(id,material,x,z,dx,dz,size,top,npc=true)=>[-1,1].flatMap(a=>[-1,1].map(b=>part(id,material,x+a*dx,z+b*dz,size,size,0,top,{npc})));
export const BEDROOM_PARTS=Object.freeze([
 // Full, uncluttered central tabletop. The thin slab is solid on both faces.
 part('desk-top','deskWood',DESK.x,DESK.z,DESK.width,DESK.depth,DESK.bottom,DESK.top),
 ...legs('desk-leg','metal',DESK.x,DESK.z,.94,.43,.065,DESK.bottom),
 part('desk-back-rail','metal',DESK.x,DESK.z-.48,1.96,.065,.63,.715),
 // Small objects on the rear corners; the central tabletop remains clear.
 part('desk-books','book',-.03,-3.02,.32,.23,.76,.80),
 part('desk-book-top','book2',-.01,-3.03,.28,.21,.80,.833),
 part('lamp-base','lamp',1.61,-3.01,.20,.20,.76,.783),
 part('lamp-stem','metal',1.61,-3.01,.035,.035,.783,1.14),
 part('lamp-shade','lamp',1.61,-3.01,.23,.22,1.10,1.25),
 part('chair-seat','chair',CHAIR.x,CHAIR.z,.46,.46,.415,CHAIR.top,{npc:false}),
 ...legs('chair-leg','metal',CHAIR.x,CHAIR.z,.18,.18,.045,.415,false),
 part('chair-back','chair',CHAIR.x,CHAIR.z+.205,.46,.055,.46,.95,{npc:false}),
 // Bed with actual under-bed clearance and landable mattress/blanket.
 ...legs('bed-leg','bedWood',BED.x,BED.z,.70,.93,.095,BED.clearance),
 part('bed-base','bedWood',BED.x,BED.z,BED.width,BED.depth,BED.clearance,.34),
 part('mattress','linen',BED.x,BED.z,BED.width-.05,BED.depth-.04,.34,BED.top),
 part('duvet','duvet',BED.x,BED.z+.24,BED.width-.10,1.54,BED.top,.625),
 part('pillow-left','pillow',BED.x-.39,BED.z-.72,.65,.43,BED.top,.70),
 part('pillow-right','pillow',BED.x+.39,BED.z-.72,.65,.43,BED.top,.70),
 part('headboard','bedWood',BED.x,BED.z-BED.depth*.5,.1+BED.width,.085,.23,1.06),
 part('nightstand','nightstand',-1.39,-2.64,.54,.54,0,.55),
 part('nightstand-top','deskWood',-1.39,-2.64,.58,.58,.55,.58),
 part('wardrobe','wardrobe',3.35,-.55,.96,1.90,0,2.13),
 part('dresser','dresser',-3.38,1.35,.80,1.40,0,.91),
 part('dresser-top','deskWood',-3.38,1.35,.84,1.44,.91,.946),
 // Nest roof/side walls are now collision surfaces as well, with open entrance.
 part('nest-roof','nest',NEST.x,NEST.z+.08,.58,.48,.11,.15,{npc:false}),
 part('nest-left','nest',NEST.x-.27,NEST.z+.08,.035,.48,0,.11,{npc:false}),
 part('nest-right','nest',NEST.x+.27,NEST.z+.08,.035,.48,0,.11,{npc:false})
]);
export const KITCHEN_PARTS=Object.freeze([
 // Shared wall with a genuine walk/fly-through doorway and a solid lintel.
 part('partition-back','wall',4,-1.13,.14,4.74,0,ROOM.height),
 part('partition-front','wall',4,3.07,.14,.86,0,ROOM.height),
 part('partition-lintel','wall',4,DOORWAY.z,.14,DOORWAY.width,DOORWAY.height,ROOM.height),
 // Kitchen worktops are physically landable, with cabinet toe-kick clearance.
 part('kitchen-back-cabinet','cabinet',6.22,-3.13,3.40,.62,.10,.86),
 part('kitchen-back-counter','counter',6.22,-3.13,3.45,.68,.86,.915),
 part('kitchen-side-cabinet','cabinet',7.59,-.90,.64,3.78,.10,.86),
 part('kitchen-side-counter','counter',7.59,-.90,.70,3.82,.86,.915),
 part('fridge','fridge',7.52,2.63,.78,1.16,0,1.93),
 part('island-base','cabinet',5.73,-.65,.86,1.43,.10,.88),
 part('island-top','counter',5.73,-.65,1.04,1.60,.88,.94),
 part('upper-cabinet','cabinet',6.85,-3.25,2.02,.42,1.48,2.23),
 part('sink-basin','sink',7.59,-.52,.48,.58,.915,.938),
 part('stovetop','stove',6.70,-3.13,.66,.54,.915,.945),
 part('microwave','fridge',4.98,-3.10,.56,.40,.915,1.24)
]);
export const LEVEL_PARTS=Object.freeze([...BEDROOM_PARTS,...KITCHEN_PARTS]);
export const HIDE_ZONES=Object.freeze([
 {x:DESK.x,z:DESK.z,hw:DESK.width*.5-.055,hd:DESK.depth*.5-.055},
 {x:BED.x,z:BED.z,hw:BED.width*.5-.045,hd:BED.depth*.5-.045},
 {x:5.73,z:-.65,hw:.39,hd:.67},
 {x:6.22,z:-3.13,hw:1.65,hd:.28},
 {x:7.59,z:-.90,hw:.28,hd:1.84}
]);

// Bedroom level: every gameplay-relevant solid is authored once, in metres.
// Both rendered furniture and collision use these exact dimensions.
export const ROOM=Object.freeze({width:8,depth:7,height:2.7});
// The original bedroom keeps its coordinate system; kitchen adjoins its right wall.
export const KITCHEN=Object.freeze({x:6,z:0,width:4,depth:7});
export const HOUSE=Object.freeze({minX:-4,maxX:8,minZ:-3.5,maxZ:3.5,height:ROOM.height});
export const DOORWAY=Object.freeze({x:4,z:1.94,width:2.20,height:2.35});
export const COOK_STATION=Object.freeze({x:6.66,z:-2.50});
export const KITCHEN_EXIT=Object.freeze({x:6.1,z:2.35});
export const KITCHEN_REFUGE=Object.freeze({x:5.7,z:1.94});
export const inKitchen=p=>p.x>DOORWAY.x+.18;
export const DESK=Object.freeze({x:.80,z:-2.65,width:2.10,depth:1.10,top:.76,bottom:.724});
export const BED=Object.freeze({x:-2.60,z:-1.60,width:1.62,depth:2.14,clearance:.23,top:.601});
export const CHAIR=Object.freeze({x:.80,z:-1.55,top:.447});
export const NEST=Object.freeze({x:-3.05,z:2.70,r:.25});
const part=(id,material,x,z,width,depth,bottom,top,{npc=true}={})=>({id,material,x,z,width,depth,bottom,top,npc});
const legs=(id,material,x,z,dx,dz,size,top,npc=true)=>[-1,1].flatMap(a=>[-1,1].map(b=>part(id,material,x+a*dx,z+b*dz,size,size,0,top,{npc})));
export const BEDROOM_PARTS=Object.freeze([
 // Full, uncluttered central tabletop. The thin slab is solid on both faces.
 part('desk-top','deskWood',DESK.x,DESK.z,DESK.width,DESK.depth,DESK.bottom,DESK.top),
 ...legs('desk-leg','metal',DESK.x,DESK.z,.694,.345,.115,DESK.bottom),
 // Scan-derived apron, separate from the tabletop to leave open legroom.
 ...[-1,1].flatMap(side=>[
 part('desk-rail','deskWood',DESK.x,DESK.z+side*.37,1.55,.07,.651,DESK.bottom),
 part('desk-rail','deskWood',DESK.x+side*.73,DESK.z,.07,.74,.651,DESK.bottom)]),
 // Small objects on the rear corners; the central tabletop remains clear.
 part('desk-books','book',-.03,-3.02,.32,.23,.76,.80),
 part('desk-book-top','book2',-.01,-3.03,.28,.21,.80,.833),
 part('lamp-base','lamp',1.61,-3.04,.19,.20,.76,.83),
 part('lamp-stem','metal',1.61,-3.04,.05,.05,.83,1.20),
 part('lamp-shade','lamp',1.61,-2.91,.23,.27,1.12,1.25),
 part('plant-pot','nest',-1.39,-2.64,.22,.22,.58,.75),
 part('chair-seat','chair',CHAIR.x,CHAIR.z-.02,.46,.42,.369,CHAIR.top,{npc:false}),
 ...legs('chair-leg','chair',CHAIR.x,CHAIR.z,.18,.17,.065,.40,false),
 part('chair-back','chair',CHAIR.x,CHAIR.z+.205,.40,.055,.447,.95,{npc:false}),
 // Bed with actual under-bed clearance and landable mattress/blanket.
 ...legs('bed-leg','bedWood',BED.x,BED.z,.70,.93,.095,BED.clearance),
 part('bed-base','bedWood',BED.x,BED.z,BED.width,BED.depth,BED.clearance,.34),
 part('mattress','linen',BED.x,BED.z,BED.width-.05,BED.depth-.04,.34,BED.top),
 part('headboard','bedWood',BED.x,BED.z-BED.depth*.5+.04,BED.width,.08,.23,1.06),
 part('nightstand-bottom','nightstand',-1.39,-2.64,.58,.58,0,.053),
 part('nightstand-shelf','nightstand',-1.39,-2.64,.58,.58,.327,.367),
 ...legs('nightstand-leg','nightstand',-1.39,-2.64,.25,.25,.055,.55),
 part('nightstand-top','deskWood',-1.39,-2.64,.58,.58,.55,.58),
 part('wardrobe','wardrobe',3.35,-.55,.96,1.90,0,2.13),
 part('dresser','dresser',-3.38,1.35,.80,1.40,0,.91),
 part('dresser-top','deskWood',-3.38,1.35,.84,1.44,.91,.946),
 // Nest roof/side walls are now collision surfaces as well, with open entrance.
 part('nest-roof','nest',NEST.x,NEST.z+.08,.58,.48,.11,.15,{npc:false}),
 part('nest-left','nest',NEST.x-.27,NEST.z+.08,.035,.48,0,.11,{npc:false}),
 part('nest-right','nest',NEST.x+.27,NEST.z+.08,.035,.48,0,.11,{npc:false})
]);
// One placement manifest for the collision and visual room. A wide
// central portal and open floor approaches leave real turning room.
export const ISLAND=Object.freeze({x:5.73,z:-.65,width:.92,depth:1.30,top:.94});
export const KITCHEN_RUNS=Object.freeze([
 {id:'back-left-a',x:4.98,z:-3.13,w:.92,d:.68,yaw:0},
 {id:'back-left-b',x:5.905,z:-3.13,w:.93,d:.68,yaw:0},
 {id:'back-right',x:7.475,z:-3.13,w:.89,d:.68,yaw:0},
 {id:'side-back',x:7.59,z:-1.93,w:.68,d:1.72,yaw:-Math.PI/2},
 {id:'side-front',x:7.59,z:.51,w:.68,d:.96,yaw:-Math.PI/2}
]);
export const KITCHEN_PARTS=Object.freeze([
 // Shared wall with a genuine walk/fly-through doorway and a solid lintel.
 part('partition-back','wall',DOORWAY.x,(-ROOM.depth/2+DOORWAY.z-DOORWAY.width/2)/2,.14,ROOM.depth/2+DOORWAY.z-DOORWAY.width/2,0,ROOM.height),
 part('partition-front','wall',DOORWAY.x,(ROOM.depth/2+DOORWAY.z+DOORWAY.width/2)/2,.14,ROOM.depth/2-DOORWAY.z-DOORWAY.width/2,0,ROOM.height),
 part('partition-lintel','wall',4,DOORWAY.z,.14,DOORWAY.width,DOORWAY.height,ROOM.height),
 // Kitchen worktops are physically landable, with cabinet toe-kick clearance.
 // Each authored cabinet unit has its own top and base. The oven is a
 // genuine appliance between cabinets, rather than a model inside a box.
 ...KITCHEN_RUNS.flatMap(({id,x,z,w,d,top=.915})=>[
  part(id+'-base','cabinet',x,z,w,d,0,top-.045),
  part(id+'-top','counter',x,z,w,d,top-.045,top)
 ]),
 part('stovetop','stove',6.70,-3.13,.66,.68,0,.945),
 part('fridge','fridge',7.52,2.63,.78,1.16,0,1.93),
 // Measured from the fitted island GLB: the left and end panels
 // continue to the floor. Only the right (door) face has a recessed
 // toe kick. The old symmetric inset let the roach climb inside a panel.
 part('island-base','cabinet',ISLAND.x-.006,ISLAND.z,.864,1.272,.10,.898),
 part('island-toe','cabinet',ISLAND.x-.019,ISLAND.z,.838,1.272,0,.10),
 part('island-top','counter',ISLAND.x,ISLAND.z,ISLAND.width,ISLAND.depth,.898,.94),
 part('upper-cabinet','cabinet',6.85,-3.25,2.02,.42,1.48,2.23),
 // Sink body and rim; the faucet is a separate small physical obstruction.
 part('sink-base','cabinet',7.59,-.52,.68,1.10,0,.675),
 // The authored double basin is actually open: stay off invisible worktop.
 ...[-1,1].flatMap(side=>[
  part('sink-rim','sink',7.59+side*.295,-.52,.09,1.10,.675,.915),
  part('sink-rim','sink',7.59,-.52+side*.505,.50,.09,.675,.915)
 ]),
 part('sink-basin','sink',7.59,-.52,.50,.075,.675,.915),
 part('sink-faucet','metal',7.84,-.52,.10,.18,.915,1.076),
 part('microwave','fridge',4.98,-3.10,.56,.40,.915,1.24)
]);
export const LEVEL_PARTS=Object.freeze([...BEDROOM_PARTS,...KITCHEN_PARTS]);
export const HIDE_ZONES=Object.freeze([
 {x:DESK.x,z:DESK.z,hw:DESK.width*.5-.055,hd:DESK.depth*.5-.055},
 {x:BED.x,z:BED.z,hw:BED.width*.5-.045,hd:BED.depth*.5-.045},
 // The cabinet interiors are solid; hide behind the island instead.
 {x:ISLAND.x,z:ISLAND.z+ISLAND.depth*.5+.11,hw:.34,hd:.12}
]);

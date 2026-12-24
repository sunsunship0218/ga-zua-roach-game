import {npcSpaceFree} from './collision.js';
import {NEST,HOUSE} from './bedroom.js';
// Small static walkability grid made from the existing game colliders.
// Dynamic actors are handled by local separation in npc-ai, not baked into the grid.
const STEP=.20,MIN_X=HOUSE.minX+.40,MIN_Z=HOUSE.minZ+.40;
const W=Math.floor((HOUSE.maxX-.40-MIN_X)/STEP)+1,H=Math.floor((HOUSE.maxZ-.40-MIN_Z)/STEP)+1;
const points=Array.from({length:W*H},(_,i)=>({x:MIN_X+i%W*STEP,z:MIN_Z+Math.floor(i/W)*STEP}));
const safe=p=>npcSpaceFree(p.x,p.z)&&Math.hypot(p.x-NEST.x,p.z-NEST.z)>.34;
const pass=points.map(safe);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function npcSegmentClear(a,b){
 const n=Math.max(1,Math.ceil(dist(a,b)/.075));
 for(let i=1;i<=n;i++){const t=i/n;if(!safe({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}))return false;}
 return true;
}
function nearest(p){
 let best=-1,d=Infinity;
 for(let i=0;i<points.length;i++){if(!pass[i])continue;const v=dist(p,points[i]);if(v<d&&npcSegmentClear(p,points[i])){best=i;d=v;}}
 // A target inside a collider is approximated by the nearest reachable cell.
 if(best<0)for(let i=0;i<points.length;i++)if(pass[i]&&dist(p,points[i])<d){best=i;d=dist(p,points[i]);}
 return best;
}
const moves=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
function neighbours(i){
 const x=i%W,z=Math.floor(i/W),out=[];
 for(const [dx,dz] of moves){
  if(x+dx<0||x+dx>=W||z+dz<0||z+dz>=H)continue;
  const j=i+dx+dz*W;
  if(!pass[j]||(dx&&dz&&(!pass[i+dx]||!pass[i+dz*W]))||!npcSegmentClear(points[i],points[j]))continue;
  out.push([j,dx&&dz?STEP*Math.SQRT2:STEP]);
 }
 return out;
}
const edges=points.map((_,i)=>pass[i]?neighbours(i):[]);
export function planNpcPath(from,target){
 if(npcSegmentClear(from,target))return [{x:target.x,z:target.z}];
 const start=nearest(from),end=nearest(target);
 if(start<0||end<0)return [];
 const costs=new Float64Array(points.length).fill(Infinity),parent=new Int32Array(points.length).fill(-1);
 const open=new Set([start]),closed=new Uint8Array(points.length);costs[start]=0;
 while(open.size){
  let i=-1,best=Infinity;
  for(const j of open){const f=costs[j]+dist(points[j],points[end]);if(f<best){best=f;i=j;}}
  if(i===end){
   const path=[];for(let k=i;k>=0;k=parent[k]){path.unshift(points[k]);if(k===start)break;}
   if(npcSegmentClear(points[end],target)&&safe(target))path.push(target);
   // Visibility shortcut: retain only corners actually required by colliders.
   const result=[];let current=from,cursor=0;
   while(cursor<path.length){let next=-1;for(let k=path.length-1;k>=cursor;k--)if(npcSegmentClear(current,path[k])){next=k;break;}
    if(next<0)return [];result.push({x:path[next].x,z:path[next].z});current=path[next];cursor=next+1;}
   return result.length?result:[{...points[end]}];
  }
  open.delete(i);closed[i]=1;
  for(const [j,c] of edges[i])if(!closed[j]&&costs[i]+c<costs[j]){costs[j]=costs[i]+c;parent[j]=i;open.add(j);}
 }
 return [];
}
// Distinct safe spots in the kitchen. Choose using perception and reservations,
// never turn a waypoint into the character's permanent script.
export const KITCHEN_SPOTS=Object.freeze([
 {x:4.66,z:2.48},{x:5.50,z:2.70},{x:6.62,z:2.48},
 {x:6.63,z:1.06},{x:6.60,z:-.48},{x:6.58,z:-1.68},
 {x:5.55,z:1.10},{x:4.62,z:.70},{x:4.62,z:-1.15},{x:4.73,z:-2.12}
].filter(safe));

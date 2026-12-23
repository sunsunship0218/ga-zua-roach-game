// Render-only dynamic quality. Frame timing cannot identify GPU vs CPU, so
// react to sustained slow frames, not single stutters or pause/resume gaps.
export function createMobileRenderBudget(){
 let tier=0,elapsed=0,frames=0,fast=0,cooldown=0;
 function tick(ms,active){
  if(!active||!Number.isFinite(ms)||ms<=0||ms>200){elapsed=frames=fast=0;return false;}
  elapsed+=ms;frames++;cooldown=Math.max(0,cooldown-ms);
  if(elapsed<1500)return false;
  const average=elapsed/frames;elapsed=frames=0;
  if(average>28&&tier<3&&cooldown===0){tier++;cooldown=2200;fast=0;return true;}
  if(average<19&&tier>0){fast+=1500;if(fast>=7500&&cooldown===0){tier--;cooldown=3000;fast=0;return true;}}
  else fast=0;
  return false;
 }
 function reset(){tier=elapsed=frames=fast=cooldown=0;}
 return {tick,reset,get tier(){return tier;}};
}

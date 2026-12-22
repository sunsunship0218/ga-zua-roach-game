// Dialogue is a separate gameplay event, not an additional fear stimulus.
export const NPC_VOICE_CLIPS=Object.freeze({
 a_spot:'欸！有蟑螂！',a_no:'不要過來啦！',a_fly:'靠腰！牠會飛！',
 a_help:'救命啊！',a_fuck:'幹幹幹幹幹！',a_away:'快把牠弄走！',a_gross:'好噁喔！',
 b_where:'欸？在哪裡？',b_swat:'我來打牠！',b_fly:'等等，牠會飛喔！',
 b_run:'靠北！不要飛過來！',b_fuck:'幹！離我遠一點！',b_help:'快打牠啦！',b_gross:'太噁了啦！'
});
const pools={
 A:{spot:['a_spot','a_gross'],alert:['a_no','a_away','a_gross'],fly:['a_fly','a_no','a_away'],
    panic:['a_no','a_help','a_away','a_gross'],high:['a_fuck','a_fly','a_help','a_no']},
 B:{spot:['b_swat','b_gross','b_where'],alert:['b_swat','b_help','b_gross'],fly:['b_fly','b_help','b_run'],
    panic:['b_run','b_help','b_gross','b_fuck'],high:['b_fuck','b_run','b_fly','b_help'],investigate:['b_where']}
};
export function voicePool(n,p,now){
 const bb=n.bb,d=Math.hypot(n.x-p.x,n.z-p.z);
 if(n.state==='Panic'){
  // Keep yelling while running or recently threatened; settle when danger has passed.
  if(bb.fear<24||(!bb.seen&&now-bb.lastSeenAt>4&&now>bb.heardUntil))return null;
  const nearFace=p.flying&&d<.65&&p.y>.95&&p.y<2.1;
  return (p.perchedOn===n.profile.id||nearFace||(p.flying&&bb.fear>=75))?'high':'panic';
 }
 if(n.state==='React to Cockroach'&&bb.seen){
  if(p.flying)return 'fly';
  return bb.fear>=25||n.action==='attack'?'alert':'spot';
 }
 if(n.profile.id==='B'&&n.state==='Investigate'&&now<bb.heardUntil)return 'investigate';
 return null;
}
export function nextNpcVoice(n,p,now,random=Math.random){
 const bb=n.bb;
 if(now<bb.nextVoiceAt)return null;
 const group=voicePool(n,p,now);if(!group)return null;
 const available=pools[n.profile.id][group];
 // Never say the same thing two times in a row when another line is available.
 let choices=available.filter(clip=>!bb.recentVoices.includes(clip));
 if(!choices.length)choices=available.filter(clip=>clip!==bb.recentVoices[0]);
 if(!choices.length)choices=available;
 const clip=choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
 bb.recentVoices=[clip,...bb.recentVoices].slice(0,2);
 const delay=group==='high'?1.7:group==='panic'?2.1:group==='investigate'?3.6:2.8;
 bb.nextVoiceAt=now+delay+random()*.75;
 return {clip,level:group};
}

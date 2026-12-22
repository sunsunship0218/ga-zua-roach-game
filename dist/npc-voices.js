// Dialogue is a separate gameplay event, not an additional fear stimulus.
// Human recordings; Taiwanese Mandarin clips are mixed with real startled voices.
export const NPC_VOICE_CLIPS=Object.freeze({
 a_entry:'驚嚇尖叫',a_gasp:'倒抽一口氣',a_shriek:'短尖叫',a_scream2:'驚慌尖叫',
 a_what:'What the hell?',a_getoff:'Get off!',a_heavens:'天啊！',
 a_run:'快跑！',a_panic:'怎麼辦？',a_scared:'你真的嚇到我了',a_shocked:'就真的嚇到了',
 b_gasp:'短促吸氣',b_gasp2:'驚慌吸氣',b_scream2:'驚慌尖叫',b_ohshit:'Oh shit!',
 b_ohfuck:'Oh fuck!',b_no:'No no no no!',b_wrong:'不太對啊！',b_run:'快跑！',
 b_panic:'怎麼辦？',b_please:'是要不要放過我啊',b_brave:'你不要逼我解除封印',
 b_meme:'嚇到我吃手手',b_damn:'可惡',b_investigate:'先不要去那裡'
});
const pools={
 A:{spot:['a_gasp','a_heavens','a_scared'],alert:['a_panic','a_scared','a_what','a_shocked'],
    fly:['a_heavens','a_run','a_shriek','a_panic'],
    panic:['a_panic','a_run','a_scared','a_shocked','a_heavens','a_shriek'],
    high:['a_scream2','a_run','a_heavens','a_panic','a_getoff','a_shriek']},
 B:{spot:['b_wrong','b_damn','b_gasp','b_investigate'],alert:['b_damn','b_brave','b_wrong'],
    fly:['b_wrong','b_ohshit','b_gasp2','b_run'],
    panic:['b_please','b_panic','b_meme','b_run','b_no','b_scream2'],
    high:['b_ohshit','b_please','b_run','b_scream2','b_no','b_ohfuck','b_panic','b_meme'],
    investigate:['b_investigate','b_wrong']}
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

// Dialogue is a separate gameplay event, not an additional fear stimulus.
// Human recordings; Taiwanese Mandarin clips are mixed with real startled voices.
export const NPC_VOICE_CLIPS=Object.freeze({
 a_entry:'驚嚇尖叫',a_pant:'逃過後的急喘',a_oh:'真實驚訝呼聲',a_gasp:'倒抽一口氣',a_shriek:'短尖叫',a_scream2:'驚慌尖叫',
 a_what:'What the hell?',a_getoff:'Get off!',a_heavens:'天啊！',
 a_run:'快跑！',a_panic:'怎麼辦？',a_scared:'你真的嚇到我了',a_shocked:'就真的嚇到了',
 b_entry:'男性驚嚇尖叫',b_entry_curse:'尖叫接連續罵聲',b_pant:'急促呼吸',b_curseburst:'Oh fuck! Oh fuck! Oh fuck!',b_fucklong:'長聲尖叫 Fuck!',b_gasp:'短促吸氣',b_gasp2:'驚慌吸氣',b_scream2:'驚慌尖叫',b_ohshit:'Oh shit!',
 b_ohfuck:'Oh fuck!',b_no:'No no no no!',b_wrong:'不太對啊！',b_run:'快跑！',
 b_panic:'怎麼辦？',b_please:'是要不要放過我啊',b_brave:'你不要逼我解除封印',
 b_meme:'嚇到我吃手手',b_damn:'可惡',b_investigate:'先不要去那裡'
});
const pools={
 A:{spot:['a_gasp','a_oh'],alert:['a_panic','a_what','a_scared'],
    fly:['a_shriek','a_gasp','a_heavens'],panic:['a_run','a_panic','a_shriek','a_scream2'],
    high:['a_scream2','a_shriek','a_entry','a_getoff','a_gasp'],
    face:['a_scream2','a_shriek','a_entry','a_getoff'],pant:['a_pant','a_gasp','a_oh','a_shocked'],
    chase:['a_what','a_gasp'],attack:['a_shriek']},
 B:{spot:['b_gasp','b_wrong'],alert:['b_wrong','b_damn'],fly:['b_ohshit','b_gasp2','b_wrong'],
    panic:['b_run','b_panic','b_please','b_no','b_scream2','b_meme'],
    high:['b_scream2','b_entry','b_ohshit','b_ohfuck','b_curseburst','b_gasp2'],
    face:['b_curseburst','b_scream2','b_entry','b_ohshit','b_fucklong'],
    pant:['b_pant','b_gasp2','b_gasp','b_meme'],chase:['b_damn','b_brave','b_wrong'],
    attack:['b_damn','b_ohshit'],investigate:['b_wrong','b_gasp']}
};
export function voicePool(n,p,now){
 const bb=n.bb,d=Math.hypot(n.x-p.x,n.z-p.z);
 const nearFace=p.perchedOn===n.profile.id||(p.flying&&bb.seen&&d<.65&&p.y>.95&&p.y<2.1);
 if(n.state==='Panic'){
  if(bb.fear<24||(!bb.seen&&now-bb.lastSeenAt>4&&now>bb.heardUntil))return null;
  // Match the actual animation, not only the fear meter.
  if(n.action==='panicWait')return 'pant';
  if(nearFace)return 'face';
  return p.flying&&bb.fear>=75?'high':'panic';
 }
 if(n.state==='React to Cockroach'){
  if(n.action==='attack')return 'attack';
  if(!bb.seen)return null;
  if(nearFace)return 'face';
  if(n.action==='chase')return p.flying?'fly':'chase';
  if(p.flying)return 'fly';
  return bb.fear>=25?'alert':'spot';
 }
 if(n.profile.id==='B'&&n.state==='Investigate'&&now<bb.heardUntil)return 'investigate';
 return null;
}
export function nextNpcVoice(n,p,now,random=Math.random){
 const bb=n.bb,group=voicePool(n,p,now);
 const changed=group!==bb.voiceGroup;bb.voiceGroup=group;
 if(!group||now<(bb.voiceProtectUntil||0))return null;
 // A sudden change to face proximity, takeoff or attack may interrupt calm speech.
 // Each actor still has a cooldown so jitter around the boundary cannot spam sound.
 if(changed&&['face','fly','attack'].includes(group)&&now-(bb.lastVoiceAt??-100)>=1.05)bb.nextVoiceAt=Math.min(bb.nextVoiceAt,now);
 if(now<bb.nextVoiceAt)return null;
 const actor=pools[n.profile.id];
 // In an ongoing high-panic run, a spoken line follows two short cries.
 const twoReactions=group==='high'&&bb.recentVoices.length>=2&&bb.recentVoices.every(clip=>actor.high.includes(clip));
 const available=twoReactions?actor.panic.filter(clip=>!actor.high.includes(clip)):actor[group];
 let choices=available.filter(clip=>!bb.recentVoices.includes(clip));
 if(!choices.length)choices=available.filter(clip=>clip!==bb.recentVoices[0]);
 if(!choices.length)choices=available;
 // The first intense running or close-to-face panic for B reliably produces the requested repeated swear reaction.
 // It is a montage of the same licensed real English voice, not synthetic Chinese.
 const forceCurse=n.profile.id==='B'&&(group==='face'||(group==='high'&&n.action==='flee'))&&!bb.curseBurstUsed;
 const clip=forceCurse?'b_curseburst':choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
 if(clip==='b_curseburst')bb.curseBurstUsed=true;
 bb.lastVoiceAt=now;bb.recentVoices=[clip,...bb.recentVoices].slice(0,2);
 const delay=group==='face'?1.5:group==='high'?1.7:group==='panic'?2.1:group==='pant'?2.9:group==='attack'?2.5:group==='investigate'?3.6:2.8;
 const clipDelay={b_fucklong:5.0,b_curseburst:3.55,a_pant:2.65,b_pant:2.2,b_brave:2.6,a_getoff:2.0};
 bb.nextVoiceAt=now+Math.max(delay,clipDelay[clip]||0)+random()*.65;
 return {clip,level:group,action:n.action};
}

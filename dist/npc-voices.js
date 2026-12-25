// Dialogue is a separate gameplay event, not an additional fear stimulus.
// Human recordings; Taiwanese Mandarin clips are mixed with real startled voices.
export const NPC_VOICE_CLIPS=Object.freeze({
 a_entry:'驚嚇尖叫',a_pant:'逃過後的急喘',a_oh:'真實驚訝呼聲',a_gasp:'倒抽一口氣',a_shriek:'短尖叫',a_scream2:'驚慌尖叫',
 a_heavens:'天啊！',a_run:'快跑！',a_panic:'怎麼辦？',a_scared:'你真的嚇到我了',a_shocked:'就真的嚇到了',
 b_entry:'男性驚嚇尖叫',b_entry_zh:'尖叫、快跑！',b_pant:'急促呼吸',b_gasp:'短促吸氣',b_gasp2:'驚慌吸氣',b_scream2:'驚慌尖叫',
 b_wrong:'不太對啊！',b_run:'快跑！',b_panic:'怎麼辦？',b_please:'是要不要放過我啊',b_brave:'你不要逼我解除封印',
 b_meme:'嚇到我吃手手',b_damn:'可惡',b_investigate:'先不要去那裡'
});
const pools={
 A:{spot:['a_heavens','a_gasp','a_scared'],alert:['a_panic','a_scared','a_heavens'],
    fly:['a_heavens','a_shriek','a_gasp'],panic:['a_run','a_panic','a_shriek','a_scream2','a_heavens'],
    high:['a_scream2','a_shriek','a_entry','a_gasp'],face:['a_scream2','a_shriek','a_entry'],
    urgentSpeech:['a_run','a_panic','a_heavens','a_scared'],
    pant:['a_pant','a_gasp','a_shocked','a_oh'],chase:['a_scared','a_gasp'],attack:['a_shriek']},
 B:{spot:['b_wrong','b_gasp'],alert:['b_wrong','b_damn'],fly:['b_wrong','b_gasp2','b_run'],
    panic:['b_run','b_panic','b_please','b_scream2','b_meme'],
    high:['b_scream2','b_entry','b_gasp2'],face:['b_scream2','b_entry','b_gasp2'],
    urgentSpeech:['b_run','b_please','b_panic','b_damn'],
    pant:['b_pant','b_gasp2','b_meme'],chase:['b_damn','b_brave','b_wrong'],
    attack:['b_damn','b_gasp2'],investigate:['b_wrong','b_gasp','b_investigate']}
};
const startled=new Set(['a_entry','a_gasp','a_shriek','a_scream2','a_oh','b_entry','b_gasp','b_gasp2','b_scream2']);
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
  if(n.action==='fetchSlipper'||n.action==='pickupSlipper'||n.action==='drawSlipper')return 'chase';
  if(!bb.seen)return null;
  if(nearFace)return 'face';
  if(n.action==='chase')return p.flying?'fly':'chase';
  if(p.flying)return 'fly';
  return bb.fear>=25?'alert':'spot';
 }
 if(n.profile.id==='B'&&['Investigate','Assist'].includes(n.state)&&now<bb.heardUntil)return 'investigate';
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
 const actor=pools[n.profile.id==='C'?'A':n.profile.id];
 // Mix a genuine nonverbal startle with a Taiwanese Mandarin line on continued panic.
 // New face encounters get the immediate involuntary reaction before speech.
 const urgent=group==='high'||group==='face';
 const useSpeech=urgent&&!(changed&&group==='face')&&startled.has(bb.recentVoices[0]);
 const available=useSpeech?actor.urgentSpeech:actor[group];
 let choices=available.filter(clip=>!bb.recentVoices.includes(clip));
 if(!choices.length)choices=available.filter(clip=>clip!==bb.recentVoices[0]);
 if(!choices.length)choices=available;
 const clip=choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
 bb.lastVoiceAt=now;bb.recentVoices=[clip,...bb.recentVoices].slice(0,2);
 const delay=group==='face'?1.5:group==='high'?1.7:group==='panic'?2.1:group==='pant'?2.9:group==='attack'?2.5:group==='investigate'?3.6:2.8;
 const clipDelay={a_pant:2.65,b_pant:2.2,b_brave:2.6};
 bb.nextVoiceAt=now+Math.max(delay,clipDelay[clip]||0)+random()*.65;
 return {clip,level:group,action:n.action};
}

"""Extract the selected game animation poses from CC0 Quaternius UAL."""
import sys,json,struct,numpy as np
from scipy.spatial.transform import Rotation, Slerp
raw=open(sys.argv[1],'rb').read()
size,typ=struct.unpack_from('<II',raw,12);g=json.loads(raw[20:20+size]);data=raw[28+size:]
nodes=g['nodes']; parents={ch:i for i,node in enumerate(nodes) for ch in node.get('children',[])}
joint_names=['pelvis','spine_01','spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','ball_l','thigh_r','calf_r','foot_r','ball_r']
ids={x['name']:i for i,x in enumerate(nodes)}
def acc(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];assert a['componentType']==5126
 dim={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']];offset=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',dim*4)
 return np.ndarray((a['count'],dim),dtype='<f4',buffer=data,offset=offset,strides=(stride,4)).copy()
def sample(clip):
 duration=max(acc(s['input'])[-1,0] for s in clip['samplers']);count=round(duration*30)+1;times=np.linspace(0,duration,count)
 default_T=np.array([n.get('translation',[0,0,0]) for n in nodes]);default_R=np.array([n.get('rotation',[0,0,0,1]) for n in nodes]);default_S=np.array([n.get('scale',[1,1,1]) for n in nodes])
 T=np.tile(default_T,(count,1,1));R=np.tile(default_R,(count,1,1));S=np.tile(default_S,(count,1,1))
 for ch in clip['channels']:
  node=ch['target']['node'];path=ch['target']['path'];sampler=clip['samplers'][ch['sampler']];x=acc(sampler['input'])[:,0];y=acc(sampler['output'])
  if path not in ('translation','rotation','scale'):continue
  assert sampler.get('interpolation','LINEAR')=='LINEAR'
  if path=='rotation': R[:,node]=np.repeat(y[:1],count,axis=0) if len(x)==1 else Slerp(x,Rotation.from_quat(y))(np.clip(times,x[0],x[-1])).as_quat()
  else:
   arr=T if path=='translation' else S;arr[:,node]=np.stack([np.interp(times,x,y[:,i]) for i in range(3)],axis=-1)
 frames=[]
 for frame in range(count):
  matrices={}
  def world(i):
   if i not in matrices:
    m=np.eye(4);m[:3,:3]=Rotation.from_quat(R[frame,i]).as_matrix()@np.diag(S[frame,i]);m[:3,3]=T[frame,i]
    matrices[i]=world(parents[i])@m if i in parents else m
   return matrices[i]
  pts=np.array([world(ids[j])[:3,3] for j in joint_names])
  frames.append(pts)
 frames=np.array(frames)
 # The model faces +Z, which is also the mannequin's local direction.
 return {'duration':float(duration),'frames':np.round(frames,5).tolist()}
result={'source':'Quaternius Universal Animation Library (CC0 1.0)','joints':joint_names,'clips':{k:sample(next(a for a in g['animations'] if a['name']==k)) for k in ['Idle_Loop','Sprint_Loop','Walk_Loop','Sitting_Idle_Loop','Hit_Chest','Punch_Jab','Crouch_Fwd_Loop','Crouch_Idle_Loop','Fixing_Kneeling']}}
with open(sys.argv[2],'w') as f:json.dump(result,f,separators=(',',':'))
for k,v in result['clips'].items():
 print(k,v['duration'],len(v['frames']), 'first frame')
 for j,p in zip(joint_names,v['frames'][0]):print(j,p)

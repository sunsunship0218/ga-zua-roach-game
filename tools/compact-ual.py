"""Retain original mesh/skin and only the game's existing CC0 UAL clips."""
import json,struct,sys
from pathlib import Path
raw=Path(sys.argv[1]).read_bytes();n=struct.unpack_from('<I',raw,12)[0]
g=json.loads(raw[20:20+n]);data=raw[28+n:]
names={'Idle_Loop','Sprint_Loop','Walk_Loop','Sitting_Idle_Loop','Hit_Chest','Punch_Jab','Crouch_Fwd_Loop','Crouch_Idle_Loop','Fixing_Kneeling'}
g['animations']=[a for a in g['animations'] if a['name'] in names]
assert {a['name'] for a in g['animations']}==names
refs=[]
for m in g['meshes']:
 for p in m['primitives']:
  refs.extend((p['attributes'],k) for k in p['attributes'])
  if 'indices' in p:refs.append((p,'indices'))
for skin in g['skins']:refs.append((skin,'inverseBindMatrices'))
for a in g['animations']:
 for s in a['samplers']:refs.extend([(s,'input'),(s,'output')])
used=sorted({d[k] for d,k in refs});am={v:i for i,v in enumerate(used)}
g['accessors']=[g['accessors'][i] for i in used]
for d,k in refs:d[k]=am[d[k]]
views=sorted({a['bufferView'] for a in g['accessors']})
vm={v:i for i,v in enumerate(views)};buf=bytearray();new=[]
for i in views:
 v=g['bufferViews'][i].copy();start=v.get('byteOffset',0);b=data[start:start+v['byteLength']]
 while len(buf)%4:buf.append(0)
 v['byteOffset']=len(buf);buf.extend(b);new.append(v)
for a in g['accessors']:a['bufferView']=vm[a['bufferView']]
g['bufferViews']=new
while len(buf)%4:buf.append(0)
g['buffers']=[{'byteLength':len(buf)}]
j=json.dumps(g,separators=(',',':')).encode()
j+=b' '*((-len(j))%4)
out=struct.pack('<III',0x46546c67,2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(buf),0x004e4942)+buf
Path(sys.argv[2]).write_bytes(out)
print(len(raw),'=>',len(out),'bytes',len(g['animations']),'clips')

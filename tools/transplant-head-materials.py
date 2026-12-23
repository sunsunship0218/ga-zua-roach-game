"""Usage: python transplant-materials.py subdivided.glb v32-head.glb output.glb
Copy the exact original v32 materials and texture bytes into the new head mesh.
"""
import struct,json,sys,copy,hashlib
from pathlib import Path
def read(p):
 b=Path(p).read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);return j,bytearray(b[28+n:])
def write(p,d,b):
 d['buffers'][0]['byteLength']=len(b);j=json.dumps(d,separators=(',',':')).encode();j+=b' '*((-len(j))%4);b+=b'\0'*((-len(b))%4)
 Path(p).write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(b))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(b),0x004e4942)+b)
if __name__=='__main__':
 new,old,out=sys.argv[1:];d,b=read(new);s,sb=read(old)
 names={m['name']:i for i,m in enumerate(s['materials'])}
 for m in d['meshes']:
  for p in m['primitives']:p['material']=names[d['materials'][p['material']]['name']]
 d['materials']=copy.deepcopy(s['materials']);d['samplers']=copy.deepcopy(s['samplers']);d['textures']=copy.deepcopy(s['textures'])
 d['images']=copy.deepcopy(s['images'])
 for i,im in enumerate(d['images']):
  v=s['bufferViews'][im['bufferView']];raw=sb[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
  while len(b)%4:b.append(0)
  im['bufferView']=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':len(b),'byteLength':len(raw)});b.extend(raw)
  print('exact image',i,hashlib.sha256(raw).hexdigest()[:14])
 d['extensionsUsed']=sorted(set(d.get('extensionsUsed',[])+s.get('extensionsUsed',[])))
 d['asset']['extras']={'materialVariant':'Exact v32 Periplaneta americana-inspired PBR', 'firstPersonSubdivisionLevel':2,'smoothShading':True}
 write(out,d,b)
 x,xb=read(out)
 assert x['materials']==s['materials'];assert x['skins']==d['skins'];assert x['nodes']==d['nodes']
 for i,im in enumerate(x['images']):
  v=x['bufferViews'][im['bufferView']];sv=s['bufferViews'][s['images'][i]['bufferView']]
  assert xb[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]==sb[sv.get('byteOffset',0):sv.get('byteOffset',0)+sv['byteLength']]
 print('exact PBR definitions and texture bytes verified')

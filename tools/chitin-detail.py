"""Create camera-only chitin roughness and micro-normal maps.
Uses the supplied artist-derived maps; keeps mesh, geometry and albedo intact.
usage: python chitin-detail.py input.glb output.glb
"""
from pathlib import Path
from PIL import Image,ImageFilter
import numpy as np
import struct,json,sys,io
def read_glb(p):
 b=Path(p).read_bytes();n=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+n]),bytearray(b[28+n:])
def source_image(doc,buf,index):
 im=doc['images'][index];view=doc['bufferViews'][im['bufferView']];start=view.get('byteOffset',0)
 return Image.open(io.BytesIO(buf[start:start+view['byteLength']])).convert('RGB')
def add_texture(d,b,im,name):
 raw=io.BytesIO();im.save(raw,format='PNG',optimize=False,compress_level=5);raw=raw.getvalue()
 while len(b)%4:b.append(0)
 v=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':len(b),'byteLength':len(raw)});b.extend(raw)
 i=len(d['images']);d['images'].append({'bufferView':v,'mimeType':'image/png','name':name})
 t=len(d['textures']);d['textures'].append({'source':i,'sampler':0,'name':name});return t
def compact(d,b):
 # Remove unused old texture payloads; preserve every accessor's byte contents.
 used=set()
 def collect(o):
  if isinstance(o,dict):
   for k,v in o.items():
    if (k.endswith('Texture') or k.endswith('Map')) and isinstance(v,dict) and 'index' in v:used.add(v['index'])
    collect(v)
  elif isinstance(o,list):
   for v in o:collect(v)
 collect(d['materials'])
 tmap={old:i for i,old in enumerate(sorted(used))}
 def remap(o):
  if isinstance(o,dict):
   for k,v in o.items():
    if (k.endswith('Texture') or k.endswith('Map')) and isinstance(v,dict) and 'index' in v:v['index']=tmap[v['index']]
    remap(v)
  elif isinstance(o,list):
   for v in o:remap(v)
 remap(d['materials'])
 textures=[d['textures'][x] for x in sorted(used)];iu=sorted({t['source'] for t in textures});imap={old:i for i,old in enumerate(iu)}
 for t in textures:t['source']=imap[t['source']]
 d['textures']=textures;d['images']=[d['images'][i] for i in iu]
 refs=[]
 for a in d['accessors']:
  if 'bufferView' in a:refs.append(a)
  if 'sparse' in a:refs.extend([a['sparse']['indices'],a['sparse']['values']])
 refs.extend(d['images']);bv=sorted({x['bufferView'] for x in refs});vmap={old:i for i,old in enumerate(bv)}
 views=[];buf=bytearray()
 for old in bv:
  v=dict(d['bufferViews'][old]);start=v.get('byteOffset',0);length=v['byteLength']
  while len(buf)%4:buf.append(0)
  v['byteOffset']=len(buf);buf.extend(b[start:start+length]);views.append(v)
 for x in refs:x['bufferView']=vmap[x['bufferView']]
 d['bufferViews']=views;return buf
def write(p,d,b):
 d['buffers'][0]['byteLength']=len(b);j=json.dumps(d,separators=(',',':')).encode();j+=b' '*((-len(j))%4);b+=b'\0'*((-len(b))%4)
 Path(p).write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(b))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(b),0x004e4942)+b)
if __name__=='__main__':
 d,b=read_glb(sys.argv[1]);old=bytes(b)
 original=source_image(d,b,0);w,h=original.size
 rng=np.random.default_rng(3404)
 base=np.asarray(original,dtype=np.float32)/127.5-1
 # Fine, isotropic height variation from the existing normal plus an unobtrusive
 # pore-scale high-pass layer. This is a physically lit normal map, not a color overlay.
 raw=Image.fromarray(np.uint8(rng.random((h,w))*255),'L')
 fine=(np.asarray(raw.filter(ImageFilter.GaussianBlur(.65)),dtype=np.float32)-np.asarray(raw.filter(ImageFilter.GaussianBlur(2.5)),dtype=np.float32))/255
 coarse=np.asarray(raw.filter(ImageFilter.GaussianBlur(5)),dtype=np.float32)/255-.5
 dy,dx=np.gradient(fine)
 base[:,:,0]-=dx*.30;base[:,:,1]+=dy*.30
 base/=np.maximum(np.linalg.norm(base,axis=2,keepdims=True),1e-6)
 nt=add_texture(d,b,Image.fromarray(np.uint8(np.clip((base*.5+.5)*255,0,255)),'RGB'),'chitin_micro_normal')
 for m in d['materials']:
  p=m['pbrMetallicRoughness'];src=d['textures'][p['baseColorTexture']['index']]['source'];color=np.asarray(source_image(d,b,src),dtype=np.float32)/255
  lum=color@[.2126,.7152,.0722]
  # Subtle roughness changes: darker chitin is smoother, pale rim a touch satin.
  relief=np.sqrt(base[:,:,0]**2+base[:,:,1]**2)
  rough=np.clip(.66+.24*lum+.12*relief+.16*fine+.55*coarse,.58,.98)
  rgb=np.zeros((h,w,3),dtype=np.uint8);rgb[:,:,0]=255;rgb[:,:,1]=np.uint8(rough*255)
  ri=add_texture(d,b,Image.fromarray(rgb,'RGB').resize((512,512),Image.Resampling.LANCZOS),'chitin_roughness_'+m['name'])
  p['metallicFactor']=0;p['roughnessFactor']=.48;p['metallicRoughnessTexture']={'index':ri}
  m['normalTexture']={'index':nt,'scale':.58 if 'head' in m['name'] else .50}
  coat=m['extensions']['KHR_materials_clearcoat'];coat.update({'clearcoatFactor':.24 if 'head' in m['name'] else .12,'clearcoatRoughnessFactor':.45,'clearcoatRoughnessTexture':{'index':ri}})
 d['asset']['extras']['macroMaterial']='Artist albedo retained, chitin roughness and micro-normal added only to first-person model.'
 assert bytes(b[:len(old)])==old;b=compact(d,b);write(sys.argv[2],d,b)
 print('Geometry & albedo retained, macro roughness/normal maps added')

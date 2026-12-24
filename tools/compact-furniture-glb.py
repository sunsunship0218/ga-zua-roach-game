"""Losslessly repack geometry with smaller, bounded RGB PBR textures.
Full originals remain separately archived. Pillow is the only dependency.
"""
import io, json, struct, sys
from pathlib import Path
from PIL import Image
def compact(path):
 old=path.read_bytes(); magic,version,total=struct.unpack_from('<4sII',old,0)
 assert magic==b'glTF' and version==2 and len(old)==total
 n,tag=struct.unpack_from('<I4s',old,12);assert tag==b'JSON'
 spec=json.loads(old[20:20+n]);size,tag=struct.unpack_from('<I4s',old,20+n);assert tag==b'BIN\0'
 binary=old[28+n:28+n+size];data=bytearray();images={i['bufferView']:i for i in spec.get('images',[]) if 'bufferView' in i}
 textures=spec.get('textures',[])
 for texture in textures:
  webp=texture.get('extensions',{}).pop('EXT_texture_webp',None)
  if webp:texture['source']=webp['source']
  if not texture.get('extensions'):texture.pop('extensions',None)
 for key in ('extensionsRequired','extensionsUsed'):
  if key in spec:spec[key]=[x for x in spec[key] if x!='EXT_texture_webp']
 normal_indices={textures[m['normalTexture']['index']]['source'] for m in spec.get('materials',[]) if 'normalTexture' in m}
 normal_views={spec['images'][i]['bufferView'] for i in normal_indices}
 for i,view in enumerate(spec['bufferViews']):
  assert view.get('buffer',0)==0
  b=binary[view.get('byteOffset',0):view.get('byteOffset',0)+view['byteLength']]
  if i in images:
   im=Image.open(io.BytesIO(b)); cap=1024 if path.stem in ('bed','desk','oven') else 512
   resize=max(im.size)>cap;webp=im.format=='WEBP'
   if resize:im.thumbnail((cap,cap),Image.Resampling.LANCZOS)
   f=io.BytesIO()
   if 'A' in im.getbands() and im.getchannel('A').getextrema()[0]<255:
    im.save(f,'PNG',optimize=True);images[i]['mimeType']='image/png'
   else:
    im.convert('RGB').save(f,'JPEG',quality=92 if i in normal_views else 85,subsampling=0,optimize=True);images[i]['mimeType']='image/jpeg'
   if resize or webp or f.tell()<len(b):b=f.getvalue()
   else:
    # Original encoding must match bytes if compression did not improve.
    images[i]['mimeType']=Image.MIME[Image.open(io.BytesIO(b)).format]
  while len(data)%4:data.append(0)
  view['byteOffset']=len(data);view['byteLength']=len(b);data.extend(b)
 while len(data)%4:data.append(0)
 spec['buffers'][0]['byteLength']=len(data)
 js=json.dumps(spec,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
 new=struct.pack('<4sII',b'glTF',2,28+len(js)+len(data))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(data),b'BIN\0')+data
 path.write_bytes(new)
 print(path.name,len(old),len(new))
 return len(new)
if __name__=='__main__':
 d=Path(sys.argv[1]);metrics=json.loads((d/'metrics.json').read_text())
 for path in sorted(d.glob('*.glb')):metrics[path.stem]['bytes']=compact(path)
 (d/'metrics.json').write_text(json.dumps(metrics,indent=2))

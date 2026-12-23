"""Recolor an authored rig without touching geometry, skin weights, or animation.
Usage: python recolor.py INPUT_WORLD INPUT_HEAD OUTPUT_DIR PRONOTUM_UV_JSON
The UV mapping comes from the original Blender mesh, not an AI-generated asset.
"""
from pathlib import Path
from PIL import Image
import numpy as np,struct,json,io,sys
from copy import deepcopy

def read_glb(path):
 data=Path(path).read_bytes();magic,version,total,n,tag=struct.unpack_from('<4sIIII',data)
 assert (magic,version,total,tag)==(b'glTF',2,len(data),0x4e4f534a)
 doc=json.loads(data[20:20+n]);length,tag=struct.unpack_from('<II',data,20+n)
 assert tag==0x004e4942
 return doc,bytearray(data[28+n:28+n+length])
def jpeg_data(im):
 buf=io.BytesIO();im.save(buf,format='JPEG',quality=91,subsampling=0,optimize=True);return buf.getvalue()
def texture(doc,binary,name,im,sampler):
 while len(binary)%4:binary.append(0)
 raw=jpeg_data(im);index=len(doc['bufferViews'])
 doc['bufferViews'].append({'buffer':0,'byteOffset':len(binary),'byteLength':len(raw)});binary.extend(raw)
 imageIndex=len(doc['images']);doc['images'].append({'name':name,'bufferView':index,'mimeType':'image/jpeg'})
 textureIndex=len(doc['textures']);doc['textures'].append({'name':name,'source':imageIndex,'sampler':sampler})
 return textureIndex
def smooth(lo,hi,x):
 k=np.clip((x-lo)/(hi-lo),0,1);return k*k*(3-2*k)
def palette(source,mapping):
 raw=np.array(source.convert('RGBA'),dtype=np.float32)/255
 h,w=raw.shape[:2];rgb=raw[:,:,:3];v=rgb.max(axis=-1);lum=rgb@[.2126,.7152,.0722]
 shade=(.72*v+.28*lum)**.72
 grain=np.clip((v-lum)*.65,0,.40)
 def make(base,span):
  arr=np.array(base,dtype=np.float32)+shade[:,:,None]*np.array(span,dtype=np.float32)
  arr+=grain[:,:,None]*np.array([12,0,-5],dtype=np.float32)
  return arr
 body=make([43,17,9],[133,73,42])
 wing=make([59,27,14],[117,69,42])
 legs=make([34,14,8],[116,61,32])
 head=make([54,22,12],[102,50,26])
 # Rasterize actual mesh UVs with interpolated source-space location. Pale halo is
 # only painted on the dorsal pronotum, never the antenna or the actual eyes.
 band=np.zeros((h,w),np.float32);dark=np.zeros((h,w),np.float32)
 for t in mapping:
  pts=np.asarray(t['uv'],dtype=np.float32);pts[:,0]*=(w-1);pts[:,1]=(1-pts[:,1])*(h-1)
  x0=max(0,int(np.floor(pts[:,0].min())));x1=min(w-1,int(np.ceil(pts[:,0].max())))
  y0=max(0,int(np.floor(pts[:,1].min())));y1=min(h-1,int(np.ceil(pts[:,1].max())))
  if x1<x0 or y1<y0:continue
  a,b,c=pts;det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
  if abs(det)<1e-9:continue
  Y,X=np.mgrid[y0:y1+1,x0:x1+1];q=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/det
  r=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/det;s=1-q-r
  inside=(q>=-.002)&(r>=-.002)&(s>=-.002)
  pos=np.asarray(t['pos'])
  px=q*pos[0,0]+r*pos[1,0]+s*pos[2,0];py=q*pos[0,1]+r*pos[1,1]+s*pos[2,1];pz=q*pos[0,2]+r*pos[1,2]+s*pos[2,2]
  # Periplaneta americana: straw/tan margin surrounding two maroon-brown lobes.
  # Slightly narrower anterior, broader posterior shield.
  dorsal=smooth(.18,.26,pz)*smooth(.01,.25,t['normal'][2])
  gate=smooth(-.665,-.615,py)*(1-smooth(-.205,-.165,py))*dorsal
  # Dark markings join toward the posterior; small imperfect notch at the front.
  shapeL=((px+.058)/.085)**2+((py+.385)/.148)**2
  shapeR=((px-.058)/.085)**2+((py+.385)/.148)**2
  radius=np.minimum(shapeL,shapeR)
  variation=.045*np.sin(94*px+15*py)+.025*np.cos(111*py-3*px)
  inner=1-smooth(.83,1.14,radius+variation)
  blend=gate*(1-inner)*inside
  patch=gate*inner*inside
  sl=np.s_[y0:y1+1,x0:x1+1]
  band[sl]=np.maximum(band[sl],blend);dark[sl]=np.maximum(dark[sl],patch)
 # Slight edge dilation to cover UV seams without inventing detail.
 from PIL import ImageFilter
 band=np.asarray(Image.fromarray(np.uint8(band*255)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8)),dtype=np.float32)/255
 dark=np.asarray(Image.fromarray(np.uint8(dark*255)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8)),dtype=np.float32)/255
 honey=np.array([171,126,75])+shade[:,:,None]*np.array([40,35,27])+grain[:,:,None]*[14,6,2]
 saddle=np.array([68,25,14])+shade[:,:,None]*np.array([62,30,15])
 head=head*(1-dark[:,:,None]*.88)+saddle*dark[:,:,None]*.88
 head=head*(1-band[:,:,None]*.96)+honey*band[:,:,None]*.96
 # Eyes on the original upper-right eye island remain almost black.
 yy,xx=np.mgrid[0:h,0:w];eye=((xx/(w-1)>.81)&(yy/(h-1)<.21)&(v<.17))
 body[eye]=np.array([16,12,9])+v[eye,None]*np.array([48,30,22])
 head[eye]=body[eye]
 def img(a):
  return Image.fromarray(np.uint8(np.clip(a,0,255)),'RGB')
 return {'body':img(body),'head':img(head),'legs':img(legs),'wing':img(wing)}

def process(src,dest,mapping):
 d,b=read_glb(src);origin=d['images'][1];view=d['bufferViews'][origin['bufferView']];source=Image.open(io.BytesIO(b[view.get('byteOffset',0):view.get('byteOffset',0)+view['byteLength']]))
 maps=palette(source,mapping);newtex={}
 for material in d['materials']:
  name=material['name'];key='head' if 'head' in name else 'legs' if 'spikes' in name else 'wing' if name=='wings' else 'body'
  if key not in newtex:
   oldtex=material['pbrMetallicRoughness']['baseColorTexture']['index'];sampler=d['textures'][oldtex].get('sampler',0)
   newtex[key]=texture(d,b,'periplaneta_americana_'+key,maps[key],sampler)
  p=material['pbrMetallicRoughness'];p['baseColorTexture']={'index':newtex[key]};p['metallicFactor']=0
  p['roughnessFactor']={'head':.32,'wing':.30,'body':.39,'legs':.46}[key]
  material['normalTexture']['scale']={'head':.50,'wing':.43,'body':.53,'legs':.42}[key]
  material['extensions']={'KHR_materials_clearcoat':{'clearcoatFactor':.16 if key in ('wing','head') else .08,'clearcoatRoughnessFactor':.25}}
 d['extensionsUsed']=sorted(set(d.get('extensionsUsed',[])+['KHR_materials_clearcoat']))
 d['asset']['extras']={'materialVariant':'Periplaneta americana-inspired chitin. Original CC0 mesh and rig unchanged.'}
 d['buffers'][0]['byteLength']=len(b)
 # Retain the existing original geometry / animation buffer verbatim; append images only.
 j=json.dumps(d,separators=(',',':')).encode();j+=b' '*((-len(j))%4);b+=b'\0'*((-len(b))%4)
 payload=struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(b))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(b),0x004e4942)+b
 Path(dest).write_bytes(payload)
 return maps
if __name__=='__main__':
 world,head,out,mapping=sys.argv[1:];out=Path(out);out.mkdir(parents=True,exist_ok=True);mapping=json.loads(Path(mapping).read_text())
 process(world,out/'american-roach.glb',mapping)
 process(head,out/'american-head.glb',mapping)

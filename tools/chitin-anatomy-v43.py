"""Subtle photographic-reference tuning of the existing v42 FP material.
No photo projection, no AI-generated imagery; all original UV, rig, animation
and geometry bytes preserved. Periplaneta americana dorsal photographs show
a softly mottled pale/copper margin around the darker paired pronotal lobes;
USGS macro photography shows narrow annular joints on the antennal cuticle.
Usage: python tools/chitin-anatomy-v43.py v42-head.glb output.glb
"""
from pathlib import Path
import importlib.util,sys
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter

spec=importlib.util.spec_from_file_location('chitin',Path(__file__).with_name('chitin-detail.py'))
lib=importlib.util.module_from_spec(spec);spec.loader.exec_module(lib)
# Import the reusable UV mask / texture helpers without executing the v42 CLI.
# v42 is a standalone generator; reproduce its small helpers here.
import io

def accessor(d,b,index):
 a=d['accessors'][index];v=d['bufferViews'][a['bufferView']]
 dt={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}[a['componentType']]
 k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
 return np.frombuffer(b,dtype=dt,count=a['count']*k,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
def mask(d,b,p,S):
 from PIL import ImageDraw,ImageFilter
 uv=accessor(d,b,p['attributes']['TEXCOORD_0'])*(S-1);ix=accessor(d,b,p['indices']).reshape(-1,3)
 im=Image.new('L',(S,S),0);draw=ImageDraw.Draw(im)
 for face in ix:draw.polygon([tuple(uv[i]) for i in face],fill=255)
 return np.asarray(im.filter(ImageFilter.MaxFilter(9 if S>1024 else 5)).filter(ImageFilter.GaussianBlur(1)),np.float32)/255
def add(d,b,im,name,sampler,fmt='PNG'):
 raw=io.BytesIO()
 if fmt=='JPEG':im.save(raw,format=fmt,quality=94,subsampling=0,optimize=True)
 else:im.save(raw,format='PNG',compress_level=6)
 data=raw.getvalue()
 while len(b)%4:b.append(0)
 v=len(d['bufferViews']);d['bufferViews'].append(dict(buffer=0,byteOffset=len(b),byteLength=len(data)));b.extend(data)
 i=len(d['images']);d['images'].append(dict(bufferView=v,mimeType='image/jpeg' if fmt=='JPEG' else 'image/png',name=name))
 t=len(d['textures']);d['textures'].append(dict(source=i,sampler=sampler,name=name));return t
def smooth(lo,hi,x):
 z=np.clip((x-lo)/(hi-lo),0,1);return z*z*(3-2*z)
def noise(seed,S,sigma):
 rng=np.random.default_rng(seed);n=gaussian_filter(rng.standard_normal((S,S),dtype=np.float32),sigma)
 return np.clip(n/(n.std()+1e-6),-2.2,2.2)
def sample(d,b,i):
 return lib.source_image(d,b,d['textures'][i]['source'])
def img(rgb):
 return Image.fromarray(np.uint8(np.clip(rgb,0,1)*255+.5),'RGB')

d,b=lib.read_glb(sys.argv[1]);old=bytes(b)
pr={p['material']:p for m in d['meshes'] for p in m['primitives']}
# Material0 is the two feelers; both UV islands extend along U from
# .597 at the tip to 1 at the root (confirmed from actual vertex positions).
# A ring relief is generated in this axial UV direction, and stays skinned.
rng=np.random.default_rng(43)
centers=[.5975]
while centers[-1]<1:
 last=centers[-1]
 step=(.0036+.0032*smooth(.60,1,last))*rng.uniform(.90,1.11)
 centers.append(last+step)
def rings(S):
 x=np.linspace(0,1,S,dtype=np.float32)[None,:]
 y=np.linspace(0,1,S,dtype=np.float32)[:,None]
 field=np.zeros((S,S),np.float32)
 # Very slight waviness of the annuli; never periodic zebra stripes.
 u=x+.00020*np.sin(y*95)
 for c in centers:
  width=.00050+.00016*smooth(.60,1,c)
  field+=np.exp(-.5*((u-c)/width)**2)*rng.uniform(.78,1.0)
 return np.clip(field,0,1)
S=2048
old_n=d['materials'][0]['normalTexture']['index'];sampler=d['textures'][old_n].get('sampler',0)
n=np.asarray(sample(d,b,old_n),np.float32)/127.5-1
am=mask(d,b,pr[0],S);annuli=rings(S)*am
# Subtle recessed joint and rounded collar, not actual extra geometry.
height=-.23*annuli+.06*gaussian_filter(annuli,1.4)
dy,dx=np.gradient(height)
n[:,:,0]-=dx*1.65;n[:,:,1]+=dy*1.65
n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-6)
nt=add(d,b,img(n*.5+.5),'chitin_normal_2k_antenna_annuli',sampler)

for i,m in enumerate(d['materials']):
 p=m['pbrMetallicRoughness'];S=1024;mask1=mask(d,b,pr[i],S)
 col=np.asarray(sample(d,b,p['baseColorTexture']['index']).resize((S,S)),np.float32)/255
 rough=np.asarray(sample(d,b,p['metallicRoughnessTexture']['index']).resize((S,S)),np.float32)/255
 r=rough[:,:,1];lum=col@[.2126,.7152,.0722];head='head' in m['name']
 if head:
  # Existing pale rim and two lobes remain in the same location; vary
  # the pigment gently in a plausible amber/ochre range and soften sharp
  # paint-like transitions. Brown stays brown, never neon orange.
  pale=smooth(.32,.56,lum)
  med=noise(431, S, 8);large=noise(432,S,36)
  softened=gaussian_filter(col,sigma=(1.8,1.8,0))
  edge=np.abs(pale-gaussian_filter(pale,2.4))
  new=col*(1-np.clip(edge*1.45,0,.32)[:,:,None])+softened*np.clip(edge*1.45,0,.32)[:,:,None]
  # pale area has lower saturation with compositional reddish-brown flecks
  tint=np.stack([1-.024*pale+.033*large,1+.028*pale+.024*large,1+.075*pale+.019*large],axis=2)
  new*=tint*(1+.020*med[:,:,None])
  col=col*(1-mask1[:,:,None])+new*mask1[:,:,None]
  # Dark chitin retains restrained waxy reflections; lighter margin has
  # a slightly broader highlight. Keep all v42 micro-pore variation.
  r=np.clip(r+mask1*(-.047*(1-pale)+.016*pale+.018*large),.34,.80)
  m['extensions']['KHR_materials_clearcoat']['clearcoatFactor']=.115
 else:
  # Resample the exact same normal-map joint centres into the colour and
  # roughness atlas to avoid lines that look like painted bands.
  a=np.asarray(Image.fromarray(np.uint8(annuli*255),'L').resize((S,S),Image.Resampling.LANCZOS),np.float32)/255
  col*=1-.095*a[:,:,None]
  r=np.clip(r+.065*a,.34,.80)
  m['extensions']['KHR_materials_clearcoat']['clearcoatFactor']=.06
 p['baseColorTexture']={'index':add(d,b,img(col),'american_cuticle_pigment_'+m['name'],sampler,'JPEG')}
 rough[:,:,1]=r
 ri=add(d,b,img(rough),'american_cuticle_micro_roughness_'+m['name'],sampler)
 p['metallicRoughnessTexture']={'index':ri};m['extensions']['KHR_materials_clearcoat']['clearcoatRoughnessTexture']={'index':ri}
 m['normalTexture']['index']=nt
d['asset']['extras']['macroMaterial']='v43 restrained amber mottling and waxy dark cuticle; annular antennal segments from photographic reference. v42 microstructure retained. No mesh or rig change.'
assert bytes(b[:len(old)])==old
b=lib.compact(d,b);lib.write(sys.argv[2],d,b)
print('Generated',len(centers),'irregular antennal annuli, refined pigmentation and roughness; preserved original v42 geometry.')

"""First-person cuticle-only PBR upgrade; no AI image/geometry, no anatomy changes.

Use the original authored normal and base color atlas, add bounded deterministic
pore relief, variation in roughness and a restrained microscopic color response.
Pore sockets and tiny antenna hair-like grooves are an artistic macro approximation
of insect cuticle/sensilla (not microscopy texture copies or actual hair geometry).
Usage: python tools/chitin-macro-v42.py input.glb output.glb
"""
from pathlib import Path
import importlib.util
import sys, io, json
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
from scipy.ndimage import gaussian_filter

spec=importlib.util.spec_from_file_location("chitin",Path(__file__).with_name("chitin-detail.py"))
lib=importlib.util.module_from_spec(spec);spec.loader.exec_module(lib)
S=2048; rng=np.random.default_rng(4242)
def accessor(d,b,index):
 a=d['accessors'][index];v=d['bufferViews'][a['bufferView']]
 dt={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}[a['componentType']]
 k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
 return np.frombuffer(b,dtype=dt,count=a['count']*k,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
def uv_mask(d,b,p):
 # GLTF UV V=0 is the image's top edge. Only existing occupied islands.
 uv=accessor(d,b,p['attributes']['TEXCOORD_0'])*(S-1)
 ix=accessor(d,b,p['indices']).reshape(-1,3)
 img=Image.new('L',(S,S),0);draw=ImageDraw.Draw(img)
 for face in ix:draw.polygon([tuple(uv[i]) for i in face],fill=255)
 # Bleed detail past edges to avoid mipmap seams. No actual vertex edit.
 return np.asarray(img.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1.1)),dtype=np.float32)/255
def band_noise(sigma):
 a=gaussian_filter(rng.standard_normal((S,S),dtype=np.float32),sigma)
 return a/(a.std()+1e-6)
def deposit(field,x,y,rx,ry,depth,angle=0.,ring=True):
 r=int(max(rx,ry)*3.4+2)
 x0,x1=max(0,x-r),min(S,x+r+1);y0,y1=max(0,y-r),min(S,y+r+1)
 yy,xx=np.mgrid[y0:y1,x0:x1];xx=xx-x;yy=yy-y
 co,si=np.cos(angle),np.sin(angle)
 distance=((xx*co+yy*si)/rx)**2+((-xx*si+yy*co)/ry)**2
 g=np.exp(-distance*.5)
 field[y0:y1,x0:x1]+= depth*((-.82*g+.14*np.exp(-distance*.19)) if ring else g)
def normal_image(n):
 return Image.fromarray(np.uint8(np.clip(n*.5+.5,0,1)*255+.5),'RGB')
def add(d,b,img,name,sampler,fmt='PNG'):
 raw=io.BytesIO()
 if fmt=='JPEG':img.save(raw,format=fmt,quality=93,subsampling=0,optimize=True)
 else:img.save(raw,format='PNG',compress_level=6)
 data=raw.getvalue()
 while len(b)%4:b.append(0)
 v=len(d['bufferViews']);d['bufferViews'].append(dict(buffer=0,byteOffset=len(b),byteLength=len(data)));b.extend(data)
 i=len(d['images']);d['images'].append(dict(bufferView=v,mimeType='image/jpeg' if fmt=='JPEG' else 'image/png',name=name))
 t=len(d['textures']);d['textures'].append(dict(source=i,sampler=sampler,name=name));return t

d,b=lib.read_glb(sys.argv[1]);source_bytes=bytes(b)
primitives={p['material']:p for m in d['meshes'] for p in m['primitives']}
masks={i:uv_mask(d,b,p) for i,p in primitives.items()}
old_texture=d['textures'][d['materials'][1]['normalTexture']['index']]
sampler=old_texture.get('sampler',0)
original=lib.source_image(d,b,old_texture['source']).resize((S,S),Image.Resampling.BICUBIC)
n=np.asarray(original,dtype=np.float32)/127.5-1
n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-5)
fine=band_noise(.92);mid=band_noise(3.8);wide=band_noise(24)
height=np.zeros((S,S),np.float32);pores=np.zeros_like(height);sensilla=np.zeros_like(height)
# Pore/granule scale: irregular spacing and size on the head shield; no
# reptile-like giant scales or uniform noise. Denser microstructure at rim.
for i,m in enumerate(d['materials']):
 mask=masks[i]
 # Only select points from actual UV surfaces rather than whole atlas.
 ys,xs=np.where(mask>.93)
 is_head='head' in m['name']
 count=2300 if is_head else 650
 chosen=rng.integers(len(xs),size=count)
 for k in chosen:
  x,y=int(xs[k]),int(ys[k])
  radius=float(rng.uniform(.8,2.6) if is_head else rng.uniform(.7,1.6))
  depth=float(rng.uniform(.14,.52) if is_head else rng.uniform(.09,.30))
  deposit(pores,x,y,radius,radius*rng.uniform(.65,1.2),depth,float(rng.uniform(0,np.pi)))
 if not is_head:
  for k in rng.integers(len(xs),size=480):
   # Tiny elongated socket/filament relief follows the antenna material;
   # actual silhouette and original rig remain unchanged.
   deposit(sensilla,int(xs[k]),int(ys[k]),float(rng.uniform(1.5,4.7)),float(rng.uniform(.35,.65)),float(rng.uniform(.12,.33)),float(rng.uniform(0,np.pi)),False)
 height+=mask*(.060*fine+.15*mid+.055*wide)
height+=pores+sensilla
dy,dx=np.gradient(height)
# Tangent normal perturbation retaining original baked relief. V grows
# downward in glTF texture space; invert height derivative for tangent Y.
n[:,:,0]-=dx*2.0;n[:,:,1]+=dy*2.0
n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-6)
# Blank atlas pixels outside the padded islands have no visible effect.
# This keeps a 2K normal atlas mobile-friendly without lowering the
# resolution of the head or the feelers themselves.
coverage=np.maximum.reduce(list(masks.values()))
n[coverage<.002]=[0,0,1]
nt=add(d,b,normal_image(n),'periplaneta_cuticle_micropores_normal_2k',sampler)
for i,m in enumerate(d['materials']):
 p=m['pbrMetallicRoughness'];is_head='head' in m['name'];mask=masks[i]
 src=d['textures'][p['baseColorTexture']['index']]['source']
 color=np.asarray(lib.source_image(d,b,src).resize((S,S),Image.Resampling.BICUBIC),dtype=np.float32)/255
 lum=color@[.2126,.7152,.0722]
 # Yellowish rim is slightly rougher than the dark waxy chitin; tiny
 # sockets are rougher than the surrounding cuticle.
 rough=np.clip((.48 if is_head else .57)+.19*lum+.039*wide+.025*mid+.018*fine-.12*pores,.34,.78)
 rough=rough*mask+(1-mask)*.55
 rgb=np.zeros((S,S,3),dtype=np.uint8);rgb[:,:,0]=255;rgb[:,:,1]=np.uint8(rough*255+.5)
 ri=add(d,b,Image.fromarray(rgb,'RGB').resize((1024,1024),Image.Resampling.LANCZOS),'cuticle_roughness_'+m['name'],sampler)
 # Preserve the existing colour scheme while making it less like unbroken
 # plastic: subtle warm mottling and darker socket centres only.
 tone=1+mask*np.clip(.022*wide+.017*mid+.012*fine+.11*pores,-.095,.045)
 rgb=np.uint8(np.clip(color*tone[:,:,None]*255,0,255)+.5)
 bt=add(d,b,Image.fromarray(rgb,'RGB').resize((1024,1024),Image.Resampling.LANCZOS),'cuticle_albedo_'+m['name'],sampler,'JPEG')
 p['baseColorTexture']={'index':bt};p['metallicFactor']=0;p['roughnessFactor']=1
 p['metallicRoughnessTexture']={'index':ri}
 m['normalTexture']={'index':nt,'scale':.90 if is_head else .78}
 coat=m['extensions']['KHR_materials_clearcoat'];coat.update({'clearcoatFactor':.10 if is_head else .055,'clearcoatRoughnessFactor':.82,'clearcoatRoughnessTexture':{'index':ri}})
 print(m['name'],'median effective roughness (UV)',round(float(np.median(rough[mask>.93])),3))
d['asset'].setdefault('extras',{})['macroMaterial']='v42 cuticle sockets, micrograin, sensilla-like fine relief, roughness and restrained albedo. Original geometry, rig and texture palette retained.'
assert bytes(b[:len(source_bytes)])==source_bytes
b=lib.compact(d,b);lib.write(sys.argv[2],d,b)
print('v42 PBR texture atlas generated; all original geometry and rig data retained')

"""Convert original CC0/CC-BY source models to local, mobile-sized GLBs.
Run: blender -b -t 2 -P tools/import-realistic-furniture.py -- SOURCE_DIR OUTPUT_DIR
The original ZIP/glTF inputs remain untouched. No geometry is drawn from scratch.
"""
import bpy, sys, json, math, zipfile
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
source,out=map(Path,args[:2]);out.mkdir(parents=True,exist_ok=True)
# Archived originals can be unpacked in the source workspace when rebuilding.
for archive in (source/'originals').glob('*.zip'):
 dest=(source/'unpacked'/archive.stem).resolve()
 with zipfile.ZipFile(archive) as zip_file:
  for member in zip_file.infolist():
   p=(dest/member.filename).resolve()
   if not p.is_relative_to(dest):raise ValueError(member.filename)
   if not member.is_dir():p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(zip_file.read(member))
# Low-poly meshes stay unchanged. Denser scans keep the original baked PBR
# normals and UVs; only high-density components are simplified.
poly={'desk':6000,'chair':6000,'nightstand':6000,'oven':8500,'lamp':6500}
sweet={'bed':'bed','wardrobe':'wardrobe','fridge':'fridge','cabinet':'cabinet','upper':'upper','sink':'sink','island':'island','microwave':'microwave','dresser':'dresser-alt'}
woodNormal=Path(__file__).resolve().parents[1]/'dist/assets/render/wood-normal.webp'
woodRough=Path(__file__).resolve().parents[1]/'dist/assets/render/wood-rough.webp'
def reset():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for group in (bpy.data.meshes,bpy.data.materials,bpy.data.images,bpy.data.armatures,bpy.data.actions):
  for block in list(group):
   if block.users==0:group.remove(block)
def texture_node(mat,path,colorspace='Non-Color'):
 n=mat.node_tree.nodes.new('ShaderNodeTexImage')
 n.image=bpy.data.images.load(str(path),check_existing=True);n.image.colorspace_settings.name=colorspace;return n
def nodes_pbr(mat,material_name):
 mat.use_nodes=True;bs=next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
 if not bs:return
 name=mat.name.lower()
 metal=any(x in name for x in ('chrome','aluminum','metal','steel','plata'))
 bs.inputs['Metallic'].default_value=.80 if metal else 0
 bs.inputs['Roughness'].default_value=.32 if metal else .55 if material_name in ('fridge','microwave') else .78
 if 'glass' in name or 'cristal' in name:
  # Appliance glass opaque in runtime: no overlapping rear surfaces or
  # transparency sorting artifacts at a cockroach-scale distance.
  for edge in list(bs.inputs['Alpha'].links):mat.node_tree.links.remove(edge)
  bs.inputs['Alpha'].default_value=1;bs.inputs['Roughness'].default_value=.20
 if 'sobrecolchon' in name:
  normal=source/'originals/rough_linen/nor_gl.jpg'; rough=source/'originals/rough_linen/Rough.jpg'
  bs.inputs['Roughness'].default_value=.95
  diffuse=source/'originals/rough_linen/Diffuse.jpg'
  if diffuse.exists():
   base=texture_node(mat,diffuse,'sRGB');mat.node_tree.links.new(base.outputs['Color'],bs.inputs['Base Color'])
 elif ('fusta' in name or 'madera' in name):
  normal=woodNormal;rough=woodRough
 else:return
 if normal.exists():
  tex=texture_node(mat,normal);nn=mat.node_tree.nodes.new('ShaderNodeNormalMap');nn.inputs['Strength'].default_value=.36
  mat.node_tree.links.new(tex.outputs['Color'],nn.inputs['Color']);mat.node_tree.links.new(nn.outputs['Normal'],bs.inputs['Normal'])
 if rough.exists():
  tex=texture_node(mat,rough);mat.node_tree.links.new(tex.outputs['Color'],bs.inputs['Roughness'])
def tri_count(mesh):
 mesh.calc_loop_triangles();return len(mesh.loop_triangles)
def bounds(objects):
 coords=[o.matrix_world@v.co for o in objects for v in o.data.vertices]
 return [[round(min(v[i] for v in coords),6),round(max(v[i] for v in coords),6)] for i in range(3)]
results={}
for name,slug in {**{k:k for k in poly},**sweet}.items():
 reset()
 if name in poly:
  path=next((source/'originals'/name).glob('*.gltf'))
  bpy.ops.import_scene.gltf(filepath=str(path))
 else:
  path=next((source/'unpacked'/slug).glob('*.obj'))
  # Sweet Home OBJ is Y-up/Z-forward; convert to Blender's Z-up.
  bpy.ops.wm.obj_import(filepath=str(path),forward_axis='NEGATIVE_Z',up_axis='Y')
 objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
 # Cut off the source cabinet's rear backsplash so its counter top is
 # exactly the top of the runtime collision slab. Keep handles and doors.
 if name in ('cabinet','sink'):
  for o in list(objects):
   if 'suround' in ' '.join(m.name for m in o.data.materials if m).lower():
    bpy.data.objects.remove(o,do_unlink=True)
  objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
 if not objects:raise ValueError(name)
 bpy.context.view_layer.update()
 before=sum(tri_count(o.data) for o in objects)
 initial=bounds(objects)
 for o in objects:
  if name not in poly:
   for m in o.data.materials:
    if m:nodes_pbr(m,name)
  n=tri_count(o.data)
  target=poly.get(name,10000)
  if n>target and before>target:
   bpy.context.view_layer.objects.active=o
   mod=o.modifiers.new('Mobile topology reduction','DECIMATE')
   mod.ratio=max(.25,target/before)
   bpy.ops.object.modifier_apply(modifier=mod.name)
 # Limit baked textures; 1024 for table/fabric/metal and 512 on smaller assets.
 # Keep normal and packed ORM maps, do not replace them with solid colors.
 cap=1024 if name in ('desk','bed','oven','wardrobe') else 512
 for image in bpy.data.images:
  if image.users<=0 or not image.has_data:continue
  w,h=image.size
  if max(w,h)>cap:
   ratio=cap/max(w,h);image.scale(max(1,round(w*ratio)),max(1,round(h*ratio)))
   image.pack()
 # Don't keep original animation/armature channels in static furniture.
 for o in bpy.context.scene.objects:
  if o.animation_data:o.animation_data_clear()
 bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_animations=False,export_yup=True,export_image_format='AUTO',export_jpeg_quality=90)
 count=sum(tri_count(o.data) for o in objects)
 results[name]={'source_triangles':before,'runtime_triangles':count,'bytes':(out/(name+'.glb')).stat().st_size,'blender_bounds':bounds(objects),'source_bounds':initial}
 print('METRIC',name,results[name],flush=True)
(out/'metrics.json').write_text(json.dumps(results,indent=2))

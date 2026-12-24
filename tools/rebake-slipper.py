import bpy,sys,math
from pathlib import Path
from mathutils import Vector,Matrix
args=sys.argv[sys.argv.index('--')+1:]
out=Path(args[0]); root=out.parent
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=4
scene.render.bake.margin=12;scene.render.bake.use_clear=True
source=bpy.data.objects.get('Cube.001');assert source and source.type=='MESH'
strap=next(o for o in source.children if o.type=='MESH')
pts=[source.matrix_world@v.co for v in source.data.vertices]
lo=Vector(tuple(min(v[i] for v in pts) for i in range(3)));hi=Vector(tuple(max(v[i] for v in pts) for i in range(3)))
center=Vector(((hi.x+lo.x)/2,(hi.y+lo.y)/2,lo.z));scale=.28/(hi.y-lo.y)
targets=[]
for src,name in [(source,'Sole'),(strap,'Strap')]:
 obj=src.copy();obj.data=src.data.copy();obj.name='Game '+name;scene.collection.objects.link(obj);world=src.matrix_world.copy();obj.parent=None;obj.matrix_world=world
 # Preserve the source mesh exactly, and use the same base-resolution topology as GLB.
 obj.modifiers.clear()
 for i,mat in enumerate(list(obj.data.materials)): obj.data.materials[i]=mat.copy()
 targets.append((obj,name,world))
for o in scene.objects:
 if o.type=='MESH' and all(o!=x[0] for x in targets):o.hide_render=True
def select(obj):
 bpy.ops.object.select_all(action='DESELECT');obj.hide_set(False);obj.select_set(True);bpy.context.view_layer.objects.active=obj
def image(name,noncolor):
 im=bpy.data.images.new(name,width=1024 if 'Sole' in name else 512,height=1024 if 'Sole' in name else 512,alpha=False)
 im.colorspace_settings.name='Non-Color' if noncolor else 'sRGB';return im
def bake(obj,name,kind):
 im=image(name,kind=='NORMAL');nodes=[]
 for mat in obj.data.materials:
  nt=mat.node_tree;n=nt.nodes.new('ShaderNodeTexImage');n.image=im;n.select=True;nt.nodes.active=n;nodes.append(n)
 bpy.ops.object.bake(type=kind,margin=12)
 im.filepath_raw=str(root/('ga-zua-v73-'+name.replace(' ','-')+'.png'));im.file_format='PNG';im.save();im.pack();print('BAKED',name,list(im.size),flush=True)
 for mat,n in zip(obj.data.materials,nodes):mat.node_tree.nodes.remove(n)
 return im
for obj,name,world in targets:
 select(obj)
 uv=obj.data.uv_layers.new(name='UniqueGameUV');obj.data.uv_layers.active=uv;uv.active_render=True
 bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.035);bpy.ops.object.mode_set(mode='OBJECT')
 # Temporarily route exact authored base-color network to emission. No shading
 # or material ID overlap is baked into the albedo.
 saved=[]
 for mat in obj.data.materials:
  nt=mat.node_tree;bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED');outnode=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL')
  em=nt.nodes.new('ShaderNodeEmission');base=bs.inputs['Base Color'];em.inputs['Color'].default_value=base.default_value
  if base.is_linked:nt.links.new(base.links[0].from_socket,em.inputs['Color'])
  nt.links.new(em.outputs['Emission'],outnode.inputs['Surface']);saved.append((nt,bs,outnode,em,bs.inputs['Roughness'].default_value))
 color=bake(obj,name+' albedo','EMIT')
 for nt,bs,outnode,em,_ in saved:nt.nodes.remove(em);nt.links.new(bs.outputs['BSDF'],outnode.inputs['Surface'])
 norm=bake(obj,name+' normal','NORMAL')
 # Use the baked author colors/details, and original roughness values for
 # individual face regions. Preserve slots to avoid glTF's old atlas bug.
 for mat,(_,_,_,_,rough) in zip(obj.data.materials,saved):
  nt=mat.node_tree;nt.nodes.clear();bs=nt.nodes.new('ShaderNodeBsdfPrincipled');o=nt.nodes.new('ShaderNodeOutputMaterial');nt.links.new(bs.outputs['BSDF'],o.inputs['Surface'])
  bs.inputs['Metallic'].default_value=0;bs.inputs['Roughness'].default_value=rough
  t=nt.nodes.new('ShaderNodeTexImage');t.image=color;nt.links.new(t.outputs['Color'],bs.inputs['Base Color'])
  n=nt.nodes.new('ShaderNodeTexImage');n.image=norm;nm=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(n.outputs['Color'],nm.inputs['Color']);nt.links.new(nm.outputs['Normal'],bs.inputs['Normal'])
 # Bake at source coordinates, then align the actual geometry to gameplay.
 for uvname in [u.name for u in obj.data.uv_layers if u.name!='UniqueGameUV']:
  obj.data.uv_layers.remove(obj.data.uv_layers[uvname])
 obj.data.transform(Matrix.Translation(Vector((0,0,-.005)))@Matrix.Scale(scale,4)@Matrix.Translation(-center)@world);obj.matrix_world=Matrix.Identity(4)
bpy.ops.object.select_all(action='DESELECT')
for obj,_,_ in targets:obj.select_set(True)
bpy.context.view_layer.objects.active=targets[0][0]
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_apply=True,export_draco_mesh_compression_enable=False,export_animations=False)
print('EXPORTED',out.stat().st_size,flush=True)

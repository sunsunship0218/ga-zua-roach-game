import bpy, os, math, bmesh
from mathutils import Matrix, Vector
from pathlib import Path
src=Path(bpy.data.filepath).parent
out=Path(__file__).resolve().parents[1]/'dist'/'assets'
scene=bpy.context.scene
rig=bpy.data.objects['armature_smokey_brown']; wr=bpy.data.objects['armature_wings']; body=bpy.data.objects['smokey_brown']; wing=bpy.data.objects['wings']
keep={rig,wr,body,wing}
for obj in list(bpy.data.objects):
 if obj not in keep: bpy.data.objects.remove(obj,do_unlink=True)
for obj in [rig,wr,body,wing]:
 obj.hide_set(False);obj.hide_viewport=False;obj.hide_render=False
 if obj.animation_data:obj.animation_data_clear()
for obj in (body,wing):
 for m in list(obj.modifiers):
  if m.type!='ARMATURE':obj.modifiers.remove(m)
 # Imported authored UV layout stays intact.
 for p in obj.data.polygons:p.use_smooth=True
for obj in (rig,wr):
 for p in obj.pose.bones:p.matrix_basis=Matrix.Identity(4)
for k in wing.data.shape_keys.key_blocks:k.value=0
if wing.data.shape_keys.animation_data:wing.data.shape_keys.animation_data_clear()
bpy.context.view_layer.update()
# Old Cycles nodes aren't exportable; reattach the author's original color and bump maps
# to a standard, game-compatible PBR material without losing its UV detail.
diff=bpy.data.images.load(str(src/'smokey_br_diff.png'),check_existing=True)
bump=bpy.data.images.load(str(src/'smokey_br_bump.png'),check_existing=True);bump.colorspace_settings.name='Non-Color'
# Convert the source height map into a tangent-space normal image to preserve surface relief in glTF.
import numpy as np
w,h=bump.size[:]; buf=np.empty(w*h*4,dtype=np.float32);bump.pixels.foreach_get(buf);height=buf.reshape(h,w,4)[:,:,:3].mean(axis=2)
dy,dx=np.gradient(height); norm=np.dstack((-dx*3.0,-dy*3.0,np.ones_like(height))); norm/=np.linalg.norm(norm,axis=2,keepdims=True)
rgba=np.empty((h,w,4),dtype=np.float32);rgba[:,:,:3]=norm*.5+.5;rgba[:,:,3]=1
normal=bpy.data.images.new('smokey_br_normal',width=w,height=h,alpha=True);normal.colorspace_settings.name='Non-Color';normal.pixels.foreach_set(rgba.ravel());normal.filepath_raw=str(src/'game_normal.png');normal.file_format='PNG';normal.save();normal.pack()
for name in ('smokey_br','smokey_br_head.000','smokey_br_spikes.001','wings'):
 m=bpy.data.materials[name];m.use_nodes=True;nt=m.node_tree;nt.nodes.clear()
 output=nt.nodes.new('ShaderNodeOutputMaterial');pbr=nt.nodes.new('ShaderNodeBsdfPrincipled');nt.links.new(pbr.outputs['BSDF'],output.inputs['Surface'])
 pbr.inputs['Metallic'].default_value=.025;pbr.inputs['Roughness'].default_value=.36 if name=='wings' else .43
 im=nt.nodes.new('ShaderNodeTexImage');im.image=diff;nt.links.new(im.outputs['Color'],pbr.inputs['Base Color'])
 imn=nt.nodes.new('ShaderNodeTexImage');imn.image=normal;n=nt.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.57;nt.links.new(imn.outputs['Color'],n.inputs['Color']);nt.links.new(n.outputs['Normal'],pbr.inputs['Normal'])
 m.diffuse_color=(.22,.082,.032,1)
# remove unused hair slots? keep all existing materials to maintain indices; none are assigned to hair.
# Bake source armature constraints via exporter sampling. Tracks isolate gameplay states.
def track(obj,action_name,name,start,end):
 ac=bpy.data.actions[action_name];ad=obj.animation_data_create();ad.action=None
 t=ad.nla_tracks.new();t.name=name
 s=t.strips.new(name,1,ac);s.action_frame_start=start;s.action_frame_end=end;s.frame_start=1;s.frame_end=1+end-start;s.blend_type='REPLACE';s.extrapolation='NOTHING';s.influence=1
 return t
walk=track(rig,'walk_cycles','Walk',1,21)
opening=track(wr,'smokey_brown_wings_open','WingOpen',1,6)
flapping=track(wr,'smokey_brown_wings_cycle','WingFlap',6,14)
for t in [walk,opening,flapping]:t.mute=True
scene.frame_set(1)
bpy.context.view_layer.update()
# Keep authored mesh and armature modifications; only include selected objects.
def select(objs):
 bpy.ops.object.select_all(action='DESELECT')
 for ob in objs:ob.select_set(True)
 bpy.context.view_layer.objects.active=rig
select([rig,wr,body,wing])
bpy.ops.export_scene.gltf(filepath=str(out/'smokey-roach.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=False,export_animations=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_frame_range=False,export_optimize_animation_size=True,export_def_bones=True,export_morph=True,export_morph_animation=False)
# For the camera use the real source head and antenna geometry only, not a model floating in view.
# Source front is negative Y. Preserve skinning and original UV data via BMesh.
for t in [walk,opening,flapping]:t.mute=True
body.animation_data_clear();rig.animation_data_clear();wr.animation_data_clear()
for o in [rig,wr]:
 for p in o.pose.bones:p.matrix_basis=Matrix.Identity(4)
scene.frame_set(1);bpy.context.view_layer.update()
bm=bmesh.new();bm.from_mesh(body.data)
deform=bm.verts.layers.deform.active
antenna_indices={g.index for g in body.vertex_groups if g.name.startswith('antenna_')}
# Head material or antenna groups only. Select entire faces, then discard the unused body vertices.
remove=[]
for f in bm.faces:
 if f.material_index==1 or (deform and any(any(i in antenna_indices and w>.04 for i,w in v[deform].items()) for v in f.verts)):continue
 remove.append(f)
bmesh.ops.delete(bm,geom=remove,context='FACES')
loose=[v for v in bm.verts if not v.link_faces]
if loose:bmesh.ops.delete(bm,geom=loose,context='VERTS')
bm.to_mesh(body.data);bm.free();body.data.update()
print('HEAD',len(body.data.vertices),len(body.data.polygons))
if len(body.data.polygons)<30:raise RuntimeError('Head extraction failed')
select([rig,body])
bpy.ops.export_scene.gltf(filepath=str(out/'smokey-head.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_apply=False,export_def_bones=True)
print('EXPORTED')

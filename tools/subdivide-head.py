"""Run with the original CC0 Blender file. Only the camera-facing geometry is exported.
blender -b --disable-autoexec smokey_br.blend --python subdivide-head.py -- output.glb
"""
import bpy,bmesh,sys
from pathlib import Path
from mathutils import Matrix
src=Path(bpy.data.filepath).parent;out=Path(sys.argv[sys.argv.index('--')+1])
scene=bpy.context.scene
rig=bpy.data.objects['armature_smokey_brown'];body=bpy.data.objects['smokey_brown']
for obj in list(bpy.data.objects):
 if obj not in {rig,body}:bpy.data.objects.remove(obj,do_unlink=True)
for obj in (rig,body):
 obj.hide_set(False);obj.hide_viewport=False;obj.hide_render=False
 if obj.animation_data:obj.animation_data_clear()
for mod in list(body.modifiers):
 if mod.type!='ARMATURE':body.modifiers.remove(mod)
for bone in rig.pose.bones:bone.matrix_basis=Matrix.Identity(4)
scene.frame_set(1);bpy.context.view_layer.update()
# Same source UVs, original skin weights, same two material regions as v31/v32.
bm=bmesh.new();bm.from_mesh(body.data);deform=bm.verts.layers.deform.active
antenna_indices={g.index for g in body.vertex_groups if g.name.startswith('antenna_')}
remove=[f for f in bm.faces if not (f.material_index==1 or (deform and any(any(i in antenna_indices and w>.04 for i,w in v[deform].items()) for v in f.verts)))]
bmesh.ops.delete(bm,geom=remove,context='FACES')
loose=[v for v in bm.verts if not v.link_faces]
if loose:bmesh.ops.delete(bm,geom=loose,context='VERTS')
bm.to_mesh(body.data);bm.free();body.data.update();print('before',len(body.data.vertices),len(body.data.polygons))
bpy.ops.object.select_all(action='DESELECT');body.select_set(True);bpy.context.view_layer.objects.active=body
sub=body.modifiers.new('First person Catmull-Clark','SUBSURF');sub.subdivision_type='CATMULL_CLARK';sub.levels=2;sub.render_levels=2
sub.uv_smooth='PRESERVE_BOUNDARIES'
# Evaluate the subdivided *rest* mesh before the existing Armature modifier so
# Blender interpolates deform groups and preserves the original bone matrices.
bpy.ops.object.modifier_move_up(modifier=sub.name);bpy.ops.object.modifier_apply(modifier=sub.name)
for p in body.data.polygons:p.use_smooth=True
body.data.update();body.data.calc_loop_triangles()
print('after',len(body.data.vertices),len(body.data.polygons),'triangles',len(body.data.loop_triangles))
assert len(body.data.loop_triangles)>9000
assert any(m.type=='ARMATURE' for m in body.modifiers)
# Use temporary simple materials carrying the same source texture image.
# The package step transfers the *exact* v32 material/texture resources.
diff=bpy.data.images.load(str(src/'smokey_br_diff.png'),check_existing=True)
for name in ('smokey_br','smokey_br_head.000'):
 m=bpy.data.materials[name];m.use_nodes=True;nt=m.node_tree;nt.nodes.clear()
 p=nt.nodes.new('ShaderNodeBsdfPrincipled');outnode=nt.nodes.new('ShaderNodeOutputMaterial');nt.links.new(p.outputs['BSDF'],outnode.inputs['Surface']);im=nt.nodes.new('ShaderNodeTexImage');im.image=diff;nt.links.new(im.outputs['Color'],p.inputs['Base Color'])
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);body.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_apply=False,export_def_bones=True)
print('done')

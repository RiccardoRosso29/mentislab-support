"""foto in studio: beauty.py file.blend out.png vista samples colore"""
import bpy,sys,math,os
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); sc=bpy.context.scene; out=sys.argv[2]; view=sys.argv[3]; spp=int(sys.argv[4]); T=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','src','assets','tex')
def tm(name,tx,rep,tint=None,rough=1,bump=.0015,sheen=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
    co=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/rep,)*3; l.new(co.outputs['Object'],mp.inputs[0])
    def im(f,cs):
        t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{T}/{tx}/{f}.jpg',check_existing=True); t.image.colorspace_settings.name=cs; t.projection='BOX'; t.projection_blend=.25; l.new(mp.outputs[0],t.inputs[0]); return t
    c=im('col','sRGB'); 
    if tint:
        h=n.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=0; l.new(c.outputs[0],h.inputs['Color'])
        mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; l.new(h.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(*tint,1); l.new(mx.outputs[2],b.inputs['Base Color'])
    else: l.new(c.outputs[0],b.inputs['Base Color'])
    bp=n.new('ShaderNodeBump'); bp.inputs['Distance'].default_value=bump; bp.inputs['Strength'].default_value=1; l.new(c.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    b.inputs['Roughness'].default_value=rough
    if sheen: b.inputs['Sheen Weight'].default_value=sheen; b.inputs['Sheen Roughness'].default_value=.5
    return m
fab=tm('fab','rough_linen',.27,(.42,.40,.355),.95,.0015,.25); wood=tm('wood',sys.argv[5] if len(sys.argv)>5 else 'oak_veneer_01',.6,None,.45,.0002)
for o in sc.objects:
    if o.type=='MESH' and not o.data.materials: o.data.materials.append(wood if o.get('part')=='detail' else fab)
fl=bpy.data.materials.new('fl'); fl.use_nodes=True; fl.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.62,.6,.57,1); fl.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.6
import numpy as np
prof=[(-8,0),(2,0)]+[(2+.8*math.sin(a),.8-.8*math.cos(a)) for a in np.linspace(0,math.pi/2,16)]+[(2.8,6)]
V=[(x,y,z) for x in(-12,12) for y,z in prof]; k=len(prof); me=bpy.data.meshes.new('cy'); me.from_pydata(V,[],[(i,k+i,k+i+1,i+1) for i in range(k-1)]); me.shade_smooth(); me.materials.append(fl); sc.collection.objects.link(bpy.data.objects.new('cy',me))
def lamp(loc,to,e,sx,sy,col=(1,1,1)):
    L=bpy.data.lights.new('l','AREA'); L.shape='RECTANGLE'; L.energy=e; L.size=sx; L.size_y=sy; L.color=col; o=bpy.data.objects.new('l',L); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
lamp((-3.4,-1.6,2.3),(0,0,.4),170,1.4,1.8,(1,.95,.88)); lamp((3,-3,2),(0,0,.4),45,2.5,2,(.88,.94,1)); lamp((0,.6,3.2),(0,0,.4),35,3,1)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.95,.97,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.28
VW={'hero':((-2.7,-3.9,1.45),(0,0,.40),52),'front':((0,-5.2,.95),(0,0,.42),55),'close':((-1.75,-1.45,.98),(-.82,-.12,.48),50),'rear':((2.6,3.2,1.5),(0,0,.38),45),'leg':((-1.95,-1.3,.42),(-1.2,-.36,.26),50)}
if view=='rear': sc.collection.objects.unlink(sc.objects['cy']); 
loc,to,lens=VW[view]; c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('cam',c); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); sc.camera=o
sc.render.engine='CYCLES'; sc.cycles.samples=spp; sc.cycles.use_denoising=True; sc.render.resolution_x=int(sys.argv[6]) if len(sys.argv)>6 else 1300; sc.render.resolution_y=int(sc.render.resolution_x*.62); sc.render.filepath=out; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.35
bpy.ops.render.render(write_still=True)

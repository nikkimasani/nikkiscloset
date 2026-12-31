import bpy, sys, math, json, random
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
name, W, SM = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); H=int(W*1.78); random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def mat(n,c,r=.5,m=0,em=0,wood=False,bump=0,scale=(1,1,1),trans=0):
    M=bpy.data.materials.new(n); M.use_nodes=True; N=M.node_tree.nodes; L=M.node_tree.links; b=N['Principled BSDF']
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m
    if em: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=em
    if trans: b.inputs['Transmission Weight'].default_value=trans
    if wood or bump:
        t=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; no=N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=3; no.inputs['Detail'].default_value=9; no.inputs['Distortion'].default_value=1.2
        L.new(t.outputs['Object'],mp.inputs[0]); L.new(mp.outputs[0],no.inputs['Vector'])
        if wood:
            cr=N.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=.3; e[1].position=.72; e[0].color=(*[x*.38 for x in c],1); e[1].color=(*[min(1,x*1.5) for x in c],1); L.new(no.outputs['Fac'],cr.inputs[0]); L.new(cr.outputs[0],b.inputs['Base Color'])
        bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=bump or .12; L.new(no.outputs['Fac'],bu.inputs['Height']); L.new(bu.outputs[0],b.inputs['Normal'])
    return M
walnut=mat('walnut',(.20,.095,.045),.38,wood=True,scale=(9,9,.7)); walnuth=mat('walnuth',(.22,.105,.05),.33,wood=True,scale=(.7,9,9)); floor=mat('floor',(.20,.10,.05),.28,wood=True,scale=(8,.6,8))
brass=mat('brass',(.83,.56,.24),.22,1); copper=mat('copper',(.86,.38,.2),.2,1); gold=mat('gold',(1,.62,.16),.34,.9)
for k,v in (('Emission Color',(1,.42,.05,1)),('Emission Strength',.55)): gold.node_tree.nodes['Principled BSDF'].inputs[k].default_value=v
steel=mat('steel',(.42,.39,.36),.28,1,bump=.04,scale=(1,1,30)); black=mat('black',(.018,.015,.013),.3); marble=mat('marble',(.055,.045,.04),.12,wood=True,scale=(1.2,1.2,1.2)); plaster=mat('pl',(.16,.10,.065),.85,bump=.06,scale=(6,6,6)); paper=mat('paper',(.55,.42,.27),.8); green=mat('green',(.02,.10,.065),.35); leather=mat('leather',(.14,.045,.025),.42,bump=.2,scale=(22,22,22)); glow=mat('glow',(1,.52,.18),em=16); fire=mat('fire',(1,.25,.05),em=9); spot=mat('spot',(1,.75,.45),em=30); glass=mat('glass',(.95,.85,.7),.08,trans=.9); frost=mat('frost',(.5,.38,.25),.35); wool=mat('wool',(.30,.18,.11),.95,bump=.6,scale=(40,40,40)); plant=mat('plant',(.05,.12,.04),.5)
def box(x,y,z,sx,sy,sz,m,bev=.008):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=min(bev,min(sx,sy,sz)*.3); b.segments=2
    return o
def cyl(x,y,z,r,h,m,rot=(0,0,0),v=48,bev=.006):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=(x,y,z),rotation=rot,vertices=v); o=bpy.context.object; o.data.materials.append(m); 
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=min(bev,h*.3,r*.3); b.segments=2; b.limit_method='ANGLE'
    bpy.ops.object.shade_auto_smooth(); return o
def sph(x,y,z,r,m,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=(x,y,z),segments=40,ring_count=20); o=bpy.context.object; o.scale=s; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def tor(x,y,z,R,r,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,location=(x,y,z),rotation=rot,major_segments=96,minor_segments=20); o=bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def light(x,y,z,e,sx=.3,sy=.3,rot=(0,0,0),c=(1,.62,.32)):
    d=bpy.data.lights.new('l','AREA'); d.energy=e; d.shape='RECTANGLE'; d.size=sx; d.size_y=sy; d.color=c; o=bpy.data.objects.new('l',d); o.location=(x,y,z); o.rotation_euler=rot; sc.collection.objects.link(o)
def frame(x,y,z,w,h,t,m,d=.05):  # moulding on a wall facing -y
    for a in (box(x,y,z+h/2,w+t,d,t,m),box(x,y,z-h/2,w+t,d,t,m),box(x-w/2,y,z,t,d,h,m),box(x+w/2,y,z,t,d,h,m)): pass
RY=5.0; HW=1.62; RH=3.75
def shell(back=walnut):
    for k in range(18): box(-1.7+k*.2,2.6,-.02,.197,6,.04,floor,.003)
    box(0,RY+.05,RH/2,4,.1,RH,back,0); box(-HW-.05,2.6,RH/2,.1,6,RH,walnut,0); box(HW+.05,2.6,RH/2,.1,6,RH,walnut,0); box(0,2.6,RH+.05,4,6,.1,plaster,0)
    for s in (-1,1):
        box(s*(HW-.06),2.6,RH-.09,.14,6,.16,walnuth); box(s*(HW-.02),2.6,.09,.05,6,.18,walnuth)
        for yy in (1.2,2.4,3.6,4.55):
            for (z0,h) in ((1.0,1.3),(2.55,1.5)):
                w=.9 if yy<4 else .6
                for dz in (-h/2,h/2): box(s*(HW-.01),yy,z0+dz,.04,w,.05,walnuth)
                for dy in (-w/2,w/2): box(s*(HW-.01),yy+dy,z0,.04,.05,h,walnut)
    box(0,RY-.06,RH-.09,4,.14,.16,walnuth); box(0,RY-.17,RH-.2,3.0,.03,.02,glow,0)
    for x in (-.95,0,.95):
        for y in (2.2,4.1): cyl(x,y,RH-.005,.05,.02,spot,bev=0); tor(x,y,RH-.012,.06,.012,brass); light(x,y,RH-.04,15,.1,.1)
pts={}
if name=='kitchen':
    shell(); 
    for k in range(11):
        for j in range(12): box(-1.5+k*.3+(.15 if j%2 else 0),RY-.012,1.02+j*.1,.292,.02,.093,mat(f't{k}{j}',(.045+random.random()*.03,.085+random.random()*.03,.065),.12),.004)
    box(0,RY-.33,.46,3.24,.62,.86,walnut); box(0,RY-.35,.93,3.26,.7,.05,marble); box(0,RY-.3,.05,3.2,.5,.1,black)
    for x in (-1.32,-.86,.86,1.32):
        frame(x,RY-.65,.55,.34,.52,.045,walnut,.03); cyl(x+(.12 if x<0 else -.12),RY-.69,.72,.009,.14,brass)
        box(x,RY-.65,.86,.42,.03,.09,walnuth)
    box(0,RY-.38,.47,1.06,.74,.92,black,.02); box(0,RY-.38,.955,1.1,.76,.05,steel,.012)
    box(0,RY-.765,.42,.86,.03,.42,black); box(0,RY-.785,.43,.62,.01,.26,fire,.01); cyl(0,RY-.83,.69,.014,.86,brass,(0,math.pi/2,0))
    for k in range(6): cyl(-.4+k*.16,RY-.79,.83,.032,.05,brass,(math.pi/2,0,0))
    for x in (-.27,.27): tor(x,RY-.42,.985,.13,.012,black); tor(x,RY-.42,.985,.08,.02,fire)
    cyl(-.27,RY-.42,1.11,.17,.22,copper); cyl(-.27,RY-.42,1.225,.175,.014,copper); sph(-.27,RY-.42,1.25,.024,brass); tor(-.27,RY-.42,1.16,.19,.012,brass)
    cyl(.27,RY-.42,1.03,.16,.06,black); cyl(.27,RY-.72,1.05,.014,.32,brass,(math.pi/2-.12,0,0))
    # hood
    bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=.88,radius2=.42,depth=.55,location=(0,RY-.36,2.5),rotation=(0,0,math.pi/4)); o=bpy.context.object; o.scale=(1,.55,1); o.data.materials.append(copper)
    box(0,RY-.36,2.2,1.28,.72,.1,brass); box(0,RY-.3,3.2,.6,.36,.95,copper); box(0,RY-.36,2.145,1.0,.4,.01,glow,0); light(0,RY-.4,2.12,16,1,.4)
    for s in (-1,1):
        for z in (1.62,2.1,2.58):
            box(s*1.17,RY-.14,z,.8,.26,.04,walnuth); box(s*1.17,RY-.05,z-.03,.74,.02,.015,glow,0)
            for k in range(4):
                x=s*1.17-.28+k*.185; h=.13+random.random()*.12
                cyl(x,RY-.15,z+.02+h/2,.062,h,random.choice([paper,copper,green,leather,frost,black])); cyl(x,RY-.15,z+.03+h,.052,.025,brass)
    cyl(0,RY-.1,1.92,.012,1.2,brass,(0,math.pi/2,0))
    for k,(x,r) in enumerate(((-.45,.09),(-.2,.075),(.2,.11),(.47,.085))): cyl(x,RY-.11,1.62,r,.05,copper,(math.pi/2,0,0)); box(x,RY-.1,1.62+r+.1,.022,.014,.2,brass)
    # island in front
    box(0,2.35,.47,2.3,.8,.88,walnut,.02); box(0,2.35,.94,2.5,.98,.07,marble,.015)
    for x in (-.75,0,.75): frame(x,1.94,.5,.6,.6,.05,walnut,.04)
    sph(-.85,2.4,1.03,.17,brass,(1,1,.4)); [sph(-.85+math.cos(a)*.08,2.4+math.sin(a)*.08,1.1,.055,mat('or'+str(a),(.75,.22,.03),.45)) for a in (0,1.3,2.5,3.8,5.1)]
    box(.8,2.45,1.02,.5,.34,.05,walnuth,.02); cyl(.72,2.45,1.09,.07,.09,frost); 
    for x in (-.55,.55): cyl(x,2.5,3.2,.006,1.1,brass); cyl(x,2.5,2.62,.15,.16,brass); sph(x,2.5,2.55,.07,spot); light(x,2.5,2.45,18,.1,.1)
    pts['stove']=[(-.45,RY-.8,1.3),(.45,RY-.8,.95)]
if name=='study':
    shell()
    for r in range(4):
        for c in range(3):
            x=(c-1)*.88; z=3.18-r*.56
            box(x,RY-.03,z,.76,.05,.47,brass,.012); box(x,RY-.06,z,.70,.02,.41,paper,.004); pts[f'{r*3+c}']=[(x-.35,RY-.07,z+.205),(x+.35,RY-.07,z-.205)]
    for s in (-1,1): 
        cyl(s*1.42,RY-.12,2.3,.02,.3,brass); sph(s*1.42,RY-.16,2.5,.07,spot); cyl(s*1.42,RY-.16,2.5,.1,.2,glass); light(s*1.35,RY-.3,2.5,5,.15,.15,(math.pi/2,0,s*.6))
    box(0,3.6,.80,2.3,1.0,.07,walnuth,.02); box(0,3.6,.845,1.5,.7,.01,green,.003)
    for s in (-1,1): box(s*.86,3.6,.39,.5,.9,.76,walnut,.015); [box(s*.86,3.14,.62-k*.24,.42,.03,.2,walnuth) for k in range(3)]; [cyl(s*.86,3.11,.62-k*.24,.016,.03,brass,(math.pi/2,0,0)) for k in range(3)]
    cyl(-.78,3.55,.86,.1,.03,brass); cyl(-.78,3.55,1.03,.012,.34,brass); o=cyl(-.78,3.52,1.23,.085,.34,mat('gl',(.02,.22,.1),.12,em=.5),(0,math.pi/2,0)); box(-.78,3.52,1.165,.28,.08,.01,glow,0); light(-.78,3.5,1.14,9,.28,.1)
    for k in range(4): box(.72+random.random()*.03,3.7,.87+k*.05,.34,.25,.045,random.choice([leather,green,walnuth,black]),.006)
    box(.02,3.42,.857,.42,.3,.008,paper,.002); box(.16,3.4,.866,.2,.012,.012,brass)
    box(0,2.7,.005,2.6,3.0,.02,wool,.01)
if name=='studio':
    shell()
    for r in range(5):
        z=3.1-r*.42
        box(0,RY-.02,z,2.96,.05,.36,walnuth,.02); box(0,RY-.045,z-.175,2.9,.02,.012,brass,0)
        for c in range(7):
            x=(c-3)*.40; cyl(x,RY-.07,z-.015,.082,.05,brass,(math.pi/2,0,0)); sph(x,RY-.13,z-.015,.068,frost); pts[f'{r}-{c}']=[(x-.068,RY-.17,z+.053),(x+.068,RY-.17,z-.083)]
        light(0,RY-.5,z+.1,2.5,2.4,.05,(math.pi/2,0,0))
    box(0,RY-.25,.42,2.7,.4,.06,walnuth); box(0,RY-.25,.12,2.7,.4,.06,walnuth); [box(s*1.33,RY-.25,.3,.06,.42,.6,walnut) for s in (-1,1)]
    for k in range(5):
        x=-1.05+k*.42; r=.1-.008*k
        for s in (-1,1): cyl(x+s*.1,RY-.28,.45+r,r,.09,black,(0,math.pi/2,0)); 
        cyl(x,RY-.28,.45+r,.018,.24,brass,(0,math.pi/2,0))
    for k in range(4): cyl(-.9+k*.6,RY-.28,.24,.085,.3,[green,leather,wool,black][k],(0,math.pi/2,0))
    box(0,3.0,.012,1.05,2.3,.025,green,.01); cyl(.95,3.2,.13,.12,.2,black); sph(.95,3.2,.15,.13,black); tor(.95,3.2,.33,.075,.018,brass,(math.pi/2,0,0))
    sph(-1.05,3.5,.32,.32,leather); cyl(1.32,3.6,.22,.17,.44,copper)
    for k in range(26):
        a=k*2.4; l=.5+random.random()*.6; o=sph(1.32+math.cos(a)*.15*l,3.6+math.sin(a)*.13,.55+l*.42,.13,plant,(.35,.12,1.5)); o.rotation_euler=(math.sin(a)*.6,math.cos(a)*.8,a)
if name.startswith('vault'):
    shell(plaster)
    # chamber
    box(0,RY+.0,1.9,3.4,.1,3.6,black,0)
    n=0
    for r in range(9):
        for c in range(7):
            x=(c-3)*.4; z=.35+r*.38; box(x,RY-.09,z,.385,.1,.365,steel,.012); cyl(x,RY-.15,z-.06,.02,.02,brass,(math.pi/2,0,0)); box(x,RY-.146,z+.08,.13,.008,.06,brass,.002)
    for s in (-1,1): box(s*1.45,RY-.25,1.9,.03,.03,3.2,glow,0)
    box(0,RY-.3,3.55,2.6,.03,.03,glow,0); light(0,4.2,3.4,55,1.6,.8)
    # round doorway
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,3.4,RH/2)); w=bpy.context.object; w.scale=(3.4,.5,RH); bpy.ops.object.transform_apply(scale=True); w.data.materials.append(walnut)
    bpy.ops.mesh.primitive_cylinder_add(radius=.98,depth=2,location=(0,3.4,1.72),rotation=(math.pi/2,0,0),vertices=128); cu=bpy.context.object; m=w.modifiers.new('x','BOOLEAN'); m.object=cu; m.operation='DIFFERENCE'; cu.hide_render=True
    tor(0,3.12,1.72,1.04,.105,steel,(math.pi/2,0,0)); tor(0,3.02,1.72,.94,.022,brass,(math.pi/2,0,0)); tor(0,3.05,1.72,1.15,.016,brass,(math.pi/2,0,0))
    for k in range(20): a=k*math.tau/20; cyl(math.cos(a)*1.04,3.0,1.72+math.sin(a)*1.04,.026,.06,brass,(math.pi/2,0,0))
    # plinth and gold
    box(0,4.05,.52,1.3,.7,1.0,marble,.02); box(0,4.05,1.05,1.42,.8,.06,brass,.015)
    if name=='vaultfull':
        def bar(x,y,z,rz=0):
            bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=.5,radius2=.40,depth=.5,location=(x,y,z),rotation=(0,0,math.pi/4)); o=bpy.context.object; bpy.ops.object.transform_apply(location=False,scale=False,rotation=True); o.scale=(.33,.17,.17); o.rotation_euler[2]=rz; o.data.materials.append(gold); b=o.modifiers.new('b','BEVEL'); b.width=.02; b.segments=3
        for lv,nx in enumerate((5,5,4,4,3,3,2)):
            for i in range(nx):
                for j in range(3 if lv<5 else 2): bar((i-(nx-1)/2)*.235,3.85+j*.14+(lv%2)*.02,1.125+lv*.088)
    pts['gold']=[(-.7,3.75,1.75),(.7,3.75,1.08)]
    light(0,2.6,3.3,25,1.2,.6); light(0,2.9,2.3,14,.9,.3,(math.radians(62),0,0),(1,.75,.42))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; co.location=(0,-1.35 if name!='studio' else -1.35,1.78); co.rotation_euler=(math.radians(90.3),0,0); cam.sensor_fit='VERTICAL'; cam.lens=29.5; cam.sensor_height=24; cam.dof.use_dof=False
light(0,.2,3.2,26,2.4,.8,(math.radians(25),0,0),(1,.7,.45))
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.05,.028,.015,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.5
sc.render.engine='CYCLES'; sc.cycles.samples=SM; sc.cycles.use_denoising=True; sc.cycles.max_bounces=6; sc.cycles.use_adaptive_sampling=True; sc.render.resolution_x=W; sc.render.resolution_y=H; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=-.75 if name!='kitchen' else -.6
if len(sys.argv)>5 and sys.argv[5]=='mask': # the outline of the gold alone
    sc.render.film_transparent=True
    for o in bpy.data.objects:
        if o.type=='MESH' and gold.name not in o.data.materials: o.hide_render=True
if len(sys.argv)>5: # only the patch with the gold in it
    sc.render.use_border=True; sc.render.border_min_x,sc.render.border_max_x,sc.render.border_min_y,sc.render.border_max_y=.19,.81,.31,.5
sc.render.threads_mode='FIXED'; sc.render.threads=int(sys.argv[4]) if len(sys.argv)>4 else 4
bpy.context.view_layer.update()
def P(p): v=w2c(sc,co,Vector(p)); return [round(v.x*100,1),round((1-v.y)*100,1)]
json.dump({k:[P(p) for p in q] for k,q in pts.items()},open(name+'.json','w'))
sc.render.image_settings.file_format='PNG'; sc.render.filepath=__import__('os').getcwd()+'/'+name+'.png'; bpy.ops.render.render(write_still=True)

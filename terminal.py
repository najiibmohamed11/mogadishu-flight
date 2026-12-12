"""Aden Abdulle Airport • local scenery, dimensional estimates from supplied photos.
blender -b --factory-startup --python terminal.py
Coordinates (u,d,h) are along the facade, toward the apron and upward in metres.
"""
from pathlib import Path
from math import sin,cos,tau
import random
import bpy
from mathutils import Vector,Matrix

root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(830)
mats={}
parts={}
def mat(key,color,metal=.0,rough=.74):
    rgb=tuple((int(color[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1.,)
    a=bpy.data.materials.new(key)
    a.diffuse_color=rgb
    a.use_nodes=True
    shader=a.node_tree.nodes.get('Principled BSDF')
    shader.inputs["Base Color"].default_value=rgb
    shader.inputs["Metallic"].default_value=metal
    shader.inputs["Roughness"].default_value=rough
    mats[key]=a

mat('joint','171c24')
mat('edge','414651',.36,.54)
mat('sill','939699',.62,.38)
mat('inox','cdd3d6',.56,.29)
mat('white','f5f3ed',.11,.46)
mat('slab','a5a6a4')
mat('tread','535858',.45,.58)
mat('blue','086db8',.25,.31)
mat('orange','e75514')
mat('amber','fbb426')
mat('rubber','1d1e24')
mat('tint','123240',.38,.17)
mat('stucco','e5d6bb')
mat('cream','efebda')
mat('shade','8d7866')
mat('maroon','682e21')
mat('green','508320')
mat('scarlet','bb3044')
mat('cobalt','183c68')
for i,c in enumerate(['3a414a','3b424c','3c434d','3c434c']):mat('cladding'+str(i),c,.31,.48)
for i,c in enumerate(['084271','0e4776','094778','083e6e','074776','154670','0b3964']):mat('glazing'+str(i),c,.42,.135)

def p(u,d,h):return Vector((-256+d,216+u,h))
def add(name,vs,fs):
    vert,faces=parts.setdefault(name,([],[]))
    offset=len(vert)
    vert.extend(vs)
    faces.extend(tuple(i+offset for i in f) for f in fs)

corners=[(-1,-1), (1,-1),(1,1),(-1,1)]
cube=[(0,3,2,1),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
def b(name,u,d,h,w,l,t):
    add(name,[p(u+y*w*.5,d+x*l*.5,h+z*t*.5) for z in [-1,1] for x,y in corners],cube)

def rod(name,a,b,r,s=None,n=10):
    start,end=p(*a),p(*b)
    z=(end-start).normalized()
    x=z.orthogonal().normalized()
    y=z.cross(x)
    ixs=list(range(n))
    add(name,[pt+(x*cos(tau*i/n)+y*sin(tau*i/n))*radius for pt,radius in [(start,r),(end,r if s is None else s)] for i in ixs],
        [ixs[::-1],[i+n for i in ixs]]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in ixs])

font=bpy.data.fonts.load('/System/Library/Fonts/Supplemental/Arial Black.ttf')
def label(text,u,d,h,width,depth=.06,material='white',flat=False):
    data=bpy.data.curves.new(text,'FONT')
    data.body=text
    data.font=font
    data.align_x='CENTER'
    data.align_y='CENTER'
    data.resolution_u=6 if width>6 else 3
    obj=bpy.data.objects.new(text,data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location=p(u,d,h)
    obj.rotation_euler=Matrix(((0,-1,0),(1,0,0),(0,0,1)) if flat else ((0,0,1),(1,0,0),(0,1,0))).to_euler()
    bpy.context.view_layer.update()
    scale=width/obj.dimensions.x
    data.size=scale
    data.extrude=depth if width>6 else 0
    data.bevel_depth=.014 if width>6 else 0
    data.bevel_resolution=1
    data.materials.append(mats[material])

# Stepped corners and the long central curtain wall
for center,width,face,top in [(0,120,0,12.65),(-79.5,39,-5.75,11.2),(79.5,39,-5.75,11.2)]:
    b('joint',center,(face-62)/2,top/2,width,62+face-.25,top)
    b('slab',center,(face-62)/2,top-.07,width-.28,62+face-1.2,.26)
    for j in range(round(width/.8)):
        b('sill',center-width/2+.25+j*.8,(face-62)/2,top+.08,.053,60.8+face,.1)
    for i in range(width//3):
        u=center-width/2+1.5+i*3
        for j,(a,c) in enumerate([(.3,2.95),(2.95,5.72),(5.72,8.44)]):
            b('glazing'+str(random.randrange(7)),u,face,(a+c)/2,2.972,.12,c-a-.018)
        for j in range(3):
            hh=(top-8.44)/3
            for s in (-1,1):
                b('cladding'+str(random.randrange(4)),u+.75*s,face,8.44+(j+.5)*hh,1.489,.16,hh-.014)
        if i%4==2:
            rod('sill',(u,face-.21,top),(u,face-.21,top+.36),.028)
            b('edge',u,face-.21,top+.4,.24,.19,.23)
            b('white',u,face-.11,top+.4,.19,.015,.17)
    for i in range(width//3+1):
        b('sill',center-width/2+i*3,face+.07,4.35,.061,.105,8.22)
    for h in (.28,2.95,5.72,8.44):
        b('sill',center,face+.075,h,width,.105,.057)
    b('edge',center,face+.08,.17,width,.26,.34)
    b('edge',center,face-.15,top+.03,width,.53,.13)
    for side in (-1,1):
        b('edge',center+side*(width/2-.028),(face-62)/2,top/2,.136,62+face,top)
        for k in range(1,20):
            b('joint',center+side*(width/2+.049),face-3*k,top/2,.02,.024,top)
    b('slab',center,face+1.52,.114,width,3.1,.18)
    b('white',center,face+3,.2,width,.11,.01)

label('ADEN ABDULLE AIRPORT',0,.234,10.55,39,.135)
for u in (-84,-42,-21,-6,6,21,42,84):
    d=0 if abs(u)<60 else -5.75
    b('edge',u,d+.16,1.8,5.2,.32,3.22)
    b('joint',u,d+.335,1.6,4.8,.04,2.84)
    for off in (-2.4,-1.2,0,1.2,2.4):
        b('inox',u+off,d+.386,1.62,.069,.07,2.86)
    for off in (-1.8,1.8):
        b('tint',u+off,d+.37,1.62,1.1,.01,2.74)
        b('sill',u+off,d+.4,1.18,1.15,.055,.054)
    b('inox',u,d+.38,3.01,4.9,.072,.087)
    b('cobalt',u,d+.367,3.285,5.1,.064,.435)
    label('INTERNATIONAL ARRIVAL' if u>0 else 'DOMESTIC DEPARTURE',u,d+.414,3.29,3.93,.009)
    for j in range(3):
        b('slab',u,d+3.21+.33*j,.11-j*.032,4.84,.34,.18-j*.064)
        b('inox',u,d+3.36+.33*j,.194-j*.064,4.84,.045,.027)
    for side in (-1,1):
        a=u+2.35*side
        for off in (.63,1.86,3.09,4.11):
            rod('inox',(a,d+off,.07),(a,d+off,1.26),.039)
        for h in (.49,.81,1.27):
            rod('inox',(a,d+.52,h),(a,d+4.23,h),.039)
# Stand safety lines and cones
for d,c,w in [(12.1,'white',.15),(12.38,'scarlet',.37),(12.68,'white',.15)]:
    b(c,0,d,.041,198,w,.018)
for u in range(-96,97,6):
    b('white',u,8.1,.042,2,.143,.012)
    if u%12==0:
        b('rubber',u,11.64,.067,.455,.455,.08)
        rod('orange',(u,11.64,.1),(u,11.64,.845),.192,.035)
        rod('white',(u,11.64,.43),(u,11.64,.575),.132,.1)
for j in range(5):
    u=48*j-96
    for s in (-1,1):
        b('amber',u+1.65*s,15,.049,.125,2.5,.011)
        b('amber',u,15+1.21*s,.049,3.3,.138,.011)
    label(str(j+1),u,15,.057,1.14,.003,'amber',True)
# Hotel behind the terminal
b('cream',4,-85,14,72,27,28)
b('shade',4,-85,28,73,28,.84)
for side in (-1,1):
    u=4+side*22
    b('stucco',u,-82,15,20,27,30)
    b('maroon',u,-82,30,21,28,.68)
    for i in range(5):
        a=u-8+i*4
        b('tint',a,-68.4,15,2.63,.42,26)
        for j in range(1,8):
            b('edge',a,-68.135,3.45*j,2.74,.22,.49)
        for s in (-1,1):
            b('cream',a+s*1.46,-68.18,14.7,.36,.84,28.5)
    for i in range(8):
        b('tint',4+36.05*side,-96+i*3.12,14,.18,1.56,25)
for h in range(5,28,3):
    for u in range(-6,16,3):b('tint',u,-71.4,h,2.1,.21,2.09)
b('stucco',3,-82,30,17,17,5)
for i in range(12):
    u=2*8*(i//6)-6
    b('edge',u,-79-(i%6)*2,31,1.9,1.5,1.24)
b('cream',3,-82,32.6,17.65,18,.62)
label('DÉCALÉ',3,-73.41,30.28,11,.14,'maroon')
# Apron vehicles and mobile stairs
def wheels(u,d,axles,w,r):
    for i in axles:
        for s in (-1,1):
            def hub(material,a,b,size):
                rod(material,(u+i,d+s*a,r+.033),(u+i,d+s*b,r+.033),size,n=16)
            hub('rubber',w*.5-.25,w*.5,r)
            hub('sill',w*.5,w*.5+.016,r*.62)
            hub('joint',w*.5+.016,w*.5+.023,r*.31)

def van(u,d):
    wheels(u,d,(-1.69,1.65),2.17,.395)
    b('rubber',u,d,.56,5.42,2.04,.46)
    b('white',u,d,1,5.35,2.067,.782)
    b('tint',u-.45,d,1.746,4.48,1.992,.831)
    b('white',u-.45,d,2.197,4.543,2.06,.137)
    b('edge',u+2.674,d,.89,.05,.79,.327)
    b('amber',u+.63,d,2.347,.219,.63,.162)
    for side in (-1,1):
        for x in (-2.61,-1.35,.02,.63,1.72):b('white',u+x,d+side*.993,1.77,.114,.08,.76)
        b('edge',u+1.65,d+side*1.114,1.57,.28,.246,.2)
        b('blue',u,d+side*1.04,1.14,5.19,.017,.176)
        b('white',u+2.695,d+side*.71,1.1,.093,.46,.215)
        b('scarlet',u-2.692,d+side*.81,.98,.076,.19,.437)
    label('AIRPORT SERVICES',u-.44,d+1.052,.89,2.47,.004,'cobalt')
for u,d in [(-66,7.6),(-32,8.51),(33,6.87),(88,8.2)]: van(u,d)

def stairs(u,d):
    wheels(u,d,(-1.71,1.3),2.19,.4)
    b('edge',u,d,.61,5.35,2.02,.526)
    b('white',u,d,.84,5.42,2.05,.318)
    b('tint',u+1.94,d,1.46,1.38,1.95,1.13)
    b('white',u+1.94,d,2.08,1.44,2,.14)
    for i in range(19):
        b('tread',u-3.9+i*.29,d,.24+i*.176,.302,1.61,.19)
        b('amber',u-4.04+i*.29,d,.338+i*.176,.02,1.62,.015)
    b('white',u+2.19,d,3.37,1.54,1.752,.274)
    for side in (-1,1):
        a=d+side*.855
        for i in range(0,19,3):
            rod('inox',(u-3.9+i*.29,a,.21+i*.176),(u-3.9+i*.29,a,1.37+i*.176),.043)
        for h in (.18,.31,.44,.57,.7,.83,1.37):
            rod('white' if h<1 else 'inox',(u-3.98,a,h),(u+1.41,a,h+3.254),.086 if h<1 else .048)
        rod('sill',(u-2.1,a,.95),(u+1.2,a,3.19),.081)
        rod('sill',(u+1,a,.95),(u-1.2,a,1.89),.073)
        b('white',u+2.176,a,3.99,1.59,.07,1.12)
        b('blue',u+2.176,a+side*.041,3.73,1.59,.028,.23)
    label('MGQ',u+2.18,d+.896,4.13,1,.012,'cobalt')
for u in (-78,-46,47,76):stairs(u,15.6)
for u in (-53,58):
    for j in range(3):
        a=u+j*3.44
        wheels(a,9.88,(-1,1),1.68,.234)
        b('edge',a,9.88,.435,3.38,1.33,.136)
        b('blue',a,9.88,1,2.74,1.46,1.15)
        b('sill',a,9.88,1.6,2.91,1.6,.08)
        for x in (-1.33,0,1.33): b('inox',a+x,10.63,1,.043,.066,1.12)
# Cluster by material for web rendering
for name,(verts,faces) in parts.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    mesh.materials.append(mats[name])
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(obj)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.convert(target='MESH')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'terminal.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public/terminal.glb'),export_format='GLB',export_yup=True)

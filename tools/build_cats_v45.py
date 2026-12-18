"""Build 4 chibi cat models for 偷點心大作戰 and export cats.glb.
Units = old three.js rig units (feet at z=0, head centre z=1.28, facing -Y in Blender = +Z in three.js).
"""
import bpy, bmesh, math, sys
from mathutils import Vector, Quaternion, noise

FLIP_FACE_V = '--flipv' in sys.argv  # V4.1：臉部貼圖用 three.js 預設 flipY=true
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/home/claude/cat/cats.glb'

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def srgb2lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hexcol(h):
    h = h.lstrip('#')
    return tuple(srgb2lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)

def mix(a, b, t):
    return tuple(a[i] * (1 - t) + b[i] * t for i in range(4))

def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- materials
def vc_material(name, rough=0.8, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'
    nt.links.new(ca.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough
    return m

def flat_material(name, hexc, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexcol(hexc)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m

FUR_MAT = vc_material('Fur', 0.85)
PINK = flat_material('Pink', '#e8968f', 0.55)
NOSE = flat_material('Nose', '#d9767a', 0.35)
FACE = flat_material('FaceDecal', '#ffffff', 0.6)

# ---------------------------------------------------------------- helpers
def new_obj(name, data, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    o.location = loc
    if parent:
        o.parent = parent
    return o

def empty(name, parent=None, loc=(0, 0, 0)):
    o = new_obj(name, None, parent, loc)
    o.empty_display_size = 0.1
    return o

def meta_mesh(name, elements, res=0.028):
    """elements: list of dicts(type, co, radius, size=(x,y,z), rot=quat, stiff, neg)"""
    mb = bpy.data.metaballs.new('MB_' + name)
    mb.resolution = res; mb.render_resolution = res; mb.threshold = 0.6
    for e in elements:
        el = mb.elements.new(type=e.get('type', 'BALL'))
        el.co = e['co']; el.radius = e['r']; el.stiffness = e.get('stiff', 2.0)
        if 'size' in e:
            el.size_x, el.size_y, el.size_z = e['size']
        if 'rot' in e:
            el.rotation = e['rot']
        el.use_negative = e.get('neg', False)
    tmp = new_obj('MBOBJ' + name.replace('.', '_'), mb)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp); bpy.data.metaballs.remove(mb)
    me.name = name
    return me

def finish_mesh(me, decimate=None, smooth_iter=6):
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    for _ in range(smooth_iter):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    if decimate:
        o = new_obj('__dec', me)
        mod = o.modifiers.new('d', 'DECIMATE'); mod.ratio = decimate
        dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        bpy.data.objects.remove(o)
        me2.name = me.name; bpy.data.meshes.remove(me); me = me2
    for p in me.polygons:
        p.use_smooth = True
    return me

def subdiv_mesh(me, levels=2):
    o = new_obj('__sub', me)
    mod = o.modifiers.new('s', 'SUBSURF'); mod.levels = levels; mod.render_levels = levels
    dg = bpy.context.evaluated_depsgraph_get()
    me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    for p in me2.polygons:
        p.use_smooth = True
    return me2

def q(axis, ang):
    return Quaternion(axis, ang)

# ---------------------------------------------------------------- base shapes (shared by all cats)
# Body: origin at feet (0,0,0). Front = -Y.
BODY_EL = [
    dict(type='ELLIPSOID', co=(0, 0.06, 0.56), r=0.68, size=(0.84, 0.98, 0.92)),   # torso
    dict(type='BALL', co=(0, -0.20, 0.66), r=0.46),                                # chest
    dict(type='BALL', co=(0, 0.10, 0.36), r=0.50),                                 # belly / bottom
    dict(type='ELLIPSOID', co=(-0.25, 0.16, 0.30), r=0.40, size=(0.75, 1.0, 0.85)),  # haunch L
    dict(type='ELLIPSOID', co=(0.25, 0.16, 0.30), r=0.40, size=(0.75, 1.0, 0.85)),   # haunch R
    dict(type='ELLIPSOID', co=(-0.25, -0.08, 0.07), r=0.22, size=(0.75, 1.35, 0.5)), # hind paw L
    dict(type='ELLIPSOID', co=(0.25, -0.08, 0.07), r=0.22, size=(0.75, 1.35, 0.5)),  # hind paw R
    dict(type='BALL', co=(0, -0.10, 0.98), r=0.30),                                # neck
]

# Head: origin at head centre. Old three.js head scale (1.1,0.96,0.98) is baked in.
HEAD_EL = [
    dict(type='ELLIPSOID', co=(0, 0, 0.04), r=0.72, size=(1.08, 0.94, 0.88)),       # skull
    dict(type='ELLIPSOID', co=(-0.24, -0.16, -0.14), r=0.34, size=(1.0, 0.85, 0.8)),# cheek L
    dict(type='ELLIPSOID', co=(0.24, -0.16, -0.14), r=0.34, size=(1.0, 0.85, 0.8)), # cheek R
    dict(type='ELLIPSOID', co=(0, -0.33, -0.13), r=0.22, size=(1.3, 0.8, 0.75)),    # muzzle
]

def build_body():
    return finish_mesh(meta_mesh('BodyMesh', BODY_EL), decimate=0.45)

def build_head():
    return finish_mesh(meta_mesh('HeadMesh', HEAD_EL, res=0.024), decimate=0.5)

def build_leg():
    # leg from shoulder pivot (0,0,0) down to paw at z=-0.5, slightly forward
    el = [
        dict(type='CAPSULE', co=(0, -0.01, -0.22), r=0.18, size=(0.18, 1, 1), rot=q((0, 1, 0), math.pi / 2)),
        dict(type='ELLIPSOID', co=(0, -0.07, -0.47), r=0.24, size=(0.85, 1.2, 0.6)),
    ]
    return finish_mesh(meta_mesh('LegMesh', el, res=0.022), decimate=0.5)

def build_ear(inner=False):
    bm = bmesh.new()
    r, h = (0.21, 0.34) if not inner else (0.12, 0.23)
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=10, radius1=r, radius2=0.012, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, h / 2))
    for v in bm.verts:
        v.co.y *= 0.5 if not inner else 0.22
        # bend tip slightly backwards & outward curl
        t = v.co.z / h
        v.co.y += 0.05 * t * t
    me = bpy.data.meshes.new('EarInner' if inner else 'EarMesh'); bm.to_mesh(me); bm.free()
    return subdiv_mesh(me, 2)

def build_tail():
    cu = bpy.data.curves.new('TailCurve', 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = 0.095; cu.bevel_resolution = 5; cu.resolution_u = 16
    sp = cu.splines.new('BEZIER')
    pts = [(0, 0, 0), (0.05, 0.32, 0.08), (0.26, 0.42, 0.45), (0.30, 0.26, 0.86), (0.18, 0.12, 1.02)]
    radii = [1.25, 1.05, 1.0, 1.0, 0.85]
    sp.bezier_points.add(len(pts) - 1)
    for bp, p, rr in zip(sp.bezier_points, pts, radii):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'; bp.radius = rr
    cu.use_fill_caps = True
    o = new_obj('__tail', cu)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    me.name = 'TailMesh'
    # round the tip with a ball merge: simple — add a sphere at the end
    bm = bmesh.new(); bm.from_mesh(me)
    tip = Vector(pts[-1])
    res = bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=0.082)
    bmesh.ops.translate(bm, verts=res['verts'], vec=tip)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me

def build_face_shell(head_me):
    """Front part of the head surface, pushed out slightly, with planar UVs for the mood texture."""
    me = head_me.copy(); me.name = 'FaceShellMesh'
    bm = bmesh.new(); bm.from_mesh(me)
    bm.normal_update()
    kill = [f for f in bm.faces if f.normal.y > -0.12 or f.calc_center_median().y > -0.05]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    for v in bm.verts:
        v.co += v.normal * 0.006
    uv = bm.loops.layers.uv.new('UVMap')
    W, H, CZ = 0.62, 0.62, -0.02  # half extents of the 512px canvas on the face plane
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co
            vv = 0.5 + (co.z - CZ) / (2 * H)
            l[uv].uv = (0.5 + co.x / (2 * W), 1 - vv if FLIP_FACE_V else vv)
    bm.to_mesh(me); bm.free()
    me.materials.clear(); me.materials.append(FACE)
    for p in me.polygons:
        p.use_smooth = True
    return me

def build_nose():
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=0.06)
    for v in bm.verts:
        v.co.x *= 1.35; v.co.z *= 0.8; v.co.y *= 0.8
        if v.co.z < 0:
            v.co.x *= 1 + v.co.z * 4  # heart-ish: narrower bottom
    me = bpy.data.meshes.new('NoseMesh'); bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(NOSE)
    return me

# ---------------------------------------------------------------- colouring
PAL = {
    'orange': dict(base='#f0a465', dark='#d4793c', light='#fff3e3'),
    'tabby': dict(base='#9aa0a8', dark='#3d434b', light='#e4e6ea'),
    'calico': dict(base='#fbf5ec', dark='#2f2f35', light='#fbf5ec', patch='#de8a52'),
    'cream': dict(base='#f1d7a6', dark='#ddb57c', light='#fff4dc'),
    'manager': dict(base='#7f858c', dark='#4a4f56', light='#cfd3d8'),
}

def fur_color(kind, part, p):
    """p = world-ish position in cat space (feet at 0, head centre at z 1.28)."""
    pal = PAL[kind]
    base, dark, light = hexcol(pal['base']), hexcol(pal['dark']), hexcol(pal['light'])
    c = base
    if kind in ('orange', 'tabby', 'manager', 'cream'):
        # stripes wrapping around the body / across the head, fading on the belly side
        n = noise.noise(p * 3.2) * 0.35
        if part in ('body', 'tail'):
            s = math.sin((p.y * 11.0 if part == 'body' else (p.z * 13.0)) + n * 3)
            side = smooth(-0.05, 0.25, p.y + 0.15 + (p.z - 0.5) * 0.25)  # more on the back half
            k = smooth(0.35, 0.75, s) * side * (0.85 if kind != 'manager' else 0.5)
            c = mix(c, dark, k)
        if part == 'head':
            # forehead stripes (M marks) + stripes on the back of the head
            if p.z > 1.38 and p.y < 0.2:
                s = math.sin(p.x * 26.0)
                k = smooth(0.4, 0.8, s) * smooth(1.38, 1.62, p.z) * (1 - smooth(0.25, 0.4, abs(p.x)))
                c = mix(c, dark, k * (0.9 if kind != 'manager' else 0.5))
            if p.y > 0.05:
                s = math.sin(p.z * 18.0 + n * 2)
                c = mix(c, dark, smooth(0.45, 0.8, s) * 0.7 * (0.85 if kind != 'manager' else 0.5))
        if part == 'tail' and kind != 'manager':
            c = mix(c, dark, smooth(0.0, 0.25, math.sin(p.z * 14 + 1.0)) * 0.6)
    if kind == 'calico':
        n1 = noise.noise(p * 2.2 + Vector((3.1, 1.7, 0.4)))
        n2 = noise.noise(p * 2.6 + Vector((7.3, 2.2, 5.1)))
        patch = hexcol(pal['patch'])
        if part in ('body', 'head', 'tail', 'leg'):
            c = mix(c, patch, smooth(0.10, 0.18, n1))
            c = mix(c, dark, smooth(0.20, 0.28, n2))
        if part == 'head':  # big patches over the ears/eyes area like a real calico
            if p.x < -0.05 and p.z > 1.32:
                c = mix(c, patch, smooth(1.32, 1.42, p.z))
            if p.x > 0.08 and p.z > 1.36:
                c = mix(c, dark, smooth(1.36, 1.46, p.z))
        if part == 'tail':
            c = mix(hexcol('#de8a52'), dark, smooth(0.0, 0.3, math.sin(p.z * 10)))
    # light areas: muzzle/chin, chest, belly, paws
    lk = 0.0
    if part == 'head':
        mz = Vector((p.x / 1.2, p.y + 0.36, (p.z - 1.13) / 0.85)).length
        lk = 1 - smooth(0.16, 0.30, mz)
        lk = max(lk, (1 - smooth(-0.4, -0.25, p.y)) * (1 - smooth(1.05, 1.2, p.z)))  # chin
    if part == 'body':
        chest = Vector((p.x / 0.75, p.y + 0.42, (p.z - 0.62) / 1.25)).length
        lk = 1 - smooth(0.16, 0.34, chest)
        lk = max(lk, 1 - smooth(0.07, 0.15, p.z))  # hind toes
    if part == 'leg':
        lk = 1 - smooth(0.09, 0.15, p.z)  # front paws (p.z measured in cat space)
    if part == 'tail' and kind in ('orange',):
        lk = smooth(0.95, 1.02, p.z) * 0  # keep orange tail tip orange
    return mix(c, light, lk)

def paint(me, kind, part, offset):
    attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    vcol = [fur_color(kind, part, Vector(v.co) + offset) for v in me.vertices]
    for li, loop in enumerate(me.loops):
        attr.data[li].color = vcol[loop.vertex_index]
    me.color_attributes.active_color = attr
    me.materials.clear(); me.materials.append(FUR_MAT)

# ================================================================ V4.5: four-legged player cats
# Rig units match scene3d.js createQuadCat()/createUprightCat() so every pivot lines up.
# three.js (x, y, z)  <->  Blender (x, -z, y)
def T(x, y, z):
    return Vector((x, -z, y))

def quad_color(kind, part, p):
    """p in Blender rig space (feet at z≈0, front = -Y)."""
    pal = PAL[kind]
    base, dark, light = hexcol(pal['base']), hexcol(pal['dark']), hexcol(pal['light'])
    c = base
    n = noise.noise(p * 3.2) * 0.35
    striped = kind in ('orange', 'tabby', 'cream')
    if striped:
        amt = {'orange': .8, 'tabby': .95, 'cream': .55}[kind]
        if part == 'body':
            s = math.sin(p.y * 12.0 + n * 3)
            top = smooth(0.62, 0.95, p.z)
            c = mix(c, dark, smooth(0.35, 0.75, s) * top * amt)
        if part in ('back', 'front'):
            s = math.sin(p.z * 17.0 + n * 2)
            c = mix(c, dark, smooth(0.45, 0.8, s) * smooth(0.18, 0.3, p.z) * amt * (1.0 if part == 'back' else 0.6))
        if part == 'tail':
            c = mix(c, dark, smooth(0.0, 0.3, math.sin(p.z * 14 + p.y * 6)) * amt * 0.8)
    if kind == 'calico':
        n1 = noise.noise(p * 2.2 + Vector((3.1, 1.7, 0.4)))
        n2 = noise.noise(p * 2.6 + Vector((7.3, 2.2, 5.1)))
        patch = hexcol(pal['patch'])
        c = mix(c, patch, smooth(0.08, 0.16, n1) * smooth(0.55, 0.75, p.z))
        c = mix(c, dark, smooth(0.18, 0.26, n2) * smooth(0.55, 0.75, p.z))
        if part == 'tail':
            c = mix(patch, dark, smooth(0.0, 0.3, math.sin(p.z * 10)))
    lk = 0.0
    if part == 'body':
        under = 1 - smooth(0.52, 0.72, p.z)                    # belly
        chest = (1 - smooth(-0.62, -0.42, p.y)) * (1 - smooth(0.95, 1.15, p.z))  # chest / throat
        lk = max(under, chest)
    if part in ('front', 'back'):
        lk = 1 - smooth(0.12, 0.18, p.z)                       # white socks
    return mix(c, light, lk)

def paint_fn(me, fn, offset):
    attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    vcol = [fn(Vector(v.co) + offset) for v in me.vertices]
    for li, loop in enumerate(me.loops):
        attr.data[li].color = vcol[loop.vertex_index]
    me.color_attributes.active_color = attr
    me.materials.clear(); me.materials.append(FUR_MAT)

def b(x, y, z):  # three.js coords -> blender tuple, for metaball elements
    return tuple(T(x, y, z))

# ---- quad shapes (three.js coords converted)
QBODY_EL = [
    dict(type='ELLIPSOID', co=b(0, .84, 0), r=.72, size=(0.80, 1.25, 0.74)),     # long torso
    dict(type='BALL', co=b(0, .88, .5), r=.44),                                   # chest
    dict(type='BALL', co=b(0, 1.08, .62), r=.30),                                 # neck
    dict(type='BALL', co=b(0, .86, -.42), r=.48),                                 # rump
]
QBELLY_EL = [dict(type='ELLIPSOID', co=(0, 0, 0), r=.5, size=(.66, 1.05, .5))]
def qleg(back):
    el = []
    if back:
        el.append(dict(type='ELLIPSOID', co=(0, 0.02, -0.08), r=.42, size=(.78, 1.1, 1.05)))   # thigh
    el.append(dict(type='CAPSULE', co=(0, 0, -0.32), r=.19 if back else .18, size=(0.22, 1, 1), rot=q((0, 1, 0), math.pi / 2)))
    el.append(dict(type='ELLIPSOID', co=(0, -0.06, -0.63), r=.25, size=(.85, 1.2, .55)))       # paw
    return el
QTAIL_PTS = [T(0, 0, 0), T(0, .12, -.3), T(.05, .5, -.48), T(0, .88, -.4)]

def build_tail_pts(name, pts, radius=.085):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = radius; cu.bevel_resolution = 5; cu.resolution_u = 16; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for i, (bp, pt) in enumerate(zip(sp.bezier_points, pts)):
        bp.co = pt; bp.handle_left_type = bp.handle_right_type = 'AUTO'; bp.radius = 1.2 - 0.3 * i / (len(pts) - 1)
    o = new_obj('__t', cu)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    bm = bmesh.new(); bm.from_mesh(me)
    res = bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=radius * 0.92)
    bmesh.ops.translate(bm, verts=res['verts'], vec=pts[-1])
    bm.to_mesh(me); bm.free()
    for pl in me.polygons: pl.use_smooth = True
    me.name = name
    return me

BASE = dict(head=build_head(), ear=build_ear(), earin=build_ear(True), nose=build_nose(),
            qbody=finish_mesh(meta_mesh('QBody', QBODY_EL), decimate=0.45),
            qbelly=finish_mesh(meta_mesh('QBelly', QBELLY_EL), decimate=0.5),
            qfront=finish_mesh(meta_mesh('QFront', qleg(False), res=0.022), decimate=0.5),
            qback=finish_mesh(meta_mesh('QBack', qleg(True), res=0.024), decimate=0.5),
            qtail=build_tail_pts('QTail', QTAIL_PTS),
            sbody=build_body(), sleg=build_leg(), stail=build_tail())
BASE['face'] = build_face_shell(BASE['head'])
for k, m in BASE.items(): print(k, len(m.polygons))

OLD_HEAD = Vector((0, -0.12, 1.28))
EAR_POS = {-1: Vector((-0.29, 0.02, 0.24)), 1: Vector((0.29, 0.02, 0.24))}

def make_head(kind, parent, loc, scale):
    me = BASE['head'].copy(); paint(me, kind, 'head', OLD_HEAD)
    head = new_obj(f'{kind}_Head', me, parent, loc); head.scale = (scale,) * 3
    new_obj(f'{kind}_Face', BASE['face'].copy(), head)
    new_obj(f'{kind}_Nose', BASE['nose'], head, (0, -0.47, -0.08))
    for s, side in ((-1, 'L'), (1, 'R')):
        me = BASE['ear'].copy(); paint(me, kind, 'head', OLD_HEAD + EAR_POS[s] + Vector((0, 0, .12)))
        ear = new_obj(f'{kind}_Ear{side}', me, head, EAR_POS[s]); ear.rotation_euler = (0, s * 0.30, 0)
        inner = new_obj(f'{kind}_EarIn{side}', BASE['earin'], ear, (0, -0.045, 0.02))
        if not BASE['earin'].materials: BASE['earin'].materials.append(PINK)
    return head

def build_quad(kind):
    root = empty(f'Cat_{kind}')
    me = BASE['qbody'].copy(); paint_fn(me, lambda p: quad_color(kind, 'body', p), Vector()); new_obj(f'{kind}_Body', me, root)
    bel = BASE['qbelly'].copy(); bel_loc = T(0, .68, .06)
    paint_fn(bel, lambda p: quad_color(kind, 'body', p), bel_loc); bo = new_obj(f'{kind}_Belly', bel, root, bel_loc)
    make_head(kind, root, T(0, 1.36, .8), 0.9)
    for nm, key, part, pos in (('FrontL', 'qfront', 'front', T(-.24, .76, .5)), ('FrontR', 'qfront', 'front', T(.24, .76, .5)),
                               ('BackL', 'qback', 'back', T(-.26, .78, -.44)), ('BackR', 'qback', 'back', T(.26, .78, -.44))):
        me = BASE[key].copy(); paint_fn(me, lambda p, part=part: quad_color(kind, part, p), pos); new_obj(f'{kind}_{nm}', me, root, pos)
    tp = T(0, .98, -.6)
    me = BASE['qtail'].copy(); paint_fn(me, lambda p: quad_color(kind, 'tail', p), tp); new_obj(f'{kind}_Tail', me, root, tp)
    return root

def build_manager():
    kind, k = 'manager', 1.3
    root = empty('Cat_manager')
    sc = empty('manager_Scaled', root); sc.scale = (k, k, k)   # sitting model scaled up to the upright rig (head ≈ 1.66)
    me = BASE['sbody'].copy(); paint(me, kind, 'body', Vector()); body = new_obj('manager_Body', me, sc)
    make_head(kind, sc, OLD_HEAD, 1.0)
    for s, side in ((-1, 'L'), (1, 'R')):
        pos = Vector((s * .25, -.28, .55)); me = BASE['sleg'].copy(); paint(me, kind, 'leg', pos); new_obj(f'manager_Front{side}', me, sc, pos)
        empty(f'manager_Back{side}', sc, Vector((s * .25, .1, .3)))   # hind paws are part of the body (kept for the walk code)
    tp = Vector((0, 0.50, 0.42)); me = BASE['stail'].copy(); paint(me, kind, 'tail', tp); new_obj('manager_Tail', me, sc, tp)
    white = flat_material('ChefWhite', '#fbf7ef', 0.8); cloth = flat_material('Apron', '#efe8d8', 0.85)
    head = bpy.data.objects['manager_Head']
    hat = empty('manager_Hat', head, (0, 0.03, 0.24))
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=.36, radius2=.33, depth=.18)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, .09))
    me = bpy.data.meshes.new('ChefBand'); bm.to_mesh(me); bm.free(); me.materials.append(white); new_obj('manager_HatBand', me, hat)
    puff = meta_mesh('ChefPuff', [dict(type='BALL', co=(0, 0, .28), r=.34), dict(type='BALL', co=(-.16, 0, .25), r=.26), dict(type='BALL', co=(.16, 0, .25), r=.26), dict(type='BALL', co=(0, .1, .26), r=.26)], res=.03)
    puff = finish_mesh(puff, decimate=.5); puff.materials.append(white); new_obj('manager_HatPuff', puff, hat)
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=48, radius1=0.47, radius2=0.40, depth=0.6)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y > -0.2], context='FACES')
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.02)
    me = bpy.data.meshes.new('ApronMesh'); bm.to_mesh(me); bm.free(); me.materials.append(cloth)
    for pl in me.polygons: pl.use_smooth = True
    new_obj('manager_Apron', me, body, (0, -0.02, 0.42))
    return root

for kind in ['orange', 'tabby', 'calico', 'cream']:
    build_quad(kind)
build_manager()

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_apply=True,
                          export_yup=True, export_vertex_color='ACTIVE', export_materials='EXPORT',
                          export_normals=True, export_texcoords=True)
print('EXPORTED', OUT)
bpy.ops.wm.save_as_mainfile(filepath=OUT.replace('.glb', '.blend'))

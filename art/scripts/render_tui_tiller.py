# Renders tui_tiller frames: Chao Tui walking upright behind the walk-behind tractor, hooves on the handles.
# Usage: python3 render_tui_tiller.py -- 40   (needs `pip install bpy`; 40 = how far the arms reach forward, degrees)
# Then pack the 12 frames at 160x160 into one row -> web/assets/tui_tiller.webp
import bpy, math, sys, os
BLEND = os.path.join(os.path.dirname(__file__), '..', 'characters', 'Chao-Tui.blend')
OUT = os.environ.get('OUT', '/tmp')
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
bpy.ops.wm.open_mainfile(filepath=BLEND)
S=bpy.context.scene; O=bpy.data.objects
TH=-58; NECK=38; ARM=float(sys.argv[-1])
S.frame_set(1)
spine=O['Spine']; neck=O['Neck pivot']
for side in (-1,1):
    ul=O['Upper leg (%d, True)'%side]
    ul.animation_data_clear(); O['Pastern (%d, True)'%side].animation_data_clear()
    mw=ul.matrix_world.copy(); ul.parent=spine; ul.matrix_world=mw
    ul.rotation_euler.x -= math.radians(ARM)     # reach a little higher, onto the handles
for o in (spine,neck): o.animation_data_clear()
cam=S.camera; cam.data.ortho_scale=4.8; cam.data.shift_y=0.07
S.render.resolution_x=S.render.resolution_y=320
S.cycles.samples=32
def pose(f):
    S.frame_set(13+f%12)
    ph=f/12*2*math.pi
    th=math.radians(TH+2*math.sin(2*ph))
    c,s=math.cos(th),math.sin(th); hy,hz=0.72,-0.06
    y=hy*c-hz*s; z=hy*s+hz*c
    spine.rotation_euler=(th,0,math.radians(3*math.sin(ph)))
    spine.location=(0,0.72-y,0.94-z+0.035*abs(math.sin(2*ph)))
    neck.rotation_euler=(math.radians(NECK+3*math.sin(2*ph+1)),0,math.radians(4*math.sin(ph)))
for f in range(12):
    pose(f); S.render.filepath=OUT + '/tiller_%02d.png' % f
    bpy.ops.render.render(write_still=True)
    if f==0:
        g=world_to_camera_view(S,cam,Vector((0,0.72,0)))
        hands=[world_to_camera_view(S,cam,O['Hoof.%s'%k].matrix_world.translation) for k in ('001','003')]
        print('ANCHOR',round(g.x,3),round(1-g.y,3),'HANDS',[(round(h.x,3),round(1-h.y,3)) for h in hands])

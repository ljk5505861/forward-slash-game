"""Original 32px transparent relic objects. Run from any directory with Pillow."""
from PIL import Image, ImageDraw
from pathlib import Path
import json

OUT=Path(__file__).resolve().parents[1]/'src/assets'
INK='#192435'
STEEL=('#485a70','#8ba6bd','#e0eff8')
COPPER=('#834e39','#c98c53','#ffe0a0')
GOLD=('#946334','#e8b44e','#fff1a5')
FIRE=('#802e38','#e86d36','#ffdd67')
TOXIC=('#245849','#74b858','#dbf5ad')
ICE=('#2a658a','#69c5e9','#e4fcff')
VIOLET=('#49335e','#9c76bd','#eed3ff')
JADE=('#245e55','#5ebc9d','#c7f7d5')
RED=('#6c3048','#bf5770','#ffbdaf')
BONE=('#85705a','#d5bd8d','#fff4cf')
icons={}
def start(id):
 global im,d
 im=Image.new('RGBA',(32,32)); d=ImageDraw.Draw(im); icons[id]=im
def poly(points,color,outline=INK): d.polygon(points,fill=color,outline=outline)
def rect(x,y,x2,y2,c): d.rectangle((x,y,x2,y2),fill=c)
def line(points,c,w=1): d.line(points,fill=c,width=w)
def ell(x,y,x2,y2,c,outline=INK): d.ellipse((x,y,x2,y2),fill=c,outline=outline)
def spark(x,y,c): line([(x-2,y),(x+2,y)],c);line([(x,y-2),(x,y+2)],c)
def plate(x,y,w,h,p=STEEL):
 poly([(x+3,y),(x+w-4,y),(x+w-1,y+3),(x+w-1,y+h-4),(x+w-4,y+h-1),(x+3,y+h-1),(x,y+h-4),(x,y+3)],p[1])
 line([(x+3,y+1),(x+w-4,y+1)],p[2]);line([(x+1,y+3),(x+1,y+h-4)],p[2]);line([(x+3,y+h-2),(x+w-5,y+h-2)],p[0],2)
 for a,b in [(x+3,y+3),(x+w-4,y+h-4)]: rect(a,b,a+1,b+1,p[0])
def gem(x,y,w,h,p):
 poly([(x+w//2,y),(x+w-1,y+h//3),(x+w-3,y+h-3),(x+w//2,y+h-1),(x+2,y+h-3),(x,y+h//3)],p[0])
 poly([(x+w//2,y+1),(x+w-2,y+h//3),(x+w//2,y+h//2),(x+1,y+h//3)],p[2],None)
 poly([(x+2,y+h//3+2),(x+w//2,y+h//2),(x+w//2,y+h-2),(x+3,y+h-4)],p[1],None)
def ring(x,y,w,h,p):
 ell(x,y,x+w-1,y+h-1,p[0]);ell(x+2,y+2,x+w-3,y+h-3,p[1],None)
 ell(x+5,y+5,x+w-6,y+h-6,(0,0,0,0),INK)
 line([(x+4,y+3),(x+w//2,y+1),(x+w-5,y+3)],p[2],2)
def fang(x,y,p,scale=1):
 def pts(a):return [(x+round(i*scale),y+round(j*scale)) for i,j in a]
 poly(pts([(-6,-8),(4,-8),(7,-3),(5,5),(1,11),(-4,14),(-2,3),(-6,-1)]),p[1])
 poly(pts([(-5,-7),(2,-7),(3,-3),(-1,7),(-3,10),(-3,2)]),p[2],None)
 line(pts([(-5,-3),(5,-3)]),p[0],2)
def egg(x,y,p,w=13,h=19):
 ell(x,y,x+w,y+h,p[1])
 line([(x+3,y+4),(x+2,y+9),(x+4,y+12)],p[2],2);line([(x+w-3,y+7),(x+w-3,y+h-4)],p[0],2)
def belt(p=GOLD):
 poly([(3,12),(26,8),(29,19),(6,24)],p[0])
 line([(5,13),(26,10)],p[1],2);line([(7,22),(27,18)],p[1],2)
 plate(10,9,12,15,p);rect(13,12,17,19,INK);rect(15,15,21,16,p[2])
def clasp(p,detail=''):
 plate(6,6,20,20,p);rect(10,10,21,21,INK);rect(12,12,19,19,p[0]);line([(11,10),(21,10),(21,21)],p[2],2)
 if detail=='star': spark(16,16,p[2])
 elif detail=='thorn':poly([(15,9),(19,16),(16,22),(13,16)],RED[1])
def bell(p):
 ell(13,3,18,8,p[0]);poly([(10,8),(21,8),(23,18),(27,23),(25,25),(6,25),(4,23),(9,18)],p[1])
 line([(11,10),(10,18),(7,21)],p[2],2);line([(6,23),(25,23)],p[0],2);ell(13,24,18,29,p[2])
def talisman(p):
 poly([(10,3),(22,4),(25,26),(20,25),(17,29),(13,26),(8,28),(6,5)],p[1])
 line([(10,7),(10,23)],p[2],2);line([(22,7),(24,24)],p[0],2)
def sword(x,y,p=STEEL):
 poly([(x-3,y+3),(x+8,y-10),(x+11,y-11),(x+9,y-5),(x,y+6)],p[1])
 line([(x-1,y+3),(x+8,y-7)],p[2]);line([(x-5,y+1),(x+2,y+8)],GOLD[1],3);line([(x-2,y+5),(x-7,y+11)],p[0],3)
def flame(x,y,p=FIRE):
 poly([(x-5,y+7),(x-7,y+2),(x-3,y-4),(x-3,y),(x+1,y-9),(x+5,y-4),(x+4,y),(x+7,y-2),(x+7,y+5),(x+3,y+8)],p[1])
 poly([(x-3,y+5),(x+1,y-2),(x+2,y+2),(x+4,y+1),(x+3,y+6)],p[2],None)
def cell(p=ICE):
 plate(7,8,18,20,p);plate(12,3,8,6,STEEL);rect(11,12,20,24,p[0]);rect(13,14,18,22,p[2]);line([(16,14),(13,18),(18,18),(15,22)],p[1],2)
def pendant(p=GOLD):
 line([(8,4),(16,9),(24,4)],p[0],3);line([(8,3),(16,8),(24,3)],p[2]);gem(9,8,15,20,p)
def bottle(p):
 poly([(11,4),(20,4),(20,9),(24,13),(25,25),(22,28),(9,28),(6,25),(7,13),(11,9)],p[1]);plate(10,3,11,7,GOLD)
 line([(9,15),(9,24),(12,26)],p[2],2);rect(11,16,20,20,p[0])
def crystal(p):
 gem(4,3,24,26,p);line([(8,13),(15,7),(24,13)],p[2]);line([(15,7),(15,25)],p[0])
def core(p):
 plate(6,6,20,20,STEEL);gem(9,9,14,14,p);rect(4,12,7,19,p[0]);rect(24,12,27,19,p[0])
def star(x,y,p):
 poly([(x,y-8),(x+2,y-2),(x+8,y),(x+2,y+2),(x,y+8),(x-2,y+2),(x-8,y),(x-2,y-2)],p[1]);spark(x,y,p[2])
def shield(x,y,p,w=18,h=22):
 poly([(x,y+2),(x+w//2,y),(x+w,y+2),(x+w-1,y+h-6),(x+w//2,y+h),(x+1,y+h-6)],p[1])
 line([(x+2,y+4),(x+w//2,y+2),(x+w-2,y+4)],p[2],2);line([(x+w//2,y+4),(x+w//2,y+h-3)],p[0],2)
def palm(x,y,p):
 poly([(x-7,y+9),(x-8,y-1),(x-5,y-4),(x-4,y),(x-4,y-9),(x-1,y-10),(x,y-4),(x+1,y-12),(x+4,y-11),(x+4,y-3),(x+6,y-8),(x+8,y-7),(x+7,y+4),(x+4,y+9)],p[1])
 line([(x-4,y+4),(x+2,y+1),(x+5,y+2)],p[2],2)
start('wolf_fang'); fang(15,13,BONE,1.05); line([(7,4),(15,2),(24,5)],COPPER[0],3)
start('twin_egg'); egg(3,7,ICE,13,19);egg(15,4,BONE,13,21);line([(21,12),(24,15),(21,18)],BONE[0])
start('split_fire_stone'); crystal(FIRE);line([(15,4),(12,13),(18,16),(13,25)],INK,2);spark(26,5,FIRE[2])
start('ignition_oil'); bottle(FIRE);flame(16,20)
start('double_edge_talisman'); talisman(BONE);sword(11,17,ICE);sword(18,14,STEEL)
start('flying_sword_case');plate(5,10,21,17,COPPER);rect(7,12,23,16,INK);sword(10,12,ICE);sword(17,12,STEEL);line([(6,22),(24,22)],COPPER[2],2)
start('gu_shell');ell(5,4,25,28,TOXIC[0]);ell(8,6,22,26,TOXIC[1]);line([(16,5),(16,26)],INK,2)
for y in [11,16,21]:line([(8,y),(15,y+2)],TOXIC[2]);line([(17,y+2),(22,y)],TOXIC[0])
start('poison_nail');poly([(9,4),(23,4),(23,9),(19,11),(17,26),(14,29),(12,11),(9,9)],STEEL[1]);line([(14,10),(15,25)],TOXIC[2],2);rect(11,5,21,7,TOXIC[1]);spark(23,21,TOXIC[1])
start('giant_bone_pendant');line([(7,4),(16,9),(25,4)],COPPER[0],3);poly([(9,9),(13,7),(16,10),(19,7),(23,9),(21,15),(18,17),(18,24),(21,26),(19,29),(12,29),(10,26),(13,24),(13,17),(9,15)],BONE[1]);line([(13,11),(15,15),(15,25)],BONE[2],2)
start('shockwave_belt');belt(COPPER);line([(16,10),(19,14),(15,17),(19,21)],GOLD[2],2)
start('reverse_spike_plate');shield(5,4,STEEL,22,24)
for x,y in [(8,10),(16,8),(23,10),(16,20)]:poly([(x-3,y+3),(x,y-5),(x+3,y+3)],STEEL[2])
start('double_shield_clasp');shield(3,5,STEEL,16,19);shield(13,8,ICE,16,19)
start('twin_shadow_marrow');gem(4,5,12,23,VIOLET);gem(16,5,12,23,RED);line([(8,5),(12,3),(20,3),(24,5)],COPPER[2])
start('lingering_shadow_silk');poly([(4,6),(13,3),(25,6),(28,15),(24,25),(13,28),(17,20),(9,17),(12,10),(3,13)],VIOLET[1]);line([(7,7),(18,6),(24,9),(23,15),(16,18)],VIOLET[2],2);line([(18,21),(22,23),(17,26)],VIOLET[0],2)
start('everlight_core');core(TOXIC);line([(19,9),(12,16),(17,16),(13,23)],TOXIC[2],2);spark(26,5,TOXIC[2])
start('thunder_bell');bell(TOXIC);line([(17,10),(12,16),(18,16),(14,22)],TOXIC[2],2)
start('bipolar_pendant');pendant(VIOLET);rect(10,14,15,20,ICE[1]);rect(16,14,21,20,RED[1]);line([(16,10),(16,26)],INK,2)
start('falling_star_iron');poly([(5,12),(13,4),(24,7),(28,16),(23,26),(9,27),(3,21)],STEEL[0]);poly([(7,12),(14,6),(22,10),(21,20),(9,22)],STEEL[1]);star(16,15,GOLD)
start('twin_star_clasp');clasp(ICE,'star');star(7,6,ICE);star(24,24,GOLD)
start('long_day_mirror');ring(5,4,22,24,GOLD);ell(10,9,21,22,ICE[1],None);line([(12,11),(18,11),(20,14)],ICE[2],2);rect(14,25,17,29,COPPER[1])
start('refraction_prism');poly([(16,3),(28,26),(4,26)],ICE[1]);poly([(16,3),(16,25),(4,26)],ICE[2]);line([(16,5),(22,24)],VIOLET[1],2);line([(3,12),(9,15),(21,17),(29,12)],FIRE[2],2)
start('cold_breath_pouch');poly([(10,4),(22,4),(20,10),(26,19),(23,27),(9,27),(5,19),(12,10)],ICE[1]);rect(10,9,22,11,STEEL[0]);spark(16,19,ICE[2]);spark(24,21,ICE[2])
start('spirit_jade');pendant(JADE);line([(13,12),(18,12),(13,17),(18,22),(13,25)],JADE[2],2)
start('double_palm_talisman');talisman(RED);palm(11,18,GOLD);palm(21,17,COPPER)
start('spare_armor_plate');plate(4,4,18,16,STEEL);plate(10,12,18,16,ICE);line([(13,16),(23,16),(23,23)],ICE[2],2)
start('long_burn_cell');cell(FIRE);flame(16,18)
start('flame_wolf_fang');fang(12,13,COPPER,.9);flame(22,18)
start('poison_sword_tassel');sword(16,15,TOXIC);line([(10,22),(6,24),(5,29)],TOXIC[1],2);line([(10,23),(9,29)],TOXIC[2],2);ell(7,20,11,24,GOLD[1])
start('ignition_star_core');ring(4,4,24,24,VIOLET);ell(10,10,21,21,INK);flame(16,16,FIRE)
start('borrowed_shadow_sword');talisman(VIOLET);sword(16,15,VIOLET);spark(25,24,VIOLET[2])
start('blood_thorn_clasp');clasp(RED,'thorn');poly([(9,5),(12,11),(5,11)],BONE[2]);poly([(22,22),(28,22),(23,28)],BONE[2])
start('star_shield_clasp');shield(5,4,ICE,22,24);star(16,15,GOLD)
start('thunder_palm_seal');plate(4,4,24,24,JADE);palm(16,16,GOLD);line([(19,5),(13,13),(19,13),(14,21)],TOXIC[2],2)
start('photon_cell');cell(RED);line([(3,16),(29,16)],FIRE[2],2);line([(5,13),(26,13)],RED[1])
start('split_claw_ring');ring(5,6,22,22,COPPER);fang(9,8,BONE,.48);fang(23,8,BONE,.48)
start('lasting_fire_core');core(FIRE);ring(4,4,24,24,GOLD);flame(16,16)
start('ringing_sword_bell');bell(ICE);sword(18,15,STEEL);spark(5,8,ICE[2])
start('wind_chaser_belt');belt(VIOLET);line([(3,8),(12,8),(17,4)],ICE[2],2);line([(21,26),(28,23),(29,19)],ICE[1],2)
start('star_tide_wheel');ring(3,3,26,26,ICE);line([(16,4),(16,27)],ICE[0],2);line([(4,16),(27,16)],ICE[0],2);star(16,16,GOLD)
start('parallel_cannon_core');plate(5,9,22,18,STEEL);plate(3,3,11,15,ICE);plate(18,3,11,15,ICE);rect(5,5,11,8,INK);rect(20,5,26,8,INK);gem(11,17,10,9,ICE)
start('fallback_attack');sword(16,16,GOLD)
start('fallback_hp');gem(5,3,22,26,RED);rect(13,9,18,22,RED[2]);rect(9,14,22,18,RED[2])
start('fallback_crit');ell(4,8,27,22,GOLD[1]);ell(11,9,20,21,INK);rect(13,12,16,15,GOLD[2])
w=256;h=((len(icons)+7)//8)*32
atlas=Image.new('RGBA',(w,h));frames={}
for i,(id,icon) in enumerate(icons.items()):
 x=(i%8)*32;y=(i//8)*32;atlas.paste(icon,(x,y))
 frames[id]={'frame':{'x':x,'y':y,'w':32,'h':32},'rotated':False,'trimmed':False,'spriteSourceSize':{'x':0,'y':0,'w':32,'h':32},'sourceSize':{'w':32,'h':32}}
atlas.save(OUT/'relic-icons.png')
(OUT/'relic-icons.json').write_text(json.dumps({'frames':frames,'meta':{'image':'relic-icons.png','size':{'w':w,'h':h},'scale':'1'}},indent=2)+'\n')

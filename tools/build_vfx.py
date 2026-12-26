"""Packs Kenney's CC0 particle textures into one 8x4 atlas."""
import sys;from PIL import Image,ImageDraw
SRC,OUT=sys.argv[1:3]
L='smoke_04 smoke_07 smoke_10 fire_01 flame_04 muzzle_02 muzzle_05 star_06 star_09 circle_05 circle_02 dirt_02 scorch_02 spark_02 symbol_01 slash_04 magic_05 smoke_01 fire_02 spark_01 light_03 twirl_02 star_02 trace_06 dirt_03 light_01 muzzle_04 symbol_02 scorch_03 circle_03'.split()
A=Image.new('RGBA',(2048,1024))
for i,n in enumerate(L):A.paste(Image.open(f'{SRC}/{n}.png').convert('RGBA').resize((252,252),3),(i%8*256+2,i//8*256+2))
q=Image.new('RGBA',(256,256));d=ImageDraw.Draw(q);d.rectangle((60,60,196,196),fill='white');A.paste(q,(30%8*256,768))          # confetti
q=Image.new('RGBA',(256,256));d=ImageDraw.Draw(q);d.ellipse((104,20,152,236),fill='white');d.line((128,30,128,246),fill=(160,160,160,255),width=5)
for k in range(8):d.line((128,60+k*20,150-k,44+k*20),fill=(190,190,190,255),width=3)
A.paste(q,(31%8*256,768))   # feather
A.save(OUT,quality=88);print(L.index('scorch_02'))

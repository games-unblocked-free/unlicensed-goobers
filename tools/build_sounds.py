#!/usr/bin/env python3
"""Turns CC0 recordings (see client/public/sfx/sources.json) into the game's mp3 set.
usage: build_sounds.py <dir with zuujis-cc0 opengameart mirrors> <kenney dir> <out sfx> <out music>"""
import sys,subprocess,glob,json,os
from concurrent.futures import ThreadPoolExecutor
OGA,KN,OUT,MUS=sys.argv[1:5]
# name: (source, glob under it, extra ffmpeg filter, max seconds, credit)
def S(n,p):return ('oga',f'opengameart-sound-effect{n}/{p}')
P=lambda r:f'aresample=44100,asetrate=44100*{r},aresample=44100'
X={
# weapons
'ar':(S('-11','gunshot-sounds/**/sks.wav'),P(1.12),.6),'ar_quack':(S('-12','squeak-toy-sounds/**/*squeak2.wav'),P(1.15),.5),
'toaster':(S('-11','gunshot-sounds/**/shotty.wav'),'',.7),'toaster_ding':(S('-11','bell-dingschimes/bell_ding2.wav'),'',1.2),
'sniper':(S('-11','gunshot-sounds/**/mosin.wav'),'',1.0),'bass':(S('-9','cannon-fire/*.ogg'),P(1.1),1.6),
'gum':(S('-8','pop-sounds/**/pop1.ogg'),P(.8),.3),'gum2':(S('-4','pop-sounds-0/**/pop6.wav'),'',.3),
'gum_spin':(S('-4','propeller-cartoon-loop/*_0.ogg'),'',1.7),
'yoink_pull':(S('-12','sci-fi-aliens-and-cows-pack/**/beam-wowow.wav'),'',1.6),'yoink_throw':(S('-12','sound-effects-from-monster-rpg-2/**/push.ogg'),P(.8),.8),
'pistol':(S('-10','gunshots/22 Pistol.wav'),P(.8),.8),'revolver':(S('-10','gunshots/22 Magnum.wav'),P(.72),.8),
'bubble':(S('-9','bubble-sound-effects/**/bubbles-single1.wav'),'',.4),'bubble_pop':(S('-3','squish-sounds-effects/squishpop.mp3'),P(1.3),.4),
'zapray':(S('-12','sci-fi-aliens-and-cows-pack/**/gun-zap.wav'),'',.4),'inflate':(S('-9','balloon-sounds/balloon_inflate_0.ogg'),P(1.4),.9),
'potato':(S('-11','18-random-video-game-sound-effects/**/whoosh.wav'),'',.7),'tick':(('k','kenney_interfacesounds/Audio/tick_002.ogg'),'',.3),
'swing':(S('-12','swishes-sound-pack/**/swish-9.wav'),P(.8),.3),'swing2':(S('-12','swishes-sound-pack/**/swish-7.wav'),P(.7),.3),
'slap':(S('-11','fly-swatter-squish-sound/**/flyswatter2.wav'),'',.6),'splat':(S('-12','8-wet-squish-slurp-impacts/**/impactsplat04*'),'',.9),
'mallet':(S('-12','squeak-toy-sounds/**/*squeak5.wav'),'',.6),'pan':(S('-11','33-metal-clang-sounds-cast-iron-pans/**/*Marker #4.wav'),'',1.3),
'pan2':(S('-11','33-metal-clang-sounds-cast-iron-pans/**/*Marker #12.wav'),'',1.3),
'plunge':(S('','a-slide-pop-sound/*.mp3'),'',.7),'crunch':(S('-8','crunch-sounds-burnt-toast/**/crunch_9.ogg'),'',.9),'crunch2':(S('-8','crunch-sounds-burnt-toast/**/crunch_8.ogg'),'',.6),
# reload parts
'mag_out':(S('-9','gun-reload-sound-effects/**/clipload1.wav'),'',.4),'mag_in':(S('-9','gun-reload-sound-effects/**/clipload2.wav'),'',.4),
'rack':(S('-9','gun-reload-sounds/**/shotguncock_0.wav'),'',.6),'slide':(S('-3','toy-double-barrel-shotgun-sounds/**/*cocked.wav'),'',.5),
'bolt':(S('-9','shotgun-reload-sound-effects/**/Rack.mp3'),'',.9),'shell':(S('-9','gun-reload-sound-effects/**/singlebullet1.wav'),'',.35),
'dry':(S('-3','toy-double-barrel-shotgun-sounds/*left-trigger.wav'),'',.4),'lever':(S('-10','100-cc0-sfx/**/switch_02.ogg'),'',.5),'gulp':(S('-10','40-cc0-water-splash-slime-sfx/**/bubble_01.ogg'),'',.7),
'beads':(S('-12','rpg-sound-pack/**/beads.wav'),'',.5),'pump_air':(S('-12','sound-effects-from-monster-rpg-2/**/Spray.ogg'),P(1.5),.6),
# content pack 1
'bees':(S('-12','sound-effects-from-monster-rpg-2/**/buzz.ogg'),P(1.35),.24),'bowl':(S('-9','cannon-fire/*.ogg'),P(1.7),.7),'bowl_hit':(S('-10','100-cc0-metal-and-wood-sfx/**/wood_slam_02.ogg'),P(1.1),.5),
'strike':(S('-10','100-cc0-metal-and-wood-sfx/**/wood_falling_02.ogg'),P(1.25),1.3),'staple':(S('-10','100-cc0-metal-and-wood-sfx/**/tools_04.ogg'),P(1.2),.16),
'popper':(S('-9','25-cc0-bang-firework-sfx/**/bang_01.ogg'),P(1.35),.6),'firework':(S('-9','25-cc0-bang-firework-sfx/**/fw_02.ogg'),'',1.8),'fuse':(S('-12','sound-effects-from-monster-rpg-2/**/ignite.ogg'),'',1.4),
'chicken':(S('-12','squeak-toy-sounds/**/*squeak3.wav'),P(1.25),.45),'scream':(S('-10','80-cc0-creature-sfx/**/scream_02.ogg'),P(1.5),.8),'umbrella':(S('-12','rpg-sound-pack/**/cloth-heavy.wav'),P(.85),.5),'cloth':(S('-12','rpg-sound-pack/**/cloth.wav'),'',.4),
'drain':(S('-12','sound-effects-from-monster-rpg-2/**/Whirlpool.ogg'),P(1.1),1.7),'step_p1':(('k','kenney_impactsounds/Audio/footstep_wood_000.ogg'),'',.3),'step_p2':(('k','kenney_impactsounds/Audio/footstep_wood_002.ogg'),'',.3),
# impacts, body
'hit':(('k','kenney_impactsounds/Audio/impactSoft_medium_001.ogg'),P(1.2),.3),'crit':(S('-11','bell-dingschimes/bell_ding1.wav'),P(1.7),.5),
'killding':(S('-11','bicycle-sounds/**/bicycle_horn-1.ogg'),P(1.15),.6),
'imp_stone':(('k','kenney_impactsounds/Audio/impactMining_001.ogg'),'',.3),'imp_metal':(('k','kenney_impactsounds/Audio/impactMetal_light_002.ogg'),'',.4),
'imp_wood':(('k','kenney_impactsounds/Audio/impactWood_light_001.ogg'),'',.3),'imp_soft':(('k','kenney_impactsounds/Audio/impactSoft_heavy_002.ogg'),'',.4),
'thud':(('k','kenney_impactsounds/Audio/impactPunch_heavy_001.ogg'),'',.4),'glass':(('k','kenney_impactsounds/Audio/impactGlass_heavy_001.ogg'),'',.8),
'boom':(S('-9','explosions-4/explosion1_0.ogg'),'',1.7),'boom2':(S('-9','explosions-4/explosion3.ogg'),'',1.5),
'step1':(('k','kenney_impactsounds/Audio/footstep_concrete_000.ogg'),'',.3),'step2':(('k','kenney_impactsounds/Audio/footstep_concrete_002.ogg'),'',.3),
'step_g1':(('k','kenney_impactsounds/Audio/footstep_grass_001.ogg'),'',.3),'step_g2':(('k','kenney_impactsounds/Audio/footstep_grass_003.ogg'),'',.3),
'step_w1':(S('-10','40-cc0-water-splash-slime-sfx/**/splash_09.ogg'),'',.35),'step_w2':(S('-10','40-cc0-water-splash-slime-sfx/**/splash_10.ogg'),'',.35),
'splash':(S('-12','6-short-water-splashes/**/water_splash-01.flac'),'',1.1),'jump':(S('-11','jump-landing/Jump 1.wav'),P(1.2),.4),'land':(('k','kenney_impactsounds/Audio/impactPlank_medium_000.ogg'),P(.7),.3),
'boing':(S('-8','boing/boing.flac'),P(1.2),1.2),'slip':(S('-11','18-random-video-game-sound-effects/**/whoosh2.wav'),P(.8),.6),
'balloon':(S('-10','beansjam-mobile*/**/balloon.wav'),P(1.2),2.4),'balloon_pop':(S('-9','balloon-sounds/balloon_pop_0.ogg'),'',.5),'fall':(S('-12','sound-effects-from-monster-rpg-2/**/cartoon_fall.ogg'),'',2),
# goober voices
'v_hurt1':(S('-10','80-cc0-creature-sfx/**/hurt_01.ogg'),P(1.35),.4),'v_hurt2':(S('-10','80-cc0-creature-sfx/**/hurt_03.ogg'),P(1.35),.4),'v_hurt3':(S('-10','80-cc0-creature-sfx/**/hurt_05.ogg'),P(1.35),.4),
'v_die1':(S('-10','80-cc0-creture-sfx-2/**/die_01.ogg'),P(1.25),.5),'v_die2':(S('-10','80-cc0-creture-sfx-2/**/die_03.ogg'),P(1.25),.6),'v_die3':(S('-10','80-cc0-creature-sfx/**/scream_01.ogg'),P(1.3),.8),
'v_cute1':(S('-10','80-cc0-creature-sfx/**/cute_01.ogg'),'',.5),'v_cute2':(S('-10','80-cc0-creature-sfx/**/cute_04.ogg'),'',.5),'v_cute3':(S('-10','80-cc0-creature-sfx/**/cute_09.ogg'),'',.6),
'v_laugh':(S('-6','tiny-creatures-sounds/**/laugh.ogg'),P(1.1),1.7),'v_cry':(S('-6','tiny-creatures-sounds/**/battlecry1.ogg'),P(1.1),.7),'burp':(S('-10','80-cc0-creature-sfx/**/burp_02.ogg'),'',.9),
'ribbit':(S('-3','ribbit-frog-sounds/ribbit_02.mp3'),'',.8),'eat':(S('-10','80-cc0-creature-sfx/**/eat_01.ogg'),'',.6),
# match + ui
'heal':(S('-12','sound-effects-from-monster-rpg-2/**/Heal.ogg'),'',1.2),'spawn':(S('-11','3-pop-sounds/**/pop1.ogg'),'',.4),
'flag':(S('-10','beansjam-mobile*/**/clownshorn.wav'),'',2.2),'flag_lost':(S('-10','fisheefects/uhoh.wav'),'',2),
'cheer':(S('-8','cheers-0/*.ogg'),'',2),'coin':(('k','kenney_rpgaudio/Audio/handleCoins.ogg'),'',.7),'buy':(S('-12','sound-effects-from-monster-rpg-2/**/ching.ogg'),'',1.2),
'ui_click':(('k','kenney_interfacesounds/Audio/click_002.ogg'),'',.2),'ui_hover':(('k','kenney_interfacesounds/Audio/tick_001.ogg'),'',.1),'ui_back':(('k','kenney_interfacesounds/Audio/back_002.ogg'),'',.3),
'ui_err':(('k','kenney_interfacesounds/Audio/error_004.ogg'),'',.4),'stamp':(('k','kenney_impactsounds/Audio/impactPlank_medium_002.ogg'),P(.8),.3),'paper':(('k','kenney_rpgaudio/Audio/bookFlip2.ogg'),'',.6),
'gong':(S('-10','100-cc0-sfx/**/gong_01.ogg'),'',1.4),'moo':(S('-12','sci-fi-aliens-and-cows-pack/**/moo-notification.wav'),'',.95),
}
for n,f in dict(ready='kenney_voiceoverfighter/Audio/prepare_yourself.ogg',begin='kenney_voiceoverfighter/Audio/begin.ogg',win='kenney_voiceoverfighter/Audio/you_win.ogg',lose='kenney_voiceoverfighter/Audio/you_lose.ogg',tie="kenney_voiceoverfighter/Audio/it's_a_tie.ogg",multi='kenney_voiceoverfighter/Audio/multi_kill.ogg',combo='kenney_voiceoverfighter/Audio/combo.ogg',breaker='kenney_voiceoverfighter/Audio/combo_breaker.ogg',time='kenney_voiceoverfighter/Audio/time.ogg',hurry='kenney_voiceoverpack/**/Male/hurry_up.ogg',deathmatch='kenney_voiceoverfighter/Audio/deathmatch.ogg',battle='kenney_voiceoverfighter/Audio/battle_mode.ogg',flawless='kenney_voiceoverfighter/Audio/flawless_victory.ogg').items():
    X['ann_'+n]=(('k',f),'',3)
R={'oga':OGA,'k':KN}
os.makedirs(OUT,exist_ok=True);os.makedirs(MUS,exist_ok=True)
def one(it):
    n,((r,p),f,t)=it
    g=sorted(glob.glob(os.path.join(R[r],p),recursive=True))
    if not g:return n,None
    af='silenceremove=start_periods=1:start_threshold=-42dB,'+(f+',' if f else '')+f'atrim=0:{t},afade=t=out:st={max(0,t-.12)}:d=.12,loudnorm=I=-16:TP=-1.5:LRA=7' if t>3.1 else 'silenceremove=start_periods=1:start_threshold=-42dB,'+(f+',' if f else '')+f'atrim=0:{t},afade=t=out:st={max(0,t*.8)}:d={t*.2},apad=pad_len=2205'
    # peak-normalise: measure first
    m=subprocess.run(['ffmpeg','-v','info','-i',g[0],'-af',af+',volumedetect','-ac','1','-f','null','-'],capture_output=True,text=True).stderr
    pk=[float(l.split('max_volume:')[1].split()[0]) for l in m.splitlines() if 'max_volume' in l]
    subprocess.run(['ffmpeg','-v','error','-y','-i',g[0],'-af',af+f',volume={-1.5-pk[0] if pk else 0}dB','-ac','1','-ar','44100','-b:a','80k','-map_metadata','-1',f'{OUT}/{n}.mp3'],check=True)
    return n,os.path.relpath(g[0],R[r])
with ThreadPoolExecutor(4) as ex: res=dict(ex.map(one,X.items()))
print('missing',[k for k,v in res.items() if not v])
M={'menu':('opengameart-music/apple-cider-juiced/**/apple_cider_loop.wav',0,90),'vote':('opengameart-music/apple-cider-juiced/**/courseselect.wav',0,40),'results':('opengameart-music/apple-cider-juiced/**/results.wav',0,40),
'round1':('opengameart-music-37/medieval-fartbrass/*.ogg',0,130),'round2':('opengameart-music/apple-cider-juiced/**/course_4_loop.wav',0,60),'round3':('opengameart-music/amusement-park-stage/**/*.ogg',0,70),'round4':('opengameart-music/a-respectable-amount-of-bounce/*.ogg',0,80)}
def mus(it):
    n,(p,a,d)=it;g=glob.glob(os.path.join(OGA,p),recursive=True)
    subprocess.run(['ffmpeg','-v','error','-y','-ss',str(a),'-t',str(d),'-i',g[0],'-af','loudnorm=I=-18','-ac','2','-ar','44100','-b:a','96k','-map_metadata','-1',f'{MUS}/{n}.mp3'],check=True);return n
with ThreadPoolExecutor(4) as ex: print(list(ex.map(mus,M.items())))
json.dump(res,open(OUT+'/sources.json','w'),indent=0)
json.dump(sorted(k for k in res if res[k]),open(OUT+'/index.json','w'))

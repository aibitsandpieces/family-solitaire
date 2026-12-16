import json, math, random
root='/home/claude/designs/backs/project'

def prof(fn, step=2.5):
    pts=[]; x=5.0
    while x<=95.001:
        pts.append(f'{x:.1f} {fn(x):.1f}'); x+=step
    return 'M5 145 L'+' L'.join(pts)+' L95 145 Z'
def jag(seed, base, amp, n):
    r=random.Random(seed); xs=[5+i*90/n for i in range(n+1)]
    ys=[base-(amp*r.random() if i%2 else amp*0.25*r.random()) for i in range(n+1)]
    return 'M5 145 L'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in zip(xs,ys))+' L95 145 Z'
def rough(d_pts, seed, j=0.8):
    r=random.Random(seed)
    return ' L'.join(f'{x+r.uniform(-j,j):.1f} {y+r.uniform(-j,j):.1f}' for x,y in d_pts)
def sample(fn, step=2.5):
    out=[]; x=5.0
    while x<=95.001: out.append((x,fn(x))); x+=step
    return out
def rough_hill(fn, seed):
    return 'M5 145 L'+rough(sample(fn),seed)+' L95 145 Z'

def wrap(pid, ground, art, w, h, border='#ffffff'):
    return (f'<svg width="{w}" height="{h}" viewBox="0 0 100 150" role="img" aria-hidden="true" style="display: block; border-radius: {max(3,w//14)}px; box-shadow: 0 2px 8px rgba(0,0,0,0.3)">'
            f'<defs><clipPath id="{pid}c"><rect x="5" y="5" width="90" height="140" rx="4"/></clipPath>'
            f'<filter id="{pid}s" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="-1.3" stdDeviation="1.1" flood-color="#000000" flood-opacity="0.35"/></filter></defs>'
            f'<rect width="100" height="150" rx="7" fill="{border}"/><g clip-path="url(#{pid}c)"><rect x="5" y="5" width="90" height="140" fill="{ground}"/>{art}</g></svg>')

# ---------- Paper cut ----------
def paper(level, pid):
    S=f'filter="url(#{pid}s)"'
    if level==0:
        g='#f6e7c8'; a='<circle cx="68" cy="40" r="12" fill="#f2b84b"/>'
        for y,amp,ph,c in [(78,6,0,'#b5d1a6'),(96,7,1.5,'#8cb87f'),(114,6,3,'#62965f'),(130,5,4.2,'#3f6f47')]:
            a+=f'<path d="{prof(lambda x: y+amp*math.sin(x/11+ph))}" fill="{c}" {S}/>'
    elif level==1:
        g='#dcebe7'; a='<circle cx="50" cy="38" r="10" fill="#f7d58a"/>'
        for off,c in [(0,'#a9cfc3'),(18,'#79b0a0'),(36,'#4f8c7c')]:
            a+=f'<path d="{prof(lambda x: 58+off+1.1*abs(x-50)*(1-off/80)-4*math.sin(x/7))}" fill="{c}" {S}/>'
        a+=f'<path d="M50 145 C 40 130 60 122 50 108 C 46 102 52 98 50 94 L53 94 C 56 100 50 104 55 110 C 66 124 46 132 58 145 Z" fill="#e9f5f8" {S}/>'
    elif level==2:
        g='#e8e5f2'; a=''
        for i,(base,amp,c) in enumerate([(70,26,'#c3bfe0'),(92,24,'#9893c6'),(112,20,'#6f6aa8'),(130,12,'#4a4680')]):
            a+=f'<path d="{jag(10+i,base,amp,10)}" fill="{c}" {S}/>'
    else:
        g='#2c3550'
        a='<path d="M50 14 L52.4 20 L58.8 20.4 L53.8 24.4 L55.4 30.6 L50 27 L44.6 30.6 L46.2 24.4 L41.2 20.4 L47.6 20 Z" fill="#f2c14e"/>'
        a+=f'<path d="M5 145 L5 110 L50 40 L95 110 L95 145 Z" fill="#7d8fb8" {S}/>'
        a+=f'<path d="M50 40 L63 60 L57 57 L52 63 L46 57 L38 61 Z" fill="#f4efe6" {S}/>'
        a+=f'<path d="{prof(lambda x: 118+5*math.sin(x/9))}" fill="#56658c" {S}/>'
        a+=f'<path d="{prof(lambda x: 134+3*math.sin(x/6+1))}" fill="#3a4566" {S}/>'
    return g,a

# ---------- Lino print ----------
INK='#1f4e5a'; RUST='#c4553a'; PAPER='#f2e8d5'
def hatch(y0,y1,seed):
    r=random.Random(seed); s=''
    for y in range(y0,y1,6):
        x=5+r.uniform(0,6)
        while x<92:
            L=r.uniform(6,14); s+=f'<path d="M{x:.1f} {y+r.uniform(-.6,.6):.1f} L{min(95,x+L):.1f} {y+r.uniform(-.6,.6):.1f}" stroke="{INK}" stroke-width="1.3" stroke-linecap="round"/>'
            x+=L+r.uniform(4,8)
    return s
def carve(fn,offs,seed):
    return ''.join(f'<path d="M{rough([(x,fn(x)+o) for x,_ in sample(fn,5) if 8<x<92],seed+o)}" transform="translate(0 0)" stroke="{PAPER}" stroke-width="1.1" fill="none" stroke-linecap="round"/>'.replace('d="M','d="M',1) for o in offs)
def lino(level,pid):
    a=''
    if level==0:
        a+=hatch(14,70,1)+f'<circle cx="68" cy="40" r="13" fill="{RUST}"/><circle cx="68" cy="40" r="8" fill="none" stroke="{PAPER}" stroke-width="1.2"/>'
        f1=lambda x: 88+7*math.sin(x/12); a+=f'<path d="{rough_hill(f1,3)}" fill="{INK}"/>'+carve(f1,[8,16,26,38],5)
    elif level==1:
        a+=hatch(14,60,2)+f'<circle cx="50" cy="34" r="9" fill="{RUST}"/>'
        f1=lambda x: 62+1.3*abs(x-50); a+=f'<path d="{rough_hill(f1,4)}" fill="{INK}"/>'+carve(f1,[10,22,36],7)
        a+=f'<path d="M50 145 C 42 132 58 124 50 112 C 47 106 51 102 50 98 L52 98 C 54 104 49 108 54 114 C 63 126 47 134 56 145 Z" fill="{PAPER}"/>'
    elif level==2:
        a+=f'<rect x="5" y="5" width="90" height="40" fill="{RUST}"/>'+''.join(f'<path d="M5 {y} L95 {y}" stroke="{PAPER}" stroke-width="0.9" opacity="0.7"/>' for y in range(12,45,8))
        a+=hatch(50,80,3)
        a+=f'<path d="{jag(21,100,40,8)}" fill="{INK}"/>'
        a+=''.join(f'<path d="M{x} {y} l6 -9 l6 9" stroke="{PAPER}" stroke-width="1.1" fill="none"/>' for x,y in [(18,108),(40,100),(62,110),(76,98),(28,124),(54,128),(72,126)])
    else:
        a+=hatch(14,135,4)
        a+=f'<path d="M5 145 L{rough([(5,122),(30,84),(50,36),(70,84),(95,122)],9,1.0)} L95 145 Z" fill="{INK}"/>'
        a+=f'<path d="M50 36 L62 60 L56 56 L50 64 L44 56 L38 60 Z" fill="{PAPER}"/>'
        a+=''.join(f'<path d="M{50-k} {40+k*2.2} L{40-k*0.6} {84+k}" stroke="{PAPER}" stroke-width="1" fill="none"/>' for k in (6,12,18))
        a+=f'<path d="M50 36 L50 22" stroke="{RUST}" stroke-width="1.6"/><path d="M50 22 L60 25 L50 28 Z" fill="{RUST}"/>'
    return PAPER,a

# ---------- Vintage poster ----------
def poster(level,pid):
    skies=[('#bfe3e0','#f7e6b5'),('#a8d5e2','#f1e3c3'),('#e9c46a','#e76f51'),('#0f1d3a','#3b4f7a')]
    t,b=skies[level]
    a=f'<defs><linearGradient id="{pid}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{t}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs><rect x="5" y="5" width="90" height="140" fill="url(#{pid}g)"/>'
    if level==0:
        a+='<circle cx="50" cy="70" r="22" fill="#f9c74f"/>'
        for y,amp,ph,c in [(80,5,0.5,'#a7c957'),(98,6,2,'#6a994e'),(118,5,3.5,'#386641')]:
            a+=f'<path d="{prof(lambda x: y+amp*math.sin(x/13+ph))}" fill="{c}"/>'
    elif level==1:
        a+='<circle cx="50" cy="52" r="14" fill="#fff4d6"/>'
        a+=f'<path d="{prof(lambda x: 60+1.3*abs(x-50))}" fill="#6d9dc5"/><path d="{prof(lambda x: 84+1.0*abs(x-50))}" fill="#3d6b8f"/>'
        a+='<path d="M47 145 L50 92 L53 145 Z" fill="#e8f4f8"/>'
        a+=''.join(f'<path d="M{x} {y} l4 -10 l4 10 Z" fill="#1f3a52"/>' for x,y in [(16,124),(24,128),(70,126),(78,122)])
    elif level==2:
        a+='<circle cx="50" cy="58" r="16" fill="#fbe8a6" opacity="0.9"/>'
        for i,(base,amp,c) in enumerate([(84,28,'#9c6b8a'),(104,24,'#6d597a'),(124,18,'#4b3f63'),(138,8,'#2f2a45')]):
            a+=f'<path d="{jag(30+i,base,amp,8)}" fill="{c}"/>'
    else:
        a+=''.join(f'<circle cx="{x}" cy="{y}" r="0.9" fill="#ffffff"/>' for x,y in [(18,20),(80,16),(30,40),(72,44),(14,60),(88,62)])
        a+='<path d="M50 18 L52.4 24 L58.8 24.4 L53.8 28.4 L55.4 34.6 L50 31 L44.6 34.6 L46.2 28.4 L41.2 24.4 L47.6 24 Z" fill="#f2c14e"/>'
        a+='<path d="M5 145 L50 48 L95 145 Z" fill="#c9d6ea"/><path d="M50 48 L95 145 L58 145 Z" fill="#8fa3c4"/>'
        a+='<path d="M50 48 L60 70 L53 66 L48 72 L44 66 L40 70 Z" fill="#ffffff"/>'
    a+='<rect x="9" y="9" width="82" height="132" rx="2" fill="none" stroke="#fdf6e3" stroke-width="1.4"/>'
    return '#000000',a

# ---------- Art Deco ----------
GOLD='#d4af37'
def deco(level,pid):
    grounds=['#1d3b2a','#123b44','#2a1f3d','#14213d']
    half=''
    if level==0:
        for y in (22,36,50):
            half+=''.join(f'<path d="M{x-7} {y} A7 7 0 0 1 {x+7} {y}" stroke="{GOLD}" stroke-width="1" fill="none"/>' for x in range(16,90,14))
    elif level==1:
        half+=''.join(f'<path d="M12 {y} L50 {y+22} L88 {y}" stroke="{GOLD}" stroke-width="1.1" fill="none"/>' for y in (14,26,38,50))
    elif level==2:
        for y in (24,40,56):
            half+='<path d="M10 '+str(y)+''.join(f' L{x+6} {y-8} L{x+12} {y}' for x in range(10,88,12))+f'" stroke="{GOLD}" stroke-width="1" fill="none"/>'
    else:
        half+=''.join(f'<path d="M14 72 L50 {t} L86 72" stroke="{GOLD}" stroke-width="1.1" fill="none"/>' for t in (18,32,46,58))
        half+=f'<path d="M50 9 L51.6 13 L56 13.3 L52.6 16 L53.7 20.3 L50 17.8 L46.3 20.3 L47.4 16 L44 13.3 L48.4 13 Z" fill="{GOLD}"/>'
    rays=''.join(f'<path d="M50 75 L{50+60*math.cos(t):.1f} {75+60*math.sin(t):.1f}" stroke="{GOLD}" stroke-width="0.35" opacity="0.5"/>' for t in [math.pi*(i/12) for i in range(24)])
    a=rays+f'<g>{half}</g><g transform="rotate(180 50 75)">{half}</g>'
    a+=f'<circle cx="50" cy="75" r="8" fill="{grounds[level]}" stroke="{GOLD}" stroke-width="1.2"/><circle cx="50" cy="75" r="4" fill="{GOLD}"/>'
    a+=f'<rect x="9" y="9" width="82" height="132" fill="none" stroke="{GOLD}" stroke-width="1"/><rect x="12" y="12" width="76" height="126" fill="none" stroke="{GOLD}" stroke-width="0.4"/>'
    return grounds[level],a

STYLES=[('paper','Paper cut','Layers of paper with soft shadows between them.',paper),
        ('lino','Lino print','Two inks carved by hand on cream paper.',lino),
        ('poster','Travel poster','Big simple shapes and a glowing sky, like an old railway poster.',poster),
        ('deco','Art Deco','A gold pattern, the same either way up.',deco)]
LEVELS=['Foothills','Valley','Ridge','Summit']

def card(kind,fn,lvl,w,h,tag):
    pid=f'{kind}{lvl}{tag}'
    g,a=fn(lvl,pid)
    if kind=='poster': g='#f7e6b5'
    return wrap(pid,g,a,w,h)

rows=''
for kind,name,desc,fn in STYLES:
    big=''.join(f'<figure style="margin: 0; display: flex; flex-direction: column; gap: 8px; align-items: center">{card(kind,fn,i,110,165,"b")}<figcaption style="font-size: 13px; color: #2b2a26; font-weight: 600">{LEVELS[i]}</figcaption></figure>' for i in range(4))
    mini=''.join(card(kind,fn,i,38,57,'m') for i in range(4))
    rows+=f'''<div style="display: flex; align-items: center; gap: 24px">
<div style="width: 190px; flex-shrink: 0; display: flex; flex-direction: column; gap: 6px">
<h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 600; font-size: 22px; color: #2b2a26">{name}</h2>
<p style="margin: 0; font-size: 14px; line-height: 1.4; color: #6b6458">{desc}</p>
</div>
<div style="display: flex; gap: 16px">{big}</div>
<div style="width: 230px; box-sizing: border-box; padding: 14px; border-radius: 12px; background: radial-gradient(ellipse at 50% 40%, #2a7339 0%, #20592c 60%, #17431f 100%); display: flex; flex-direction: column; gap: 10px">
<p style="margin: 0; font-size: 12px; color: #ffffff; font-weight: 600">Real size on your phone</p>
<div style="display: flex; gap: 10px">{mini}</div>
</div>
</div>'''

W,H=1100,1020
HEAD=open(f'{root}/Main.dc.html').read().split('<div style="width: 800px')[0].replace('<title>A walk up a mountain</title>','<title>Four styles for the card backs</title>')
body=f'''<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: 32px 40px; background: #f4efe6; display: flex; flex-direction: column; gap: 26px; font-family: Inter, sans-serif">
<div style="display: flex; flex-direction: column; gap: 6px">
<h1 style="margin: 0; font-family: Fraunces, serif; font-weight: 600; font-size: 30px; color: #2b2a26">Four styles, one theme</h1>
<p style="margin: 0; font-size: 15px; color: #6b6458">The mountain backs drawn four ways. Pick the style you like and all 16 backs will be redrawn in it.</p>
</div>
{rows}
</div>'''
TAIL=f'''
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{W},"height":{H}}}}}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
open(f'{root}/Styles.dc.html','w').write(HEAD+body+TAIL)
c=json.load(open(f'{root}/canvas.json'))
c['boards']['Styles.dc.html']={"x":880,"y":800,"w":W,"h":H,"title":"Four styles for the card backs"}
if 'Styles.dc.html' not in c['order']: c['order'].append('Styles.dc.html')
json.dump(c,open(f'{root}/canvas.json','w'),indent=1)
print(len(open(f'{root}/Styles.dc.html').read()))

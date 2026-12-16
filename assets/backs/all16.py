import json, math, random
src=open('/home/claude/designs/scripts/styles.py').read().split("rows=''")[0]
exec(src)

# ---- Through the day, travel poster ----
def poster_day(level,pid):
    skies=[('#fde2c4','#f4a582'),('#8ecae6','#e8f6fc'),('#ffd166','#f4a261'),('#0f1d3a','#5b4b8a')]
    t,b=skies[level]
    a=f'<defs><linearGradient id="{pid}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{t}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs><rect x="5" y="5" width="90" height="140" fill="url(#{pid}g)"/>'
    if level==0:
        a+='<circle cx="50" cy="98" r="22" fill="#ffe8a3"/>'
        a+=''.join(f'<path d="M50 98 L{50+48*math.cos(th):.1f} {98-48*math.sin(th):.1f}" stroke="#fff4dc" stroke-width="2.2" opacity="0.6"/>' for th in [math.pi*i/8 for i in range(1,8)])
        a+='<rect x="5" y="98" width="90" height="47" fill="#d9775b"/><rect x="5" y="104" width="90" height="3" fill="#f4a582" opacity="0.7"/><rect x="5" y="112" width="90" height="2" fill="#f4a582" opacity="0.5"/>'
        a+=f'<path d="{prof(lambda x: 124+4*math.sin(x/10))}" fill="#9c4a3a"/>'
    elif level==1:
        a+='<circle cx="68" cy="36" r="12" fill="#f9c74f"/>'
        a+='<g fill="#ffffff"><ellipse cx="30" cy="58" rx="17" ry="7"/><ellipse cx="38" cy="53" rx="10" ry="8"/><ellipse cx="66" cy="78" rx="15" ry="6"/><ellipse cx="72" cy="74" rx="8" ry="6"/></g>'
        for y,amp,ph,c in [(98,6,0.5,'#a7c957'),(114,6,2,'#6a994e'),(130,4,3.5,'#386641')]:
            a+=f'<path d="{prof(lambda x: y+amp*math.sin(x/13+ph))}" fill="{c}"/>'
    elif level==2:
        a+='<circle cx="50" cy="50" r="18" fill="#fff1c1"/>'
        for y,amp,ph,c in [(96,4,0.3,'#e9a23b'),(112,5,1.8,'#c97c2e'),(128,4,3.1,'#9a5b22')]:
            a+=f'<path d="{prof(lambda x: y+amp*math.sin(x/14+ph))}" fill="{c}"/>'
        a+=''.join(f'<path d="M{x} 128 L{x} 116" stroke="#5a3415" stroke-width="1.4"/><circle cx="{x}" cy="114" r="5" fill="#6b4a1f"/>' for x in (24,74))
    else:
        a+=''.join(f'<circle cx="{x}" cy="{y}" r="1" fill="#ffffff"/>' for x,y in [(18,18),(80,16),(30,36),(76,48),(14,60),(88,70),(40,20)])
        a+=f'<mask id="{pid}k"><rect x="0" y="0" width="100" height="150" fill="#ffffff"/><circle cx="66" cy="46" r="14" fill="#000000"/></mask><circle cx="58" cy="52" r="16" fill="#f2e3b3" mask="url(#{pid}k)"/>'
        for y,amp,ph,c in [(104,6,1,'#3d3566'),(122,5,2.5,'#2a2448'),(136,3,4,'#1a1630')]:
            a+=f'<path d="{prof(lambda x: y+amp*math.sin(x/12+ph))}" fill="{c}"/>'
        a+='<rect x="68" y="110" width="9" height="8" fill="#1a1630"/><rect x="70.5" y="112" width="3" height="3" fill="#f9c74f"/>'
    a+='<rect x="9" y="9" width="82" height="132" rx="2" fill="none" stroke="#fdf6e3" stroke-width="1.4"/>'
    return '#f7e6b5',a

# ---- Garden, lino print ----
def lino_garden(level,pid):
    a=''
    soil=lambda x: 112+3*math.sin(x/9)
    if level==0:
        a+=hatch(14,100,11)
        a+=f'<path d="{rough_hill(soil,12)}" fill="{INK}"/>'+carve(soil,[8,16,24],13)
        a+=f'<ellipse cx="50" cy="62" rx="15" ry="22" fill="{RUST}" transform="rotate(-18 50 62)"/><path d="M45 48 Q 50 62 47 78" stroke="{PAPER}" stroke-width="1.3" fill="none"/>'
        a+=''.join(f'<ellipse cx="{x}" cy="{y}" rx="2.2" ry="3.4" fill="{PAPER}"/>' for x,y in [(22,124),(44,130),(68,122),(80,134)])
    elif level==1:
        a+=hatch(14,96,14)+f'<circle cx="74" cy="32" r="9" fill="{RUST}"/>'
        a+=f'<path d="{rough_hill(soil,15)}" fill="{INK}"/>'+carve(soil,[9,19],16)
        for x in (28,52,74):
            a+=f'<path d="M{x} 112 L{x} 86" stroke="{INK}" stroke-width="2.4"/><path d="M{x} 92 q -12 -4 -14 -16 q 12 2 14 16 Z" fill="{INK}"/><path d="M{x} 92 q 12 -4 14 -16 q -12 2 -14 16 Z" fill="{INK}"/><path d="M{x} 91 l-8 -9 M{x} 91 l8 -9" stroke="{PAPER}" stroke-width="0.9"/>'
    elif level==2:
        a+=hatch(14,128,17)
        a+=f'<path d="M50 140 L50 82" stroke="{INK}" stroke-width="3"/><path d="M50 116 q -18 -2 -22 -16 q 16 0 22 16 Z" fill="{INK}"/><path d="M50 106 q 18 -2 22 -16 q -16 0 -22 16 Z" fill="{INK}"/>'
        a+=''.join(f'<ellipse cx="{50+14*math.cos(t):.1f}" cy="{60+14*math.sin(t):.1f}" rx="11" ry="7" fill="{RUST}" transform="rotate({math.degrees(t):.0f} {50+14*math.cos(t):.1f} {60+14*math.sin(t):.1f})"/>' for t in [2*math.pi*i/6 for i in range(6)])
        a+=f'<circle cx="50" cy="60" r="8" fill="{INK}"/><circle cx="50" cy="60" r="4" fill="none" stroke="{PAPER}" stroke-width="1.1"/>'
    else:
        a+=hatch(14,130,18)
        ground=lambda x: 130+2*math.sin(x/8)
        a+=f'<path d="{rough_hill(ground,19)}" fill="{INK}"/>'
        for cx in (30,70):
            a+=f'<path d="M{cx} 132 L{cx} 96" stroke="{INK}" stroke-width="4"/><circle cx="{cx}" cy="80" r="21" fill="{INK}"/>'
            a+=f'<path d="M{cx-12} 74 q 12 -8 24 0 M{cx-14} 86 q 14 -8 28 0" stroke="{PAPER}" stroke-width="1" fill="none"/>'
            a+=''.join(f'<circle cx="{cx+dx}" cy="{80+dy}" r="3.4" fill="{RUST}"/>' for dx,dy in [(-9,-8),(7,-12),(10,4),(-5,9),(0,-2)])
    return PAPER,a

# ---- Seasons, bold Art Deco ----
def deco_season(level,pid):
    G='#e2bf5a'
    grounds=['#245c4c','#1f5f8b','#7a2e12','#1f3b5c']
    acc=['#f2a7c3','#f9c74f','#f2a03d','#e3f2fd'][level]
    g=grounds[level]
    half=(f'<path d="M36 5 A14 14 0 0 0 64 5 Z" fill="{acc}"/>'
          f'<path d="M28 5 A22 22 0 0 0 72 5" stroke="{G}" stroke-width="1.8" fill="none"/>'
          f'<path d="M20 5 A30 30 0 0 0 80 5" stroke="{G}" stroke-width="1.2" fill="none"/>'
          f'<path d="M5 5 L17 5 A12 12 0 0 1 5 17 Z" fill="{G}"/><path d="M95 5 L83 5 A12 12 0 0 0 95 17 Z" fill="{G}"/>'
          f'<path d="M18 62 L50 44 L82 62" stroke="{acc}" stroke-width="2" fill="none"/><path d="M24 66 L50 52 L76 66" stroke="{G}" stroke-width="1.2" fill="none"/>')
    a=f'<g>{half}</g><g transform="rotate(180 50 75)">{half}</g>'
    a+=f'<circle cx="50" cy="75" r="17" fill="{g}" stroke="{G}" stroke-width="2"/>'
    if level==0:
        a+=''.join(f'<circle cx="{50+6*math.cos(t):.1f}" cy="{75+6*math.sin(t):.1f}" r="5" fill="{acc}"/>' for t in [2*math.pi*i/5-math.pi/2 for i in range(5)])+f'<circle cx="50" cy="75" r="3.4" fill="{G}"/>'
    elif level==1:
        a+=''.join(f'<path d="M{50+8*math.cos(t-0.25):.1f} {75+8*math.sin(t-0.25):.1f} L{50+14*math.cos(t):.1f} {75+14*math.sin(t):.1f} L{50+8*math.cos(t+0.25):.1f} {75+8*math.sin(t+0.25):.1f} Z" fill="{acc}"/>' for t in [2*math.pi*i/8 for i in range(8)])+f'<circle cx="50" cy="75" r="7" fill="{acc}"/>'
    elif level==2:
        a+=f'<path d="M50 62 C 62 68 62 82 50 89 C 38 82 38 68 50 62 Z" fill="{acc}"/><path d="M50 64 L50 90" stroke="{g}" stroke-width="1.4"/>'+''.join(f'<path d="M50 {y} L{50+s*6} {y-5}" stroke="{g}" stroke-width="1.1"/>' for y in (72,79) for s in (-1,1))
    else:
        a+=''.join(f'<path d="M50 75 L{50+12*math.cos(t):.1f} {75+12*math.sin(t):.1f}" stroke="{acc}" stroke-width="2.4" stroke-linecap="round"/>' for t in [math.pi*i/3+math.pi/6 for i in range(6)])+f'<circle cx="50" cy="75" r="3" fill="{acc}"/>'
    a+=f'<rect x="9" y="9" width="82" height="132" fill="none" stroke="{G}" stroke-width="1.8"/>'
    return g,a

# ---- Garden, paper cut ----
def paper_garden(level,pid):
    S=f'filter="url(#{pid}s)"'
    soil=[('#a9774f',100),('#8a5a36',116),('#6b4226',132)]
    def soils(): return ''.join(f'<path d="{prof(lambda x,y=y: y+3*math.sin(x/9+y))}" fill="{c}" {S}/>' for c,y in soil)
    if level==0:
        g='#f3ead6'; a='<circle cx="70" cy="38" r="12" fill="#f2b84b"/>'+soils()
        a+=f'<ellipse cx="50" cy="124" rx="7" ry="10" fill="#e2c391" transform="rotate(-15 50 124)" {S}/><path d="M50 134 q -3 5 -8 6" stroke="#e2c391" stroke-width="1.6" fill="none"/>'
    elif level==1:
        g='#e6f0dc'; a='<circle cx="72" cy="34" r="11" fill="#f7d58a"/>'
        a+=f'<rect x="48.2" y="74" width="3.6" height="30" rx="1.5" fill="#6a994e" {S}/>'
        a+=f'<path d="M50 82 q -22 -2 -26 -20 q 20 0 26 20 Z" fill="#8cc084" {S}/><path d="M50 78 q 22 -4 26 -24 q -20 2 -26 24 Z" fill="#6a994e" {S}/>'
        a+=soils()
    elif level==2:
        g='#fbe7ec'
        for y,amp,ph,c in [(112,5,0.5,'#b5d1a6'),(126,4,2,'#7fae7a')]:
            a=(a if level==2 and y!=112 else '')+f'<path d="{prof(lambda x,y=y,amp=amp,ph=ph: y+amp*math.sin(x/12+ph))}" fill="{c}" {S}/>'
        a=f'<path d="{prof(lambda x: 112+5*math.sin(x/12+0.5))}" fill="#b5d1a6" {S}/>'
        a+=f'<rect x="48.5" y="66" width="3" height="74" rx="1.5" fill="#5a8f4e" {S}/><path d="M50 112 q -20 -2 -24 -16 q 18 0 24 16 Z" fill="#7fae7a" {S}/><path d="M50 102 q 20 -2 24 -16 q -18 0 -24 16 Z" fill="#5a8f4e" {S}/>'
        a+=''.join(f'<ellipse cx="{50+13*math.cos(t):.1f}" cy="{58+13*math.sin(t):.1f}" rx="12" ry="8" fill="#f2a7c3" transform="rotate({math.degrees(t):.0f} {50+13*math.cos(t):.1f} {58+13*math.sin(t):.1f})" {S}/>' for t in [2*math.pi*i/6 for i in range(6)])
        a+=''.join(f'<ellipse cx="{50+7*math.cos(t):.1f}" cy="{58+7*math.sin(t):.1f}" rx="7" ry="4.5" fill="#e77fa3" transform="rotate({math.degrees(t):.0f} {50+7*math.cos(t):.1f} {58+7*math.sin(t):.1f})" {S}/>' for t in [2*math.pi*i/6+0.5 for i in range(6)])
        a+=f'<circle cx="50" cy="58" r="5" fill="#f2c14e" {S}/>'
        a+=f'<path d="{prof(lambda x: 132+3*math.sin(x/8))}" fill="#5a8f4e" {S}/>'
    else:
        g='#e8f0e0'; a=f'<path d="{prof(lambda x: 112+5*math.sin(x/12))}" fill="#b5d1a6" {S}/>'
        for cx,cy in ((30,78),(70,74)):
            a+=f'<path d="M{cx-3} 134 L{cx-2} {cy+12} L{cx+2} {cy+12} L{cx+3} 134 Z" fill="#7a4e2d" {S}/>'
            a+=f'<circle cx="{cx}" cy="{cy}" r="20" fill="#7fae7a" {S}/><circle cx="{cx+3}" cy="{cy+4}" r="14" fill="#5a8f4e" {S}/>'
            a+=''.join(f'<circle cx="{cx+dx}" cy="{cy+dy}" r="3.2" fill="#d1495b" {S}/>' for dx,dy in [(-10,-8),(8,-12),(11,5),(-6,10),(1,-1)])
        a+=f'<path d="{prof(lambda x: 132+3*math.sin(x/8+1))}" fill="#5a8f4e" {S}/>'
    return g,a

# ---- Seasons, stained glass ----
LEAD='#2b2a26'
def glass_season(level,pid):
    pals=[['#cfe8c4','#b5d9e8','#e3f0d0','#a8d5c4','#d8ecdf'],
          ['#5fb7d4','#3d9ac0','#7fcbe0','#2f86b0','#9ad7e6'],
          ['#f2c14e','#e9b04a','#f6d98c','#dba543','#f0c46a'],
          ['#9fb8d8','#c9d8ec','#7b9cc6','#e3ecf6','#5f80b0']][level]
    r=random.Random(40+level)
    xs=[5,23,41,59,77,95]; ys=[5+i*20 for i in range(8)]
    P={}
    for i,x in enumerate(xs):
        for j,y in enumerate(ys):
            jx=0 if i in (0,len(xs)-1) else r.uniform(-5,5); jy=0 if j in (0,len(ys)-1) else r.uniform(-5,5)
            P[i,j]=(x+jx,y+jy)
    a=''
    for i in range(len(xs)-1):
        for j in range(len(ys)-1):
            q=[P[i,j],P[i+1,j],P[i+1,j+1],P[i,j+1]]
            a+='<path d="M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in q)+f' Z" fill="{r.choice(pals)}" stroke="{LEAD}" stroke-width="1.3" stroke-linejoin="round"/>'
    st=f'stroke="{LEAD}" stroke-width="1.6" stroke-linejoin="round"'
    if level==0:
        a+=f'<path d="M50 75 q -26 10 -30 34 q 24 -4 30 -34 Z" fill="#6a994e" {st}/><path d="M50 75 q 26 10 30 34 q -24 -4 -30 -34 Z" fill="#8cc084" {st}/>'
        a+=''.join(f'<ellipse cx="{50+12*math.cos(t):.1f}" cy="{62+12*math.sin(t):.1f}" rx="11" ry="8" fill="{["#f2a7c3","#e77fa3"][k%2]}" transform="rotate({math.degrees(t):.0f} {50+12*math.cos(t):.1f} {62+12*math.sin(t):.1f})" {st}/>' for k,t in enumerate([2*math.pi*i/5-math.pi/2 for i in range(5)]))
        a+=f'<circle cx="50" cy="62" r="6" fill="#f9c74f" {st}/>'
    elif level==1:
        a+=''.join(f'<path d="M{50+15*math.cos(t-0.22):.1f} {75+15*math.sin(t-0.22):.1f} L{50+32*math.cos(t):.1f} {75+32*math.sin(t):.1f} L{50+15*math.cos(t+0.22):.1f} {75+15*math.sin(t+0.22):.1f} Z" fill="{["#f9c74f","#f4a261"][k%2]}" {st}/>' for k,t in enumerate([2*math.pi*i/12 for i in range(12)]))
        a+=f'<circle cx="50" cy="75" r="16" fill="#fcd34d" {st}/><circle cx="50" cy="75" r="8" fill="#fde68a" {st}/>'
    elif level==2:
        a+=f'<path d="M40 52 C 60 54 66 76 56 96 C 38 90 30 68 40 52 Z" fill="#d9622b" {st} transform="rotate(-30 50 75)"/>'
        a+=f'<path d="M52 44 C 74 56 74 90 52 108 C 30 90 30 56 52 44 Z" fill="#b02e2e" {st}/><path d="M52 50 L52 118" {st} fill="none"/>'
        a+=''.join(f'<path d="M52 {y} L{52+s*13} {y-9}" {st} fill="none"/>' for y in (66,80,94) for s in (-1,1))
    else:
        for t in [math.pi*i/3 for i in range(6)]:
            a+=f'<g transform="rotate({math.degrees(t):.0f} 50 75)"><rect x="47.5" y="45" width="5" height="30" fill="#ffffff" {st}/><path d="M50 54 L42 46 L45 44 L50 49 L55 44 L58 46 Z" fill="#ffffff" {st}/></g>'
        a+=f'<path d="'+'M'+' L'.join(f'{50+8*math.cos(t):.1f} {75+8*math.sin(t):.1f}' for t in [math.pi*i/3+math.pi/6 for i in range(6)])+f' Z" fill="#e3f2fd" {st}/>'
    a+=f'<rect x="7" y="7" width="86" height="136" fill="none" stroke="{LEAD}" stroke-width="2.4"/>'
    return '#ffffff',a

THEMES=[('Mountain','A walk up a mountain','Lino print',lino,['Foothills','Valley','Ridge','Summit']),
        ('Seasons','The seasons','Stained glass',glass_season,['Spring','Summer','Autumn','Winter']),
        ('Day','Through the day','Travel poster',poster_day,['Dawn','Morning','Afternoon','Evening']),
        ('Garden','A garden growing','Paper cut',paper_garden,['Seed','Sprout','Bloom','Orchard'])]
def c2(key,fn,lvl,w,h,tag):
    pid=f'a{key}{lvl}{tag}'; g,a=fn(lvl,pid); return wrap(pid,g,a,w,h)
rows=''
for key,title,style,fn,names in THEMES:
    big=''.join(f'<figure style="margin: 0; width: 120px; display: flex; flex-direction: column; gap: 8px; align-items: center">{c2(key,fn,i,110,165,"b")}<figcaption style="font-size: 12px; color: #2b2a26; font-weight: 600">Level {i+1}: {names[i]}</figcaption></figure>' for i in range(4))
    mini=''.join(c2(key,fn,i,38,57,'m') for i in range(4))
    rows+=f'''<div style="display: flex; align-items: center; gap: 24px">
<div style="width: 190px; flex-shrink: 0; display: flex; flex-direction: column; gap: 6px">
<h2 style="margin: 0; font-family: Fraunces, serif; font-weight: 600; font-size: 22px; color: #2b2a26">{title}</h2>
<p style="margin: 0; font-size: 14px; line-height: 1.4; color: #6b6458">{style}</p>
</div>
<div style="display: flex; gap: 8px">{big}</div>
<div style="width: 230px; box-sizing: border-box; padding: 14px; border-radius: 12px; background: radial-gradient(ellipse at 50% 40%, #2a7339 0%, #20592c 60%, #17431f 100%); display: flex; flex-direction: column; gap: 10px">
<p style="margin: 0; font-size: 12px; color: #ffffff; font-weight: 600">Real size on your phone</p>
<div style="display: flex; gap: 10px">{mini}</div>
</div>
</div>'''
W,H=1100,1000
HEAD=open(f'{root}/Main.dc.html').read().split('<div style="width: 800px')[0].replace('<title>A walk up a mountain</title>','<title>All 16 card backs</title>')
body=f'''<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: 32px 40px; background: #f4efe6; display: flex; flex-direction: column; gap: 26px; font-family: Inter, sans-serif">
<div style="display: flex; flex-direction: column; gap: 6px">
<h1 style="margin: 0; font-family: Fraunces, serif; font-weight: 600; font-size: 30px; color: #2b2a26">All 16 card backs, one style per theme</h1>
<p style="margin: 0; font-size: 15px; color: #6b6458">Each level you finish unlocks its back. The theme you choose in Settings sets which four you see.</p>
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
open(f'{root}/AllBacks.dc.html','w').write(HEAD+body+TAIL)
c=json.load(open(f'{root}/canvas.json'))
c['boards']['AllBacks.dc.html']={"x":880,"y":1940,"w":W,"h":H,"title":"All 16 card backs"}
if 'AllBacks.dc.html' not in c['order']: c['order'].append('AllBacks.dc.html')
json.dump(c,open(f'{root}/canvas.json','w'),indent=1)
print('ok')

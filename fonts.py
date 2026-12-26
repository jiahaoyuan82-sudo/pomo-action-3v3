import re,base64,io,glob
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.merge import Merger
src=''.join(open(f,encoding='utf8').read() for f in sorted(glob.glob('src/*')+['shell.html']))
chars=set(c for c in src if '\u3000'<=c<='\u9fff' or c in '！？·，。：')
D='node_modules/@fontsource/ma-shan-zheng/files/'
out=[];left=set(chars)
for f in glob.glob(D+'*.woff2'):
    if 'latin' in f: continue
    t=TTFont(f);cm=set(map(chr,t.getBestCmap()))&left
    if not cm: continue
    left-=cm
    o=subset.Options();o.flavor=None;o.layout_features=[];o.notdef_outline=False
    s=subset.Subsetter(o);s.populate(text=''.join(cm));s.subset(t);t.flavor=None
    n='/tmp/f%d.ttf'%len(out);t.save(n);out.append(n)
m=Merger().merge(out);m.flavor='woff2';b=io.BytesIO();m.save(b)
print(len(chars),'missing',''.join(left)[:80],len(b.getvalue()))
css="@font-face{font-family:'Ma Shan Zheng';src:url(data:font/woff2;base64,%s) format('woff2');font-display:block}"%base64.b64encode(b.getvalue()).decode()
import os
for fam,p in (('Bangers','node_modules/@fontsource/bangers/files/bangers-latin-400-normal.woff2'),):
    css+="\n@font-face{font-family:'%s';src:url(data:font/woff2;base64,%s) format('woff2');font-display:block}"%(fam,base64.b64encode(open(p,'rb').read()).decode())
# Bangers 的 7 小字号下像 1：自绘一个带起笔钩与中横的 7，放在数字字体最前面
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
def poly(*L):
    p=TTGlyphPen(None)
    for q in L:
        if sum((b[0]-a[0])*(b[1]+a[1]) for a,b in zip(q,q[1:]+q[:1]))<0: q=q[::-1]
        p.moveTo(q[0]); [p.lineTo(v) for v in q[1:]]; p.closePath()
    return p.glyph()
fb=FontBuilder(1000,isTTF=True); fb.setupGlyphOrder(['.notdef','seven']); fb.setupCharacterMap({0x37:'seven'})
fb.setupGlyf({'.notdef':poly(),'seven':poly([(34,430),(88,722),(512,744),(482,566),(268,4),(84,10),(298,556),(208,550),(190,446)],[(92,250),(108,342),(452,366),(438,274)])})
fb.setupHorizontalMetrics({'.notdef':(480,0),'seven':(484,34)}); fb.setupHorizontalHeader(ascent=883,descent=-181); fb.setupNameTable({'familyName':'Pomo Seven','styleName':'Regular'}); fb.setupOS2(sTypoAscender=883,sTypoDescender=-181,usWinAscent=883,usWinDescent=181); fb.setupPost()
b=io.BytesIO(); fb.font.flavor='woff2'; fb.font.save(b); css+="\n@font-face{font-family:'Pomo Seven';src:url(data:font/woff2;base64,%s) format('woff2');font-display:block;unicode-range:U+37}"%base64.b64encode(b.getvalue()).decode()
open('fonts.css','w').write(css)

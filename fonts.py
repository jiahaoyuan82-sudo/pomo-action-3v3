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
open('fonts.css','w').write(css)

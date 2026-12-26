"""把 bake/portraits/a0..a5.webp（游戏内拍摄的头像）裁成小图 → src/57-portraits.js"""
from PIL import Image
import base64,io,json,os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
K=640/360; B=[(18,104,272,358),(32,58,266,292),(12,84,268,340),(42,86,264,308),(38,80,272,314),(0,0,360,360)]; out=[]
for i,b in enumerate(B):
    im=Image.open(f'bake/portraits/a{i}.webp').convert('RGB').crop([round(v*K) for v in b]).resize((132,132),Image.LANCZOS); f=io.BytesIO(); im.save(f,'WEBP',quality=84); out.append('data:image/webp;base64,'+base64.b64encode(f.getvalue()).decode())
open('src/57-portraits.js','w').write('// 由 bake/bake_portraits.py 生成：六位角色的头像\nconst PORTRAIT = '+json.dumps(out)+';\n'); print(sum(map(len,out))//1024,'KB')

"""A rajzolt domaintérképből elkészíti a 3D-s oldal képeit.

Használat:  python eszkozok/terkep_vago.py forras/morticollis.png
Kell hozzá: pip install opencv-python numpy scipy

Eredmény:
  kepek/felszin.jpg    a talaj, a felálló elemek és a feliratok nélkül
  kepek/magassag.png   szürkeárnyalatos magasságtérkép (fehér = magas)
  kepek/elemek.png     a kivágott hegyek, várak, fák egy közös képen (atlasz)
  adatok/elemek.json   melyik kivágás hol van az atlaszon, és hova kerül a térképen
"""
import json, sys
import cv2, numpy as np
from scipy import ndimage as nd

rng = np.random.default_rng(4)
im = cv2.imread(sys.argv[1]); H, W = im.shape[:2]
HSV = lambda a: cv2.cvtColor(a, cv2.COLOR_BGR2HSV)

# ---------- 1. Feliratok leszedése ----------
LABELS = [(638,205,680,232),(660,376,768,400),(912,332,992,352),(1104,243,1214,266),(936,555,992,578),(1130,514,1212,534),
 (1362,341,1486,366),(1255,708,1383,736),(466,526,603,550),(1440,152,1528,173),(1208,50,1325,73),(1624,50,1768,78),(342,302,462,322),
 (240,482,298,503),(352,700,444,721),(128,765,274,785),(374,845,428,866),(858,782,938,801),(952,826,992,847),(1078,878,1144,898)]
lm = np.zeros((H, W), np.uint8)
for x0,y0,x1,y1 in LABELS:
    r = im[y0:y1, x0:x1]; g = r.min(2)
    lm[y0:y1, x0:x1] = ((g > 150) | (g.astype(int) - cv2.medianBlur(r, 21).min(2) > 45)) * 255
lm = cv2.dilate(lm, np.ones((5, 5)))
clean = cv2.inpaint(im, lm, 4, cv2.INPAINT_TELEA)

# ---------- 2. Kivágások ----------
# kézzel rajzolt körvonalak
POLY = dict(
tor=[(619,215),(629,238),(631,246),(648,250),(650,243),(654,240),(660,252),(661,262),(666,278),(664,294),(655,297),(642,297),(641,310),(601,311),(600,298),(590,291),(580,292),(579,277),(583,262),(584,247),(590,239),(597,248),(611,247),(611,240)],
m1=[(911,328),(925,314),(940,299),(950,284),(957,275),(963,281),(970,270),(978,282),(984,289),(990,279),(998,291),(1010,308),(1022,319),(1000,329),(975,333),(950,334),(930,331)],
m2=[(962,526),(975,507),(984,496),(997,487),(1008,469),(1024,486),(1036,507),(1042,517),(1028,525),(1020,545),(1003,550),(985,541)],
m3=[(1080,505),(1095,490),(1112,476),(1122,462),(1134,474),(1150,490),(1156,500),(1140,505),(1120,503),(1095,512)],
m4a=[(1128,408),(1140,399),(1152,388),(1162,373),(1172,384),(1184,399),(1165,404),(1145,413)],
m4b=[(1092,446),(1110,434),(1120,416),(1128,424),(1140,440),(1136,449),(1110,450)],
m4c=[(1216,404),(1222,391),(1232,384),(1246,366),(1262,382),(1270,398),(1284,411),(1262,415),(1255,424),(1240,426),(1228,419)],
m4d=[(1176,440),(1195,421),(1213,401),(1232,420),(1250,438),(1270,450),(1256,461),(1232,464),(1215,447),(1203,433),(1190,447),(1180,449)],
m4e=[(1130,470),(1140,452),(1152,434),(1163,418),(1172,430),(1182,449),(1172,462),(1155,476),(1140,480)],
m4f=[(1152,480),(1168,463),(1182,451),(1202,430),(1215,444),(1232,464),(1255,482),(1250,492),(1225,485),(1200,481),(1180,492),(1158,492)],
m5a=[(1326,478),(1340,457),(1352,440),(1371,417),(1382,434),(1396,451),(1408,466),(1395,474),(1375,467),(1355,476),(1335,484)],
m5b=[(1381,433),(1392,418),(1400,404),(1411,389),(1424,406),(1440,428),(1462,448),(1460,455),(1435,464),(1415,469),(1397,452)],
m6=[(1316,332),(1328,308),(1342,290),(1356,274),(1366,288),(1378,306),(1395,328),(1385,336),(1365,336),(1345,335),(1325,342)],
m7=[(1398,338),(1410,319),(1424,301),(1440,314),(1455,328),(1470,342),(1450,347),(1432,344),(1412,345)],
m8=[(1432,306),(1440,292),(1448,281),(1470,255),(1482,266),(1498,288),(1514,300),(1534,322),(1510,325),(1490,317),(1460,306),(1445,312)])
# keretek, ezeken belül a program keresi meg a körvonalat
BOX = dict(domb=(976,561,1036,624),torony=(1223,210,1259,271),bar=(1106,518,1140,570),cromm=(369,663,419,701),erod=(887,805,937,847),
 liam=(911,840,977,889),ijloves=(379,866,419,899),lapalyos=(250,451,287,481),azut=(1082,894,1101,921),ureg=(1466,174,1497,204),
 hajo=(458,298,498,330),k1=(34,546,68,593),k2=(74,552,146,636),k3=(148,581,236,662),fa=(1440,489,1463,527),holtfa=(338,494,363,528))

def cut(box, seed=.2):
    x0,y0,x1,y1 = box; p = 7
    ax,ay,bx,by = max(x0-p,0),max(y0-p,0),min(x1+p,W),min(y1+p,H)
    r = clean[ay:by, ax:bx]; m = np.zeros(r.shape[:2], np.uint8)
    m[y0-ay:y1-ay, x0-ax:x1-ax] = cv2.GC_PR_FGD
    cv2.ellipse(m, ((x0+x1)//2-ax, (y0*2+y1*3)//5-ay), (max(int((x1-x0)*seed),2), max(int((y1-y0)*.25),2)), 0, 0, 360, 1, -1)
    cv2.grabCut(r, m, None, np.zeros((1,65)), np.zeros((1,65)), 6, cv2.GC_INIT_WITH_MASK)
    f = nd.binary_fill_holes(nd.binary_closing((m==1)|(m==3), iterations=2)); f = nd.binary_opening(f)
    l,n = nd.label(f)
    if n > 1:
        s = nd.sum(f,l,range(1,n+1)); f = np.isin(l, 1+np.where(s > s.max()*.12)[0])
    return f, (ax,ay,bx,by)

def cut_contrast(box, thr=30, fill=0):     # vékony, kusza rajzokhoz: ami elüt a háttértől
    ax,ay,bx,by = box; r = clean[ay:by, ax:bx].astype(int)
    edge = np.concatenate([r[0],r[-1],r[:,0],r[:,-1]]); bg = np.median(edge, 0)
    f = np.abs(r-bg).max(2) > thr
    if fill: f = nd.binary_fill_holes(nd.binary_closing(np.pad(f,4),iterations=fill))[4:-4,4:-4]; f = nd.binary_opening(f)
    l,n = nd.label(nd.binary_dilation(f)); s = nd.sum(f,l,range(1,n+1))
    return f & np.isin(l, 1+np.where(s > s.max()*.1)[0]), box

CON = dict(k1={},holtfa={},hajo={},k2=dict(thr=20,fill=2),k3=dict(thr=20,fill=2),cromm=dict(thr=34,fill=2),erod=dict(thr=34,fill=2))
S = {}; hole = np.zeros((H,W),bool); hills = np.zeros((H,W),bool)
for k,b in BOX.items():
    S[k] = cut_contrast(b,**CON[k]) if k in CON else cut(b)
for k,pts in POLY.items():
    q = np.array(pts); ax,ay = np.maximum(q.min(0)-7,0); bx,by = np.minimum(q.max(0)+8,[W,H])
    f = np.zeros((by-ay,bx-ax),np.uint8); cv2.fillPoly(f,[(q-[ax,ay]).astype(np.int32)],1); S[k] = (f>0,(ax,ay,bx,by))
for k,(f,a) in S.items():
    if k in ('fa','holtfa'): continue
    hole[a[1]:a[3],a[0]:a[2]] |= f
    if k[0]=='m': hills[a[1]:a[3],a[0]:a[2]] |= f

hole[84:153,344:748] = True                                              # a nagy cím
f,a = S['tor']; hole[a[1]-141:a[3]-141,a[0]+1061:a[2]+1061] |= f            # Julkoun romjai
hole[140:160,1655:1710] = True
q = np.zeros((H,W),np.uint8); cv2.fillPoly(q,[np.array([(338,640),(350,618),(385,602),(425,598),(470,600),(466,622),(440,640),(436,664),(400,660),(352,666)])],1)
hole |= q>0                                                              # a sűrű holt erdő a mocsár alján

# ---------- 3. Fák ----------
hv = HSV(clean); cb = clean.astype(int)
isbrown = (hv[...,0]>5)&(hv[...,0]<21)&(hv[...,1]>85)
isblue = nd.binary_opening((cb[...,0]-cb[...,2]>10)&(hv[...,1]>45))
isroad = nd.binary_opening((hv[...,2]<92)&(hv[...,0]<26)&(hv[...,1]>55))
green = nd.binary_opening((hv[...,0]>33)&(hv[...,0]<85)&(hv[...,1]>55)&(hv[...,2]<150), iterations=2)
green[:, :440] = False; green[:300, :1500] = False
x0,y0,x1,y1 = BOX['fa']; T = clean[y0:y1,x0:x1]; tf = S['fa'][0][7:7+y1-y0,7:7+x1-x0]
resp = cv2.matchTemplate(clean,T,cv2.TM_CCOEFF_NORMED,mask=np.repeat(tf[...,None],3,2).astype(np.float32)); resp[~np.isfinite(resp)]=0
gd = nd.uniform_filter(green.astype(float),(25,15)); trees = []
for y,x in zip(*np.where((resp==nd.maximum_filter(resp,(13,11)))&(resp>.42))):
    cx,cy = x+T.shape[1]/2, y+T.shape[0]
    if gd[min(y+18,H-1),int(cx)] > .45: trees.append((float(cx),float(min(cy,H-2))))
forest = nd.binary_dilation(nd.binary_closing(green,iterations=4),iterations=5)
l,n = nd.label(forest); sz = nd.sum(forest,l,range(1,n+1))
big = np.isin(l,1+np.where(sz>12000)[0]); small = np.isin(l,1+np.where((sz<=12000)&(sz>150))[0])
bb = nd.binary_erosion(big,iterations=6)
near = np.zeros((H,W),bool)
for x,y in trees: near[max(int(y)-10,0):int(y)+10,max(int(x)-12,0):int(x)+12]=True
for y in range(6,H-2,14):
    for x in range(6,W-4,18):
        a,b = int(x+rng.integers(-5,6)+(y//14%2)*9), int(y+rng.integers(-4,5))
        if 0<=a<W and 0<=b<H and bb[b,a] and not near[b,a]: trees.append((a,b))
print('fák:',len(trees))

# a mocsár holt fái és az Illefarn hegyei: hely kézzel kijelölve, a rajz közös kivágásból
DEAD = [(x/2,280+y/2) for x,y in [(685,282),(632,354),(715,345),(715,403),(800,413),(840,268),(810,307),(875,314),(700,494),(820,537),(887,502),(918,404),(925,452),(990,407),(1030,427),(1012,457),(967,487),(1050,492),(1020,502),(890,572),(910,607),(950,617),(1018,602),(700,634),(735,602),(780,627),(828,597),(965,682),(985,667),(740,204),(770,197),(795,187),(828,199),(945,537),(565,420),
 (700,747),(715,772),(735,770),(752,774),(772,770),(740,737),(765,732),(785,742),(800,737),(815,702),(822,742),(845,737),(865,732),(885,722),(905,717),(920,697),(895,702),(870,707),(840,707),(800,692),(780,707),(850,782),(882,767)]] + [(1041,517),(1158,517)]
dm = np.zeros((H,W),bool); base = cv2.medianBlur(clean,31).astype(int)
for x,y in DEAD: dm[int(y)-38:int(y)+3,int(x)-17:int(x)+18] = True
dm &= np.abs(cb-base).max(2) > 17; dm = nd.binary_dilation(dm,iterations=2)
clean2 = cv2.inpaint(clean,(dm&~hole).astype(np.uint8)*255,4,cv2.INPAINT_TELEA)
PEAKS = [(415,112,200),(640,88,170),(700,107,150),(880,104,200),(965,192,200),(245,267,215),(415,267,175),(530,167,125),(600,242,180),(735,217,150),(865,217,180),(1050,252,205),(115,317,175),(295,332,150),(185,387,185),(535,312,165),(430,427,215),(515,352,130),(290,432,145),(185,500,175),(715,422,190)]
ill = np.zeros((H,W),np.uint8)
cv2.fillPoly(ill,[np.array([(1078,152),(1130,95),(1190,45),(1240,0),(1550,0),(1570,40),(1600,70),(1645,112),(1600,130),(1500,110),(1440,112),(1400,125),(1380,150),(1348,215),(1290,200),(1262,205),(1255,248),(1125,252),(1108,190)]),np.array([(1386,212),(1402,160),(1428,130),(1470,190),(1492,217)])],1)

# ---------- 4. A kivágások helyének befoltozása hasonló talajjal ----------
hole = nd.binary_dilation(hole,iterations=3)|small
soft = big|(ill>0); gr = clean2.copy(); bad = hole|soft; l,n = nd.label(hole)
for i,sl in enumerate(nd.find_objects(l),1):
    y0,y1 = max(sl[0].start-9,0),min(sl[0].stop+9,H); x0,x1 = max(sl[1].start-9,0),min(sl[1].stop+9,W)
    m = l[y0:y1,x0:x1]==i; ring = nd.binary_dilation(m,iterations=8)&~bad[y0:y1,x0:x1]; h,w = m.shape; best = (1e18,None)
    onhill = hills[y0:y1,x0:x1][m].mean()>.5
    if ring.sum()<10: continue
    for _ in range(9000):
        yy,xx = rng.integers(0,H-h+1),rng.integers(0,W-w+1)
        c = (bad[yy:yy+h,xx:xx+w]&(m|ring)).mean()
        if c>.05: continue
        if onhill and (isbrown[yy:yy+h,xx:xx+w].mean()<.6 or isblue[yy:yy+h,xx:xx+w].sum()>4): continue
        if not onhill and isroad[yy:yy+h,xx:xx+w].sum()>8: continue
        d = ((clean2[yy:yy+h,xx:xx+w].astype(float)-clean2[y0:y1,x0:x1])[ring]**2).mean()+c*60000
        if d<best[0]: best = (d,(yy,xx))
    if best[1] is None: gr = cv2.inpaint(gr,(l==i).astype(np.uint8)*255,5,cv2.INPAINT_TELEA); continue
    yy,xx = best[1]; a = nd.gaussian_filter(nd.binary_dilation(m,iterations=3).astype(float),2.2)[...,None]
    gr[y0:y1,x0:x1] = gr[y0:y1,x0:x1]*(1-a)+clean2[yy:yy+h,xx:xx+w]*a
riv = np.zeros((H,W),np.uint8)
cv2.polylines(riv,[np.array([(900,304),(918,307),(940,303),(965,296),(990,292),(1024,293)])],False,255,6,cv2.LINE_AA)
for v in ([(400,334),(425,331),(455,326),(490,317),(530,308),(585,296)],[(585,296),(625,280),(664,265),(690,267)],[(1640,172),(1690,160),(1730,143)]): cv2.polylines(riv,[np.array(v)],False,255,8,cv2.LINE_AA)
a = nd.gaussian_filter(riv/255.*hole,1.)[...,None]*.85; gr = (gr*(1-a)+np.array([122,110,78])*a).astype(np.uint8)
road = np.zeros((H,W),np.uint8); cv2.polylines(road,[np.array([(1015,790),(1032,802),(1040,825),(1046,850),(1056,880)])],False,255,5,cv2.LINE_AA)
a = nd.gaussian_filter(road/255.*hole,.9)[...,None]*.85; gr = (gr*(1-a)+np.array([38,56,70])*a).astype(np.uint8)
a = nd.gaussian_filter(big.astype(float),5)[...,None]; gr = (gr*(1-a)+cv2.GaussianBlur(clean,(0,0),7)*.72*a).astype(np.uint8)
a = nd.gaussian_filter(ill.astype(float),6)[...,None]; gr = (gr*(1-a)+cv2.GaussianBlur(clean,(0,0),8)*.8*a).astype(np.uint8)

# ---------- 5. Magasságtérkép: ami barna, az domb ----------
g = HSV(gr); brown = ((g[...,0]>5)&(g[...,0]<21)&(g[...,1]>85)).astype(float); brown[H-1-90:,:380] *= .8
base = nd.gaussian_filter(np.maximum(brown,(ill>0)*.75),14); lum = cv2.cvtColor(gr,cv2.COLOR_BGR2GRAY).astype(float)
bump = nd.gaussian_filter(lum,4.5)-nd.gaussian_filter(lum,20); bump /= bump[base>.4].std()*3
hgt = .42*base+.34*base*np.clip(bump+.35,0,1.6)
for k,(f,a) in S.items():
    if k[0]=='m':
        mm = np.zeros((H,W)); ys,xs = np.where(f); mm[np.clip(ys+a[1]+int((a[3]-a[1])*.35),0,H-1),xs+a[0]] = 1
        hgt += .22*nd.gaussian_filter(mm,11)
b = gr.astype(int); rv = nd.binary_opening((b[...,0]-b[...,2]>14)&(g[...,1]>45))
hgt *= 1-.75*np.clip(nd.gaussian_filter(rv.astype(float),4)*2.2,0,1); hgt = nd.gaussian_filter(hgt,1.6)

# ---------- 6. Mi hova kerül ----------
K = dict(tor=1.45,domb=1.35,torony=1.35,cromm=1.35,erod=1.35,liam=1.25,ijloves=1.3,lapalyos=1.5,azut=1.4,bar=1.2,ureg=1.2,hajo=1.2,k1=1,k2=1,k3=1)
place = []
for k,(f,a) in S.items():
    if k in ('fa','holtfa'): continue
    ys,xs = np.where(f); place.append([k,float(a[0]+(xs.min()+xs.max()+1)/2),float(a[1]+ys.max()+1),K.get(k,1.2)])
place.append(['tor',1683,157,1.3])                                       # Julkoun
place += [['domb',714,428,1.1],['liam',678,434,.8]]                      # a birtok: kúria és falu (ideiglenes rajz)
MS = ['m8','m5b','m2','m4d','m5a','m6','m4c','m3']
for i,(px,by,w) in enumerate(PEAKS):
    k = MS[i%len(MS)]; ww = np.ptp(np.where(S[k][0])[1]); place.append([k,1070+px/2,by/2,round(1.2*w/2/ww,2)])
for x,y in trees: place.append(['fa',round(x),round(y),round(.95+((x*7+y*13)%10)/25,2)])
for x,y in DEAD: place.append(['holtfa',x,y,1.1])
sh = np.zeros((H,W),np.float32)                                          # puha árnyék a talpuk alatt
for k,x,y,s in place:
    if k in ('hajo','k1','k2','k3'): continue
    w = np.ptp(np.where(S[k][0])[1])*s; e = np.zeros((40,220),np.float32)
    cv2.ellipse(e,(110,20),(max(int(w*.4),2),6 if w>30 else 3),0,0,360,.38,-1)
    cx,cy = int(x+2),int(y-4); X0,Y0,X1,Y1 = max(cx-110,0),max(cy-20,0),min(cx+110,W),min(cy+20,H)
    if X1>X0 and Y1>Y0: sh[Y0:Y1,X0:X1] = np.maximum(sh[Y0:Y1,X0:X1],e[Y0-cy+20:Y1-cy+20,X0-cx+110:X1-cx+110])
gr = (gr*(1-nd.gaussian_filter(sh,2.5)[...,None])).astype(np.uint8)

# ---------- 7. Mentés ----------
hi = cv2.resize(gr,(W*2,H*2),interpolation=cv2.INTER_LANCZOS4); hi = np.clip(hi*1.5-cv2.GaussianBlur(hi,(0,0),2)*.5,0,255).astype(np.uint8)
cv2.imwrite('kepek/felszin.jpg',hi,[1,86])
cv2.imwrite('kepek/magassag.png',(cv2.resize(hgt/hgt.max(),(W//2,H//2),interpolation=3)*255).clip(0,255).astype(np.uint8))
AW,AH = 2048,1024; at = np.zeros((AH,AW,4),np.uint8); px=py=row=0; meta={}
for k,(f,a) in sorted(S.items(),key=lambda i:-np.ptp(np.where(i[1][0])[0])):
    ys,xs = np.where(f); y0,y1,x0,x1 = ys.min(),ys.max()+1,xs.min(),xs.max()+1
    r = clean[a[1]+y0:a[1]+y1,a[0]+x0:a[0]+x1]; m = f[y0:y1,x0:x1]; h,w = m.shape; h2,w2 = h*2+8,w*2+8
    ix = nd.distance_transform_edt(~m,return_distances=False,return_indices=True); r = r[ix[0],ix[1]]
    R = cv2.copyMakeBorder(cv2.resize(r,(w*2,h*2),interpolation=cv2.INTER_LANCZOS4),4,4,4,4,cv2.BORDER_REPLICATE)
    R = np.clip(R*1.4-cv2.GaussianBlur(R,(0,0),1.6)*.4,0,255)
    thin = k in ('holtfa','hajo','k1')
    M = cv2.GaussianBlur(cv2.copyMakeBorder(cv2.resize(m.astype(np.float32),(w*2,h*2),interpolation=0),4,4,4,4,cv2.BORDER_CONSTANT),(0,0),1. if thin else 2.)
    M = np.clip((M-.3)/.34,0,1)
    if k[0] in 'mk' and k!='mocsar': M *= np.clip((h2-4-np.arange(h2))/(h2*.13),0,1)[:,None]
    if px+w2>AW: px=0; py+=row; row=0
    at[py:py+h2,px:px+w2,:3] = R; at[py:py+h2,px:px+w2,3] = M*255
    meta[k] = dict(u=[px/AW,py/AH,(px+w2)/AW,(py+h2)/AH],w=w2/2,h=h2/2); px+=w2; row=max(row,h2)
print('atlasz magasság:',py+row)
cv2.imwrite('kepek/elemek.png',at)
json.dump(dict(szelesseg=W,magassag=H,rajzok=meta,elemek=place),open('adatok/elemek.json','w'),separators=(',',':'))
if '--proba' in sys.argv:
    al = at[...,3:]/255.; cv2.imwrite('/tmp/atlas_v.png',(at[...,:3]*al+np.array([200,60,200])*(1-al))[:py+row])
    cv2.imwrite('/tmp/ground.png',gr); cv2.imwrite('/tmp/hgt.png',hgt/hgt.max()*255)

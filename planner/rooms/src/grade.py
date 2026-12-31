import sys
from PIL import Image
stops=[(0,(14,8,5)),(90,(48,27,16)),(150,(96,56,30)),(200,(156,98,50)),(235,(226,164,92)),(255,(255,226,170))]
lut=[[],[],[]]
for v in range(256):
  for a,b in zip(stops,stops[1:]):
    if a[0]<=v<=b[0]:
      t=(v-a[0])/(b[0]-a[0]);c=[a[1][k]+(b[1][k]-a[1][k])*t for k in range(3)];break
  for k in range(3):lut[k].append(int(c[k]))
def grade(p,g=1.7):
  i=Image.open(p).convert('L').point([int((v/255)**g*255) for v in range(256)])
  return Image.merge('RGB',[i.point(lut[k]) for k in range(3)])
if __name__=='__main__':
  D='/home/user/nikkiscloset/public/assets/closet/';o=[]
  for n in ['mirror','rails','vanity','overview']:
    i=grade(D+n+'.jpg',1.8);i.save(n+'.jpg',quality=88);o.append(i.resize((int(i.width*800/i.height),800)))
  s=Image.new('RGB',(sum(i.width for i in o)+30,800));x=0
  for i in o:s.paste(i,(x,0));x+=i.width+10
  s.save('g.png')

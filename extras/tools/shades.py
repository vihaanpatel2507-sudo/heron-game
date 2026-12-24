# How bright each picture is behind the words, in ten bands from the top down (0 to 9: tenths of full white), for a shadow only as deep as each part needs.
import numpy as np
from PIL import Image
out={}
for n in ['home','torii','lake','bamboo','camp','banners','path','far']:
    for t in ['day','dusk','night']:
        a=np.asarray(Image.open(f'mid/p_{n}_{t}.png').convert('RGB'),np.float32)/255;l=(.2126*a[...,0]**2.2+.7152*a[...,1]**2.2+.0722*a[...,2]**2.2)**(1/2.2)
        m=l[:,340:1100];b=[float(np.percentile(m[i*90:(i+1)*90],90)) for i in range(10)]
        if n=='far':b[7:]=[{'day':.42,'dusk':.27,'night':.3}[t]]*3
        out[f'{n}_{t}']=[int(round(x*100)) for x in b]
for k,v in out.items():print(f"  {k}: [{', '.join(map(str,v))}],")

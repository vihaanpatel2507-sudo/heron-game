# Puts several saved pictures on one sheet: contact.py out.jpg columns width name...
import sys
from PIL import Image
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);ims=[Image.open(f'mid/{n}.png').convert('RGB') for n in sys.argv[4:]]
h=round(w*ims[0].height/ims[0].width);rows=-(-len(ims)//cols);s=Image.new('RGB',(cols*w,rows*h))
for i,m in enumerate(ims):s.paste(m.resize((w,h),Image.LANCZOS),(i%cols*w,i//cols*h))
s.save(out,quality=90)

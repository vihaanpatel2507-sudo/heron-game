# usage: python3 ed.py file <<< "old ⇒ new" blocks split by lines of ====
import sys
p='../samurai-field/'+sys.argv[1]; s=open(p).read(); bad=0
for b in sys.stdin.read().split('\n====\n'):
    a,c=b.split(' ⇒ ',1); a=a.strip('\n'); c=c.rstrip('\n')
    if s.count(a)!=1: print('!!',s.count(a),a[:90]); bad=1; continue
    s=s.replace(a,c)
open(p,'w').write(s); print(p,'ok' if not bad else 'WITH MISSES')

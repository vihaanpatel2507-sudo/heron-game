import re
W='/private/tmp/claude-501/s/530164220738/scratchpad/preview/'
s=open(W+'part2.v2.ts').read()
def sub(a,b,n=1):
    global s
    if s.count(a)!=n: print('!!',s.count(a),a[:80]); return
    s=s.replace(a,b)
i=s.index('const PARTS = table(['); j=s.index('])\n',i); rows=[r for r in s[i:j].split('\n')[1:] if r.strip()]
assert len(rows)==35,len(rows)
new={
16:'[-0.15, 1.5, -0.15, 0.021], [0.17, 0.98, -0.235, 0.016], [0, 0, -0.03, 0], [0.6, 2, 1, 6], [0, 0, 7, 0]',
25:'[0, 1.665, 0.02, 0.095], [0, 1.55, 0.028, 0.072], [0, 0, 0, 0.008], [1.14, 2, 0.5, 3], [0.25, 0, 3, 0]',
26:'[0, 1.72, -0.012, 0.1], [0, 1.53, -0.02, 0.07], [0, 0, 0, 0.012], [1.1, 2, 0.62, 11], [0.75, 0, 4, 0]',
27:'[0, 1.7, -0.008, 0.104], [0, 1.818, -0.012, 0.104], [0, 0, 0, 0], [1.12, 2, 1, 11], [0, 0, 8, 1]',
28:'[0, 1.724, 0, 0.1075], [0, 1.69, 0, 0.1085], [0, 0, 0, 0.002], [1.12, 2, 1, 12], [0, 0, 1, 0]',
29:'[0.006, 1.7, -0.122, 0.012], [0.07, 1.46, -0.22, 0.021], [0, 0.012, -0.02, 0], [0.14, 2, 1, 12], [0, 0, 6, 0]',
30:'[-0.006, 1.7, -0.122, 0.012], [-0.02, 1.49, -0.2, 0.019], [0, 0.01, -0.02, 0], [0.14, 2, 1, 12], [0, 0, 6, 0]',
31:'[0, 1.795, -0.075, 0.02], [0, 1.79, -0.165, 0.027], [0, 0.028, 0, 0.007], [1, 2, 1, 11], [0, 0, 7, 0]',
32:'[0, 1.575, 0, 0.088], [0, 1.425, -0.005, 0.178], [0, 0, 0, 0.03], [0.95, 2, 1, 12], [0, 0, 5, 0]',
33:'[-0.171, 1.553, -0.15, 0.036], [-0.166, 1.544, -0.15, 0.036], [0, 0, 0, 0], [0.9, 2, 1, 4], [0, 0, 1, 0]',
34:'[-0.32, 1.81, -0.15, 0.0145], [-0.172, 1.554, -0.15, 0.0175], [0, 0, 0, 0], [0.75, 2, 1, 8], [0, 0, 5, 0]'}
for k,v in new.items(): rows[k]='  '+v+','
s=s[:i]+'const PARTS = table([\n'+'\n'.join(rows)+'\n'+s[j:]
sub('// 0 silk, 1 laced plates, 2 printed leather, 3 lacquered iron, 4 gilt, 5 skin, 6 scabbard, 7 steel, 8 cord, 9 feather silver, 10 riveted bowl','// 0 worn cotton, 1 laced plates, 2 leather, 3 lacquered iron, 4 aged bronze, 5 skin, 6 scabbard, 7 steel, 8 rope and hilt wrap, 11 hair, 12 rough cloth')
sub("const look = id >= 24 ?","const look = id >= 24 && id < 32 ?")
sub('base = vec3(mix(vec3(0.022, 0.045, 0.1), vec3(0.07, 0.11, 0.18), smoothstep(0.3, 0.2, abs(lattice - 0.5))))','base = vec3(mix(vec3(0.017, 0.02, 0.028), vec3(0.045, 0.052, 0.068), smoothstep(0.3, 0.2, abs(lattice - 0.5))) * (0.6 + 0.8 * worn))')
sub('// Lacing runs from heron white at the top to deep indigo at the hem.','// Dark cords, sun-bleached at the top of each guard.')
sub('mix(vec3(0.42, 0.38, 0.31), vec3(0.075, 0.12, 0.17), smoothstep(0, 0.4, row)), vec3(0.014, 0.03, 0.065)','mix(vec3(0.085, 0.092, 0.11), vec3(0.042, 0.05, 0.068), smoothstep(0, 0.4, row)), vec3(0.018, 0.023, 0.036)')
a=s.index('    // Corner lacing:'); b=s.index('    const plait',a); s=s[:a]+'    const mixed = silk\n'+s[b:]
sub('vec3(0.55, 0.12, 0.03), knot)','vec3(0.3, 0.085, 0.025), knot)')
sub('base = vec3(0.75, 0.5, 0.2); metal = 1; rough = 0.35','base = vec3(0.4, 0.28, 0.14); metal = 1; rough = 0.46')
sub('rough = 0.55; open = 0.35 }','rough = 0.55; open = 0.75 }')
sub('vec3(0.035, 0.006, 0.005), vec3(0.6, 0.4, 0.16)','vec3(0.012, 0.016, 0.034), vec3(0.4, 0.28, 0.14)')
a=s.index('    base = vec3(vec3(0.5, 0.11, 0.03)'); b=s.index('    rough = 0.7',a)
s=s[:a]+'''    // The belt is rope laid round and round; the hilts are pale ray skin showing between dark crossed cords.
    const rope = 0.45 + 0.55 * abs(sin(b.x * 95 + b.y * 9))
    const belt = vec3(vec3(0.2, 0.155, 0.085) * rope * (0.5 + 0.9 * smoothstep(0.02, 0.2, abs(fract(b.y * 3) - 0.5))))
    base = id === 15 ? belt : vec3(mix(vec3(0.42, 0.38, 0.3), vec3(0.03, 0.03, 0.035), smoothstep(0.42, 0.3, wrap)))
'''+s[b:]
a=s.index('  if (m === 9) {'); b=s.index('  rough = mix(rough, rough * 0.45, wet)')
s=s[:a]+'''  if (m === 11) {
    // Hair combed back: strands catch the light in thin lines.
    const strand = noise.sample(vec2(b.x * 5.5 + id * 0.2, b.y * 0.22)).x
    base = vec3(vec3(0.014, 0.012, 0.012) * (0.5 + 1.2 * strand))
    n = vec3(normalize(n + side * (strand - 0.5) * 1.5))
    rough = 0.72
    open = id === 26 ? 0.4 : 0.8
  }
  if (m === 12) {
    base = vec3(vec3(0.034, 0.038, 0.048) * (0.45 + 1.1 * worn))
    n = vec3(normalize(n + side * (g.x - 0.5) * 0.8 + down * sin(b.y * 13 + g.w * 9) * 0.35))
    rough = 0.9
  }
'''+s[b:]
sub('// Shadow of helmet, body','// Shadow of head, body')
sub('block(q, vec3(0, 1.62, 0), 0.19, L)','block(q, vec3(0, 1.68, 0), 0.115, L)')
sub('  if (id === 24) sun = 0\n','')
sub('under the helmet','under the scarf')
sub('return place(vec3(-0.42 * s,','return place(vec3(0.045 - 0.4 * s,')
sub('// Madder-dyed wool, darker at the hem where mud and rain have worked in, with a frayed edge.','// Black wool gone grey with weather, browner at the hem where mud has worked in, and torn.')
sub('  const stripe = smoothstep(0.012, 0.007, abs(s.b.y - 0.9)) * (0.4 + 0.6 * f.x)\n','')
sub('mix(vec3(0.12, 0.02, 0.016), vec3(0.032, 0.012, 0.012), hem)','mix(vec3(0.04, 0.043, 0.052), vec3(0.036, 0.029, 0.022), hem)')
sub('const base = vec3(mix(dye, vec3(0.34, 0.3, 0.22), clamp(stripe, 0, 1) * 0.75) * (1 - V.rain * 0.35))','const base = vec3(dye * (1 - V.rain * 0.35))')
sub('base * vec3(1.3, 0.7, 0.5) * keyLight()','base * vec3(1.1, 0.9, 0.7) * keyLight()')
sub('const torn = 1 - 0.035 * f.z - 0.03 * smoothstep(0.55, 0.75, f.x)','const rag = noise.sample(vec2(s.b.x * 1.35 + 0.2, 0.37))\n  const torn = 1 - 0.05 * f.z - 0.2 * smoothstep(0.42, 0.72, rag.x) - 0.06 * smoothstep(0.5, 0.75, f.x)')
open(W+'part2.ts','w').write(s)

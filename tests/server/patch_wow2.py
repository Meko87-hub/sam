import sys, re
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
DAY='/_blob/ea0416aa25775466ce1fbc02acd2fa56'; NIGHT='/_blob/fdd610830b161aa098c853cd4027203c'; SPACE='/_blob/1fafd03a6253dd95e621cbf7b50fc279'

# 1. styles
a = s[s.index('@keyframes earthspin'):s.index('@keyframes orbitA')]
css = ("@keyframes earthspin{from{background-position:0 0}to{background-position:464px 0}}\n"
 ".space{background-color:#01020A;background-image:url(%s);background-size:390px 844px;background-repeat:no-repeat}\n"
 ".earthN,.earthD{background-size:464px 232px;background-repeat:repeat-x;animation:earthspin 60s linear infinite}\n"
 ".earthN{background-color:#03102E;background-image:url(%s)}\n"
 ".earthD{background-image:url(%s);-webkit-mask-image:linear-gradient(100deg,#000 0%%,rgba(0,0,0,0.9) 14%%,rgba(0,0,0,0) 44%%);mask-image:linear-gradient(100deg,#000 0%%,rgba(0,0,0,0.9) 14%%,rgba(0,0,0,0) 44%%)}\n") % (SPACE, NIGHT, DAY)
s = s.replace(a, css)

# 2. root background -> photo of space; drop colour blobs and drawn star layers
root_old = 'color: #F4F7FF; background: radial-gradient(circle at 50% 28%, #0B1438 0%, #050818 42%, #010208 100%)">'
assert s.count(root_old) == 1
s = s.replace(root_old, 'color: #F4F7FF">')
s = s.replace('<div style="position: relative; overflow: hidden; width: 390px; height: 844px;', '<div class="space" style="position: relative; overflow: hidden; width: 390px; height: 844px;', 1)
i = s.index('<div aria-hidden="true" style="position: absolute; top: 60px; left: -160px;')
j = s.index('<div class="m" aria-hidden="true" style="position: absolute; top: 70px; left: 400px;')
twinkle = '<div class="m" aria-hidden="true" style="position: absolute; top: 0; left: 0; width: 390px; height: 844px; background-image: radial-gradient(2px 2px at 40px 70px, #FFFFFF, transparent), radial-gradient(2px 2px at 150px 30px, #BAE6FD, transparent), radial-gradient(2.5px 2.5px at 110px 160px, #FFFFFF, transparent), radial-gradient(2px 2px at 190px 110px, #FDE68A, transparent); background-size: 220px 190px; animation: twinkle 3.6s ease-in-out infinite"></div>\n'
s = s[:i] + twinkle + s[j:]

# 3. globe
i = s.index('<div style="position: relative; width: 232px; height: 232px; border-radius: 50%; box-shadow:')
end_marker = '</div>\n<div class="m" style="position: relative; display: flex; flex-direction: column; gap: 12px; animation: rise'
j = s.index(end_marker)
globe = '''<div style="position: relative; width: 232px; height: 232px; border-radius: 50%; box-shadow: -8px 2px 26px rgba(56,189,248,0.85), 0 0 0 1px rgba(125,211,252,0.35), 0 0 110px rgba(37,99,235,0.5)">
<div style="position: absolute; top: 0; left: 0; width: 232px; height: 232px; border-radius: 50%; overflow: hidden; transform: rotate(14deg)">
<div class="earthN m" style="position: absolute; top: 0; left: 0; width: 232px; height: 232px"></div>
<div class="earthD m" style="position: absolute; top: 0; left: 0; width: 232px; height: 232px"></div>
</div>
<div style="position: absolute; top: 0; left: 0; width: 232px; height: 232px; border-radius: 50%; background: radial-gradient(circle at 4% 42%, rgba(186,230,253,0.55) 0%, rgba(125,211,252,0.18) 16%, rgba(125,211,252,0) 34%), radial-gradient(circle at 46% 48%, rgba(0,1,8,0) 52%, rgba(0,1,8,0.45) 82%, rgba(0,1,8,0.9) 100%); box-shadow: inset 7px 0 18px rgba(125,211,252,0.85), inset -38px -18px 60px rgba(0,1,8,0.78)"></div>
</div>
'''
s = s[:i] + globe + s[j:]
# glow disc behind the globe: softer, cyan
open(p, 'w', encoding='utf-8').write(s)
print(s.count('<div'), s.count('</div>'))

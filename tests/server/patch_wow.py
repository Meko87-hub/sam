import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
start = s.index('<div style="position: relative; width: 200px; height: 200px; border-radius: 50%; overflow: hidden;')
end_marker = '</div>\n</div>\n<div class="m" style="position: relative; display: flex; flex-direction: column; gap: 12px; animation: rise'
end = s.index(end_marker)
new_block = '''<div style="position: relative; width: 232px; height: 232px; border-radius: 50%; box-shadow: 0 0 0 1px rgba(147,197,253,0.35), 0 0 28px rgba(96,165,250,0.85), 0 0 100px rgba(37,99,235,0.55)">
<div class="earth m" style="position: absolute; top: 0; left: 0; width: 232px; height: 232px; border-radius: 50%; transform: rotate(16deg)"></div>
<div style="position: absolute; top: 0; left: 0; width: 232px; height: 232px; border-radius: 50%; background: radial-gradient(circle at 27% 27%, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0) 30%), radial-gradient(circle at 30% 30%, rgba(0,2,10,0) 42%, rgba(0,2,10,0.55) 68%, rgba(0,1,6,0.96) 100%); box-shadow: inset 0 0 24px rgba(147,197,253,0.75), inset -30px -34px 60px rgba(0,1,6,0.85)"></div>
</div>
'''
s = s[:start] + new_block + s[end + len('</div>\n'):]
a = "@keyframes spinMap{from{transform:translateX(0)}to{transform:translateX(-400px)}}\n@keyframes spinClouds{from{transform:translateX(0)}to{transform:translateX(-400px)}}\n"
assert s.count(a) == 1
s = s.replace(a, "@keyframes earthspin{from{background-position:0 0}to{background-position:464px 0}}\n.earth{background-color:#0B2A7A;background-image:url(/_blob/ea0416aa25775466ce1fbc02acd2fa56);background-size:464px 232px;background-repeat:repeat-x;animation:earthspin 48s linear infinite}\n")
assert '<svg width="800"' not in s
open(p, 'w', encoding='utf-8').write(s)
print(s.count('<div'), s.count('</div>'))

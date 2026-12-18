import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
def rep(a, b, n=1):
    global s
    assert s.count(a) == n, (a[:60], s.count(a))
    s = s.replace(a, b)
# clouds + brighter day side
rep(".earthD{background-image:url(/_blob/ea0416aa25775466ce1fbc02acd2fa56);",
    "@keyframes cloudspin{from{background-position:0 0}to{background-position:464px 0}}\n.earthC{background-image:url(/_blob/5e2b1f63fb7f6b3183d22cf2c86b1439);background-size:464px 232px;background-repeat:repeat-x;animation:cloudspin 47s linear infinite;mix-blend-mode:screen;opacity:0.7;-webkit-mask-image:linear-gradient(100deg,#000 0%,rgba(0,0,0,0.5) 40%,rgba(0,0,0,0.16) 100%);mask-image:linear-gradient(100deg,#000 0%,rgba(0,0,0,0.5) 40%,rgba(0,0,0,0.16) 100%)}\n.earthD{filter:brightness(1.35) saturate(1.2);background-image:url(/_blob/ea0416aa25775466ce1fbc02acd2fa56);")
rep('<div class="earthD m" style="position: absolute; top: 0; left: 0; width: 232px; height: 232px"></div>\n',
    '<div class="earthD m" style="position: absolute; top: 0; left: 0; width: 232px; height: 232px"></div>\n<div class="earthC m" style="position: absolute; top: 0; left: 0; width: 232px; height: 232px"></div>\n')
# wider day crescent
rep("linear-gradient(100deg,#000 0%,rgba(0,0,0,0.9) 14%,rgba(0,0,0,0) 44%)", "linear-gradient(100deg,#000 0%,rgba(0,0,0,0.92) 20%,rgba(0,0,0,0) 54%)", 2)
# stronger atmosphere rim on the lit side
rep("box-shadow: -8px 2px 26px rgba(56,189,248,0.85), 0 0 0 1px rgba(125,211,252,0.35), 0 0 110px rgba(37,99,235,0.5)",
    "box-shadow: -10px 2px 30px rgba(56,189,248,0.95), -3px 0 8px rgba(186,230,253,0.9), 0 0 0 1px rgba(125,211,252,0.30), 0 0 120px rgba(37,99,235,0.5)")
rep("box-shadow: inset 7px 0 18px rgba(125,211,252,0.85), inset -38px -18px 60px rgba(0,1,8,0.78)",
    "box-shadow: inset 9px 1px 20px rgba(125,211,252,0.95), inset 3px 0 6px rgba(224,242,254,0.8), inset -38px -18px 60px rgba(0,1,8,0.78)")
# remove the second (gold) orbit
i = s.index('<div class="m" style="position: absolute; width: 268px; height: 268px;')
j = s.index('<div style="position: relative; width: 232px; height: 232px; border-radius: 50%; box-shadow:')
s = s[:i] + s[j:]
# chips -> tidy 2 x 2 grid
i = s.index('<div class="m" style="position: relative; margin-top: 16px; display: flex; flex-wrap: wrap; gap: 8px; animation: rise 0.9s ease-out 0.3s both">')
j = s.index('<div style="flex-grow: 1"></div>')
chip = '<a href="%s" style="display: flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 8px; border-radius: 18px; border: 1px solid %s; background: %s; backdrop-filter: blur(20px); color: #FFFFFF; font-size: 14px; font-weight: 500; text-align: center; text-decoration: none">%s</a>\n'
chips = ('<div class="m" style="position: relative; margin-top: 14px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; animation: rise 0.9s ease-out 0.3s both">\n'
 + chip % ('Request.dc.html', 'rgba(125,211,252,0.6)', 'rgba(14,165,233,0.18)', 'Мастер на завтра')
 + chip % ('Plan.dc.html', 'rgba(253,230,138,0.6)', 'rgba(253,230,138,0.13)', 'Столик на восьмерых')
 + chip % ('People.dc.html', 'rgba(165,180,252,0.65)', 'rgba(99,102,241,0.22)', 'Партнёр по теннису')
 + chip % ('Deals.dc.html', 'rgba(110,231,183,0.6)', 'rgba(52,211,153,0.15)', 'Заказы рядом')
 + '</div>\n')
s = s[:i] + chips + s[j:]
rep('<div style="flex-grow: 1"></div>', '<div style="flex-grow: 1; min-height: 14px"></div>')
open(p, 'w', encoding='utf-8').write(s)
print(s.count('<div'), s.count('</div>'))

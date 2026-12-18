import sys, re, os
d = sys.argv[1]
DAY='/_blob/ea0416aa25775466ce1fbc02acd2fa56'; SKY='/_blob/754f3b7a4800c3695142313500952347'
files = ['Request','Offers','Master','Confirm','Status','Review','Home','Profile','Feed','People','Deals','Publish','Dating','DatingSetup','DatingFilters','Circle','Company','Plan','Verify','Incoming','Bid','Won']
css = ("\n.space{background-color:#01020A;background-image:linear-gradient(rgba(2,4,14,0.50),rgba(2,4,14,0.62)),url(%s);background-size:100%% 100%%,cover;background-position:center;background-repeat:no-repeat}\n"
       "@keyframes earthmini{from{background-position:0 0}to{background-position:-200%% 0}}\n"
       ".earthmini{background-color:#0B2A7A!important;background-image:url(%s)!important;background-size:200%% 100%%!important;background-repeat:repeat-x!important;animation:earthmini 44s linear infinite!important;box-shadow:inset -7px -9px 18px rgba(0,1,8,0.82),inset 3px 2px 8px rgba(186,230,253,0.75),0 0 26px rgba(56,189,248,0.85)!important}\n"
       "@media (prefers-reduced-motion: reduce){.earthmini{animation:none!important}}\n") % (SKY, DAY)
report = []
for f in files:
    p = os.path.join(d, f + '.dc.html')
    s = open(p, encoding='utf-8').read()
    # root background -> photo of space
    s, n = re.subn(r'; background: radial-gradient\(circle at 85% -5%, [^"]*?#070B12"', '"', s, count=1)
    assert n == 1, f
    i = s.index('<div style="width: 390px; height: 844px;')
    s = s[:i] + '<div class="space" style="width: 390px; height: 844px;' + s[i + len('<div style="width: 390px; height: 844px;'):]
    assert s.count('</style>') == 1, f
    s = s.replace('</style>', css + '</style>')
    # assistant orb -> small rotating Earth (not on success badges that carry a check mark)
    if f not in ('Status', 'Won'):
        s = s.replace('class="orb"', 'class="orb earthmini"')
    # palette: teal -> sky blue, darker glass for readability over stars
    s = s.replace('"options":["#5EEAD4","#7DD3FC","#A5B4FC","#FCD34D"]', '"options":["#7DD3FC","#5EEAD4","#A5B4FC","#FCD34D"]')
    s = s.replace('#5EEAD4', '#7DD3FC').replace('#99F6E4', '#BAE6FD').replace('rgba(94,234,212,', 'rgba(125,211,252,').replace('#04201C', '#061029')
    s = s.replace('background: rgba(255,255,255,0.05)', 'background: rgba(10,18,44,0.64)').replace('background: rgba(255,255,255,0.06)', 'background: rgba(12,20,48,0.64)').replace('background: rgba(255,255,255,0.04)', 'background: rgba(10,18,44,0.50)').replace('background: rgba(255,255,255,0.08)', 'background: rgba(24,34,70,0.72)').replace('background: rgba(255,255,255,0.07)', 'background: rgba(12,20,48,0.66)')
    s = s.replace('border: 1px solid rgba(255,255,255,0.14)', 'border: 1px solid rgba(186,230,253,0.22)').replace('border: 1px solid rgba(255,255,255,0.16)', 'border: 1px solid rgba(186,230,253,0.26)')
    open(p, 'w', encoding='utf-8').write(s)
    report.append((f, s.count('earthmini"')))
# the space hero becomes the first screen of the flow
w = open(os.path.join(d, 'Wow.dc.html'), encoding='utf-8').read()
w = w.replace('<title>Новый стиль: космос</title>', '<title>Начало</title>')
open(os.path.join(d, 'Main.dc.html'), 'w', encoding='utf-8').write(w)
print(report)

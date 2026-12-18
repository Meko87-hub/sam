import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
def rep(a, b):
    global s
    assert s.count(a) == 1, (a[:70], s.count(a))
    s = s.replace(a, b)
rep(".space{background-color:#01020A;background-image:url(/_blob/1fafd03a6253dd95e621cbf7b50fc279);background-size:390px 844px;background-repeat:no-repeat}",
    "@keyframes skydrift{from{transform:translate(0,0)}to{transform:translate(-36px,-76px)}}\n.space{background-color:#01020A}\n.sky{background-image:url(/_blob/754f3b7a4800c3695142313500952347);background-size:100% 100%;background-repeat:no-repeat;animation:skydrift 120s ease-in-out infinite alternate}")
i = s.index('<div class="m" aria-hidden="true" style="position: absolute; top: 0; left: 0; width: 390px; height: 844px; background-image: radial-gradient(2px 2px at 40px 70px')
s = s[:i] + '<div class="sky m" aria-hidden="true" style="position: absolute; top: 0; left: 0; width: 426px; height: 922px"></div>\n' + s[i:]
open(p, 'w', encoding='utf-8').write(s)
print(s.count('<div'), s.count('</div>'))

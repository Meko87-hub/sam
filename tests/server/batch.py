# прогон пачкой: python3 scripts/batch.py 4 имя имя … ; печатает только итог и плохие строки
import sys,subprocess,concurrent.futures as c,os
n=int(sys.argv[1]); root=os.environ.get('ROOT','.')
def r(t):
    try: o=subprocess.run(['python3','scripts/test_%s.py'%t],capture_output=True,text=True,timeout=270,cwd=root); s=o.stdout; e=o.stderr.strip().splitlines()[-1:] if o.returncode else []
    except subprocess.TimeoutExpired as x: s=(x.stdout or b'').decode() if isinstance(x.stdout,bytes) else (x.stdout or ''); e=['ВРЕМЯ']
    L=s.splitlines(); return t,sum(l.startswith('ok') for l in L),[l[:230] for l in L if l.startswith(('BAD','FAIL','ПЛОХО'))],e,(L[-1:] or [''])[0][:120]
with c.ThreadPoolExecutor(n) as ex:
    for t,k,b,e,l in ex.map(r,sys.argv[2:]): print(t,k,'|',l,'|',e if e else ''); [print('   ',x) for x in b[:6]]

import re, glob, os
D='/home/claude/sam/db'
rows=[]
for path in sorted(glob.glob(D+'/[0-9][0-9]-*.txt')):
    f=os.path.basename(path)[:2]; s=open(path,encoding='utf-8').read()
    s=re.sub(r'--[^\n]*','',s)
    seen=set()
    def add(kind,name,tbl=''):
        k=(kind,name,tbl)
        if k not in seen: seen.add(k); rows.append((f,kind,name,tbl))
    for m in re.finditer(r'create table if not exists public\.([a-z_0-9]+)',s): add('T',m.group(1))
    for m in re.finditer(r'create (?:or replace )?function public\.([a-z_0-9]+)',s): add('F',m.group(1))
    for m in re.finditer(r'alter table public\.([a-z_0-9]+)([^;]*);',s):
        for c in re.finditer(r'add column if not exists ([a-z_0-9]+)',m.group(2)): add('C',c.group(1),m.group(1))
    for m in re.finditer(r'create policy ([a-z_0-9]+) on public\.([a-z_0-9]+)',s): add('P',m.group(1),m.group(2))
    for m in re.finditer(r"insert into storage\.buckets[^;]*?values\s*\(\s*'([a-z_0-9-]+)'",s): add('B',m.group(1))
# смысловые проверки: правило чтения сообщений должно быть из файла 17, виды сообщений — из файла 18
rows.append(('17','Q','messages_read (новая версия)','messages'))
rows.append(('18','K','виды сообщений (файл, место, контакт, звонок)','messages'))
rows.append(('22','G','сторож на сообщениях','messages'))
rows.append(('22','G','сторож на публикациях','posts'))
rows.append(('22','G','сторож на кошельке','wallets'))
rows.append(('23','S','доступ сервера к ключам уведомлений','push_keys'))
rows.append(('23','S','доступ сервера к подпискам','push_subs'))
rows.append(('23','S','доступ сервера к чатам','chats'))
rows.append(('28','S','доступ сервера к участникам каналов','room_members'))
rows.append(('28','S','доступ сервера к записям каналов','room_posts'))
rows.append(('28','S','доступ сервера к каналам','rooms'))
rows.append(('24','D','сторож пропускает удаление',''))
vals=',\n'.join("('%s','%s','%s','%s')"%r for r in rows)
sql="""-- DaiFu: проверка базы. Ничего не меняет, только показывает, какие файлы выполнены.
with want(f, kind, name, tbl) as (values
%s
), chk as (
  select f, name, case kind
    when 'T' then to_regclass('public.' || name) is not null
    when 'F' then exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = name)
    when 'C' then exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = tbl and c.column_name = name)
    when 'P' then exists (select 1 from pg_policies po where po.schemaname = 'public' and po.tablename = tbl and po.policyname = name)
    when 'B' then exists (select 1 from storage.buckets b where b.id = name)
    when 'Q' then exists (select 1 from pg_policies po where po.schemaname = 'public' and po.tablename = 'messages' and po.policyname = 'messages_read' and po.qual like '%%msg_hidden%%')
    when 'S' then exists (select 1 from information_schema.role_table_grants g where g.grantee = 'service_role' and g.table_schema = 'public' and g.table_name = tbl and g.privilege_type = 'SELECT')
    when 'D' then exists (select 1 from pg_proc p where p.proname = 'need_registered' and p.prosrc like '%%sam.deleting%%')
    when 'G' then exists (select 1 from pg_trigger g where g.tgrelid = to_regclass('public.' || tbl) and g.tgname = 'sam_registered')
    when 'K' then exists (select 1 from pg_constraint k where k.conrelid = to_regclass('public.messages') and k.conname = 'messages_media' and pg_get_constraintdef(k.oid) like '%%call%%')
  end as ok from want
)
select 'файл ' || f as "файл",
  case when bool_and(ok) then '✅ выполнен' when bool_or(ok) then '⚠️ выполнен НЕ полностью — запустите ещё раз' else '❌ НЕ выполнен' end as "итог",
  coalesce(string_agg(name, ', ') filter (where not ok), '') as "чего не хватает"
from chk group by f order by f;
""" % vals
open(D+'/00-check.txt','w',encoding='utf-8').write(sql)
print(len(rows),'проверок'); 
from collections import Counter; print(sorted(Counter(r[0] for r in rows).items()))

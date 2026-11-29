-- СЭМ: первая версия базы. Справочник профессий, пользователи, запросы, предложения.
-- Все таблицы закрыты защитой строк (RLS): человек видит только своё, оператор видит всё.

-- ---------- справочник профессий ----------
create table if not exists public.professions (
  id text primary key,
  grp text not null,
  name text not null unique,
  price_kind text not null check (price_kind in ('fix','diag','talk')),
  check_level int not null check (check_level in (2,3)),
  names text[] not null default '{}',
  problems text[] not null default '{}'
);
alter table public.professions enable row level security;
drop policy if exists professions_read on public.professions;
create policy professions_read on public.professions for select to anon, authenticated using (true);

-- ---------- пользователи ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  display_name text,
  region text not null default 'tm',
  role text not null default 'user' check (role in ('user','operator'))
);
alter table public.profiles enable row level security;

-- Оператор ли текущий пользователь. Функция читает profiles в обход защиты строк, иначе правило ссылалось бы само на себя.
create or replace function public.is_operator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'operator');
$$;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_operator());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- При появлении нового пользователя сама создаётся строка профиля.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- запросы ----------
create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  profession text not null,
  text text not null check (char_length(text) between 3 and 600),
  when_pref text not null default 'Не срочно' check (when_pref in ('Сегодня','Завтра','Не срочно')),
  place text not null default '',
  lat double precision,
  lon double precision,
  region text not null default 'tm',
  status text not null default 'new' check (status in ('new','offers','chosen','done','rated','cancelled')),
  chosen_offer uuid,
  stars int check (stars between 1 and 5),
  tags text[] not null default '{}'
);
create index if not exists requests_user_idx on public.requests (user_id, created_at desc);
create index if not exists requests_status_idx on public.requests (status, created_at desc);
alter table public.requests enable row level security;
drop policy if exists requests_read on public.requests;
create policy requests_read on public.requests for select to authenticated using (user_id = auth.uid() or public.is_operator());
drop policy if exists requests_insert on public.requests;
create policy requests_insert on public.requests for insert to authenticated with check (user_id = auth.uid());
drop policy if exists requests_update on public.requests;
create policy requests_update on public.requests for update to authenticated
  using (user_id = auth.uid() or public.is_operator()) with check (user_id = auth.uid() or public.is_operator());
drop policy if exists requests_delete on public.requests;
create policy requests_delete on public.requests for delete to authenticated using (user_id = auth.uid());

-- ---------- предложения мастеров ----------
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references auth.users(id),
  master_name text not null,
  rating numeric(2,1) check (rating between 1 and 5),
  jobs int not null default 0,
  price int not null check (price >= 0),
  price_kind text not null default 'fix' check (price_kind in ('fix','diag','talk')),
  time_text text not null,
  warranty_days int not null default 0,
  terms text not null default 'Отмена бесплатно за час до назначенного времени',
  check_text text not null default 'личность проверена'
);
create index if not exists offers_request_idx on public.offers (request_id);
alter table public.offers enable row level security;
drop policy if exists offers_read on public.offers;
create policy offers_read on public.offers for select to authenticated
  using (public.is_operator() or exists (select 1 from public.requests r where r.id = request_id and r.user_id = auth.uid()));
drop policy if exists offers_insert on public.offers;
create policy offers_insert on public.offers for insert to authenticated with check (public.is_operator());
drop policy if exists offers_delete on public.offers;
create policy offers_delete on public.offers for delete to authenticated using (public.is_operator());

-- ---------- кто к каким таблицам вообще допущен ----------
grant usage on schema public to anon, authenticated;
grant select on public.professions to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, region) on public.profiles to authenticated;   -- роль человек сам себе поменять не может
grant select, insert, delete on public.requests to authenticated;
-- телефон заказчика: записывается только в момент подтверждения заказа
alter table public.requests add column if not exists phone text check (phone is null or char_length(phone) between 7 and 20);
alter table public.requests add column if not exists photos text[] not null default '{}';
grant update (status, chosen_offer, stars, tags, phone, photos) on public.requests to authenticated;
-- хранилище фото и его правила: см. 03-photos.txt
grant select, insert, delete on public.offers to authenticated;
grant execute on function public.is_operator() to authenticated;

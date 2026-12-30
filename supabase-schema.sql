-- RutaCombi V2 · Supabase schema + Row Level Security
-- Ejecuta todo este archivo en Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Usuario',
  role text not null default 'user' check (role in ('user','admin')),
  credits integer not null default 0 check (credits >= 0),
  created_at timestamptz not null default now()
);
create table if not exists public.routes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default 'Usuario',
  name text not null check (char_length(name) between 2 and 100),
  transport_type text not null default 'Combi',
  color text not null default '#0b6e4f',
  distance_label text not null default 'Por verificar',
  time_label text not null default 'Por verificar',
  points jsonb not null default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  moderation_note text,
  created_at timestamptz not null default now(),
  constraint route_points_array check (jsonb_typeof(points) = 'array' and jsonb_array_length(points) >= 2)
);
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default 'Usuario',
  category text not null check (category in ('Sugerencia','Nueva ruta','Reporte')),
  title text not null check (char_length(title) between 2 and 140),
  body text not null check (char_length(body) between 2 and 3000),
  status text not null default 'visible' check (status in ('visible','hidden')),
  vote_count integer not null default 0 check (vote_count >= 0),
  created_at timestamptz not null default now()
);
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default 'Usuario',
  body text not null check (char_length(body) between 1 and 1500),
  created_at timestamptz not null default now()
);
create table if not exists public.post_votes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
create index if not exists routes_status_idx on public.routes(status);
create index if not exists routes_user_idx on public.routes(user_id);
create index if not exists posts_created_idx on public.posts(created_at desc);
create index if not exists comments_post_idx on public.comments(post_id,created_at);

-- Perfil creado por el servidor al registrarse. El cliente no decide el rol.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
  insert into public.profiles(id,display_name,role,credits)
  values(new.id,coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''),'Usuario'),'user',0)
  on conflict(id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created_rutacombi on auth.users;
create trigger on_auth_user_created_rutacombi after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin'); $$;

-- Nombres de autor siempre se toman del perfil, no del valor enviado por el navegador.
create or replace function public.set_author_name()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
  select display_name into new.author_name from public.profiles where id=auth.uid();
  if new.author_name is null then new.author_name := 'Usuario'; end if;
  return new;
end; $$;
drop trigger if exists routes_author_name on public.routes;
create trigger routes_author_name before insert on public.routes for each row execute procedure public.set_author_name();
drop trigger if exists posts_author_name on public.posts;
create trigger posts_author_name before insert on public.posts for each row execute procedure public.set_author_name();
drop trigger if exists comments_author_name on public.comments;
create trigger comments_author_name before insert on public.comments for each row execute procedure public.set_author_name();

-- RLS
alter table public.profiles enable row level security;
alter table public.routes enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_votes enable row level security;

drop policy if exists "profiles read self or admin" on public.profiles;
create policy "profiles read self or admin" on public.profiles for select to authenticated
using (id=auth.uid() or public.is_admin());
-- No se concede UPDATE a perfiles: ni role ni credits se pueden cambiar desde el navegador.

drop policy if exists "routes read approved own admin" on public.routes;
create policy "routes read approved own admin" on public.routes for select to authenticated
using (status='approved' or user_id=auth.uid() or public.is_admin());
drop policy if exists "routes insert own pending" on public.routes;
create policy "routes insert own pending" on public.routes for insert to authenticated
with check (user_id=auth.uid() and status='pending');

drop policy if exists "posts read visible own admin" on public.posts;
create policy "posts read visible own admin" on public.posts for select to authenticated
using (status='visible' or user_id=auth.uid() or public.is_admin());
drop policy if exists "posts insert own" on public.posts;
create policy "posts insert own" on public.posts for insert to authenticated
with check (user_id=auth.uid() and status='visible');

drop policy if exists "comments read visible posts" on public.comments;
create policy "comments read visible posts" on public.comments for select to authenticated
using (exists(select 1 from public.posts p where p.id=post_id and (p.status='visible' or p.user_id=auth.uid() or public.is_admin())));
drop policy if exists "comments insert own on visible posts" on public.comments;
create policy "comments insert own on visible posts" on public.comments for insert to authenticated
with check (user_id=auth.uid() and exists(select 1 from public.posts p where p.id=post_id and p.status='visible'));

drop policy if exists "votes read self or admin" on public.post_votes;
create policy "votes read self or admin" on public.post_votes for select to authenticated using(user_id=auth.uid() or public.is_admin());
drop policy if exists "votes insert own visible post" on public.post_votes;
create policy "votes insert own visible post" on public.post_votes for insert to authenticated
with check(user_id=auth.uid() and exists(select 1 from public.posts p where p.id=post_id and p.status='visible'));

-- Mantener contador de apoyos a partir de filas únicas (un voto por usuario y publicación).
create or replace function public.sync_vote_count()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
  if tg_op='INSERT' then
    update public.posts set vote_count=(select count(*) from public.post_votes where post_id=new.post_id) where id=new.post_id;
    return new;
  else
    update public.posts set vote_count=(select count(*) from public.post_votes where post_id=old.post_id) where id=old.post_id;
    return old;
  end if;
end; $$;
drop trigger if exists post_vote_count_trigger on public.post_votes;
create trigger post_vote_count_trigger after insert or delete on public.post_votes
for each row execute procedure public.sync_vote_count();

create or replace function public.cast_post_vote(target_post uuid)
returns void language plpgsql security definer set search_path=public
as $$
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión'; end if;
  if not exists(select 1 from public.posts where id=target_post and status='visible') then raise exception 'Publicación no disponible'; end if;
  insert into public.post_votes(post_id,user_id) values(target_post,auth.uid());
exception when unique_violation then
  raise exception 'Ya apoyaste esta publicación';
end; $$;

-- Única vía para moderar rutas. Se comprueba el rol dentro de PostgreSQL.
create or replace function public.moderate_route(target_route uuid, decision text, admin_note text default '')
returns void language plpgsql security definer set search_path=public
as $$
declare r public.routes%rowtype;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if decision not in ('approve','adjust','reject') then raise exception 'Decisión no válida'; end if;
  select * into r from public.routes where id=target_route for update;
  if not found then raise exception 'Ruta no encontrada'; end if;
  if decision='approve' then
    update public.routes set status='approved',moderation_note=null where id=target_route;
    update public.profiles set credits=credits+150 where id=r.user_id;
  elsif decision='adjust' then
    update public.routes set status='pending',moderation_note=nullif(trim(admin_note),'') where id=target_route;
  else
    update public.routes set status='rejected',moderation_note=nullif(trim(admin_note),'') where id=target_route;
  end if;
end; $$;

create or replace function public.admin_hide_post(target_post uuid)
returns void language plpgsql security definer set search_path=public
as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  update public.posts set status='hidden' where id=target_post;
  if not found then raise exception 'Publicación no encontrada'; end if;
end; $$;

revoke all on function public.cast_post_vote(uuid) from public;
revoke all on function public.moderate_route(uuid,text,text) from public;
revoke all on function public.admin_hide_post(uuid) from public;
grant execute on function public.cast_post_vote(uuid) to authenticated;
grant execute on function public.moderate_route(uuid,text,text) to authenticated;
grant execute on function public.admin_hide_post(uuid) to authenticated;

-- Acceso a tablas para la app; RLS decide qué filas puede usar cada sesión.
grant usage on schema public to authenticated;
grant select on public.profiles,public.routes,public.posts,public.comments,public.post_votes to authenticated;
grant insert on public.routes,public.posts,public.comments,public.post_votes to authenticated;

-- Validación adicional de puntos y color: evita coordenadas fuera de rango y valores CSS arbitrarios.
alter table public.routes drop constraint if exists routes_color_hex;
alter table public.routes add constraint routes_color_hex check (color ~ '^#[0-9A-Fa-f]{6}$');

create or replace function public.validate_route_points()
returns trigger language plpgsql
as $$
declare p jsonb;
begin
  if jsonb_typeof(new.points) <> 'array' or jsonb_array_length(new.points) < 2 then
    raise exception 'La ruta necesita al menos dos paradas';
  end if;
  for p in select value from jsonb_array_elements(new.points) loop
    if not (p ? 'name' and p ? 'lat' and p ? 'lng') then
      raise exception 'Cada parada necesita nombre y coordenadas';
    end if;
    if jsonb_typeof(p->'name') <> 'string'
       or jsonb_typeof(p->'lat') <> 'number'
       or jsonb_typeof(p->'lng') <> 'number'
       or (p->>'lat')::numeric not between -90 and 90
       or (p->>'lng')::numeric not between -180 and 180
       or char_length(trim(p->>'name')) not between 1 and 100 then
      raise exception 'Parada o coordenadas no válidas';
    end if;
  end loop;
  return new;
end; $$;
drop trigger if exists validate_route_points_trigger on public.routes;
create trigger validate_route_points_trigger before insert or update of points on public.routes
for each row execute procedure public.validate_route_points();

-- Sustituye la función de moderación para impedir que se acrediten puntos dos veces.
create or replace function public.moderate_route(target_route uuid, decision text, admin_note text default '')
returns void language plpgsql security definer set search_path=public
as $$
declare r public.routes%rowtype;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if decision not in ('approve','adjust','reject') then raise exception 'Decisión no válida'; end if;
  select * into r from public.routes where id=target_route for update;
  if not found then raise exception 'Ruta no encontrada'; end if;
  if r.status <> 'pending' then raise exception 'La propuesta ya fue revisada'; end if;
  if decision='approve' then
    update public.routes set status='approved',moderation_note=null where id=target_route;
    update public.profiles set credits=credits+150 where id=r.user_id;
  elsif decision='adjust' then
    update public.routes set status='pending',moderation_note=nullif(trim(admin_note),'') where id=target_route;
  else
    update public.routes set status='rejected',moderation_note=nullif(trim(admin_note),'') where id=target_route;
  end if;
end; $$;
revoke all on function public.moderate_route(uuid,text,text) from public;
grant execute on function public.moderate_route(uuid,text,text) to authenticated;

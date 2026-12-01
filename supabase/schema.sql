-- Client Galleries database schema (Supabase / Postgres).
-- Already applied to the "client-galleries" Supabase project. Kept here so the
-- database can be recreated: paste into the Supabase SQL editor on a fresh project.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;

-- ---------- Tables ----------
create table public.studio_settings (
  id smallint primary key default 1 check (id = 1),
  owner_id uuid references auth.users(id) on delete set null,
  studio_name text not null default 'Client Galleries',
  tagline text default 'Photography',
  about text,
  contact_email text,
  instagram text,
  portfolio_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.studio_settings (id) values (1);

create table public.galleries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 80),
  event_date date,
  description text,
  cover_photo_id uuid,
  status text not null default 'draft' check (status in ('draft', 'published')),
  password_hash text,
  access_key uuid not null default gen_random_uuid(),
  allow_downloads boolean not null default true,
  allow_favorites boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index galleries_owner_idx on public.galleries (owner_id);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  filename text not null,
  key_thumb text not null,
  key_web text not null,
  key_original text,
  width int,
  height int,
  size_bytes bigint not null default 0,
  sort_order int not null default 0,
  in_portfolio boolean not null default false,
  created_at timestamptz not null default now()
);
create index photos_gallery_idx on public.photos (gallery_id, sort_order, filename);
create index photos_owner_idx on public.photos (owner_id);
create index photos_portfolio_idx on public.photos (created_at desc) where in_portfolio;

alter table public.galleries
  add constraint galleries_cover_photo_fk foreign key (cover_photo_id) references public.photos(id) on delete set null;
create index galleries_cover_idx on public.galleries (cover_photo_id);

create table public.gallery_visitors (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  email text not null,
  name text,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (gallery_id, email)
);

create table public.favorites (
  visitor_id uuid not null references public.gallery_visitors(id) on delete cascade,
  photo_id uuid not null references public.photos(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (visitor_id, photo_id)
);
create index favorites_photo_idx on public.favorites (photo_id);

-- ---------- Helpers ----------
create or replace function private.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.studio_settings s
    where s.id = 1 and s.owner_id is not null and s.owner_id = (select auth.uid())
  );
$$;

create or replace function private.accessible_gallery(p_slug text, p_access_key uuid)
returns public.galleries language sql stable security definer set search_path = '' as $$
  select g.* from public.galleries g
  where g.slug = p_slug
    and g.status = 'published'
    and (g.password_hash is null or g.access_key = p_access_key);
$$;

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger galleries_touch before update on public.galleries
  for each row execute function private.touch_updated_at();
create trigger studio_settings_touch before update on public.studio_settings
  for each row execute function private.touch_updated_at();

-- Single-owner lock: the first account to sign up owns the studio; later sign-ups are refused.
create or replace function private.block_extra_signups()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.studio_settings where id = 1 and owner_id is not null) then
    raise exception 'Sign-ups are closed for this studio.';
  end if;
  return new;
end $$;

create or replace function private.claim_studio()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.studio_settings
     set owner_id = new.id,
         contact_email = coalesce(contact_email, new.email),
         studio_name = coalesce(nullif(trim(new.raw_user_meta_data ->> 'studio_name'), ''), studio_name)
   where id = 1 and owner_id is null;
  return new;
end $$;

create trigger studio_block_extra_signups before insert on auth.users
  for each row execute function private.block_extra_signups();
create trigger studio_claim_owner after insert on auth.users
  for each row execute function private.claim_studio();

-- ---------- Row level security (owner-only table access) ----------
alter table public.studio_settings enable row level security;
alter table public.galleries enable row level security;
alter table public.photos enable row level security;
alter table public.gallery_visitors enable row level security;
alter table public.favorites enable row level security;

create policy "owner reads settings" on public.studio_settings for select to authenticated using ((select private.is_owner()));
create policy "owner updates settings" on public.studio_settings for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner manages galleries" on public.galleries for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner manages photos" on public.photos for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner reads visitors" on public.gallery_visitors for select to authenticated using ((select private.is_owner()));
create policy "owner deletes visitors" on public.gallery_visitors for delete to authenticated using ((select private.is_owner()));
create policy "owner reads favorites" on public.favorites for select to authenticated using ((select private.is_owner()));
create policy "owner deletes favorites" on public.favorites for delete to authenticated using ((select private.is_owner()));

revoke all on public.studio_settings, public.galleries, public.photos, public.gallery_visitors, public.favorites from anon;
grant select, update on public.studio_settings to authenticated;
grant select, insert, update, delete on public.galleries, public.photos to authenticated;
grant select, delete on public.gallery_visitors, public.favorites to authenticated;

grant usage on schema private to anon, authenticated;
revoke all on all functions in schema private from public;
grant execute on function private.is_owner() to anon, authenticated;

-- ---------- Public RPCs (what clients and the public site may see) ----------
create or replace function public.public_studio()
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'studio_name', s.studio_name, 'tagline', s.tagline, 'about', s.about,
    'contact_email', s.contact_email, 'instagram', s.instagram,
    'portfolio_enabled', s.portfolio_enabled, 'has_owner', s.owner_id is not null)
  from public.studio_settings s where s.id = 1;
$$;

create or replace function public.public_portfolio()
returns table (id uuid, filename text, key_thumb text, key_web text, width int, height int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.filename, p.key_thumb, p.key_web, p.width, p.height
  from public.photos p
  where p.in_portfolio
    and exists (select 1 from public.studio_settings s where s.id = 1 and s.portfolio_enabled)
  order by p.created_at desc;
$$;

create or replace function public.gallery_meta(p_slug text)
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'id', g.id, 'title', g.title, 'slug', g.slug, 'event_date', g.event_date,
    'description', g.description,
    'requires_password', g.password_hash is not null,
    'cover', case when c.id is null then null else json_build_object(
      'key_web', c.key_web, 'key_thumb', c.key_thumb, 'width', c.width, 'height', c.height) end)
  from public.galleries g
  left join lateral (
    select p.id, p.key_web, p.key_thumb, p.width, p.height
    from public.photos p
    where p.gallery_id = g.id
    order by (p.id = g.cover_photo_id) desc, p.sort_order, p.filename
    limit 1
  ) c on true
  where g.slug = p_slug and g.status = 'published';
$$;

create or replace function public.gallery_unlock(p_slug text, p_password text)
returns uuid language sql stable security definer set search_path = '' as $$
  select g.access_key from public.galleries g
  where g.slug = p_slug and g.status = 'published'
    and (g.password_hash is null
         or g.password_hash = extensions.crypt(coalesce(p_password, ''), g.password_hash));
$$;

create or replace function public.gallery_content(p_slug text, p_access_key uuid)
returns json language plpgsql stable security definer set search_path = '' as $$
declare g public.galleries;
begin
  select * into g from private.accessible_gallery(p_slug, p_access_key);
  if g.id is null then return null; end if;
  return json_build_object(
    'id', g.id, 'title', g.title, 'slug', g.slug, 'event_date', g.event_date,
    'description', g.description, 'allow_downloads', g.allow_downloads,
    'allow_favorites', g.allow_favorites, 'cover_photo_id', g.cover_photo_id,
    'photos', coalesce((
      select json_agg(json_build_object(
        'id', p.id, 'filename', p.filename, 'key_thumb', p.key_thumb, 'key_web', p.key_web,
        'width', p.width, 'height', p.height) order by p.sort_order, p.filename)
      from public.photos p where p.gallery_id = g.id), '[]'::json));
end $$;

create or replace function public.gallery_download_items(p_slug text, p_access_key uuid, p_photo_id uuid default null)
returns table (id uuid, filename text, object_key text, is_original boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.filename, coalesce(p.key_original, p.key_web), p.key_original is not null
  from private.accessible_gallery(p_slug, p_access_key) g
  join public.photos p on p.gallery_id = g.id
  where g.allow_downloads and (p_photo_id is null or p.id = p_photo_id)
  order by p.sort_order, p.filename;
$$;

create or replace function public.gallery_register_visitor(p_slug text, p_access_key uuid, p_email text, p_name text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  g public.galleries;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_token uuid;
begin
  select * into g from private.accessible_gallery(p_slug, p_access_key);
  if g.id is null or not g.allow_favorites then return null; end if;
  if length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Please enter a valid email address.';
  end if;
  insert into public.gallery_visitors (gallery_id, email, name)
  values (g.id, v_email, nullif(left(trim(coalesce(p_name, '')), 120), ''))
  on conflict (gallery_id, email) do update
    set last_seen_at = now(),
        name = coalesce(excluded.name, public.gallery_visitors.name)
  returning token into v_token;
  return v_token;
end $$;

create or replace function public.gallery_visitor_state(p_slug text, p_token uuid)
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'email', v.email, 'name', v.name,
    'favorites', coalesce((select json_agg(f.photo_id) from public.favorites f where f.visitor_id = v.id), '[]'::json))
  from public.gallery_visitors v
  join public.galleries g on g.id = v.gallery_id
  where v.token = p_token and g.slug = p_slug and g.status = 'published';
$$;

create or replace function public.gallery_toggle_favorite(p_slug text, p_token uuid, p_photo_id uuid)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare v_visitor uuid; v_gallery uuid;
begin
  select v.id, v.gallery_id into v_visitor, v_gallery
  from public.gallery_visitors v
  join public.galleries g on g.id = v.gallery_id
  where v.token = p_token and g.slug = p_slug and g.status = 'published' and g.allow_favorites;
  if v_visitor is null then raise exception 'Favourites are not available.'; end if;
  if not exists (select 1 from public.photos p where p.id = p_photo_id and p.gallery_id = v_gallery) then
    raise exception 'Photo not found.';
  end if;
  update public.gallery_visitors set last_seen_at = now() where id = v_visitor;
  delete from public.favorites where visitor_id = v_visitor and photo_id = p_photo_id;
  if found then return false; end if;
  insert into public.favorites (visitor_id, photo_id) values (v_visitor, p_photo_id);
  return true;
end $$;

-- ---------- Owner RPCs ----------
create or replace function public.am_i_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_owner();
$$;

create or replace function public.set_gallery_password(p_gallery_id uuid, p_password text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'Not allowed.'; end if;
  update public.galleries
     set password_hash = case when coalesce(p_password, '') = '' then null
                              else extensions.crypt(p_password, extensions.gen_salt('bf')) end,
         access_key = gen_random_uuid()
   where id = p_gallery_id;
end $$;

-- Owner dashboard list. Security invoker: row level security still applies.
create or replace function public.admin_gallery_list()
returns table (
  id uuid, title text, slug text, status text, event_date date, created_at timestamptz,
  photo_count bigint, total_bytes bigint, cover_key text, has_password boolean
)
language sql stable security invoker set search_path = '' as $$
  select g.id, g.title, g.slug, g.status, g.event_date, g.created_at,
         (select count(*) from public.photos p where p.gallery_id = g.id),
         (select coalesce(sum(p.size_bytes), 0) from public.photos p where p.gallery_id = g.id)::bigint,
         (select p.key_thumb from public.photos p where p.gallery_id = g.id
           order by (p.id = g.cover_photo_id) desc, p.sort_order, p.filename limit 1),
         g.password_hash is not null
  from public.galleries g
  order by g.created_at desc;
$$;

-- ---------- Function permissions ----------
revoke all on function
  public.public_studio(), public.public_portfolio(), public.gallery_meta(text),
  public.gallery_unlock(text, text), public.gallery_content(text, uuid),
  public.gallery_download_items(text, uuid, uuid), public.gallery_register_visitor(text, uuid, text, text),
  public.gallery_visitor_state(text, uuid), public.gallery_toggle_favorite(text, uuid, uuid),
  public.am_i_owner(), public.set_gallery_password(uuid, text), public.admin_gallery_list()
from public, anon;

grant execute on function
  public.public_studio(), public.public_portfolio(), public.gallery_meta(text),
  public.gallery_unlock(text, text), public.gallery_content(text, uuid),
  public.gallery_download_items(text, uuid, uuid), public.gallery_register_visitor(text, uuid, text, text),
  public.gallery_visitor_state(text, uuid), public.gallery_toggle_favorite(text, uuid, uuid)
to anon, authenticated;
grant execute on function
  public.am_i_owner(), public.set_gallery_password(uuid, text), public.admin_gallery_list()
to authenticated;

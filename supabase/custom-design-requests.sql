-- =====================================================================
-- Mezuzah order site - custom design requests (logo / own design)
-- Copy this whole file into Supabase > SQL Editor and press "Run".
-- Run it AFTER schema.sql. It is safe to run more than once (idempotent):
-- nothing is deleted and existing data is kept.
--
-- A request is a "please send me a quote" message. It is NOT an order: it has
-- no price, no payment, and no connection to orders / order_items / the cart.
--
-- What it creates
--   1. custom_design_requests   the requests (never readable by the public)
--   2. create_custom_design_request()   the ONLY way a customer can send one
--   3. RLS + grants             admins read, and may change ONLY the status
--   4. a PRIVATE Storage bucket "custom-design-files" for the attached file:
--      the public may only upload (never list, read, replace or delete),
--      only admins can read the files.
--
-- It does not change any existing table, function, bucket or policy.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. schema.sql must have been applied (admins + is_admin())
-- ---------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'Run supabase/schema.sql first (function public.is_admin() is missing).';
  end if;
end
$$;

-- Helper used by the updated_at trigger (same definition as schema.sql)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- ---------------------------------------------------------------------
-- 1. The table
--    file_url holds the PATH of the file inside the private bucket
--    custom-design-files, not a link (no public link exists). The admin panel
--    creates a temporary signed link when it shows the file.
--    The only path shape the website creates (and the only one accepted here,
--    in the function and in the upload policy):
--      requests/<random UUID version 4>.<png | jpg | pdf>
-- ---------------------------------------------------------------------
create table if not exists public.custom_design_requests (
  id                  uuid primary key default gen_random_uuid(),
  full_name           text not null check (char_length(btrim(full_name)) between 2 and 100),
  phone               text not null check (char_length(btrim(phone)) between 9 and 20),
  business_name       text check (business_name is null or char_length(business_name) <= 120),
  estimated_quantity  integer check (estimated_quantity is null or estimated_quantity between 1 and 100000),
  description         text not null check (char_length(btrim(description)) between 2 and 3000),
  file_url            text check (
                        file_url is null
                        or file_url ~ '^requests/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|pdf)$'
                      ),
  status              text not null default 'new'
                        check (status in ('new', 'in_progress', 'quote_sent', 'approved', 'closed')),
  -- stops duplicate requests on double clicks or a flaky network (same idea as orders.client_token)
  client_token        uuid,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists custom_design_requests_created_idx
  on public.custom_design_requests (created_at desc);
create unique index if not exists custom_design_requests_client_token_key
  on public.custom_design_requests (client_token);
-- one uploaded file belongs to one request only
create unique index if not exists custom_design_requests_file_url_key
  on public.custom_design_requests (file_url);

drop trigger if exists custom_design_requests_set_updated_at on public.custom_design_requests;
create trigger custom_design_requests_set_updated_at before update on public.custom_design_requests
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------
-- 2. create_custom_design_request(): the only door for customers
--    Runs with owner rights, validates everything itself, always starts with
--    status 'new'. Returns the id of the request.
--    Errors (the website maps them to friendly messages): invalid_*
-- ---------------------------------------------------------------------
create or replace function public.create_custom_design_request(
  p_full_name          text,
  p_phone              text,
  p_description        text,
  p_business_name      text    default null,
  p_estimated_quantity integer default null,
  p_file_path          text    default null,
  p_client_token       uuid    default null
)
returns uuid
language plpgsql
security definer
-- Empty search_path: nothing is looked up by a bare name, so every table below is written with
-- its schema (public. / storage.). Only PostgreSQL's built-in pg_catalog stays implicit.
set search_path = ''
as $$
declare
  v_name     text := btrim(coalesce(p_full_name, ''));
  v_phone    text := btrim(coalesce(p_phone, ''));
  v_desc     text := btrim(coalesce(p_description, ''));
  v_business text := nullif(btrim(coalesce(p_business_name, '')), '');
  -- Taken exactly as sent (not trimmed or "fixed"): it must pass the checks below as it is.
  v_file     text := nullif(p_file_path, '');
  v_id       uuid;
begin
  -- A retry of a request that was already saved returns it instead of creating a second one.
  if p_client_token is not null then
    select r.id into v_id from public.custom_design_requests r where r.client_token = p_client_token;
    if found then return v_id; end if;
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  if v_phone !~ '^[0-9+\-\s().]{9,20}$' then
    raise exception 'invalid_phone' using errcode = '22023';
  end if;
  if char_length(v_desc) < 2 or char_length(v_desc) > 3000 then
    raise exception 'invalid_description' using errcode = '22023';
  end if;
  if v_business is not null and char_length(v_business) > 120 then
    raise exception 'invalid_business_name' using errcode = '22023';
  end if;
  if p_estimated_quantity is not null and (p_estimated_quantity < 1 or p_estimated_quantity > 100000) then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;

  -- A file is optional. The path sent by the browser is never trusted: when there is one,
  -- ALL of these must be true, otherwise the whole request is refused.
  if v_file is not null then
    -- 1. exactly the shape the website creates: no other folder, name, extension or extra characters
    if v_file !~ '^requests/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|pdf)$' then
      raise exception 'invalid_file' using errcode = '22023';
    end if;
    -- 2. a file with exactly this name really exists, in OUR bucket (the same name elsewhere does not count)
    if not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'custom-design-files' and o.name = v_file
    ) then
      raise exception 'invalid_file' using errcode = '22023';
    end if;
    -- 3. not already attached to another request: enforced by the unique index on file_url (below)
  end if;

  begin
    insert into public.custom_design_requests (
      full_name, phone, business_name, estimated_quantity, description, file_url, client_token
    ) values (
      v_name, v_phone, v_business, p_estimated_quantity, v_desc, v_file, p_client_token
    )
    returning id into v_id;
  exception when unique_violation then
    -- two identical submissions at the very same moment: hand back the first one
    if p_client_token is not null then
      select r.id into v_id from public.custom_design_requests r where r.client_token = p_client_token;
      if found then return v_id; end if;
    end if;
    -- otherwise the file is already attached to another request
    raise exception 'invalid_file' using errcode = '22023';
  end;

  return v_id;
end;
$$;

revoke all on function public.create_custom_design_request(text, text, text, text, integer, text, uuid) from public;
grant execute on function public.create_custom_design_request(text, text, text, text, integer, text, uuid)
  to anon, authenticated;


-- ---------------------------------------------------------------------
-- 3. Row Level Security + explicit grants
--    No access at all for the public. Admins read everything and may change
--    ONLY the status. Nobody can insert or delete through the API.
-- ---------------------------------------------------------------------
alter table public.custom_design_requests enable row level security;

revoke all on public.custom_design_requests from anon, authenticated;
grant select on public.custom_design_requests to authenticated;
grant update (status) on public.custom_design_requests to authenticated;

drop policy if exists "Admin reads custom design requests" on public.custom_design_requests;
create policy "Admin reads custom design requests" on public.custom_design_requests
  for select to authenticated using (public.is_admin());

drop policy if exists "Admin updates custom design requests" on public.custom_design_requests;
create policy "Admin updates custom design requests" on public.custom_design_requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());


-- ---------------------------------------------------------------------
-- 4. Storage: PRIVATE bucket for the attached logo / photo
--    Max 10MB (10485760 bytes); PNG, JPG and PDF only. The bucket
--    rejects any other declared file type and any bigger file.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'custom-design-files', 'custom-design-files', false, 10485760,
  array['image/png', 'image/jpeg', 'application/pdf']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Customers: upload only, and only as requests/<random UUID v4>.<png | jpg | pdf>.
-- There is deliberately NO public select / update / delete policy, so anon cannot list,
-- read, sign, replace or delete anything. Creating a signed URL needs "select",
-- which only an admin has.
drop policy if exists "Public uploads custom design files" on storage.objects;
create policy "Public uploads custom design files" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'custom-design-files'
    and name ~ '^requests/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|pdf)$'
  );

drop policy if exists "Admin reads custom design files" on storage.objects;
create policy "Admin reads custom design files" on storage.objects
  for select to authenticated
  using (bucket_id = 'custom-design-files' and public.is_admin());

-- Lets an admin remove a file from the Supabase dashboard / a future screen.
drop policy if exists "Admin deletes custom design files" on storage.objects;
create policy "Admin deletes custom design files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'custom-design-files' and public.is_admin());


-- ---------------------------------------------------------------------
-- 5. Let the API see the new table / function right away
-- ---------------------------------------------------------------------
notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------
-- 6. Check
--    Table Editor > custom_design_requests exists (empty).
--    Storage > custom-design-files exists and is NOT marked "Public".
--    Send a test request WITH A FILE at /custom-design, then open it in
--    /admin/custom-requests and check that the file is shown.
--
--    Storage policies add up: a broad policy created in the past could also open
--    this bucket. To check, run the query below on its own. Every row must
--    either name a different bucket (e.g. 'model-images') or be one of the
--    three "custom design files" policies above.
--
--      select policyname, cmd, roles, qual, with_check
--      from pg_policies
--      where schemaname = 'storage' and tablename = 'objects'
--      order by policyname;
-- ---------------------------------------------------------------------

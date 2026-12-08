-- =====================================================================
-- Mezuzah order site - fill depth (raised / flush / recessed) and models
-- that do not allow a fill
-- Copy this whole file into Supabase > SQL Editor and press "Run".
-- Run it AFTER schema.sql, prices.sql, cart-orders.sql and parchments.sql.
-- It is safe to run more than once (idempotent): nothing is deleted and
-- existing data is kept.
--
-- What it does
--   1. models.allows_fill      true = the customer may choose a fill (the default
--                              for every existing model), false = the model is
--                              always ordered without a fill. You switch it per
--                              model in the admin panel (Models page).
--                              The first time this file runs, the two models
--                              "אש שלי על הצד" are set to false.
--   2. order_items.fill_depth  a SNAPSHOT of how the customer wanted the fill:
--                              'raised' (בולט), 'flush' (שווה), 'recessed' (שקוע).
--                              NULL = no fill (and also every order placed before
--                              this file ran). All three cost the same.
--   3. create_cart_order()     replaced by a version that also understands an
--                              optional "fill_depth" on each item and refuses a
--                              fill on a model that does not allow one.
--
-- Money is always a whole number of AGOROT. This file changes no price.
--
-- Note: if you ever run cart-orders.sql or parchments.sql again later, run this
-- file again right after them, because they contain older versions of
-- create_cart_order().
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. The earlier steps must have been applied
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'order_items' and column_name = 'has_parchment'
  ) then
    raise exception 'Run supabase/parchments.sql first (order_items.has_parchment is missing).';
  end if;
end
$$;


-- ---------------------------------------------------------------------
-- 1. models.allows_fill
--    Existing models keep allowing a fill. Only on the very first run the
--    two "אש שלי על הצד" models are switched off; later you decide in the
--    admin panel and running this file again never changes it back.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'models' and column_name = 'allows_fill'
  ) then
    alter table public.models add column allows_fill boolean not null default true;
    update public.models set allows_fill = false where name like 'אש שלי על הצד%';
  end if;
end
$$;


-- ---------------------------------------------------------------------
-- 2. order_items.fill_depth (snapshot)
--    Only a value from the list, and only on a line that has a fill.
--    (Orders placed before this file have a fill and no depth, so a fill
--    WITHOUT a depth is allowed here; create_cart_order() always sets one.)
-- ---------------------------------------------------------------------
alter table public.order_items add column if not exists fill_depth text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'order_items_fill_depth_values' and conrelid = 'public.order_items'::regclass
  ) then
    alter table public.order_items
      add constraint order_items_fill_depth_values
      check (fill_depth is null or fill_depth in ('raised', 'flush', 'recessed'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'order_items_fill_depth_needs_fill' and conrelid = 'public.order_items'::regclass
  ) then
    alter table public.order_items
      add constraint order_items_fill_depth_needs_fill
      check (fill_depth is null or fill_type = 'single');
  end if;
end
$$;


-- ---------------------------------------------------------------------
-- 3. create_cart_order(): same as the parchments.sql version, plus fill depth
--    p_items = [{ "model_id", "body_color_id", "fill_type", "fill_color_id",
--                 "fill_depth" (optional), "personal_text", "quantity",
--                 "parchment_id" (optional) }, ...]
--    (NO prices, NO names.) Returns { order_number, total_amount_agorot, duplicate }.
--    New errors (the website maps them to friendly messages):
--      fill_not_allowed    a fill was chosen on a model that does not allow one
--      invalid_fill_depth  fill_depth is not raised / flush / recessed, or was sent without a fill
--    A fill without a fill_depth (an older browser tab) is saved as 'flush'.
--    Everything else is exactly as before.
-- ---------------------------------------------------------------------
create or replace function public.create_cart_order(
  p_items                 jsonb,
  p_customer_name         text,
  p_phone                 text,
  p_customer_note         text,
  p_expected_total_agorot integer default null,
  p_client_token          uuid    default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name     text := btrim(coalesce(p_customer_name, ''));
  v_phone    text := btrim(coalesce(p_phone, ''));
  v_note     text := nullif(btrim(coalesce(p_customer_note, '')), '');
  v_elem     jsonb;
  v_line     integer := 0;
  v_model    public.models;
  v_body     public.colors;
  v_fill     public.fills;
  v_fcolor   public.colors;
  v_parch    public.parchments;
  v_model_id uuid;
  v_body_id  uuid;
  v_fcol_id  uuid;
  v_parch_id uuid;
  v_fill_id  text;
  v_depth    text;
  v_text     text;
  v_qty      integer;
  v_unit     integer;
  v_line_sum integer;
  v_total    integer := 0;
  v_rows     jsonb := '[]'::jsonb;
  v_first    jsonb;
  v_order_id uuid;
  v_number   text;
  v_prev     record;
begin
  -- A retry of an order that was already saved returns that order instead of a second one.
  if p_client_token is not null then
    select o.order_number, o.total_amount_agorot into v_prev
    from public.orders o where o.client_token = p_client_token;
    if found then
      return jsonb_build_object('order_number', v_prev.order_number,
                                'total_amount_agorot', v_prev.total_amount_agorot,
                                'duplicate', true);
    end if;
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  if v_phone !~ '^[0-9+\-\s().]{9,20}$' then
    raise exception 'invalid_phone' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 1000 then
    raise exception 'invalid_note' using errcode = '22023';
  end if;

  -- 1..20 different lines
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 20 then
    raise exception 'invalid_items' using errcode = '22023';
  end if;

  -- Pass 1: validate every line and price it from the database. Nothing is written yet,
  -- so a refused order never uses up an order number.
  for v_elem in select value from jsonb_array_elements(p_items) loop
    v_line := v_line + 1;
    v_fcolor := null;
    v_parch  := null;

    if jsonb_typeof(v_elem) <> 'object' then
      raise exception 'invalid_items' using errcode = '22023';
    end if;

    begin
      v_model_id := nullif(v_elem->>'model_id', '')::uuid;
      v_body_id  := nullif(v_elem->>'body_color_id', '')::uuid;
      v_fcol_id  := nullif(v_elem->>'fill_color_id', '')::uuid;
      v_parch_id := nullif(v_elem->>'parchment_id', '')::uuid;
    exception when invalid_text_representation then
      raise exception 'invalid_items' using errcode = '22023';
    end;
    v_fill_id := v_elem->>'fill_type';
    v_depth   := nullif(btrim(coalesce(v_elem->>'fill_depth', '')), '');
    v_text    := nullif(btrim(coalesce(v_elem->>'personal_text', '')), '');

    if jsonb_typeof(v_elem->'quantity') is distinct from 'number'
       or (v_elem->>'quantity') !~ '^[0-9]{1,2}$' then
      raise exception 'invalid_quantity' using errcode = '22023';
    end if;
    v_qty := (v_elem->>'quantity')::integer;
    if v_qty < 1 or v_qty > 20 then
      raise exception 'invalid_quantity' using errcode = '22023';
    end if;

    -- Hebrew letters / niqqud / spaces / geresh / gershayim / quotes / hyphen only
    if v_text is not null and (
         char_length(v_text) > 30
         or v_text !~ '^[א-תְ-ׇ\s׳״''"\-]+$'
       ) then
      raise exception 'invalid_text' using errcode = '22023';
    end if;

    select * into v_model from public.models where id = v_model_id and active;
    if not found then raise exception 'invalid_model' using errcode = '22023'; end if;
    if v_model.price_agorot is null then raise exception 'price_not_set' using errcode = '22023'; end if;

    select * into v_body from public.colors where id = v_body_id and available;
    if not found then raise exception 'invalid_color' using errcode = '22023'; end if;

    select * into v_fill from public.fills where id = v_fill_id and available;
    if not found then raise exception 'invalid_fill' using errcode = '22023'; end if;

    if v_fill.id = 'single' then
      -- some models are always ordered without a fill
      if not v_model.allows_fill then raise exception 'fill_not_allowed' using errcode = '22023'; end if;

      select * into v_fcolor from public.colors where id = v_fcol_id and available;
      if not found then raise exception 'invalid_fill_color' using errcode = '22023'; end if;

      -- how the fill sits in the mezuzah (no price difference)
      v_depth := coalesce(v_depth, 'flush');
      if v_depth not in ('raised', 'flush', 'recessed') then
        raise exception 'invalid_fill_depth' using errcode = '22023';
      end if;
    else
      -- without a fill there is nothing to store
      if v_depth is not null then raise exception 'invalid_fill_depth' using errcode = '22023'; end if;
    end if;

    -- Optional parchment: must exist, be available and have a price.
    v_unit := v_model.price_agorot;
    if v_parch_id is not null then
      select * into v_parch from public.parchments where id = v_parch_id and available;
      if not found then raise exception 'invalid_parchment' using errcode = '22023'; end if;
      if v_parch.price_agorot is null then raise exception 'price_not_set' using errcode = '22023'; end if;
      v_unit := v_unit + v_parch.price_agorot;
    end if;

    v_line_sum := v_unit * v_qty;
    v_total    := v_total + v_line_sum;

    v_rows := v_rows || jsonb_build_array(jsonb_build_object(
      'line_number',            v_line,
      'model_id',               v_model.id,
      'model_name',             v_model.name,
      'model_image_url',        v_model.image_url,
      'body_color_id',          v_body.id,
      'body_color_name',        v_body.name,
      'body_color_hex',         v_body.hex,
      'fill_type',              v_fill.id,
      'fill_color_id',          v_fcolor.id,
      'fill_color_name',        v_fcolor.name,
      'fill_color_hex',         v_fcolor.hex,
      'fill_depth',             v_depth,
      'personal_text',          v_text,
      'quantity',               v_qty,
      'unit_price_agorot',      v_unit,
      'line_total_agorot',      v_line_sum,
      'has_parchment',          (v_parch.id is not null),
      'parchment_id',           v_parch.id,
      'parchment_name',         v_parch.name,
      'parchment_size_cm',      v_parch.size_cm,
      'parchment_price_agorot', v_parch.price_agorot
    ));
  end loop;

  -- The customer must have seen exactly the total the database just computed.
  if p_expected_total_agorot is not null and p_expected_total_agorot <> v_total then
    raise exception 'price_changed' using errcode = '22023';
  end if;

  -- Pass 2: write. The columns of the first item are mirrored on the order itself.
  v_first := v_rows -> 0;
  begin
    insert into public.orders (
      customer_name, phone, customer_note, total_amount_agorot, client_token,
      model_id, model_name, model_image_url,
      body_color_id, body_color_name, body_color_hex,
      fill_type, fill_color_id, fill_color_name, fill_color_hex,
      personal_text
    ) values (
      v_name, v_phone, v_note, v_total, p_client_token,
      (v_first->>'model_id')::uuid, v_first->>'model_name', v_first->>'model_image_url',
      (v_first->>'body_color_id')::uuid, v_first->>'body_color_name', v_first->>'body_color_hex',
      v_first->>'fill_type', nullif(v_first->>'fill_color_id', '')::uuid,
      v_first->>'fill_color_name', v_first->>'fill_color_hex',
      v_first->>'personal_text'
    )
    returning id, order_number into v_order_id, v_number;
  exception when unique_violation then
    -- two identical submissions at the very same moment: hand back the first one
    if p_client_token is null then raise; end if;
    select o.order_number, o.total_amount_agorot into v_prev
    from public.orders o where o.client_token = p_client_token;
    return jsonb_build_object('order_number', v_prev.order_number,
                              'total_amount_agorot', v_prev.total_amount_agorot,
                              'duplicate', true);
  end;

  insert into public.order_items (
    order_id, line_number,
    model_id, model_name, model_image_url,
    body_color_id, body_color_name, body_color_hex,
    fill_type, fill_color_id, fill_color_name, fill_color_hex, fill_depth,
    personal_text, quantity, unit_price_agorot, line_total_agorot,
    has_parchment, parchment_id, parchment_name, parchment_size_cm, parchment_price_agorot
  )
  select
    v_order_id, x.line_number,
    x.model_id, x.model_name, x.model_image_url,
    x.body_color_id, x.body_color_name, x.body_color_hex,
    x.fill_type, x.fill_color_id, x.fill_color_name, x.fill_color_hex, x.fill_depth,
    x.personal_text, x.quantity, x.unit_price_agorot, x.line_total_agorot,
    x.has_parchment, x.parchment_id, x.parchment_name, x.parchment_size_cm, x.parchment_price_agorot
  from jsonb_to_recordset(v_rows) as x(
    line_number integer,
    model_id uuid, model_name text, model_image_url text,
    body_color_id uuid, body_color_name text, body_color_hex text,
    fill_type text, fill_color_id uuid, fill_color_name text, fill_color_hex text, fill_depth text,
    personal_text text, quantity integer, unit_price_agorot integer, line_total_agorot integer,
    has_parchment boolean, parchment_id uuid, parchment_name text, parchment_size_cm integer,
    parchment_price_agorot integer
  );

  return jsonb_build_object('order_number', v_number,
                            'total_amount_agorot', v_total,
                            'duplicate', false);
end;
$$;

revoke all on function public.create_cart_order(jsonb, text, text, text, integer, uuid) from public;
grant execute on function public.create_cart_order(jsonb, text, text, text, integer, uuid) to anon, authenticated;


-- ---------------------------------------------------------------------
-- 4. Let the API see the new columns / function right away
-- ---------------------------------------------------------------------
notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------
-- 5. Check
--    Table Editor > models has allows_fill: false for the two "אש שלי על הצד" models,
--    true for all others. order_items has the new column fill_depth.
--    You can change allows_fill per model later in the admin panel (Models page).
-- ---------------------------------------------------------------------

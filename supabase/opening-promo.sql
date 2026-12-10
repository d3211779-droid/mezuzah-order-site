-- =====================================================================
-- Mezuzah order site - opening promotion (quantity price)
-- Copy this whole file into Supabase > SQL Editor and press "Run".
-- Run it AFTER schema.sql, prices.sql, cart-orders.sql, parchments.sql,
-- settings.sql and fill-options.sql. It is safe to run more than once
-- (idempotent): nothing is deleted and existing data is kept.
--
-- The rule
--   * A mezuzah costs its model's regular price (models.price_agorot).
--   * When the cart holds at least promo_min_quantity mezuzahs IN TOTAL (all
--     lines together, whatever the model / colour / text / fill), EVERY mezuzah
--     in the order costs the LOWER of its regular price and
--     promo_unit_price_agorot. The promotion never raises a price.
--   * A parchment is not counted in that quantity and never discounted: its own
--     full price is added on top of the mezuzah price.
--   Example (60 / 3+ at 50, parchment 240): 3 mezuzahs + 1 parchment = 150 + 240 = 390.
--
-- What it does
--   1. site_settings + promo_enabled, promo_min_quantity, promo_unit_price_agorot,
--                      promo_subtitle - edited in the admin panel (Settings).
--                      The promotion title is built by the website from the
--                      numbers, so it always matches the real prices.
--   2. models           ONLY on the first run: every ACTIVE model gets the regular
--                      price 60 shekels. Hidden models are not touched. Later
--                      price changes are made in the admin panel (Models) and
--                      running this file again never overwrites them.
--   3. orders / order_items   snapshot of the promotion on each new order:
--                      orders.promo_applied, orders.promo_unit_price_agorot and
--                      order_items.model_price_agorot (the regular price before
--                      the promotion). Existing orders are not changed.
--   4. create_cart_order()   replaced by a version that applies the promotion
--                      itself. The browser never decides a price: it only sends
--                      ids and quantities, and the order is refused
--                      ("price_changed") if the total it showed is not the real one.
--
-- Money is always a whole number of AGOROT (6000 = 60 shekels).
--
-- Note: if you ever run cart-orders.sql, parchments.sql or fill-options.sql again
-- later, run this file again right after them, because they contain older
-- versions of create_cart_order().
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. The earlier steps must have been applied
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'order_items' and column_name = 'fill_depth'
  ) then
    raise exception 'Run supabase/fill-options.sql first (order_items.fill_depth is missing).';
  end if;
  if not exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'site_settings'
  ) then
    raise exception 'Run supabase/settings.sql first (table site_settings is missing).';
  end if;
end
$$;


-- ---------------------------------------------------------------------
-- 1. Promotion settings (one row, edited in the admin panel)
--    The first time this runs it also sets the regular price of the ACTIVE
--    models to 60 shekels (step 2 of the header). It never runs again.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'site_settings' and column_name = 'promo_enabled'
  ) then
    alter table public.site_settings
      add column promo_enabled           boolean not null default true,
      add column promo_min_quantity      integer not null default 3
                                           check (promo_min_quantity between 2 and 100),
      add column promo_unit_price_agorot integer not null default 5000
                                           check (promo_unit_price_agorot between 1 and 1000000),
      add column promo_subtitle          text    not null default 'אפשר לשלב דגמים, צבעים וכיתובים שונים.'
                                           check (char_length(btrim(promo_subtitle)) <= 200);

    -- regular price: 60 shekels for the models customers see today (hidden ones keep theirs)
    update public.models set price_agorot = 6000 where active;
  end if;
end
$$;

-- the row exists already (settings.sql), but make sure
insert into public.site_settings (id) values (true) on conflict (id) do nothing;

-- admins may edit the new columns (RLS still allows admins only)
grant update (promo_enabled, promo_min_quantity, promo_unit_price_agorot, promo_subtitle)
  on public.site_settings to authenticated;


-- ---------------------------------------------------------------------
-- 2. Snapshot of the promotion on each order (old orders: no promotion)
-- ---------------------------------------------------------------------
alter table public.orders add column if not exists promo_applied boolean not null default false;
alter table public.orders add column if not exists promo_unit_price_agorot integer
  check (promo_unit_price_agorot is null or promo_unit_price_agorot between 1 and 1000000);
-- regular price of ONE mezuzah of the line, before the promotion (without the parchment)
alter table public.order_items add column if not exists model_price_agorot integer
  check (model_price_agorot is null or model_price_agorot between 1 and 1000000);


-- ---------------------------------------------------------------------
-- 3. create_cart_order(): same as the fill-options.sql version, plus the promotion
--    p_items = [{ "model_id", "body_color_id", "fill_type", "fill_color_id",
--                 "fill_depth" (optional), "personal_text", "quantity",
--                 "parchment_id" (optional) }, ...]
--    (NO prices, NO names.) Returns { order_number, total_amount_agorot, duplicate }.
--    Pass 1 validates every line and counts the mezuzahs; the prices are set only
--    afterwards, when the total quantity (and so the promotion) is known.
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
  v_units    integer := 0;      -- mezuzahs in the whole order (parchments are not counted)
  v_promo_on    boolean;
  v_promo_min   integer;
  v_promo_price integer;
  v_promo    boolean := false;  -- the promotion applies to this order
  v_mezuzah  integer;           -- price of one mezuzah of the line, after the promotion
  v_unit     integer;           -- mezuzah + parchment
  v_line_sum integer;
  v_total    integer := 0;
  v_lines    jsonb := '[]'::jsonb;  -- validated lines, not priced yet
  v_rows     jsonb := '[]'::jsonb;  -- priced lines, ready to insert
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

  -- Pass 1: validate every line and read its prices from the database. Nothing is written
  -- yet, so a refused order never uses up an order number.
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
    if v_parch_id is not null then
      select * into v_parch from public.parchments where id = v_parch_id and available;
      if not found then raise exception 'invalid_parchment' using errcode = '22023'; end if;
      if v_parch.price_agorot is null then raise exception 'price_not_set' using errcode = '22023'; end if;
    end if;

    v_units := v_units + v_qty;

    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'line_number',            v_line,
      'model_id',               v_model.id,
      'model_name',             v_model.name,
      'model_image_url',        v_model.image_url,
      'model_price_agorot',     v_model.price_agorot,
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
      'has_parchment',          (v_parch.id is not null),
      'parchment_id',           v_parch.id,
      'parchment_name',         v_parch.name,
      'parchment_size_cm',      v_parch.size_cm,
      'parchment_price_agorot', v_parch.price_agorot
    ));
  end loop;

  -- The promotion: read from the database (never from the browser), decided on ALL the
  -- mezuzahs of the order together.
  select s.promo_enabled, s.promo_min_quantity, s.promo_unit_price_agorot
    into v_promo_on, v_promo_min, v_promo_price
  from public.site_settings s where s.id;
  v_promo := found and coalesce(v_promo_on, false) and v_promo_min is not null
             and v_promo_price is not null and v_units >= v_promo_min;

  -- Pass 2: price every line. Promotion = the LOWER of the regular price and the promotion
  -- price, for the mezuzah only. The parchment is added afterwards at its full price.
  for v_elem in select value from jsonb_array_elements(v_lines) loop
    v_mezuzah := (v_elem->>'model_price_agorot')::integer;
    if v_promo then
      v_mezuzah := least(v_mezuzah, v_promo_price);
    end if;
    v_unit     := v_mezuzah + coalesce((v_elem->>'parchment_price_agorot')::integer, 0);
    v_line_sum := v_unit * (v_elem->>'quantity')::integer;
    v_total    := v_total + v_line_sum;
    v_rows := v_rows || jsonb_build_array(v_elem || jsonb_build_object(
      'unit_price_agorot', v_unit,
      'line_total_agorot', v_line_sum
    ));
  end loop;

  -- The customer must have seen exactly the total the database just computed.
  if p_expected_total_agorot is not null and p_expected_total_agorot <> v_total then
    raise exception 'price_changed' using errcode = '22023';
  end if;

  -- Write. The columns of the first item are mirrored on the order itself.
  v_first := v_rows -> 0;
  begin
    insert into public.orders (
      customer_name, phone, customer_note, total_amount_agorot, client_token,
      model_id, model_name, model_image_url,
      body_color_id, body_color_name, body_color_hex,
      fill_type, fill_color_id, fill_color_name, fill_color_hex,
      personal_text,
      promo_applied, promo_unit_price_agorot
    ) values (
      v_name, v_phone, v_note, v_total, p_client_token,
      (v_first->>'model_id')::uuid, v_first->>'model_name', v_first->>'model_image_url',
      (v_first->>'body_color_id')::uuid, v_first->>'body_color_name', v_first->>'body_color_hex',
      v_first->>'fill_type', nullif(v_first->>'fill_color_id', '')::uuid,
      v_first->>'fill_color_name', v_first->>'fill_color_hex',
      v_first->>'personal_text',
      v_promo, case when v_promo then v_promo_price end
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
    model_id, model_name, model_image_url, model_price_agorot,
    body_color_id, body_color_name, body_color_hex,
    fill_type, fill_color_id, fill_color_name, fill_color_hex, fill_depth,
    personal_text, quantity, unit_price_agorot, line_total_agorot,
    has_parchment, parchment_id, parchment_name, parchment_size_cm, parchment_price_agorot
  )
  select
    v_order_id, x.line_number,
    x.model_id, x.model_name, x.model_image_url, x.model_price_agorot,
    x.body_color_id, x.body_color_name, x.body_color_hex,
    x.fill_type, x.fill_color_id, x.fill_color_name, x.fill_color_hex, x.fill_depth,
    x.personal_text, x.quantity, x.unit_price_agorot, x.line_total_agorot,
    x.has_parchment, x.parchment_id, x.parchment_name, x.parchment_size_cm, x.parchment_price_agorot
  from jsonb_to_recordset(v_rows) as x(
    line_number integer,
    model_id uuid, model_name text, model_image_url text, model_price_agorot integer,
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
--    Table Editor > site_settings has promo_enabled = true, promo_min_quantity = 3,
--    promo_unit_price_agorot = 5000 and the subtitle.
--    Table Editor > models: every ACTIVE model has price_agorot = 6000.
--    The admin panel (Settings) now has a "מבצע כמות" section.
-- ---------------------------------------------------------------------

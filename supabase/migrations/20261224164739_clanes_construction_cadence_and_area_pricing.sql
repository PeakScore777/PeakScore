-- PeakScore Clanes: construction cadence and area-based land pricing.
-- Honor/material costs, PeakCoins elsewhere and all other economies remain unchanged.

UPDATE private.el_costos
SET minutos = GREATEST(1, LEAST(6, 1 + FLOOR((nivel - 1)::numeric / 7)::integer));

CREATE OR REPLACE FUNCTION public.el_clan_comprar_terreno(
  p_user uuid,
  p_lote integer,
  p_tipo text,
  p_area integer,
  p_precio integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  me public.el_clan_miembros%rowtype;
  v_coins integer;
  v_precio integer;
BEGIN
  IF p_user IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING errcode = '28000';
  END IF;

  IF p_lote IS NULL OR p_lote < 0 OR p_lote > 15
     OR p_tipo NOT IN ('llanura', 'bosque')
     OR p_area IS NULL OR p_area <= 0
     OR p_precio IS NULL OR p_precio < 0 THEN
    RAISE EXCEPTION 'Invalid plot' USING errcode = '22023';
  END IF;

  v_precio := GREATEST(
    750,
    (CEIL((p_area::numeric * CASE p_tipo WHEN 'bosque' THEN 0.12 ELSE 0.08 END) / 50.0) * 50)::integer
  );

  IF p_precio <> v_precio THEN
    RAISE EXCEPTION 'Invalid plot price' USING errcode = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user::text || ':terreno', 0)
  );

  SELECT * INTO me
  FROM public.el_clan_miembros
  WHERE user_id = p_user;

  IF NOT FOUND OR NOT private.el_puede(me.rol, 'mejorar') THEN
    RAISE EXCEPTION 'Not allowed' USING errcode = '42501';
  END IF;

  PERFORM 1
  FROM public.el_clanes
  WHERE id = me.clan_id AND disuelto_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clan not found' USING errcode = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.el_clan_terrenos
    WHERE clan_id = me.clan_id AND lote = p_lote
  ) THEN
    RAISE EXCEPTION 'Plot already owned' USING errcode = 'P0001';
  END IF;

  IF p_lote >= 8 AND NOT EXISTS (
    SELECT 1 FROM public.el_clan_terrenos
    WHERE clan_id = me.clan_id AND lote = p_lote - 8
  ) THEN
    RAISE EXCEPTION 'Inner plot required' USING errcode = 'P0003';
  END IF;

  SELECT coins INTO v_coins
  FROM public.profiles
  WHERE id = p_user
  FOR UPDATE;

  IF COALESCE(v_coins, 0) < v_precio THEN
    RAISE EXCEPTION 'Not enough PeakCoins' USING errcode = 'P0007';
  END IF;

  UPDATE public.profiles
  SET coins = coins - v_precio
  WHERE id = p_user;

  INSERT INTO public.el_clan_terrenos (clan_id, lote, tipo, area, precio, comprador)
  VALUES (me.clan_id, p_lote, p_tipo, p_area, v_precio, p_user);

  PERFORM private.el_historial(
    me.clan_id,
    'terreno_comprado',
    p_user,
    jsonb_build_object(
      'lote', p_lote,
      'tipo', p_tipo,
      'area', p_area,
      'peakcoins', v_precio,
      'precio_m2', CASE p_tipo WHEN 'bosque' THEN 0.12 ELSE 0.08 END
    )
  );

  RETURN jsonb_build_object(
    'lote', p_lote,
    'tipo', p_tipo,
    'area', p_area,
    'peakcoins', v_precio,
    'coins', v_coins - v_precio
  );
END;
$function$;

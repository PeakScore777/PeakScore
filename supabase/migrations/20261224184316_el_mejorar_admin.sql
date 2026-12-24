-- Modo de pruebas persistente para el clan del administrador.
-- Los clanes normales mantienen exactamente su progresión, honor, materiales y temporizadores.
-- Esta configuración reside en el esquema privado y no es modificable desde el cliente.

ALTER TABLE public.el_clanes DROP CONSTRAINT IF EXISTS el_clanes_nivel_check;
ALTER TABLE public.el_clanes
  ADD CONSTRAINT el_clanes_nivel_check CHECK (nivel >= 0 AND nivel <= 40);

CREATE TABLE IF NOT EXISTS private.el_clan_admin_modos (
  clan_id uuid PRIMARY KEY REFERENCES public.el_clanes(id) ON DELETE CASCADE,
  admin_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  creado_at timestamptz NOT NULL DEFAULT now(),
  actualizado_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE private.el_clan_admin_modos FROM PUBLIC, anon, authenticated;

-- El honor del clan administrador no debe reescribir su nivel de prueba a partir del honor acumulado.
CREATE OR REPLACE FUNCTION private.el_dar_honor(
  p_clan uuid,
  p_user uuid,
  p_delta bigint,
  p_fuente text,
  p_ref text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_id bigint;
  v_modo_admin boolean;
BEGIN
  IF p_delta <= 0 THEN
    RETURN 0;
  END IF;

  INSERT INTO private.el_honor (clan_id, user_id, delta, fuente, ref)
  VALUES (p_clan, p_user, p_delta, p_fuente, p_ref)
  ON CONFLICT (ref) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    RETURN 0;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM private.el_clan_admin_modos m
    JOIN public.profiles p ON p.id = m.admin_user_id
    WHERE m.clan_id = p_clan
      AND m.enabled
      AND p.role = 'admin'
  ) INTO v_modo_admin;

  IF v_modo_admin THEN
    -- Solo aumenta el saldo de honor; el nivel 0/etapa 1 queda fijado para las pruebas.
    UPDATE public.el_clanes
    SET honor_total = honor_total + p_delta,
        honor_disponible = honor_disponible + p_delta
    WHERE id = p_clan;
  ELSE
    UPDATE public.el_clanes
    SET honor_total = honor_total + p_delta,
        honor_disponible = honor_disponible + p_delta,
        nivel = greatest(nivel, private.el_nivel_por_honor(honor_total + p_delta)),
        etapa = greatest(etapa, private.el_etapa_por_nivel(private.el_nivel_por_honor(honor_total + p_delta)))
    WHERE id = p_clan;
  END IF;

  IF p_user IS NOT NULL THEN
    UPDATE public.el_clan_miembros
    SET honor_aportado = honor_aportado + p_delta
    WHERE user_id = p_user AND clan_id = p_clan;
  END IF;

  RETURN p_delta;
END;
$function$;

-- La ruta del servidor usa service_role para consultar este indicador.
CREATE OR REPLACE FUNCTION public.el_admin_modo_pruebas(p_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p_user IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      JOIN public.el_clan_miembros cm ON cm.user_id = p.id
      JOIN private.el_clan_admin_modos m ON m.clan_id = cm.clan_id
      WHERE p.id = p_user
        AND p.role = 'admin'
        AND cm.rol IN ('lider', 'colider')
        AND m.admin_user_id = p_user
        AND m.enabled
    );
$function$;

REVOKE ALL ON FUNCTION public.el_admin_modo_pruebas(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.el_admin_modo_pruebas(uuid) TO service_role;

-- Mejoras instantáneas y gratuitas en materiales solo para la cuenta admin asignada al modo de pruebas.
-- Los costes normales de honor siguen cobrándose para comprobar el balance de progresión.
CREATE OR REPLACE FUNCTION public.el_mejorar_admin(p_user uuid, p_estructura text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  me public.el_clan_miembros%rowtype;
  c public.el_clanes%rowtype;
  e public.el_clan_estructuras%rowtype;
  k private.el_costos%rowtype;
  v_honor bigint;
BEGIN
  IF p_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = p_user AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Not allowed' USING errcode = '42501';
  END IF;

  SELECT * INTO me
  FROM public.el_clan_miembros
  WHERE user_id = p_user;

  IF NOT FOUND OR me.rol NOT IN ('lider', 'colider') OR NOT private.el_puede(me.rol, 'mejorar') THEN
    RAISE EXCEPTION 'Not allowed' USING errcode = '42501';
  END IF;

  SELECT * INTO c
  FROM public.el_clanes
  WHERE id = me.clan_id AND disuelto_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR NOT EXISTS (
    SELECT 1
    FROM private.el_clan_admin_modos m
    WHERE m.clan_id = c.id AND m.admin_user_id = p_user AND m.enabled
  ) THEN
    RAISE EXCEPTION 'Admin test mode is disabled' USING errcode = '42501';
  END IF;

  SELECT * INTO e
  FROM public.el_clan_estructuras
  WHERE clan_id = c.id AND estructura = p_estructura
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown structure' USING errcode = '22023';
  END IF;

  IF e.nivel >= 40 THEN
    RAISE EXCEPTION 'Max level' USING errcode = 'P0003';
  END IF;

  SELECT * INTO k
  FROM private.el_costos
  WHERE estructura = p_estructura AND nivel = e.nivel + 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Missing upgrade cost' USING errcode = 'P0003';
  END IF;

  IF c.honor_disponible < k.honor THEN
    RAISE EXCEPTION 'Not enough honor' USING errcode = 'P0001';
  END IF;

  -- Modo admin: sin materiales, sin requisito de nivel general y sin temporizador.
  UPDATE public.el_clanes
  SET honor_disponible = honor_disponible - k.honor
  WHERE id = c.id
  RETURNING honor_disponible INTO v_honor;

  INSERT INTO private.el_honor (clan_id, user_id, delta, fuente, ref)
  VALUES (
    c.id,
    p_user,
    -k.honor,
    'mejora',
    'admin-mejora:' || c.id::text || ':' || p_estructura || ':' || (e.nivel + 1)::text || ':' || gen_random_uuid()::text
  );

  UPDATE public.el_clan_estructuras
  SET nivel = e.nivel + 1,
      mejora_hasta = NULL,
      actualizado_at = now()
  WHERE clan_id = c.id AND estructura = p_estructura;

  PERFORM private.el_historial(
    c.id,
    'estructura_mejorada',
    p_user,
    jsonb_build_object(
      'estructura', p_estructura,
      'nivel', e.nivel + 1,
      'honor', k.honor,
      'materiales_cobrados', false,
      'tiempo_segundos', 0,
      'modo', 'admin_pruebas'
    )
  );

  RETURN jsonb_build_object(
    'nivel', e.nivel + 1,
    'honor_disponible', v_honor,
    'lista_at', now(),
    'modo', 'admin_pruebas',
    'materiales_cobrados', false,
    'tiempo_segundos', 0
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.el_mejorar_admin(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.el_mejorar_admin(uuid, text) TO service_role;

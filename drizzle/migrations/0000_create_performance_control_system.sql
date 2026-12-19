CREATE TABLE public.performance_state (
  id text PRIMARY KEY,
  current_performance_state text NOT NULL DEFAULT 'PREPARING_NEXT_SONG',
  previous_performance_state text,
  technical_problem_active boolean NOT NULL DEFAULT false,
  technical_problem_code text,
  technical_problem_message text,
  controller_blocker_active boolean NOT NULL DEFAULT false,
  controller_blocker_message text,
  controller_blocker_at timestamptz,
  countdown_active boolean NOT NULL DEFAULT false,
  countdown_duration integer NOT NULL DEFAULT 0,
  countdown_ends_at timestamptz,
  countdown_id uuid,
  revision bigint NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_state_singleton CHECK (id = 'live'),
  CONSTRAINT performance_state_current_valid CHECK (current_performance_state IN ('PREPARING_NEXT_SONG', 'READY', 'PERFORMANCE_RUNNING')),
  CONSTRAINT performance_state_previous_valid CHECK (previous_performance_state IS NULL OR previous_performance_state IN ('PREPARING_NEXT_SONG', 'READY', 'PERFORMANCE_RUNNING')),
  CONSTRAINT performance_state_countdown_duration_valid CHECK (countdown_duration BETWEEN 0 AND 10),
  CONSTRAINT performance_state_problem_code_valid CHECK (technical_problem_code IS NULL OR technical_problem_code IN ('TECHNICAL', 'AUDIO', 'BACKTRACK', 'VIDEO', 'OTHER'))
);

GRANT SELECT ON public.performance_state TO anon, authenticated;
GRANT ALL ON public.performance_state TO service_role;
ALTER TABLE public.performance_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read live performance state" ON public.performance_state
  FOR SELECT TO anon, authenticated USING (id = 'live');

CREATE TABLE public.performance_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_type text NOT NULL,
  message text NOT NULL,
  performance_state text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX performance_events_created_at_idx ON public.performance_events (created_at DESC, id DESC);
GRANT ALL ON public.performance_events TO service_role;
ALTER TABLE public.performance_events ENABLE ROW LEVEL SECURITY;

INSERT INTO public.performance_state (id) VALUES ('live');
INSERT INTO public.performance_events (event_type, message, performance_state)
VALUES ('SYSTEM_READY', 'Systém je pripravený na vystúpenie.', 'PREPARING_NEXT_SONG');

CREATE OR REPLACE FUNCTION public.get_performance_snapshot()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', s.id,
    'current_performance_state', s.current_performance_state,
    'previous_performance_state', s.previous_performance_state,
    'technical_problem_active', s.technical_problem_active,
    'technical_problem_code', s.technical_problem_code,
    'technical_problem_message', s.technical_problem_message,
    'controller_blocker_active', s.controller_blocker_active,
    'controller_blocker_message', s.controller_blocker_message,
    'controller_blocker_at', s.controller_blocker_at,
    'countdown_active', s.countdown_active,
    'countdown_duration', s.countdown_duration,
    'countdown_ends_at', s.countdown_ends_at,
    'countdown_id', s.countdown_id,
    'revision', s.revision,
    'updated_at', s.updated_at,
    'server_time', now()
  )
  FROM public.performance_state s
  WHERE s.id = 'live';
$$;

REVOKE ALL ON FUNCTION public.get_performance_snapshot() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_performance_snapshot() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_performance_state(p_state text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_state public.performance_state%ROWTYPE;
BEGIN
  IF p_state NOT IN ('PREPARING_NEXT_SONG', 'READY', 'PERFORMANCE_RUNNING') THEN
    RAISE EXCEPTION 'Neplatný stav vystúpenia.';
  END IF;

  SELECT * INTO v_state FROM public.performance_state WHERE id = 'live' FOR UPDATE;
  IF v_state.technical_problem_active THEN
    RAISE EXCEPTION 'Najprv vyriešte technický problém.';
  END IF;
  IF v_state.current_performance_state = p_state AND NOT v_state.countdown_active THEN
    RETURN;
  END IF;

  UPDATE public.performance_state
  SET previous_performance_state = current_performance_state,
      current_performance_state = p_state,
      countdown_active = false,
      countdown_ends_at = NULL,
      countdown_id = NULL,
      revision = revision + 1,
      updated_at = now()
  WHERE id = 'live';

  INSERT INTO public.performance_events (event_type, message, performance_state)
  VALUES ('STATE_CHANGED', 'Mixer zmenil stav vystúpenia.', p_state);
END;
$$;

CREATE OR REPLACE FUNCTION public.backtrack_performance_state()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_state public.performance_state%ROWTYPE;
  v_target text;
BEGIN
  SELECT * INTO v_state FROM public.performance_state WHERE id = 'live' FOR UPDATE;
  IF v_state.technical_problem_active THEN
    RAISE EXCEPTION 'Počas technického problému nie je návrat dostupný.';
  END IF;
  IF v_state.previous_performance_state IS NULL THEN
    RAISE EXCEPTION 'Predchádzajúci stav nie je dostupný.';
  END IF;

  v_target := v_state.previous_performance_state;
  UPDATE public.performance_state
  SET previous_performance_state = current_performance_state,
      current_performance_state = v_target,
      countdown_active = false,
      countdown_ends_at = NULL,
      countdown_id = NULL,
      revision = revision + 1,
      updated_at = now()
  WHERE id = 'live';

  INSERT INTO public.performance_events (event_type, message, performance_state)
  VALUES ('BACKTRACK', 'Mixer sa vrátil o jeden stav späť.', v_target);
END;
$$;

CREATE OR REPLACE FUNCTION public.raise_technical_problem(p_code text, p_message text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_code NOT IN ('TECHNICAL', 'AUDIO', 'BACKTRACK', 'VIDEO', 'OTHER') THEN
    RAISE EXCEPTION 'Neplatný typ technického problému.';
  END IF;
  IF length(trim(p_message)) = 0 OR length(p_message) > 240 THEN
    RAISE EXCEPTION 'Správa technického problému je neplatná.';
  END IF;

  PERFORM 1 FROM public.performance_state WHERE id = 'live' FOR UPDATE;
  UPDATE public.performance_state
  SET previous_performance_state = current_performance_state,
      current_performance_state = 'PREPARING_NEXT_SONG',
      technical_problem_active = true,
      technical_problem_code = p_code,
      technical_problem_message = p_message,
      countdown_active = false,
      countdown_ends_at = NULL,
      countdown_id = NULL,
      revision = revision + 1,
      updated_at = now()
  WHERE id = 'live';

  INSERT INTO public.performance_events (event_type, message, performance_state)
  VALUES ('TECHNICAL_PROBLEM', p_message, 'PREPARING_NEXT_SONG');
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_technical_problem()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM 1 FROM public.performance_state WHERE id = 'live' FOR UPDATE;
  UPDATE public.performance_state
  SET current_performance_state = 'PREPARING_NEXT_SONG',
      technical_problem_active = false,
      technical_problem_code = NULL,
      technical_problem_message = NULL,
      countdown_active = false,
      countdown_ends_at = NULL,
      countdown_id = NULL,
      revision = revision + 1,
      updated_at = now()
  WHERE id = 'live';

  INSERT INTO public.performance_events (event_type, message, performance_state)
  VALUES ('PROBLEM_RESOLVED', 'Mixer označil technický problém ako vyriešený.', 'PREPARING_NEXT_SONG');
END;
$$;

CREATE OR REPLACE FUNCTION public.report_controller_blocker()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_active boolean;
BEGIN
  SELECT controller_blocker_active INTO v_active FROM public.performance_state WHERE id = 'live' FOR UPDATE;
  IF v_active THEN
    RETURN;
  END IF;

  UPDATE public.performance_state
  SET controller_blocker_active = true,
      controller_blocker_message = 'NEMOŽEME ZAČAŤ — NIEČO SA DEJE',
      controller_blocker_at = now(),
      revision = revision + 1,
      updated_at = now()
  WHERE id = 'live';

  INSERT INTO public.performance_events (event_type, message, performance_state)
  SELECT 'CONTROLLER_BLOCKER', 'Controller hlási: Nemožeme začať — niečo sa deje.', current_performance_state
  FROM public.performance_state WHERE id = 'live';
END;
$$;

CREATE OR REPLACE FUNCTION public.clear_controller_blocker(p_actor text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_actor NOT IN ('mixer', 'controller') THEN
    RAISE EXCEPTION 'Neplatný pôvodca akcie.';
  END IF;

  PERFORM 1 FROM public.performance_state WHERE id = 'live' FOR UPDATE;
  UPDATE public.performance_state
  SET controller_blocker_active = false,
      controller_blocker_message = NULL,
      controller_blocker_at = NULL,
      revision = revision + 1,
      updated_at = now()
  WHERE id = 'live' AND controller_blocker_active = true;

  IF FOUND THEN
    INSERT INTO public.performance_events (event_type, message, performance_state)
    SELECT 'CONTROLLER_BLOCKER_CLEARED',
           CASE WHEN p_actor = 'mixer' THEN 'Mixer vyčistil upozornenie Controllera.' ELSE 'Controller stiahol upozornenie.' END,
           current_performance_state
    FROM public.performance_state WHERE id = 'live';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.start_performance_countdown(p_duration integer)
RETURNS TABLE(countdown_id uuid, countdown_ends_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_state public.performance_state%ROWTYPE;
  v_id uuid;
  v_ends_at timestamptz;
BEGIN
  IF p_duration IS NULL OR p_duration < 0 OR p_duration > 10 THEN
    RAISE EXCEPTION 'Odpočet musí byť od 0 do 10 sekúnd.';
  END IF;

  SELECT * INTO v_state FROM public.performance_state WHERE id = 'live' FOR UPDATE;
  IF v_state.technical_problem_active THEN
    RAISE EXCEPTION 'Počas technického problému nemožno spustiť vystúpenie.';
  END IF;
  IF v_state.countdown_active THEN
    RAISE EXCEPTION 'Odpočítavanie už prebieha.';
  END IF;

  IF p_duration = 0 THEN
    UPDATE public.performance_state
    SET previous_performance_state = current_performance_state,
        current_performance_state = 'PERFORMANCE_RUNNING',
        countdown_active = false,
        countdown_duration = 0,
        countdown_ends_at = NULL,
        countdown_id = NULL,
        revision = revision + 1,
        updated_at = now()
    WHERE id = 'live';
    INSERT INTO public.performance_events (event_type, message, performance_state)
    VALUES ('PERFORMANCE_STARTED', 'Mixer okamžite spustil vystúpenie.', 'PERFORMANCE_RUNNING');
    RETURN QUERY SELECT NULL::uuid, NULL::timestamptz;
    RETURN;
  END IF;

  v_id := gen_random_uuid();
  v_ends_at := now() + make_interval(secs => p_duration);
  UPDATE public.performance_state
  SET previous_performance_state = current_performance_state,
      current_performance_state = 'READY',
      countdown_active = true,
      countdown_duration = p_duration,
      countdown_ends_at = v_ends_at,
      countdown_id = v_id,
      revision = revision + 1,
      updated_at = now()
  WHERE id = 'live';

  INSERT INTO public.performance_events (event_type, message, performance_state)
  VALUES ('COUNTDOWN_STARTED', 'Mixer spustil odpočet ' || p_duration || ' s.', 'READY');
  RETURN QUERY SELECT v_id, v_ends_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_performance_countdown(p_countdown_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_completed boolean := false;
BEGIN
  PERFORM 1 FROM public.performance_state WHERE id = 'live' FOR UPDATE;
  UPDATE public.performance_state
  SET previous_performance_state = current_performance_state,
      current_performance_state = 'PERFORMANCE_RUNNING',
      countdown_active = false,
      countdown_ends_at = NULL,
      countdown_id = NULL,
      revision = revision + 1,
      updated_at = now()
  WHERE id = 'live'
    AND countdown_active = true
    AND countdown_id = p_countdown_id
    AND technical_problem_active = false;

  v_completed := FOUND;
  IF v_completed THEN
    INSERT INTO public.performance_events (event_type, message, performance_state)
    VALUES ('PERFORMANCE_STARTED', 'Odpočet skončil a vystúpenie začalo.', 'PERFORMANCE_RUNNING');
  END IF;
  RETURN v_completed;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_performance_countdown(p_countdown_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_cancelled boolean := false;
BEGIN
  PERFORM 1 FROM public.performance_state WHERE id = 'live' FOR UPDATE;
  UPDATE public.performance_state
  SET countdown_active = false,
      countdown_ends_at = NULL,
      countdown_id = NULL,
      revision = revision + 1,
      updated_at = now()
  WHERE id = 'live' AND countdown_active = true AND countdown_id = p_countdown_id;

  v_cancelled := FOUND;
  IF v_cancelled THEN
    INSERT INTO public.performance_events (event_type, message, performance_state)
    VALUES ('COUNTDOWN_CANCELLED', 'Mixer zrušil odpočítavanie.', 'READY');
  END IF;
  RETURN v_cancelled;
END;
$$;

REVOKE ALL ON FUNCTION public.set_performance_state(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.backtrack_performance_state() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.raise_technical_problem(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resolve_technical_problem() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.report_controller_blocker() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.clear_controller_blocker(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.start_performance_countdown(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_performance_countdown(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cancel_performance_countdown(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.set_performance_state(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.backtrack_performance_state() TO service_role;
GRANT EXECUTE ON FUNCTION public.raise_technical_problem(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.resolve_technical_problem() TO service_role;
GRANT EXECUTE ON FUNCTION public.report_controller_blocker() TO service_role;
GRANT EXECUTE ON FUNCTION public.clear_controller_blocker(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.start_performance_countdown(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_performance_countdown(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_performance_countdown(uuid) TO service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.performance_state;
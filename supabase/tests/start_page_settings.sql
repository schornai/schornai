BEGIN;

INSERT INTO auth.users (id) VALUES ('aab30000-0000-4000-8000-000000000001');
DELETE FROM public.system_settings WHERE key = 'startPage';
INSERT INTO public.system_settings (key, value) VALUES ('startPageTestOther', 'plain text');
DO $test$
BEGIN
  INSERT INTO public.system_settings (key, value) VALUES ('startPage', '{"allowUserOverride":"false"}');
  RAISE EXCEPTION 'A non-boolean lock was accepted';
EXCEPTION WHEN check_violation THEN NULL;
END $test$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims',
  '{"sub":"aab30000-0000-4000-8000-000000000001","organization_roles":[]}', true);
INSERT INTO public.settings_user (user_id, key, value)
VALUES (auth.uid(), 'startPage', '{"mode":"dashboard","agentId":null}');
RESET ROLE;

INSERT INTO public.system_settings (key, value)
VALUES ('startPage', '{"agentId":"team","allowUserOverride":false}');
SET LOCAL ROLE authenticated;
DO $test$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.system_settings WHERE key = 'startPage') THEN
    RAISE EXCEPTION 'A user without a workspace cannot see the policy';
  END IF;
  UPDATE public.system_settings SET value = '{}' WHERE key = 'startPage';
  IF FOUND THEN RAISE EXCEPTION 'An ordinary user changed the policy'; END IF;

  IF EXISTS (SELECT 1 FROM public.settings_user WHERE key = 'startPage') THEN
    RAISE EXCEPTION 'A locked personal preference is still visible';
  END IF;
  UPDATE public.settings_user SET key = 'other' WHERE key = 'startPage';
  IF FOUND THEN RAISE EXCEPTION 'A locked preference was changed'; END IF;
  DELETE FROM public.settings_user WHERE key = 'startPage';
  IF FOUND THEN RAISE EXCEPTION 'A locked preference was deleted'; END IF;
  BEGIN
    INSERT INTO public.settings_user (user_id, key, value)
    VALUES (auth.uid(), 'startPage', '{"mode":"system","agentId":null}');
    RAISE EXCEPTION 'A locked preference was inserted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO public.settings_user (user_id, key, value)
  VALUES (auth.uid(), 'favorites', '{}');
END $test$;
RESET ROLE;

UPDATE public.system_settings SET value = '{"agentId":"team","allowUserOverride":true}'
WHERE key = 'startPage';
SET LOCAL ROLE authenticated;
DO $test$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.settings_user WHERE key = 'startPage'
                 AND value ->> 'mode' = 'dashboard') THEN
    RAISE EXCEPTION 'Unlocking lost the previous preference';
  END IF;
  UPDATE public.settings_user SET value = '{"mode":"system","agentId":null}'
  WHERE key = 'startPage';
  IF NOT FOUND THEN RAISE EXCEPTION 'Unlocked preference cannot be edited'; END IF;
  BEGIN
    INSERT INTO public.settings_user (user_id, key, value)
    VALUES (auth.uid(), 'startPage', '{}');
    RAISE EXCEPTION 'Duplicate preference was inserted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END $test$;
ROLLBACK;

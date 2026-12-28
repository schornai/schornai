-- Validate the lock once at write time. Other keys can contain plain text.
ALTER TABLE public.system_settings ADD CONSTRAINT start_page_override_boolean
CHECK (CASE WHEN key = 'startPage' THEN
  jsonb_typeof(value::jsonb -> 'allowUserOverride') IS NOT DISTINCT FROM 'boolean'
ELSE true END);

-- Even accounts without a workspace need to know whether a personal choice
-- is allowed. This grants no access to the agent or its workspace.
CREATE POLICY "Authenticated accounts can read the start page policy"
ON public.system_settings FOR SELECT TO authenticated
USING (key = 'startPage');

-- Keep the existing owner check. While locked, hide the personal row and
-- prevent inserting, changing, renaming or deleting it through the Data API.
-- FOR ALL applies USING to both the old and new row (implicit WITH CHECK).
CREATE POLICY "Respect the system start page lock"
ON public.settings_user AS RESTRICTIVE FOR ALL TO authenticated
USING (
  key <> 'startPage' OR COALESCE((
    SELECT (s.value::jsonb ->> 'allowUserOverride')::boolean
    FROM public.system_settings s WHERE s.key = 'startPage'
  ), true)
);

-- Two simultaneous first saves must not create ambiguous preferences.
CREATE UNIQUE INDEX settings_user_start_page ON public.settings_user (user_id)
WHERE key = 'startPage';

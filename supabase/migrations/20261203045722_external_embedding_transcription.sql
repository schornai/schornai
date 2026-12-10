ALTER TYPE public.ai_model_type ADD VALUE 'external_embedding_v1';
ALTER TYPE public.ai_model_type ADD VALUE 'external_transcription_v1';

DROP FUNCTION public.create_external_ai_model(text,text,text,text,text,text,integer);
DROP FUNCTION public.update_external_ai_model(text,text,text,text,text,text,integer);

-- The public connection and its private key must commit together. Otherwise a
-- failed edit can send the new key to the previous endpoint, or leave an orphan.
-- These small transactional wrappers are server-only. The application must
-- authorize a global administrator before calling them with service_role.
CREATE FUNCTION public.create_external_ai_model(
  model_name text, external_model_id text, base_url text, api_key text,
  provider text DEFAULT 'openai-compatible', region text DEFAULT NULL, context_size integer DEFAULT NULL,
  model_type public.ai_model_type DEFAULT 'external_llm_v1', embedding_vector_size integer DEFAULT NULL
) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $function$
DECLARE
  new_id text := pg_catalog.gen_random_uuid()::text;
BEGIN
  IF model_type IS NULL OR model_type::text NOT IN ('external_llm_v1', 'external_embedding_v1', 'external_transcription_v1')
    OR (model_type::text <> 'external_llm_v1' AND provider NOT IN ('openai', 'openai-azure', 'openai-compatible', 'mistral', 'google'))
    OR (model_type::text = 'external_embedding_v1' AND (embedding_vector_size IS NULL OR embedding_vector_size NOT IN (384, 768, 1024, 1536)))
    OR (model_type::text <> 'external_embedding_v1' AND embedding_vector_size IS NOT NULL) THEN
    RAISE EXCEPTION 'Invalid external model configuration' USING ERRCODE = '22023';
  END IF;
  IF context_size IS NOT NULL AND (context_size <= 0 OR model_type::text <> 'external_llm_v1') THEN
    RAISE EXCEPTION 'Invalid context size' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.ai_models (id, name, identifier, type, config)
  VALUES (new_id, model_name, 'external:' || new_id, model_type,
    pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'provider', provider, 'modelId', external_model_id, 'baseUrl', base_url,
      'headers', '{}'::jsonb, 'region', region, 'contextSize', context_size,
      'embeddingVectorSize', embedding_vector_size
    )));
  INSERT INTO public.ai_model_credentials (model_id, api_key)
  VALUES (new_id, api_key);
  RETURN new_id;
END;
$function$;

CREATE FUNCTION public.update_external_ai_model(
  target_model_id text, external_model_id text, base_url text, api_key text,
  provider text, region text DEFAULT NULL, context_size integer DEFAULT NULL,
  model_type public.ai_model_type DEFAULT 'external_llm_v1', embedding_vector_size integer DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $function$
DECLARE
  existing_model public.ai_models%ROWTYPE;
BEGIN
  IF context_size IS NOT NULL AND context_size <= 0 THEN
    RAISE EXCEPTION 'Invalid context size' USING ERRCODE = '22023';
  END IF;
  -- Serialize edits of the same model so connection/key pairs cannot interleave.
  SELECT * INTO existing_model FROM public.ai_models
  WHERE id = target_model_id FOR UPDATE;
  IF NOT FOUND OR existing_model.type IS DISTINCT FROM model_type
    OR model_type::text NOT IN ('external_llm_v1', 'external_embedding_v1', 'external_transcription_v1')
    OR (existing_model.config->>'embeddingVectorSize')::integer IS DISTINCT FROM embedding_vector_size
    OR (model_type::text <> 'external_llm_v1' AND context_size IS NOT NULL)
    OR existing_model.config->>'provider' IS DISTINCT FROM provider THEN
    RAISE EXCEPTION 'Invalid external model' USING ERRCODE = '22023';
  END IF;
  UPDATE public.ai_models SET config = pg_catalog.jsonb_strip_nulls(
    pg_catalog.jsonb_build_object(
      'provider', provider, 'modelId', external_model_id, 'baseUrl', base_url,
      'headers', '{}'::jsonb, 'region', region, 'contextSize', context_size,
      'embeddingVectorSize', embedding_vector_size
    )
  ) WHERE id = target_model_id;
  IF api_key <> '' THEN
    INSERT INTO public.ai_model_credentials AS credentials (model_id, api_key)
    VALUES (target_model_id, api_key)
    ON CONFLICT (model_id) DO UPDATE SET api_key = EXCLUDED.api_key;
  END IF;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.create_external_ai_model(text,text,text,text,text,text,integer,public.ai_model_type,integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_external_ai_model(text,text,text,text,text,text,integer,public.ai_model_type,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_external_ai_model(text,text,text,text,text,text,integer,public.ai_model_type,integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_external_ai_model(text,text,text,text,text,text,integer,public.ai_model_type,integer) TO service_role;

-- =============================================================================
-- SPARK APP — Daily Spark Analysis Migration
-- Run this entire script in the Supabase SQL Editor.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.daily_spark_analysis (
  id                  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  spark_id            uuid        NOT NULL REFERENCES public.daily_sparks(id) ON DELETE CASCADE,
  couple_id           uuid        NOT NULL, -- mirrors space_id/couple_id
  semantic_alignment  int         NOT NULL,
  vulnerability_level int         NOT NULL,
  ai_mirror_insight   text        NOT NULL,
  action_item         text        NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT daily_spark_analysis_unique_couple_spark UNIQUE (spark_id, couple_id)
);

CREATE INDEX IF NOT EXISTS idx_daily_spark_analysis_spark_id  ON public.daily_spark_analysis(spark_id);
CREATE INDEX IF NOT EXISTS idx_daily_spark_analysis_couple_id ON public.daily_spark_analysis(couple_id);

-- Enable RLS
ALTER TABLE public.daily_spark_analysis ENABLE ROW LEVEL SECURITY;

-- Users can read analysis that belongs to their couple space
CREATE POLICY "daily_spark_analysis: members can select"
  ON public.daily_spark_analysis FOR SELECT
  TO authenticated
  USING (couple_id = public.my_space_id());

-- Users can insert analysis that belongs to their couple space
CREATE POLICY "daily_spark_analysis: members can insert"
  ON public.daily_spark_analysis FOR INSERT
  TO authenticated
  WITH CHECK (couple_id = public.my_space_id());

-- Add to Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_spark_analysis;

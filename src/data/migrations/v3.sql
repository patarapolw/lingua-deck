-- Schema v3: no daily limit is stored as null, not 0.
-- Never edit a migration that has shipped; add the next one instead.
-- 0 now means a limit of zero (none allowed), so the old app's 0, "no limit", becomes null.
UPDATE language_settings
SET
  value = 'null'
WHERE
  key IN ('maxReviewsPer24h', 'maxNewCardsPer24h')
  AND value = '0';

-- Schema v2: per-language settings.
-- Never edit a migration that has shipped; add the next one instead.
-- Settings each language has its own values for: daily limits, the AI system prompt, and the
-- suggested AI questions.
CREATE TABLE language_settings (
  language TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL, -- JSON
  PRIMARY KEY (language, key)
);

-- Every language with lessons starts with what used to be the one global value.
INSERT INTO
  language_settings (language, key, value)
SELECT
  l.language,
  s.key,
  s.value
FROM
  (
    SELECT DISTINCT
      language
    FROM
      lessons
  ) l
  JOIN settings s ON s.key IN ('maxReviewsPer24h', 'maxNewCardsPer24h', 'aiInstructions');

-- Each suggested question already names its language.
WITH
  questions AS (
    SELECT
      q.key AS question,
      q.value AS entry,
      json_extract(q.value, '$.language') AS tag
    FROM
      (
        SELECT
          value
        FROM
          settings
        WHERE
          key = 'aiTypedQuestions'
          AND json_valid(value)
      ) s,
      json_each(s.value) q
  )
INSERT INTO
  language_settings (language, key, value)
SELECT
  lower(substr(tag, 1, instr(replace(tag, '_', '-') || '-', '-') - 1)),
  'aiTypedQuestions',
  json_group_object(question, json(entry))
FROM
  questions
WHERE
  tag IS NOT NULL
  AND tag <> ''
GROUP BY
  1;

DELETE FROM settings
WHERE
  key IN ('maxReviewsPer24h', 'maxNewCardsPer24h', 'aiInstructions', 'aiTypedQuestions');

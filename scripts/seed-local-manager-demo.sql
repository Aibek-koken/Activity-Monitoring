\set ON_ERROR_STOP on
BEGIN;

-- Local demo portfolio only; preserve dates already entered by a manager.
UPDATE activities
SET start_date = COALESCE(start_date, created_date),
    due_date = COALESCE(due_date, GREATEST(created_date, CURRENT_DATE - 10) + 21)
WHERE (activity_number LIKE 'EL-DEMO-%' OR project_id IN (
    SELECT id FROM projects WHERE project_name IN (
        'Annual Report 2026', 'Automotive HMI Glossary',
        'Banking Mobile App Strings', 'Central Asia Legal Portal',
        'E-learning Platform Content', 'Healthcare Support Localization',
        'Insurance Portal Localization', 'Medical Device Manuals',
        'Retail Launch Localization')))
  AND (start_date IS NULL OR due_date IS NULL);

INSERT INTO work_records (activity_id, translator_id, record_date, translated_volume, work_hours)
SELECT a.id, at.translator_id, CURRENT_DATE - seed.days_ago,
       seed.pages, seed.hours
FROM activities a
JOIN activity_translators at ON at.activity_id = a.id AND at.is_responsible
CROSS JOIN (VALUES (3, 5.00::numeric, 2.00::numeric),
                   (1, 7.00::numeric, 3.00::numeric)) seed(days_ago, pages, hours)
WHERE a.activity_number LIKE 'EL-DEMO-%'
  AND a.status IN ('ASSIGNED', 'IN_PROGRESS')
  AND NOT EXISTS (SELECT 1 FROM work_records w WHERE w.activity_id = a.id)
ON CONFLICT (activity_id, translator_id, record_date) DO NOTHING;

UPDATE activities a SET status = 'IN_PROGRESS'
WHERE a.activity_number LIKE 'EL-DEMO-%' AND a.status = 'ASSIGNED'
  AND EXISTS (SELECT 1 FROM work_records w WHERE w.activity_id = a.id);

INSERT INTO weekly_estimates (activity_id, translator_id, week_start_date,
    remaining_text_volume, completed_volume_snapshot)
SELECT a.id, at.translator_id, date_trunc('week', CURRENT_DATE)::date,
       18.00, COALESCE((SELECT SUM(w.translated_volume) FROM work_records w
                        WHERE w.activity_id = a.id), 0)
FROM activities a
JOIN activity_translators at ON at.activity_id = a.id AND at.is_responsible
WHERE a.activity_number LIKE 'EL-DEMO-%' AND a.status = 'IN_PROGRESS'
ON CONFLICT (activity_id, week_start_date) DO NOTHING;

COMMIT;

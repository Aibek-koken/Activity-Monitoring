\set ON_ERROR_STOP on
BEGIN;

-- Additive, repeatable production showcase. These accounts have an unknown,
-- randomly generated password; a manager can set individual passwords in People.
INSERT INTO app_users (email, initials, full_name, password_hash, role)
SELECT email, initials, full_name,
       '$2y$12$mrruBtJUKrpB87DlpLuSKeIjQw4elT9wBnN6C7tL3EFRq57b6OVO.', role
FROM (VALUES
    ('amina.karim@easylang.app', 'AK', 'Amina Karim', 'TRANSLATOR'),
    ('ravi.anand@easylang.app', 'RA', 'Ravi Anand', 'TRANSLATOR'),
    ('dana.miras@easylang.app', 'DM', 'Dana Miras', 'TRANSLATOR'),
    ('nurlan.sadyk@easylang.app', 'NS', 'Nurlan Sadyk', 'TRANSLATOR'),
    ('sara.rakhim@easylang.app', 'SR', 'Sara Rakhim', 'TRANSLATOR'),
    ('leila.omar@easylang.app', 'LO', 'Leila Omar', 'TRANSLATOR'),
    ('sofia.bianchi@easylang.app', 'SB', 'Sofia Bianchi', 'CHIEF_EDITOR'),
    ('elias.brooks@easylang.app', 'EB', 'Elias Brooks', 'CHIEF_EDITOR')
) AS seed(email, initials, full_name, role)
ON CONFLICT (email) DO NOTHING;

INSERT INTO projects (project_name, project_manager_id, created_date)
SELECT seed.name, manager.id, DATE '2026-12-10' - seed.age
FROM (VALUES
    ('Astana Legal Knowledge Base', 35),
    ('Steppe Commerce Expansion', 31),
    ('HealthBridge Patient Guides', 27),
    ('Civic Access Portal', 24),
    ('Nomad Travel Platform', 21),
    ('GreenGrid Energy Reports', 18),
    ('Learning Cloud Campus', 15),
    ('FinLink Banking Support', 12)
) AS seed(name, age)
CROSS JOIN app_users manager
WHERE manager.email = 'manager@easylang.app'
ON CONFLICT (project_name) DO NOTHING;

INSERT INTO project_chief_editors
    (project_id, chief_editor_id, is_responsible, responsible_project_id)
SELECT p.id, u.id, TRUE, p.id
FROM (VALUES
    ('Astana Legal Knowledge Base', 'editor@easylang.app'),
    ('Steppe Commerce Expansion', 'sofia.bianchi@easylang.app'),
    ('HealthBridge Patient Guides', 'elias.brooks@easylang.app'),
    ('Civic Access Portal', 'editor@easylang.app'),
    ('Nomad Travel Platform', 'sofia.bianchi@easylang.app'),
    ('GreenGrid Energy Reports', 'elias.brooks@easylang.app'),
    ('Learning Cloud Campus', 'editor@easylang.app'),
    ('FinLink Banking Support', 'sofia.bianchi@easylang.app')
) AS seed(project_name, editor_email)
JOIN projects p ON p.project_name = seed.project_name
JOIN app_users u ON u.email = seed.editor_email
ON CONFLICT (project_id, chief_editor_id) DO NOTHING;

INSERT INTO activities
    (activity_number, activity_name, project_id, status, created_date, start_date, due_date)
SELECT seed.number, seed.name, p.id, seed.status,
       DATE '2026-12-10' - seed.age, DATE '2026-12-10' - seed.age,
       DATE '2026-12-10' + seed.days_left
FROM (VALUES
    ('EL-SHOW-101', 'Supplier contract clauses', 'Astana Legal Knowledge Base', 'IN_PROGRESS', 30, 12),
    ('EL-SHOW-102', 'Privacy notice update', 'Astana Legal Knowledge Base', 'ASSIGNED', 15, 24),
    ('EL-SHOW-103', 'Legal terminology glossary', 'Astana Legal Knowledge Base', 'DRAFT', 4, 40),
    ('EL-SHOW-201', 'Product catalog localization', 'Steppe Commerce Expansion', 'IN_PROGRESS', 25, 9),
    ('EL-SHOW-202', 'Merchant onboarding screens', 'Steppe Commerce Expansion', 'ASSIGNED', 12, 21),
    ('EL-SHOW-203', 'Customer FAQ refresh', 'Steppe Commerce Expansion', 'DRAFT', 3, 35),
    ('EL-SHOW-301', 'Patient intake guide', 'HealthBridge Patient Guides', 'IN_PROGRESS', 23, 7),
    ('EL-SHOW-302', 'Consent form packet', 'HealthBridge Patient Guides', 'ASSIGNED', 10, 19),
    ('EL-SHOW-303', 'Medical term glossary', 'HealthBridge Patient Guides', 'DRAFT', 2, 38),
    ('EL-SHOW-401', 'Public service instructions', 'Civic Access Portal', 'IN_PROGRESS', 20, 14),
    ('EL-SHOW-402', 'Permit application guide', 'Civic Access Portal', 'ASSIGNED', 9, 26),
    ('EL-SHOW-403', 'Accessibility microcopy', 'Civic Access Portal', 'DRAFT', 2, 42),
    ('EL-SHOW-501', 'Booking confirmation emails', 'Nomad Travel Platform', 'IN_PROGRESS', 18, 11),
    ('EL-SHOW-502', 'Travel terms and conditions', 'Nomad Travel Platform', 'ASSIGNED', 8, 28),
    ('EL-SHOW-503', 'Destination landing pages', 'Nomad Travel Platform', 'DRAFT', 1, 45),
    ('EL-SHOW-601', 'Sustainability report summary', 'GreenGrid Energy Reports', 'IN_PROGRESS', 16, 16),
    ('EL-SHOW-602', 'Workplace safety handbook', 'GreenGrid Energy Reports', 'ASSIGNED', 7, 30),
    ('EL-SHOW-603', 'Energy reference tables', 'GreenGrid Energy Reports', 'DRAFT', 1, 48),
    ('EL-SHOW-701', 'Online course module', 'Learning Cloud Campus', 'IN_PROGRESS', 14, 18),
    ('EL-SHOW-702', 'Enrollment instructions', 'Learning Cloud Campus', 'ASSIGNED', 6, 32),
    ('EL-SHOW-703', 'Completed lesson captions', 'Learning Cloud Campus', 'FINISHED', 13, 5),
    ('EL-SHOW-704', 'Course accessibility checklist', 'Learning Cloud Campus', 'IN_PROGRESS', 10, 15),
    ('EL-SHOW-801', 'Banking help center', 'FinLink Banking Support', 'IN_PROGRESS', 11, 20),
    ('EL-SHOW-802', 'Account setup guide', 'FinLink Banking Support', 'ASSIGNED', 5, 34),
    ('EL-SHOW-803', 'Completed compliance glossary', 'FinLink Banking Support', 'FINISHED', 10, 4)
) AS seed(number, name, project_name, status, age, days_left)
JOIN projects p ON p.project_name = seed.project_name
ON CONFLICT (activity_number) DO NOTHING;

INSERT INTO activity_translators
    (activity_id, translator_id, is_responsible, responsible_activity_id, assigned_date)
SELECT a.id, u.id, TRUE, a.id, a.created_date
FROM (VALUES
    ('EL-SHOW-101', 'translator@easylang.app'),
    ('EL-SHOW-102', 'amina.karim@easylang.app'),
    ('EL-SHOW-201', 'ravi.anand@easylang.app'),
    ('EL-SHOW-202', 'dana.miras@easylang.app'),
    ('EL-SHOW-301', 'nurlan.sadyk@easylang.app'),
    ('EL-SHOW-302', 'sara.rakhim@easylang.app'),
    ('EL-SHOW-401', 'amina.karim@easylang.app'),
    ('EL-SHOW-402', 'translator@easylang.app'),
    ('EL-SHOW-501', 'ravi.anand@easylang.app'),
    ('EL-SHOW-502', 'dana.miras@easylang.app'),
    ('EL-SHOW-601', 'nurlan.sadyk@easylang.app'),
    ('EL-SHOW-602', 'sara.rakhim@easylang.app'),
    ('EL-SHOW-701', 'translator@easylang.app'),
    ('EL-SHOW-702', 'amina.karim@easylang.app'),
    ('EL-SHOW-703', 'leila.omar@easylang.app'),
    ('EL-SHOW-704', 'translator@easylang.app'),
    ('EL-SHOW-801', 'ravi.anand@easylang.app'),
    ('EL-SHOW-802', 'dana.miras@easylang.app'),
    ('EL-SHOW-803', 'leila.omar@easylang.app')
) AS seed(number, email)
JOIN activities a ON a.activity_number = seed.number
JOIN app_users u ON u.email = seed.email
ON CONFLICT (activity_id, translator_id) DO NOTHING;

INSERT INTO activity_translators
    (activity_id, translator_id, is_responsible, responsible_activity_id, assigned_date)
SELECT a.id, u.id, FALSE, NULL, a.created_date
FROM (VALUES
    ('EL-SHOW-101', 'leila.omar@easylang.app'),
    ('EL-SHOW-201', 'sara.rakhim@easylang.app'),
    ('EL-SHOW-301', 'dana.miras@easylang.app'),
    ('EL-SHOW-401', 'leila.omar@easylang.app'),
    ('EL-SHOW-501', 'amina.karim@easylang.app'),
    ('EL-SHOW-601', 'ravi.anand@easylang.app'),
    ('EL-SHOW-701', 'nurlan.sadyk@easylang.app'),
    ('EL-SHOW-801', 'sara.rakhim@easylang.app')
) AS seed(number, email)
JOIN activities a ON a.activity_number = seed.number
JOIN app_users u ON u.email = seed.email
ON CONFLICT (activity_id, translator_id) DO NOTHING;

INSERT INTO work_records
    (activity_id, translator_id, record_date, translated_volume, work_hours)
SELECT a.id, at.translator_id, DATE '2026-12-10' - seed.days_ago,
       seed.pages, seed.hours
FROM (VALUES
    ('EL-SHOW-101', 9, 5.00, 2.00), ('EL-SHOW-101', 2, 7.50, 3.00),
    ('EL-SHOW-201', 8, 4.00, 1.50), ('EL-SHOW-201', 2, 6.25, 2.50),
    ('EL-SHOW-301', 8, 3.50, 1.75), ('EL-SHOW-301', 1, 5.00, 2.25),
    ('EL-SHOW-401', 7, 6.00, 2.50), ('EL-SHOW-401', 1, 4.75, 2.00),
    ('EL-SHOW-501', 7, 5.50, 2.25), ('EL-SHOW-501', 2, 8.00, 3.25),
    ('EL-SHOW-601', 6, 4.25, 1.75), ('EL-SHOW-601', 1, 7.00, 3.00),
    ('EL-SHOW-701', 6, 6.50, 2.50), ('EL-SHOW-701', 1, 6.00, 2.25),
    ('EL-SHOW-801', 5, 5.00, 2.00), ('EL-SHOW-801', 1, 7.25, 2.75),
    ('EL-SHOW-703', 9, 3.00, 1.25), ('EL-SHOW-703', 4, 4.00, 1.50),
    ('EL-SHOW-704', 8, 2.00, 1.00), ('EL-SHOW-704', 2, 3.00, 1.25),
    ('EL-SHOW-803', 8, 2.50, 1.00), ('EL-SHOW-803', 3, 5.00, 2.00)
) AS seed(number, days_ago, pages, hours)
JOIN activities a ON a.activity_number = seed.number
JOIN activity_translators at ON at.activity_id = a.id AND at.is_responsible
ON CONFLICT (activity_id, translator_id, record_date) DO NOTHING;

INSERT INTO weekly_estimates
    (activity_id, translator_id, week_start_date, remaining_text_volume,
     completed_volume_snapshot)
SELECT a.id, at.translator_id,
       date_trunc('week', DATE '2026-12-10')::date - (seed.weeks_ago * 7),
       seed.remaining, seed.completed
FROM (VALUES
    ('EL-SHOW-101', 1, 30.00, 5.00), ('EL-SHOW-101', 0, 18.00, 12.50),
    ('EL-SHOW-201', 1, 28.00, 4.00), ('EL-SHOW-201', 0, 17.00, 10.25),
    ('EL-SHOW-301', 1, 22.00, 3.50), ('EL-SHOW-301', 0, 13.00, 8.50),
    ('EL-SHOW-401', 1, 35.00, 6.00), ('EL-SHOW-401', 0, 24.00, 10.75),
    ('EL-SHOW-501', 1, 32.00, 5.50), ('EL-SHOW-501', 0, 18.00, 13.50),
    ('EL-SHOW-601', 1, 27.00, 4.25), ('EL-SHOW-601', 0, 15.00, 11.25),
    ('EL-SHOW-701', 1, 25.00, 6.50), ('EL-SHOW-701', 0, 12.00, 12.50),
    ('EL-SHOW-801', 1, 31.00, 5.00), ('EL-SHOW-801', 0, 19.00, 12.25),
    ('EL-SHOW-703', 0, 0.00, 7.00), ('EL-SHOW-704', 0, 0.00, 5.00),
    ('EL-SHOW-803', 0, 0.00, 7.50)
) AS seed(number, weeks_ago, remaining, completed)
JOIN activities a ON a.activity_number = seed.number
JOIN activity_translators at ON at.activity_id = a.id AND at.is_responsible
ON CONFLICT (activity_id, week_start_date) DO NOTHING;

-- Requests and matching notifications let the manager and translator see
-- genuine examples of pending and approved record changes.
INSERT INTO work_record_edit_requests
    (work_record_id, active_work_record_id, translator_id, project_manager_id,
     reason, status, requested_at, decided_at, decision_comment)
SELECT wr.id, CASE WHEN seed.status IN ('PENDING', 'APPROVED') THEN wr.id ELSE NULL END,
       wr.translator_id, p.project_manager_id, seed.reason, seed.status,
       CURRENT_TIMESTAMP - INTERVAL '1 day',
       CASE WHEN seed.status = 'PENDING' THEN NULL ELSE CURRENT_TIMESTAMP END,
       CASE WHEN seed.status = 'APPROVED' THEN 'Approved for correction.'
            WHEN seed.status = 'REJECTED' THEN 'The original record is retained.'
            ELSE NULL END
FROM (VALUES
    ('EL-SHOW-101', 9, 'PENDING', 'Please correct the recorded page count.'),
    ('EL-SHOW-101', 2, 'APPROVED', 'Please update the work hours for this entry.'),
    ('EL-SHOW-701', 1, 'REJECTED', 'Please replace the completed page count.')
) AS seed(number, days_ago, status, reason)
JOIN activities a ON a.activity_number = seed.number
JOIN projects p ON p.id = a.project_id
JOIN work_records wr ON wr.activity_id = a.id
    AND wr.record_date = DATE '2026-12-10' - seed.days_ago
    AND wr.translator_id = (SELECT id FROM app_users WHERE email = 'translator@easylang.app')
WHERE NOT EXISTS (
    SELECT 1 FROM work_record_edit_requests existing
    WHERE existing.work_record_id = wr.id
)
ON CONFLICT DO NOTHING;

INSERT INTO notifications
    (user_id, activity_id, type, period_date, dedupe_key, message, created_at)
SELECT u.id, a.id, seed.type,
       CASE WHEN seed.type IN ('WEEKLY_ESTIMATE_REMINDER', 'WEEKLY_SUBMISSION_REMINDER')
            THEN date_trunc('week', DATE '2026-12-10')::date
            ELSE DATE '2026-12-10' END,
       'showcase-20261210-' || seed.key,
       seed.message,
       CURRENT_TIMESTAMP - (seed.hours_ago || ' hours')::interval
FROM (VALUES
    ('translator@easylang.app', NULL, 'DAILY_RECORD_REMINDER', 'daily-main',
     'Remember to record your translation work for today.', 1),
    ('translator@easylang.app', 'EL-SHOW-101', 'WEEKLY_ESTIMATE_REMINDER', 'estimate-main',
     'Review the remaining page estimate for Supplier contract clauses.', 2),
    ('translator@easylang.app', 'EL-SHOW-701', 'WEEKLY_SUBMISSION_REMINDER', 'submission-main',
     'Consider submitting an updated weekly version of Online course module.', 3),
    ('manager@easylang.app', 'EL-SHOW-101', 'RECORD_EDIT_REQUESTED', 'edit-request-main',
     'A translator requested a change to a daily work record.', 4),
    ('translator@easylang.app', 'EL-SHOW-101', 'RECORD_EDIT_APPROVED', 'edit-approved-main',
     'Your daily work record correction request was approved.', 5),
    ('translator@easylang.app', 'EL-SHOW-701', 'RECORD_EDIT_REJECTED', 'edit-rejected-main',
     'Your daily work record correction request was declined.', 6),
    ('amina.karim@easylang.app', NULL, 'DAILY_RECORD_REMINDER', 'daily-amina',
     'Remember to record your translation work for today.', 2),
    ('ravi.anand@easylang.app', 'EL-SHOW-201', 'WEEKLY_ESTIMATE_REMINDER', 'estimate-ravi',
     'Review the remaining page estimate for Product catalog localization.', 2),
    ('nurlan.sadyk@easylang.app', 'EL-SHOW-301', 'WEEKLY_SUBMISSION_REMINDER', 'submission-nurlan',
     'Consider submitting an updated weekly version of Patient intake guide.', 3),
    ('sara.rakhim@easylang.app', NULL, 'DAILY_RECORD_REMINDER', 'daily-sara',
     'Remember to record your translation work for today.', 1)
) AS seed(email, number, type, key, message, hours_ago)
JOIN app_users u ON u.email = seed.email
LEFT JOIN activities a ON a.activity_number = seed.number
ON CONFLICT (dedupe_key) DO NOTHING;

-- Give the assigned showcase work visible progress and timed pace evidence.
INSERT INTO work_records (activity_id, translator_id, record_date, translated_volume, work_hours)
SELECT a.id, at.translator_id, DATE '2026-12-10' - seed.days_ago, seed.pages, seed.hours
FROM (VALUES
    ('EL-SHOW-102', 4, 3.00, 2.00), ('EL-SHOW-102', 2, 5.00, 3.00),
    ('EL-SHOW-202', 5, 4.00, 2.00), ('EL-SHOW-202', 2, 6.00, 3.00),
    ('EL-SHOW-302', 5, 2.00, 2.00), ('EL-SHOW-302', 2, 4.00, 3.00),
    ('EL-SHOW-402', 5, 5.00, 2.00), ('EL-SHOW-402', 2, 7.00, 3.00),
    ('EL-SHOW-502', 4, 4.50, 2.00), ('EL-SHOW-502', 2, 6.50, 3.00),
    ('EL-SHOW-602', 4, 3.50, 2.00), ('EL-SHOW-602', 2, 5.50, 3.00),
    ('EL-SHOW-702', 4, 4.00, 2.00), ('EL-SHOW-702', 2, 6.00, 3.00),
    ('EL-SHOW-802', 4, 5.00, 2.00), ('EL-SHOW-802', 2, 7.00, 3.00)
) AS seed(number, days_ago, pages, hours)
JOIN activities a ON a.activity_number = seed.number
JOIN activity_translators at ON at.activity_id = a.id AND at.is_responsible
ON CONFLICT (activity_id, translator_id, record_date) DO NOTHING;

UPDATE activities SET status = 'IN_PROGRESS'
WHERE activity_number IN ('EL-SHOW-102', 'EL-SHOW-202', 'EL-SHOW-302', 'EL-SHOW-402',
    'EL-SHOW-502', 'EL-SHOW-602', 'EL-SHOW-702', 'EL-SHOW-802') AND status = 'ASSIGNED';

-- Historical weekly decisions provide review evidence in the manager's
-- performance report. These imported decisions have no stored document.
INSERT INTO reviews (activity_id, chief_editor_id, cycle_number, submitted_at,
    checking_date, result, mistakes_notes, decided_at, open_slot, review_kind,
    week_start_date, correction_pages, correction_page_numbers)
SELECT a.id, editor.id, 1, TIMESTAMPTZ '2026-12-03 10:00:00+06',
    DATE '2026-12-04', seed.result, seed.notes,
    TIMESTAMPTZ '2026-12-04 15:00:00+06', NULL, 'WEEKLY',
    DATE '2026-11-30', seed.correction_pages, seed.page_numbers
FROM (VALUES
    ('EL-SHOW-201', 'sofia.bianchi@easylang.app', 'APPROVED',
     'Terminology and layout accepted.', NULL::integer, NULL::text),
    ('EL-SHOW-301', 'elias.brooks@easylang.app', 'CORRECTION_REQUESTED',
     'Revise the terminology on page 2.', 1, '2'),
    ('EL-SHOW-401', 'editor@easylang.app', 'APPROVED',
     'Public instructions accepted.', NULL::integer, NULL::text),
    ('EL-SHOW-501', 'sofia.bianchi@easylang.app', 'CORRECTION_REQUESTED',
     'Correct the booking terms on pages 2 and 3.', 2, '2,3'),
    ('EL-SHOW-601', 'elias.brooks@easylang.app', 'APPROVED',
     'Summary accepted.', NULL::integer, NULL::text),
    ('EL-SHOW-801', 'sofia.bianchi@easylang.app', 'CORRECTION_REQUESTED',
     'Check the banking terms on page 1.', 1, '1'),
    ('EL-SHOW-202', 'sofia.bianchi@easylang.app', 'APPROVED',
     'Onboarding copy accepted.', NULL::integer, NULL::text),
    ('EL-SHOW-302', 'elias.brooks@easylang.app', 'CORRECTION_REQUESTED',
     'Clarify the consent wording on page 1.', 1, '1'),
    ('EL-SHOW-502', 'sofia.bianchi@easylang.app', 'APPROVED',
     'Travel terms accepted.', NULL::integer, NULL::text),
    ('EL-SHOW-602', 'elias.brooks@easylang.app', 'APPROVED',
     'Safety terminology accepted.', NULL::integer, NULL::text),
    ('EL-SHOW-702', 'editor@easylang.app', 'CORRECTION_REQUESTED',
     'Revise the instructions on page 2.', 1, '2'),
    ('EL-SHOW-802', 'sofia.bianchi@easylang.app', 'APPROVED',
     'Account guide accepted.', NULL::integer, NULL::text),
    ('EL-SHOW-703', 'editor@easylang.app', 'APPROVED',
     'Lesson captions accepted.', NULL::integer, NULL::text),
    ('EL-SHOW-803', 'sofia.bianchi@easylang.app', 'APPROVED',
     'Glossary accepted.', NULL::integer, NULL::text)
) AS seed(number, editor_email, result, notes, correction_pages, page_numbers)
JOIN activities a ON a.activity_number = seed.number
JOIN app_users editor ON editor.email = seed.editor_email
ON CONFLICT (activity_id, cycle_number) DO NOTHING;

INSERT INTO weekly_estimates (activity_id, translator_id, week_start_date,
    remaining_text_volume, completed_volume_snapshot)
SELECT a.id, at.translator_id, DATE '2026-12-07', seed.remaining, seed.completed
FROM (VALUES
    ('EL-SHOW-102', 14.00, 8.00), ('EL-SHOW-202', 18.00, 10.00),
    ('EL-SHOW-302', 12.00, 6.00), ('EL-SHOW-402', 16.00, 12.00),
    ('EL-SHOW-502', 15.00, 11.00), ('EL-SHOW-602', 13.00, 9.00),
    ('EL-SHOW-702', 17.00, 10.00), ('EL-SHOW-802', 19.00, 12.00)
) AS seed(number, remaining, completed)
JOIN activities a ON a.activity_number = seed.number
JOIN activity_translators at ON at.activity_id = a.id AND at.is_responsible
ON CONFLICT (activity_id, week_start_date) DO NOTHING;

COMMIT;

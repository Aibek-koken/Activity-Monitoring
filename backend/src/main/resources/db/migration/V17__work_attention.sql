ALTER TABLE reviews ADD COLUMN expected_time_set_at TIMESTAMP WITH TIME ZONE;
UPDATE reviews SET expected_time_set_at = submitted_at WHERE expected_checking_hours IS NOT NULL;
ALTER TABLE notifications ADD COLUMN seen_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE notifications DROP CONSTRAINT ck_notifications_type;
ALTER TABLE notifications ADD CONSTRAINT ck_notifications_type CHECK (type IN (
    'DAILY_RECORD_REMINDER', 'WEEKLY_ESTIMATE_REMINDER', 'WEEKLY_SUBMISSION_REMINDER',
    'CORRECTION_REQUESTED', 'RECORD_EDIT_REQUESTED', 'RECORD_EDIT_APPROVED', 'RECORD_EDIT_REJECTED',
    'ACTIVITY_ASSIGNED', 'REVIEW_ASSIGNED'
));
CREATE INDEX idx_notifications_attention ON notifications (user_id, type, activity_id, seen_at);

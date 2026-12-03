-- Preserve the completed volume that was known when a weekly estimate was saved.
-- Older estimates stay NULL because their historical total cannot be reconstructed reliably.
ALTER TABLE weekly_estimates
    ADD COLUMN completed_volume_snapshot NUMERIC(14, 2);

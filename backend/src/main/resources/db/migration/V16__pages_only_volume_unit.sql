-- Volume is pages-only. Normalize any activity created while other units were
-- selectable, then lock the column to the single supported value.
UPDATE activities
SET volume_unit = 'PAGES'
WHERE volume_unit <> 'PAGES';

ALTER TABLE activities
    DROP CONSTRAINT chk_activities_volume_unit;

ALTER TABLE activities
    ADD CONSTRAINT chk_activities_volume_unit
    CHECK (volume_unit = 'PAGES');

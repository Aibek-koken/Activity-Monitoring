-- Structured unit type for activity volume (US-36). Existing volumes were recorded as pages.
ALTER TABLE activities
    ADD COLUMN volume_unit VARCHAR(16) NOT NULL DEFAULT 'PAGES';

ALTER TABLE activities
    ADD CONSTRAINT chk_activities_volume_unit
    CHECK (volume_unit IN ('PAGES', 'WORDS', 'CHARACTERS', 'LINES'));

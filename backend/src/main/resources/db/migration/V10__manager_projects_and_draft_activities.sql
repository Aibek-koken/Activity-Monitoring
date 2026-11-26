ALTER TABLE activities ADD COLUMN start_date DATE;
ALTER TABLE activities ADD COLUMN due_date DATE;

ALTER TABLE activities DROP CONSTRAINT ck_activities_status;
ALTER TABLE activities ADD CONSTRAINT ck_activities_status CHECK (
    status IN ('DRAFT', 'ASSIGNED', 'IN_PROGRESS', 'FINISHED', 'UNDER_CHECKING',
               'CORRECTION_REQUIRED', 'CORRECTED', 'COMPLETED')
);

ALTER TABLE activities ADD CONSTRAINT ck_activities_planned_dates CHECK (
    start_date IS NULL OR due_date IS NULL OR start_date <= due_date
);

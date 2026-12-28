CREATE TABLE IF NOT EXISTS public.jurisdictions (
    wing VARCHAR(100), level VARCHAR(100), division VARCHAR(150),
    zone VARCHAR(150), circle VARCHAR(150), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE organisation_jurisdictions ADD COLUMN wing VARCHAR(100) DEFAULT 'Legacy' NOT NULL;
ALTER TABLE organisation_jurisdictions ADD COLUMN level VARCHAR(100) DEFAULT 'Legacy' NOT NULL;
ALTER TABLE organisation_jurisdictions ALTER COLUMN division TYPE VARCHAR(150);
ALTER TABLE organisation_jurisdictions ALTER COLUMN zone TYPE VARCHAR(150);
ALTER TABLE organisation_jurisdictions ALTER COLUMN circle TYPE VARCHAR(150);
ALTER TABLE organisation_jurisdictions ALTER COLUMN division DROP NOT NULL;
ALTER TABLE organisation_jurisdictions ALTER COLUMN zone DROP NOT NULL;
ALTER TABLE organisation_jurisdictions ALTER COLUMN circle DROP NOT NULL;
ALTER TABLE organisation_jurisdictions ALTER COLUMN jurisdiction DROP NOT NULL;

CREATE TABLE organisation_jurisdictions (
    id UUID PRIMARY KEY,
    division VARCHAR(100) NOT NULL,
    zone VARCHAR(100) NOT NULL,
    circle VARCHAR(100) NOT NULL,
    jurisdiction VARCHAR(100) NOT NULL,
    UNIQUE (division, zone, circle, jurisdiction)
);

ALTER TABLE app_users ADD COLUMN jurisdiction_id UUID REFERENCES organisation_jurisdictions(id);
ALTER TABLE app_users ADD COLUMN scoped_administrator BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE app_users ADD CONSTRAINT scoped_administrator_has_jurisdiction
    CHECK (scoped_administrator = FALSE OR (administrator = TRUE AND jurisdiction_id IS NOT NULL AND investigator = FALSE));
CREATE INDEX app_users_jurisdiction_idx ON app_users(jurisdiction_id, administrator);

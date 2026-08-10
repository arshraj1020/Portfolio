-- V1: the project catalogue.
--
-- Only projects are persisted in this phase. The engineering log and the
-- architecture documents are served from versioned Java constants instead --
-- see docs/backend-architecture.md for the reasoning.
--
-- Hibernate runs with ddl-auto: validate, so this file is the schema. If an
-- entity and this file disagree the application refuses to start, which is the
-- behaviour we want.

CREATE TABLE project (
    id              VARCHAR(64)  PRIMARY KEY,
    title           VARCHAR(255) NOT NULL,
    kind            VARCHAR(255) NOT NULL,
    period          VARCHAR(64)  NOT NULL,
    domain          VARCHAR(32)  NOT NULL,
    problem         TEXT         NOT NULL,
    solution        TEXT         NOT NULL,
    github_url      VARCHAR(512),
    live_url        VARCHAR(512),
    form            VARCHAR(32)  NOT NULL,
    playground_id   VARCHAR(64),
    architecture_id VARCHAR(64),
    display_order   INTEGER      NOT NULL,

    CONSTRAINT project_domain_valid
        CHECK (domain IN ('Backend', 'AI / ML', 'Computer Vision', 'Frontend')),
    CONSTRAINT project_form_valid
        CHECK (form IN ('monolith', 'capsule', 'archive'))
);

-- Ordering is a read on every list request, and the set is small enough that a
-- unique index doubles as the guarantee that two projects cannot claim the
-- same position.
CREATE UNIQUE INDEX project_display_order_key ON project (display_order);

CREATE TABLE project_stack (
    project_id VARCHAR(64)  NOT NULL REFERENCES project (id) ON DELETE CASCADE,
    position   INTEGER      NOT NULL,
    technology VARCHAR(128) NOT NULL,
    PRIMARY KEY (project_id, position)
);

CREATE TABLE project_highlight (
    project_id VARCHAR(64) NOT NULL REFERENCES project (id) ON DELETE CASCADE,
    position   INTEGER     NOT NULL,
    text       TEXT        NOT NULL,
    PRIMARY KEY (project_id, position)
);

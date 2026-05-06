-- Property notes backend table.
-- Stores agent-authored notes for inventory and sales properties.
CREATE TABLE IF NOT EXISTS PropertyNote (
    id          VARCHAR(64) PRIMARY KEY,
    property_id VARCHAR(64) NOT NULL,
    user_id     VARCHAR(64) NOT NULL,
    note        TEXT NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_property_note_property
        FOREIGN KEY (property_id) REFERENCES Property(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_property_note_user
        FOREIGN KEY (user_id) REFERENCES User(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_property_note_property_id
    ON PropertyNote (property_id);

CREATE INDEX IF NOT EXISTS idx_property_note_user_property
    ON PropertyNote (user_id, property_id);

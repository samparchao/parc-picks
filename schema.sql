CREATE TABLE IF NOT EXISTS parc_couples (
  id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL,
  invite TEXT UNIQUE,
  expires INTEGER NOT NULL,
  member_one TEXT NOT NULL,
  member_two TEXT
);

CREATE TABLE IF NOT EXISTS parc_connections (
  token TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES parc_couples(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS parc_connection_couple ON parc_connections(couple_id);

CREATE TABLE IF NOT EXISTS device_preferences (token TEXT PRIMARY KEY, state TEXT NOT NULL);

CREATE TRIGGER IF NOT EXISTS parc_connect_create AFTER INSERT ON parc_couples
BEGIN
  INSERT INTO parc_connections VALUES (NEW.member_one, NEW.id);
  INSERT INTO parc_connections SELECT NEW.member_two, NEW.id WHERE NEW.member_two IS NOT NULL;
END;

CREATE TRIGGER IF NOT EXISTS parc_connect_join AFTER UPDATE OF member_two ON parc_couples
WHEN NEW.member_two IS NOT OLD.member_two AND NEW.member_two IS NOT NULL
BEGIN
  INSERT INTO parc_connections VALUES (NEW.member_two, NEW.id);
END;

CREATE TRIGGER IF NOT EXISTS parc_disconnect BEFORE DELETE ON parc_couples
BEGIN
  INSERT OR REPLACE INTO device_preferences VALUES (OLD.member_one, json_object(
    'profile', json_extract(OLD.state, '$.profiles[0]'),
    'watched', coalesce(json_extract(OLD.state, '$.watched[0]'), json('[]'))
  ));
  INSERT OR REPLACE INTO device_preferences SELECT OLD.member_two, json_object(
    'profile', json_extract(OLD.state, '$.profiles[1]'),
    'watched', coalesce(json_extract(OLD.state, '$.watched[1]'), json('[]'))
  ) WHERE OLD.member_two IS NOT NULL;
END;

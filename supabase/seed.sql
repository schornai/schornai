-- Local development only. No production data or external credentials.
-- Reset is intentionally interactive through npm run seed:reset.
-- Stable UUIDs use the same ID format as application-created resources.
BEGIN;

INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  'a1b00000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
  'demo@aibox.test', extensions.crypt('Aibox-local-demo-2026!', extensions.gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}',
  '{"first_name":"Demo","last_name":"Admin"}', now(), now(), '', '', '', ''
);
INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
VALUES (
  'a1b00000-0000-4000-8000-000000000002',
  'a1b00000-0000-4000-8000-000000000001',
  'a1b00000-0000-4000-8000-000000000001',
  '{"sub":"a1b00000-0000-4000-8000-000000000001","email":"demo@aibox.test","email_verified":true,"phone_verified":false}',
  'email', now(), now(), now()
);
-- The existing handle_new_user trigger creates the profile and first admin.
INSERT INTO public.user_roles (user_id, role)
SELECT 'a1b00000-0000-4000-8000-000000000001', 'admin'
WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = 'a1b00000-0000-4000-8000-000000000001' AND role = 'admin' AND organization_id IS NULL);

INSERT INTO public.organizations (id, name, description, auto_join)
VALUES ('a1b00000-0000-4000-8000-000000000010', 'Lokale Entwicklung', '{"version":"workspace-config-v1","description":"Reproduzierbare lokale Beispieldaten","documentation":"Agent, Dokumentenablage und Transkription für lokale Funktionstests."}', true);

-- Diese drei lokalen Modelle decken die Karten und Detailseiten unter /models ab.
-- Externe Modelle werden dort mit eigenen Anbieterzugängen hinzugefügt; keine API-Schlüssel im Seed.
INSERT INTO public.ai_models (id, identifier, name, type, config) VALUES
('a1b00000-0000-4000-8000-000000000011', 'qwen3:0.6b', 'Qwen3 0.6B lokal', 'ollama_llm_v1', '{"ollamaIdentifier":"qwen3:0.6b","contextSize":4096,"featureThinking":true,"featureTools":true,"featureVision":false}'),
('a1b00000-0000-4000-8000-000000000012', 'nomic-embed-text', 'Nomic Embed Text lokal', 'ollama_embedding_v1', '{"ollamaIdentifier":"nomic-embed-text","contextSize":2048,"embeddingVectorSize":768}'),
('a1b00000-0000-4000-8000-000000000013', 'whisper-tiny', 'Whisper Tiny lokal', 'mlx_whisper_v1', '{"fileSystemIdentifier":"whisper-tiny"}');

INSERT INTO public.transcribers (id, name, description, organization_id, config)
VALUES ('a1b00000-0000-4000-8000-000000000014', 'Lokale Transkription', 'Whisper Tiny auf Apple Silicon', 'a1b00000-0000-4000-8000-000000000010', '{"version":"transcriber-v2","identifier":"lokal-whisper","modelIdentifier":"whisper-tiny","retryLevel":"balanced","icon":{"type":"icon-lucide","iconName":"mic"},"color":{"type":"color-oklch-hue","oklchHue":180}}');

INSERT INTO public.databases (id, name, description, organization_id, config)
VALUES ('a1b00000-0000-4000-8000-000000000015', 'Lokale Testdokumente', 'Ablage für Upload-, Such- und Embedding-Tests', 'a1b00000-0000-4000-8000-000000000010', '{"type":"database-v2","identifier":"lokale-testdokumente","index":{"embedding":{"active":true,"modelIdentifier":"nomic-embed-text","modelVectorSize":768},"keyword":{"active":true}},"transcriberIdentifier":"lokal-whisper"}');

INSERT INTO public.chatbots (id, name, description, organization_id, visibility, roles, config)
VALUES ('a1b00000-0000-4000-8000-000000000016', 'Lokaler Testagent', 'Lokaler Ollama-Assistent mit Zugriff auf die Testdokumente', 'a1b00000-0000-4000-8000-000000000010', 'public', '{}',
$agent${
  "version": "agent-config-version-4",
  "modelIdentifier": "qwen3:0.6b",
  "modelThinking": "mandatory-off",
  "transcriberIdentifier": "lokal-whisper",
  "color": {"type": "color-oklch-hue", "oklchHue": 240},
  "icon": {"type": "icon-lucide", "iconName": "bot"},
  "documentation": "Benötigt Ollama mit qwen3:0.6b. Dokumente können in Lokale Testdokumente hochgeladen werden.",
  "additionalFunctions": {"batch": true, "disappearingChats": true, "fileUpload": true, "nightshift": true, "pursueGoal": true},
  "recommendedMessages": [{"id": "a1b00000-0000-4000-8000-000000000018", "label": "Ausprobieren", "message": "Erkläre kurz, wobei du mir helfen kannst."}],
  "roles": [{
    "id": "a1b00000-0000-4000-8000-000000000003",
    "name": "Assistent",
    "prompt": "Du bist ein hilfreicher Assistent. Antworte kurz und auf Deutsch.",
    "documentRepositoryMounts": [{"id": "a1b00000-0000-4000-8000-000000000004", "documentRepositoryIdentifier": "lokale-testdokumente", "mount": "/default", "pathRepository": "/", "permission": "read-only"}],
    "toolPlatformAccess": {"active": true, "level": "workspace", "approvals": {"user": "auto", "editor": "auto", "workspace": "ask", "admin": "off"}},
    "toolCalculator": {"active": true},
    "toolDelegation": {"active": true, "scope": "workspace"},
    "toolChatAwareness": {"active": true, "updateChatLabel": true, "recommendNextMessages": true, "currentDateTime": true}
  }]
}$agent$::jsonb);

-- Shared structured records; the example role can only write after confirmation.
INSERT INTO public.workspace_databases (id, organization_id, name, description, color, icon)
VALUES ('a1b00000-0000-4000-8000-000000000050', 'a1b00000-0000-4000-8000-000000000010', 'Filmabend', 'Vorschläge für einen gemeinsamen Filmabend', '{"type":"color-oklch-hue","oklchHue":260}', '{"type":"icon-lucide","iconName":"film"}');

INSERT INTO public.database_tables (id, database_id, name, columns, views)
VALUES ('a1b00000-0000-4000-8000-000000000051', 'a1b00000-0000-4000-8000-000000000050', 'Vorschläge',
$columns$[
  {"id":"a1b00000-0000-4000-8000-000000000052","type":"text","name":"Titel"},
  {"id":"a1b00000-0000-4000-8000-000000000060","type":"number","name":"Jahr","useGrouping":false},
  {"id":"a1b00000-0000-4000-8000-000000000053","type":"select","name":"Genre","options":["Drama","Komödie","Abenteuer"],"multiple":true},
  {"id":"a1b00000-0000-4000-8000-000000000054","type":"rating","name":"Bewertung","halfStars":true},
  {"id":"a1b00000-0000-4000-8000-000000000061","type":"date","name":"Beginn","timeColumnId":"a1b00000-0000-4000-8000-000000000062"},
  {"id":"a1b00000-0000-4000-8000-000000000062","type":"time","name":"Uhrzeit"},
  {"id":"a1b00000-0000-4000-8000-000000000064","type":"duration","name":"Laufzeit"},
  {"id":"a1b00000-0000-4000-8000-000000000065","type":"select","name":"Status","options":["Vorgeschlagen","Geplant","Bestätigt"]},
  {"id":"a1b00000-0000-4000-8000-000000000066","type":"percent","name":"Vorbereitung","min":0,"max":100},
  {"id":"a1b00000-0000-4000-8000-000000000067","type":"link","name":"Vorgänger","targetTableId":"a1b00000-0000-4000-8000-000000000051"},
  {"id":"a1b00000-0000-4000-8000-000000000068","type":"checkbox","name":"Watchlist"},
  {"id":"a1b00000-0000-4000-8000-000000000069","type":"text","name":"Regie"},
  {"id":"a1b00000-0000-4000-8000-000000000070","type":"text","name":"Darsteller"},
  {"id":"a1b00000-0000-4000-8000-000000000105","type":"link","name":"Kinosaal","targetTableId":"a1b00000-0000-4000-8000-000000000110"}
]$columns$::jsonb,
$views$[
  {"id":"a1b00000-0000-4000-8000-000000000100","kind":"calendar","name":"Filmkalender",
   "titleColumnId":"a1b00000-0000-4000-8000-000000000052","dateColumnId":"a1b00000-0000-4000-8000-000000000061"},
  {"id":"a1b00000-0000-4000-8000-000000000101","kind":"kanban","name":"Filmstatus",
   "titleColumnId":"a1b00000-0000-4000-8000-000000000052","groupColumnId":"a1b00000-0000-4000-8000-000000000065"},
  {"id":"a1b00000-0000-4000-8000-000000000102","kind":"timeline","name":"Spielzeiten",
   "titleColumnId":"a1b00000-0000-4000-8000-000000000052","startColumnId":"a1b00000-0000-4000-8000-000000000061",
   "endColumnId":"a1b00000-0000-4000-8000-000000000064"},
  {"id":"a1b00000-0000-4000-8000-000000000103","kind":"gantt","name":"Ablaufplan",
   "titleColumnId":"a1b00000-0000-4000-8000-000000000052","startColumnId":"a1b00000-0000-4000-8000-000000000061",
   "endColumnId":"a1b00000-0000-4000-8000-000000000064","progressColumnId":"a1b00000-0000-4000-8000-000000000066",
   "predecessorColumnId":"a1b00000-0000-4000-8000-000000000067"},
  {"id":"a1b00000-0000-4000-8000-000000000104","kind":"kanban","name":"Saalbelegung",
   "titleColumnId":"a1b00000-0000-4000-8000-000000000052","groupColumnId":"a1b00000-0000-4000-8000-000000000105"}
]$views$::jsonb);

-- Each auditorium is a lane on Saalbelegung, including the empty third one.
INSERT INTO public.database_tables (id, database_id, name, columns)
VALUES ('a1b00000-0000-4000-8000-000000000110', 'a1b00000-0000-4000-8000-000000000050', 'Kinosäle',
$room_columns$[{"id":"a1b00000-0000-4000-8000-000000000111","type":"text","name":"Saal"}]$room_columns$::jsonb);
INSERT INTO public.database_rows (id, table_id, values)
SELECT id, 'a1b00000-0000-4000-8000-000000000110', jsonb_build_object('a1b00000-0000-4000-8000-000000000111', name)
FROM jsonb_to_recordset($rooms$[
  {"id":"a1b00000-0000-4000-8000-000000000112","name":"Saal 1"},
  {"id":"a1b00000-0000-4000-8000-000000000113","name":"Saal 2"},
  {"id":"a1b00000-0000-4000-8000-000000000114","name":"Saal 3"}
]$rooms$::jsonb) AS room(id uuid, name text);

INSERT INTO public.database_rows (id, table_id, values)
VALUES ('a1b00000-0000-4000-8000-000000000055', 'a1b00000-0000-4000-8000-000000000051',
$cells${"a1b00000-0000-4000-8000-000000000052":"Ein Sommer in den Bergen","a1b00000-0000-4000-8000-000000000060":2025,"a1b00000-0000-4000-8000-000000000053":["Komödie","Abenteuer"],"a1b00000-0000-4000-8000-000000000054":4.5,
  "a1b00000-0000-4000-8000-000000000061":"2027-01-15","a1b00000-0000-4000-8000-000000000062":"19:30",
  "a1b00000-0000-4000-8000-000000000064":5880,"a1b00000-0000-4000-8000-000000000065":"Bestätigt","a1b00000-0000-4000-8000-000000000066":100,
  "a1b00000-0000-4000-8000-000000000068":true,"a1b00000-0000-4000-8000-000000000069":"Mira Huber","a1b00000-0000-4000-8000-000000000070":"Leni Falk, Tom Müller",
  "a1b00000-0000-4000-8000-000000000105":"a1b00000-0000-4000-8000-000000000112"}$cells$::jsonb);

-- Additional suggestions with varied years and optional fields left empty.
INSERT INTO public.database_rows (id, table_id, values)
SELECT id, 'a1b00000-0000-4000-8000-000000000051', jsonb_strip_nulls(jsonb_build_object(
  'a1b00000-0000-4000-8000-000000000052', title,
  'a1b00000-0000-4000-8000-000000000060', year,
  'a1b00000-0000-4000-8000-000000000053', genres,
  'a1b00000-0000-4000-8000-000000000061', screening,
  'a1b00000-0000-4000-8000-000000000062', showtime,
  'a1b00000-0000-4000-8000-000000000064', seconds,
  'a1b00000-0000-4000-8000-000000000065', status,
  'a1b00000-0000-4000-8000-000000000066', progress,
  'a1b00000-0000-4000-8000-000000000067', predecessor,
  'a1b00000-0000-4000-8000-000000000068', watchlist,
  'a1b00000-0000-4000-8000-000000000069', director,
  'a1b00000-0000-4000-8000-000000000105', room
))
FROM jsonb_to_recordset($collection$[
  {"id":"a1b00000-0000-4000-8000-000000000071","title":"Das letzte Kino","year":1983,"genres":["Drama"],"watchlist":false,"director":"Franz Müller",
   "screening":"2027-01-15","showtime":"21:30","seconds":6120,"status":"Bestätigt","progress":100,
   "predecessor":"a1b00000-0000-4000-8000-000000000055","room":"a1b00000-0000-4000-8000-000000000112"},
  {"id":"a1b00000-0000-4000-8000-000000000072","title":"Am anderen Ufer","year":1997,"genres":["Abenteuer"],"watchlist":true,
   "screening":"2027-01-16","showtime":"19:00","seconds":6480,"status":"Geplant","progress":75,"room":"a1b00000-0000-4000-8000-000000000113"},
  {"id":"a1b00000-0000-4000-8000-000000000073","title":"Nachtzug nach Wien","year":2010,"genres":["Drama"],"watchlist":true,
   "screening":"2027-01-16","showtime":"22:30","seconds":7260,"status":"Geplant","progress":50,"room":"a1b00000-0000-4000-8000-000000000113"},
  {"id":"a1b00000-0000-4000-8000-000000000074","title":"Hier ist noch frei","year":2024,"genres":["Komödie"],"watchlist":false,"director":"Lea Berger",
   "screening":"2027-01-17","showtime":"18:00","seconds":5400,"status":"Vorgeschlagen","progress":25},
  {"id":"a1b00000-0000-4000-8000-000000000075","title":"Die halbe Stadt","year":2025,"watchlist":true,"status":"Vorgeschlagen"},
  {"id":"a1b00000-0000-4000-8000-000000000076","title":"Am Fluss","watchlist":true}
]$collection$::jsonb) AS film(id uuid, title text, year int, genres jsonb, watchlist boolean, director text,
  screening text, showtime text, seconds int, status text, progress int, predecessor uuid, room uuid);

-- A separate table demonstrates personal rows without changing the shared suggestions.
INSERT INTO public.database_tables (id, database_id, name, own_rows_only, columns)
VALUES ('a1b00000-0000-4000-8000-000000000080', 'a1b00000-0000-4000-8000-000000000050', 'Eigene Notizen', true,
$note_columns$[{"id":"a1b00000-0000-4000-8000-000000000081","type":"text","name":"Notiz"}]$note_columns$::jsonb);
INSERT INTO public.database_rows (id, table_id, owner_id, owner_name, values)
VALUES ('a1b00000-0000-4000-8000-000000000082', 'a1b00000-0000-4000-8000-000000000080', 'a1b00000-0000-4000-8000-000000000001', 'Demo Admin',
$note_cells${"a1b00000-0000-4000-8000-000000000081":"Kinokarten abholen"}$note_cells$::jsonb);

-- Everyone can read the programme. Only administrators can change it.
INSERT INTO public.database_tables (id, database_id, name, editors_read_only, columns)
VALUES ('a1b00000-0000-4000-8000-000000000083', 'a1b00000-0000-4000-8000-000000000050', 'Programm', true,
$programme_columns$[{"id":"a1b00000-0000-4000-8000-000000000084","type":"text","name":"Programmpunkt"}]$programme_columns$::jsonb);
INSERT INTO public.database_rows (id, table_id, owner_id, owner_name, values)
VALUES ('a1b00000-0000-4000-8000-000000000085', 'a1b00000-0000-4000-8000-000000000083', 'a1b00000-0000-4000-8000-000000000001', 'Demo Admin',
$programme_cells${"a1b00000-0000-4000-8000-000000000084":"Begrüßung und Filmvorstellung"}$programme_cells$::jsonb);

-- Editors can read published reviews and their own drafts. Only administrators publish.
INSERT INTO public.database_tables (id, database_id, name, columns, row_access)
VALUES ('a1b00000-0000-4000-8000-000000000090', 'a1b00000-0000-4000-8000-000000000050', 'Filmkritiken',
$review_columns$[
  {"id":"a1b00000-0000-4000-8000-000000000091","type":"text","name":"Film"},
  {"id":"a1b00000-0000-4000-8000-000000000092","type":"markdown","name":"Kritik"},
  {"id":"a1b00000-0000-4000-8000-000000000093","type":"checkbox","name":"Veröffentlicht"}
]$review_columns$::jsonb,
$review_access${
  "userRead":{"mode":"filter","filters":[
    {"columnId":"a1b00000-0000-4000-8000-000000000093","operator":"equals","value":true}
  ]},
  "editorRead":{"mode":"filter","filters":[
    {"columnId":"a1b00000-0000-4000-8000-000000000093","operator":"equals","value":true},
    {"join":"or","columnId":"$owner","operator":"isCurrentUser"}
  ]},
  "editorWrite":{"mode":"filter","filters":[
    {"columnId":"$owner","operator":"isCurrentUser"},
    {"join":"and","open":1,"columnId":"a1b00000-0000-4000-8000-000000000093","operator":"equals","value":false},
    {"join":"or","columnId":"a1b00000-0000-4000-8000-000000000093","operator":"isEmpty","close":1}
  ]}
}$review_access$::jsonb);
INSERT INTO public.database_rows (id, table_id, owner_id, owner_name, values) VALUES
('a1b00000-0000-4000-8000-000000000094', 'a1b00000-0000-4000-8000-000000000090', 'a1b00000-0000-4000-8000-000000000001', 'Demo Admin',
$published_review${
  "a1b00000-0000-4000-8000-000000000091":"Ein Sommer in den Bergen",
  "a1b00000-0000-4000-8000-000000000092":"Die Szene im Sessellift hat den ganzen Saal zum Lachen gebracht.",
  "a1b00000-0000-4000-8000-000000000093":true
}$published_review$::jsonb),
('a1b00000-0000-4000-8000-000000000095', 'a1b00000-0000-4000-8000-000000000090', 'a1b00000-0000-4000-8000-000000000001', 'Demo Admin',
$draft_review${
  "a1b00000-0000-4000-8000-000000000091":"Nachtzug nach Wien",
  "a1b00000-0000-4000-8000-000000000092":"Der Abschied am Bahnhof wirkt besonders durch die lange Stille.",
  "a1b00000-0000-4000-8000-000000000093":false
}$draft_review$::jsonb);

INSERT INTO public.chatbots (id, name, description, organization_id, visibility, roles, config)
VALUES ('a1b00000-0000-4000-8000-000000000056', 'Filmabend planen', 'Vorschläge lesen und nach Freigabe bearbeiten', 'a1b00000-0000-4000-8000-000000000010', 'public', '{}',
$film${
  "version":"agent-config-version-4",
  "modelIdentifier":"qwen3:0.6b",
  "modelThinking":"mandatory-off",
  "color":{"type":"color-oklch-hue","oklchHue":260},
  "icon":{"type":"icon-lucide","iconName":"film"},
  "documentation":"Verwendet nur die Tabelle Vorschläge der Datenbank Filmabend. Wähle für zuverlässige Aufrufe ein Modell mit Werkzeugunterstützung.",
  "additionalFunctions":{"batch":false,"disappearingChats":false,"fileUpload":false,"nightshift":false,"pursueGoal":false},
  "recommendedMessages":[{"id":"a1b00000-0000-4000-8000-000000000059","label":"Filme anzeigen","message":"Welche Filme wurden für den Filmabend vorgeschlagen?"}],
  "roles":[{
    "id":"a1b00000-0000-4000-8000-000000000057",
    "name":"Filmabend",
    "prompt":"Lies mit database-list die Tabellendefinition und mit database-read die Vorschläge. Nutze die Datenbankwerkzeuge für Änderungen und prüfe das Ergebnis. Antworte auf Deutsch.",
    "documentRepositoryMounts":[],
    "databaseMounts":[{"id":"a1b00000-0000-4000-8000-000000000058","databaseId":"a1b00000-0000-4000-8000-000000000050","tableId":"a1b00000-0000-4000-8000-000000000051","permission":"confirm-write"}]
  }]
}$film$::jsonb);

-- OAuth credentials are deliberately not seeded: every user connects their own account.
INSERT INTO public.chatbots (id, name, description, organization_id, visibility, roles, config)
VALUES ('a1b00000-0000-4000-8000-000000000017', 'Trello-Testagent', 'Trello MCP mit persönlicher OAuth-Anmeldung', 'a1b00000-0000-4000-8000-000000000010', 'public', '{}',
$trello${
  "version": "agent-config-version-4",
  "modelIdentifier": "qwen3:0.6b",
  "modelThinking": "mandatory-off",
  "color": {"type": "color-oklch-hue", "oklchHue": 240},
  "icon": {"type": "icon-lucide", "iconName": "bot"},
  "documentation": "Benötigt ein eigenes Trello-Konto und eine persönliche OAuth-Anmeldung im Chat. Für zuverlässige Werkzeugaufrufe ein geeignetes Modell auswählen.",
  "additionalFunctions": {"batch": false, "disappearingChats": "default-on", "fileUpload": false, "nightshift": false, "pursueGoal": false},
  "recommendedMessages": [],
  "roles": [{
    "id": "a1b00000-0000-4000-8000-000000000005",
    "name": "Trello",
    "prompt": "Hilf mit Trello. Frage vor Änderungen an Boards oder Karten nach einer Bestätigung.",
    "documentRepositoryMounts": [],
    "mcps": [{"id": "a1b00000-0000-4000-8000-000000000006", "name": "Trello", "type": "http", "url": "https://mcp.trello.com/v1", "headers": {}}]
  }]
}$trello$::jsonb);

INSERT INTO public.system_settings (key, value) VALUES
('startPage', '{"agentId":null,"allowUserOverride":true}'),
('defaultModel', '{"version":"default-model-v2","modelIdentifier":"qwen3:0.6b"}'),
('signIn', '{"password":"visible","sso":"hidden"}'),
('welcomeMessage', '{"localized":{"de":"# Lokale Testumgebung\n\nDiese Aibox enthält ausschließlich Beispieldaten für Entwicklung und Tests.\n\n**E-Mail:** demo@aibox.test\n\n**Passwort:** Aibox-local-demo-2026!\n\nDer Demo-Zugang hat Administratorrechte. Mit npm run seed:reset werden die lokalen Daten gelöscht und die Beispieldaten wiederhergestellt.","en":"# Local test environment\n\nThis Aibox contains example data for development and testing only.\n\n**Email:** demo@aibox.test\n\n**Password:** Aibox-local-demo-2026!\n\nThe demo account has administrator access. Running npm run seed:reset deletes local data and restores the examples."}}');
-- Personal automations are paused so resetting examples never starts model work.
INSERT INTO public.automations(id,user_id,agent_id,name,message,enabled,trigger,description,color,icon)
VALUES ('a1b00000-0000-4000-8000-000000000040','a1b00000-0000-4000-8000-000000000001','a1b00000-0000-4000-8000-000000000016','Wochenbericht','Erstelle einen kurzen Wochenbericht.',false,
$automation${"type":"time","schedule":{"kind":"weekly","weekdays":[1],"time":"09:00","timezone":"Europe/Vienna"}}$automation$::jsonb,'Fasst die Woche für das Team zusammen.','{"type":"color-oklch-hue","oklchHue":290}','{"type":"icon-lucide","iconName":"calendar-clock"}');

INSERT INTO public.automations(id,user_id,agent_id,name,message,enabled,trigger,description)
VALUES ('a1b00000-0000-4000-8000-000000000063','a1b00000-0000-4000-8000-000000000001','a1b00000-0000-4000-8000-000000000056','Filmvorschläge prüfen','Lies den aktuellen Vorschlag anhand der Zeilen-ID und fasse ihn zusammen. Bei einer Löschung nenne nur Zeitpunkt und Zeilen-ID. Ändere keine Daten.',false,
$row_trigger${"type":"database","databaseId":"a1b00000-0000-4000-8000-000000000050","tableId":"a1b00000-0000-4000-8000-000000000051","events":["created","updated","deleted"]}$row_trigger$::jsonb,'Reagiert auf neue, geänderte und gelöschte Filmvorschläge.');

-- A personal selection that can be downloaded without requiring model archives.
INSERT INTO public.xrag_packages(id,owner_id,name)
VALUES ('a1b00000-0000-4000-8000-000000000018','a1b00000-0000-4000-8000-000000000001','Lokales XRAG-Paket');
INSERT INTO public.xrag_package_items(package_id,kind,resource_id,name) VALUES
('a1b00000-0000-4000-8000-000000000018','agent','a1b00000-0000-4000-8000-000000000016','Lokaler Testagent'),
('a1b00000-0000-4000-8000-000000000018','database','a1b00000-0000-4000-8000-000000000050','Filmabend'),
('a1b00000-0000-4000-8000-000000000018','agent','a1b00000-0000-4000-8000-000000000056','Filmabend planen'),
('a1b00000-0000-4000-8000-000000000018','automation','a1b00000-0000-4000-8000-000000000063','Filmvorschläge prüfen'),
('a1b00000-0000-4000-8000-000000000018','documentRepository','a1b00000-0000-4000-8000-000000000015','Lokale Testdokumente'),
('a1b00000-0000-4000-8000-000000000018','transcriber','a1b00000-0000-4000-8000-000000000014','Lokale Transkription');
COMMIT;

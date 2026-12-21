<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/mina-collaboration-dark.gif" />
    <img src=".github/assets/mina-collaboration.gif" alt="Mina, the smiling schorn.ai owl, thinking about teamwork" width="144" height="144" />
  </picture>
</p>

# schorn.ai

**Your AI workspace. Your infrastructure. Your choice of models.**

schorn.ai brings AI agents, document search, and audio transcription into one
self-hosted workspace. Run models locally, connect external providers when you
need them, and give your team access through a shared web interface.

[User guide (Deutsch)](docs/de/index.md) ·
[Development](docs/development.md) ·
[Contributing](CONTRIBUTING.md) ·
[AGPL-3.0](LICENSE)

## What you can do

- **Build agents for your work.** Configure roles, instructions, models, document
  access, and tools, including approvals before tool execution.
- **Work with your documents.** Organize shared files, edit text and code,
  preview HTML dashboards with local assets, and check the Markdown available
  to agents. Restore earlier versions from a repository file's history tab.
- **Transcribe and edit recordings.** Turn audio and video into editable
  transcripts with local MLX Whisper on Apple Silicon.
- **Choose your models.** Use Ollama locally or configure external providers such
  as OpenAI, Anthropic, Google, Mistral, and OpenAI-compatible endpoints.
- **Connect tools.** Give agents controlled web access and MCP integrations,
  including per-user OAuth connections where supported. Expose schorn.ai through
  [platform MCP access](docs/de/agent/edit/plattformzugriff.md) with four access levels.
- **Share a workspace.** Manage users, permissions, and SSO, with synchronized
  chats and background work across connected machines.

Local inference can keep model processing on your infrastructure. External model
providers, web tools, and connected services receive the data needed for their
configured operations. See [data and sharing](docs/de/hilfe/daten-und-freigaben.md).

## Get started

### Run your own instance

Start with the [installation guide](docs/de/cli/index.md) and
[operator handbook](docs/de/box-admin/index.md). They cover prerequisites,
credentials, TLS, models, backups, and updates.

The machine service supports **macOS on Apple Silicon** and **Linux ARM64/x64**.
MLX transcription requires Apple Silicon. Setup bundles are platform-specific;
check the CLI guide for the platform currently served by the automatic download.
Models, mail delivery, and public domain configuration are separate setup steps.

### Develop from source

You need **Node.js 24+**, npm, and Python 3 to run the tests:

```sh
git clone https://github.com/schornai/schornai.git
cd schornai
npm ci
npm test
```

For UI work, run `npm run storybook:web` and open `http://localhost:6006`.
Tests and Storybook use fixtures and need no API keys or running AI services.

To run the complete app, follow the [development guide](docs/development.md)
for Docker, Supabase, private configuration, certificates, and optional models.
Once configured, `npm run dev:service` starts the development services.

## Find your way around

| I want to…                                  | Start here                                                         |
| ------------------------------------------- | ------------------------------------------------------------------ |
| Use agents, documents, and transcription    | [User documentation (Deutsch)](docs/de/index.md)                   |
| Set up a source checkout or local demo data | [Development](docs/development.md)                                 |
| Run tests and work with UI stories          | [Testing and Storybook](docs/testing.md)                           |
| Find the code behind a feature              | [Repository map](docs/architecture.md) and [glossary](GLOSSARY.md) |
| Install, operate, or update an instance     | [Operator handbook (Deutsch)](docs/de/box-admin/index.md)          |
| Use or build the command-line tool          | [CLI](apps/cli/README.md)                                          |

The repository is an npm-workspaces monorepo: Next.js/React for the web app,
Hocuspocus/Yjs for synchronization, Supabase for authentication, data, and storage,
and separate workers for model execution, document processing, and transcription.
The [repository map](docs/architecture.md) connects each area to its entry points
and tests.

## Contribute and get help

Bug reports, documentation improvements, and focused pull requests are welcome.
Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started. English and German are
both welcome in [issues](https://github.com/schornai/schornai/issues).

For suspected vulnerabilities, use the private contact in
[SECURITY.md](SECURITY.md).

## License

Copyright © schorn.ai contributors.

Original project code is licensed under the **GNU Affero General Public License,
version 3 only** ([AGPL-3.0-only](LICENSE)). You may use, modify, and redistribute
it under those terms. If you run a modified version for users over a network,
section 13 requires offering those users its corresponding source code. The
software is provided without warranty.

Third-party code and dependencies retain their respective licenses. Model weights
and external services have their own licenses and terms. See the full [license
text](LICENSE) for the terms that apply to this project.

The local development seed includes a demo agent with calculator and chat support (automatic titles, reply suggestions and current time), automatic user/editor tools, workspace-admin approval, and global-admin tools disabled
so the tool tab and read access can be tried without granting administrative tools.
It also includes a paused weekly automation with a card description, color and icon for the demo account; enable it under `/app/automation` after configuring the local model.
Under `/app/databases`, **Filmabend** contains seven fictional film suggestions. The first includes a release year shown without thousands separators, two genres and a half-star rating. The **Beginn** date and its linked **Uhrzeit** appear in one editable cell by default. **Filmabend planen** can read the suggestions table and requests approval before making changes.
Enable the paused **Filmvorschläge prüfen** automation under `/app/automation` to start a chat with that agent whenever someone creates, edits or deletes a suggestion. To prevent loops, edits made in chats started by row events do not trigger further row automations.
A personal XRAG package contains the demo agent, document repository and transcriber, plus **Filmabend**, its connected agent and the paused row automation. Download it under `/app/xrag/export` and import those three resources together to try the table links in a second workspace. The package excludes model archives.

### Film dashboard

After the confirmed local `npm run seed:reset`, open **Filmdashboard** under
`/app/documents`. The repository redirects to [`index.html`](supabase/film-dashboard/index.html).
Its [script](supabase/film-dashboard/dashboard.js) reads `data/statistics.json`
on load, on refresh and every 30 seconds while visible. The seed includes an
initial snapshot, so the charts work before the first model run. The dashboard
shows totals, watchlist size, release years and how many records have a genre,
director or cast.

Select **Hauptverzeichnis** in the file toolbar to see the files, or append
`?preview=off` to the folder URL ending in `/files`. **Vorschau** reopens the
start file. If requests stop working after the preview session expires
(up to 15 minutes), use **Neu laden** in the file toolbar. See the
[German file guide](docs/de/app/documents/files.md#html-seiten-und-startdateien).

Configure a tool-capable model for **Filmstatistik**, then enable
**Filmdashboard aktualisieren** under `/app/automation`. Each creation, edit
or deletion in **Filmabend → Vorschläge** starts a model chat. The agent
reads the entire table and writes new totals and a timestamp to
`data/statistics.json`. Its repository write access is limited to `data/`.
An external model provider receives the table data and may charge for each
run. A queued chat still needs to finish writing the file. Check the chat
and compare the totals with the table if the statistics look stale. The
dashboard refresh button only reads the last saved snapshot.

On an existing local demo instance, `node scripts/film-dashboard.mjs` installs
missing dashboard resources without resetting data. It uses the demo workspace
and the local connection in `apps/realtime/.env`. If **Filmtagebuch** is
present it uses **Film** and the model configured for **Filmchronist**.
Otherwise it uses **Filmabend** and the model of **Filmabend planen**.
This installation enables a newly created automation. Use
`node scripts/film-dashboard.mjs --run` to queue a model chat for the first
snapshot and `node scripts/film-dashboard.mjs --status` to compare its totals
with current rows locally.

See [development setup](docs/development.md) for the local-only seed reset workflow.

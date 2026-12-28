# schorn.ai in a Box

Shared language for discussing the application and its machine services. The
[German glossary](docs/de/hilfe/begriffe.md) covers the corresponding UI labels.

## Resources and access

**Workspace**: An organizational scope that groups agents, document repositories,
databases, and transcribers and assigns access to people.
_Avoid_: Organization in new domain descriptions; repository for a workspace.

**Agent**: A configured assistant with a default model and one or more agent roles.
_Avoid_: Chatbot in new domain descriptions; worker for the assistant.

**Default agent**: The agent selected for a new chat when a person opens the
start page. The selection can be instance-wide or personal.

**Agent role**: A named part of an agent's behavior, with instructions, model
overrides, and available tools.
_Avoid_: Unqualified role when access permissions are also being discussed.

**Workspace role**: A person's level of access within a workspace, such as user,
editor, or workspace administrator. Global administrator access spans the instance.
_Avoid_: Agent role for a person's permissions.

**Document repository**: A shared collection of files that can provide knowledge
to agents. Conversation files instead belong to an individual chat.
_Avoid_: Database or unqualified repository when referring to this resource.

**Preview manifest**: The folders, tables and profile fields an HTML preview
may use on behalf of its viewer. Folder and table entries limit access to
reading, writing with individual approval, or automatic writing within the
viewer’s own permissions. The viewer must consent to sharing profile fields.

**File version**: A saved state of a document repository file, including its
edited text or transcript. Restoring one creates a new current version.
_Avoid_: Table change for a file version.

**Trash**: The collection of recently removed files in one document repository.
Each file retains its own history until its recovery period ends.
_Avoid_: Archive for removed files.

**Database**: A workspace resource for structured records in one or more tables.
Each table defines columns and stores one record per row. Links can refer to
another record within the same database.
_Avoid_: Document repository for structured data.

**Database view**: A shared way to display the rows each person can read
in one source table, such as a calendar or Kanban board. Each Kanban board
has its own shared order for columns and cards.
_Avoid_: Personal column layout for a shared database view.

**Gantt predecessor**: A task linked from a dependent task in the same table.
Several tasks can share a predecessor.

**Row owner**: The person who created a row, including when a tool acted on
their behalf. A row without a known owner does not count as anyone's own row.
_Avoid_: Last editor or current lock holder for the row owner.

**Row access rule**: A table setting defining which rows users or editors
can read, or which readable rows editors can write. A personal filter only
changes the presentation of rows that a person can already read.

**Table change**: An individual edit to a row or the columns of a table.
Reversing one preserves unrelated later edits.
_Avoid_: Table snapshot for an individual change.

**Row event**: A row creation, edit or deletion that can start a personal
automation for the selected table.
_Avoid_: Table change when referring specifically to these automation triggers.

**Transcriber**: A saved configuration for converting audio or video to text,
including its model, prompt, and retry level.
_Avoid_: Transcriber worker when referring to the saved configuration.

**Personal XRAG package**: A saved selection of resources and local models that a person can export together as one XRAG archive.

## Conversations and background work

**Activity**: A history entry for a work session, such as a chat or transcription,
with its label and progress state.
_Avoid_: Task for a history entry; chat for every kind of activity.

**Chat**: A conversation with an agent, associated with an activity and containing
the exchanged messages and tool interactions.

**Delegation**: An agent role's permission to hand off a reply to another agent
the user can access. The role may limit handoffs to the same workspace.

**Handoff**: A transfer of responsibility for the current reply to another agent
in the same chat. The main agent provides the context and handles the next user message.

**Chat input**: A prepared message or tool-approval response awaiting processing.
A message batch can contain several inputs for the same chat.
_Avoid_: Task or generated message for a prepared input.

**Generation**: One execution of a chat's submitted inputs. It can process more
than one input and can finish with a tool interaction still awaiting approval.
_Avoid_: Message when referring to the whole execution.

**Task**: A unit of background work with a lifecycle and required capabilities,
such as generating a chat response, processing a file, or transcribing audio.
_Avoid_: Activity or message batch for a worker's unit of work.

**Worker**: An executor that claims tasks of a supported type when it has the
required capabilities.
_Avoid_: Agent or machine service for a task executor.

## Machine operation

**Machine service**: The supervisor on a machine that owns its selected services
and synchronizes applicable artifacts.
_Avoid_: Unqualified service when discussing individual managed processes too.

**Service role**: A configured responsibility of a machine, such as Core,
Supabase, Ollama, document extraction, or MLX transcription.
_Avoid_: Workspace role or agent role for a machine's responsibilities.

**Core**: The service role comprising the web application, realtime server, and
HTTPS proxy.

**Artifact**: A published XRAG package available for distribution, such as a
model, resource, or software update.
_Avoid_: Chat output when discussing the artifact catalog.

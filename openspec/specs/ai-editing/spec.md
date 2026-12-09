# ai-editing Specification

## Purpose

Editing a book in conversation with Muse (Meta Model API): chat scoped to a page, a selection or the whole book, optionally acting on open review comments, where the model reads the book through tools and proposes edits that arrive as a changeset for review; enabled only with MUSE_API_KEY, local and same-origin, with the key never leaving the server process.

## Requirements

### Requirement: Scoped chat over the book

In `serve` mode, the chat panel SHALL send the user's message with a scope
(current page, selection, whole book, or an attached review packet) to the agent, and
stream the reply.

#### Scenario: Ask a question

- **WHEN** the user asks "Where do we describe retries?" with scope = book
- **THEN** the reply cites pages as links to `route#heading`, and no changeset is created

### Requirement: AI edits arrive as a changeset

The agent SHALL change sources only via `propose_edit` / `propose_file`, which add to
the session's draft changeset. The panel SHALL show the changeset as soon as it changes.

#### Scenario: Update text and diagram

- **WHEN** the user says "add a DLQ box to the data-flow diagram and mention it in Queues"
- **THEN** a draft changeset contains a `replace` on `01-data-flow.md` and a `write` (or `replace`) on `diagram.svg`
- **AND** the preview shows the updated, sanitised SVG

### Requirement: Chat is local and same-origin

The chat, changeset and save endpoints SHALL accept requests only from the preview's own
pages (as the annotation API) and SHALL refuse them on a non-loopback host. Before the first
chat in a book the reader SHALL be told that its content will be sent to Meta's API.

#### Scenario: Another site tries to start a chat

- **WHEN** `POST /_booksmith/api/chat` arrives with `Origin: https://evil.example`
- **THEN** it is refused with 403 and no request is made to Meta's API

### Requirement: Act on review comments

Given a review packet, the agent SHALL propose edits that address the listed annotations
and set `resolves` to their ids.

#### Scenario: Address an open suggestion

- **GIVEN** open annotation R1 with replacement text
- **WHEN** the user says "address R1"
- **THEN** the changeset's edits apply the replacement and `resolves = [R1]`
- **AND** after Save, R1 has status `resolved`

### Requirement: Explicit configuration and failure

AI features SHALL use Muse through Meta's Model API, authenticated with `MUSE_API_KEY` from
the environment of `booksmith serve` or `booksmith ai`. Without it chat SHALL be disabled
with a single actionable message, no request SHALL be made, and every non-AI feature SHALL
keep working. The key SHALL never be sent to the browser. Each turn SHALL respect the
configured token budget.

#### Scenario: No API key

- **GIVEN** `MUSE_API_KEY` is unset when `booksmith serve` starts
- **WHEN** a page is opened
- **THEN** the Chat button is disabled and explains "Set MUSE_API_KEY before running booksmith serve"
- **AND** `POST /_booksmith/api/chat` answers 503 without calling Meta's API
- **AND** reading, search and annotations keep working

#### Scenario: Key configured

- **GIVEN** `MUSE_API_KEY` is set
- **WHEN** a chat message is sent
- **THEN** the request goes to `https://api.meta.ai/v1/messages` with `Authorization: Bearer <key>`
  and model `muse-spark-1.3` (or `--model`)
- **AND** no page or API response contains the key

#### Scenario: Budget exceeded

- **GIVEN** a per-turn budget of 20k tokens
- **WHEN** a turn would exceed it
- **THEN** the turn stops with a budget message and the draft changeset so far is kept

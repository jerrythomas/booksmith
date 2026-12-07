# ai-editing — delta

## ADDED Requirements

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

### Requirement: Act on review comments

Given a review packet, the agent SHALL propose edits that address the listed annotations
and set `resolves` to their ids.

#### Scenario: Address an open suggestion

- **GIVEN** open annotation R1 with replacement text
- **WHEN** the user says "address R1"
- **THEN** the changeset's edits apply the replacement and `resolves = [R1]`
- **AND** after Save, R1 has status `resolved`

### Requirement: Explicit configuration and failure

AI features SHALL require `ANTHROPIC_API_KEY`. If it is missing, the panel and CLI SHALL
show a single actionable message, and every non-AI feature SHALL keep working. Each
turn SHALL respect the configured token budget.

#### Scenario: No API key

- **GIVEN** `ANTHROPIC_API_KEY` is unset
- **WHEN** the user sends a chat message
- **THEN** the panel shows "Set ANTHROPIC_API_KEY to enable AI editing" and no request is made
- **AND** reading, search and annotations keep working

#### Scenario: Budget exceeded

- **GIVEN** a per-turn budget of 20k tokens
- **WHEN** a turn would exceed it
- **THEN** the turn stops with a budget message and the draft changeset so far is kept

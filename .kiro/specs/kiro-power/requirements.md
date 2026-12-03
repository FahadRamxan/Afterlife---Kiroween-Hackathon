# Requirements Document

## Introduction

Prompt 94: the Kiro power, a custom agent, a fifth hook and the evidence. Judges score a variety of Kiro tools used for real. The project already has specs, steering, four hooks and its own MCP server. It lacked the power, a custom agent, a hook on the Soul package, and the evidence sections of `docs/kiro-usage.md`.

## Glossary

- **Power**: the folder `powers/afterlife`, in the Agent Plugins layout (`plugin.json`, `mcp.json`, `skills/`), installed from Kiro's Powers panel.
- **Launcher**: `packages/mcp-emulator/bin/afterlife-emulator.mjs`, which starts the MCP server from a project outside this repo.
- **proof-reviewer**: the custom agent in `.kiro/agents/proof-reviewer.md`.
- **soul-check**: the hook in `.kiro/hooks/soul-check.json`.

## Requirements

### Requirement 1: The power

**User Story:** As a developer with a legacy DOS app, I want to install one power in Kiro and have the emulator tools and the method in my chat.

#### Acceptance Criteria

1. THE power SHALL have a `plugin.json` with `$schema`, a kebab-case `name`, `version`, `description`, `author.name` and the keywords dos, dbf, legacy, resurrect, foxpro and clipper.
2. THE power's `mcp.json` SHALL run the `afterlife-emulator` server over stdio through the launcher, with every path it names existing in the repo.
3. THE power SHALL carry no hooks and no steering, because a power cannot.

### Requirement 2: The skill

**User Story:** As Kiro, I want the steps for raising an app, so that I use the emulator tools in the right order.

#### Acceptance Criteria

1. EVERY skill SHALL have `name` (its folder name) and `description` frontmatter.
2. THE skill SHALL name each emulator tool: list_apps, boot_app, read_screen, send_keys, snapshot_data, diff_data, read_table and reset.
3. THE skill SHALL ship requirements (EARS), design and tasks templates in `references/`.
4. THE power's README SHALL have a quick start and an example chat.

### Requirement 3: The custom agent

**User Story:** As an owner, I want each difference in a proof run explained in plain words.

#### Acceptance Criteria

1. THE proof-reviewer SHALL have name, description, tools and the steering files as a resource, because custom agents do not get steering by themselves.
2. THE proof-reviewer SHALL have no write, shell or wildcard tool.
3. ITS prompt SHALL cover the case, the Soul rule and whether the Exorcist already found the ghost.

### Requirement 4: The soul-check hook

**User Story:** As a developer, I want the Soul package's tests to run when I save a file in it.

#### Acceptance Criteria

1. WHEN a file under `packages/soul/src/` is saved THE hook SHALL run the soul package's tests through `scripts/hooks/run.mjs` and log the firing.
2. WHEN any other file is saved THE hook SHALL do nothing.

### Requirement 5: The evidence

**User Story:** As a judge, I want proof that each Kiro tool was used.

#### Acceptance Criteria

1. `docs/kiro-usage.md` SHALL have one paragraph per spec, and the sections Custom agents, Powers, Kiro CLI and Kiro Web, and Where Kiro surprised us.
2. THE document SHALL claim a use only when it happened, and mark the rest "not done yet".

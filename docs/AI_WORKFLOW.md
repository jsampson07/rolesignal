# RoleSignal AI Workflow

## Philosophy

AI is a fast junior developer and pair programmer.

The human is the engineer, tech lead, reviewer, tester, and final decision maker.

## Use ChatGPT For

- Architecture decisions
- Planning
- Reviewing code snippets
- Debugging explanations
- Asking whether the design makes sense
- Preparing interview explanations

## Use Cursor For

- Day-to-day coding
- Multi-file edits
- Reading local repo context
- Implementing small scoped tasks
- Explaining files in the project

## Use GitHub Copilot For

- Autocomplete
- Boilerplate
- Small local suggestions while typing

## Use Codex Later For

- Larger isolated tasks
- PR-style changes
- Test generation
- Refactoring well-defined modules

Do not start with Codex until the repo has:

- GitHub repo
- README
- AGENTS.md
- Working scripts
- Some tests
- Clear tasks/issues

## Rules for Using AI

Do not ask AI to build the whole app.

For each AI-assisted task:

1. Define the goal.
2. Define the files involved.
3. Define the acceptance criteria.
4. Ask for a plan before code.
5. Review the generated changes.
6. Run the code.
7. Run tests.
8. Commit only what you understand.

## Good Cursor Prompt Pattern

```text
Read AGENTS.md and the relevant docs first.

Task:
[small scoped task]

Constraints:
[what not to change]

Acceptance criteria:
[how I know it works]

Before editing files, list:
1. files you plan to change
2. why each file is needed
3. commands I should run after
```

## Bad Cursor Prompt Pattern

```text
Build the whole app.
```

## Personal Rule

Never accept generated code until I can explain what it does and why it belongs in the project.

---
name: fabricjs-open-pr
description: Use when opening a Fabric.js pull request. Generates a conventional-commit style PR title, writes a concise PR description, and includes `close #<issue>` only when an issue is provided. Do not edit CHANGELOG.md manually; CI adds and updates it automatically.
---

# Fabric.js Open PR

Use this skill when the user asks to open a PR for `fabricjs/fabric.js`.

## Inputs

Collect or infer:

- Branch to open
- Base branch (default `master`)
- Issue number to close (optional)
- Short summary of changes (for title/description)

Issue-number handling:

- If the thread already includes an issue number, reuse it and do not ask again.
- If the user explicitly says there is no issue, do not ask for one and omit issue-closing text.
- Otherwise, ask the user for the issue number before creating the PR body.

## Title Rules

Create a short meaningful title using conventional commits style:

- Format: `<type>(<optional-scope>): <summary>`
- Allowed common types: `feat`, `fix`, `docs`, `ci`, `test`, `refactor`, `chore`
- Keep summary short and specific.
- Use lowercase type and scope.

Examples:

- `ci(): fix coverage artifact download in comment workflow`
- `fix(coverage): flatten playwright istanbul output`
- `docs(changelog): align next entry format`

## Required PR Body

Write a short, simple PR body in plain technical English that is easy to scan:

- Focus strictly on the problem and solution (what was wrong and how it is fixed).
- Keep it concise—use a short paragraph and, only if helpful, a couple of brief bullets explaining the fix.
- Do not list diff-obvious details such as added unit tests or enumerating changed files; reviewers see those in the diff.
- Include the closing reference `close #<issue-num>` only when an issue number is provided.

## Changelog

Do not edit `CHANGELOG.md` manually. CI automatically adds and updates the `[next]` entry from the PR title and PR number.

## Open PR Workflow

1. Confirm branch has intended commits.
2. Build PR title using conventional-commit style.
3. Resolve issue reference from thread context using the issue-number handling rules above.
4. If an issue number is provided, include `close #<issue-num>` in PR body; otherwise do not include issue-closing text.
5. Do not touch `CHANGELOG.md`; CI adds it automatically after the PR is created.
6. Before any commit or PR creation, run quality checks:

```bash
pnpm run lint
pnpm run prettier:check
```

7. Sync with latest `master` before opening the PR:

```bash
git fetch origin master
git merge origin/master
```

8. If merge conflicts exist, resolve them before continuing.
9. Commit and push edits. Never use `--no-verify`; pre-commit hooks must run and pass.
10. If hooks modify files or fail, stage fixes and recommit until hooks pass.
11. Create PR with `gh pr create --base <base> --head <branch> --title "<title>" --body-file <file>`.

## Existing PR Maintenance

If the user asks to finish or unblock an existing Fabric.js PR:

1. Fetch fresh `origin/master`.
2. If the PR is behind base or blocked by merge conflicts, merge `origin/master` into the PR branch locally.
3. If the conflict involves only `CHANGELOG.md`, resolve it locally as part of the merge instead of asking the user whether to do that.
4. Push the merge commit to the PR branch.
5. Only pause to ask the user if the conflict touches files beyond `CHANGELOG.md` or if the resolution is ambiguous.

## Verification Checklist

Before finishing, verify:

- PR title follows conventional commit style.
- PR body is short, in plain technical English, focuses strictly on the problem and solution, and omits diff-obvious items (such as added tests or changed-file lists).
- If an issue number is provided, PR body includes `close #<issue-num>`.
- `CHANGELOG.md` was not edited manually.
- `pnpm run lint` passes.
- `pnpm run prettier:check` passes.
- Any commit made for this PR was created without `--no-verify` and pre-commit hooks passed.
- Branch was synced with latest `master` before PR creation.
- When maintaining an existing PR, `origin/master` was merged into the PR branch if that was enough to clear a `CHANGELOG.md`-only conflict.

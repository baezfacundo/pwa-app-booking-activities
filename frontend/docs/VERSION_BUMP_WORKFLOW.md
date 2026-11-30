# PWA Version Bump Workflow

This document describes the manual GitHub Actions workflow for bumping the PWA application version.

## Overview

The **PWA Version Bump** workflow (`pwa-version-bump.yml`) allows maintainers to increment the version of the `frontend/magic-performance-app` package without manually editing files. It creates a pull request with the updated `package.json` and `package-lock.json`, which can then be reviewed and merged.

## Triggering the Workflow

The workflow is triggered manually via `workflow_dispatch` from the GitHub Actions UI.

1. Go to the repository on GitHub.
2. Navigate to **Actions** → **PWA Version Bump**.
3. Click **Run workflow**.
4. Select the **Version increment type**:
   - `patch` – for bug fixes (e.g., `1.0.0` → `1.0.1`)
   - `minor` – for new features (e.g., `1.0.0` → `1.1.0`)
   - `major` – for breaking changes (e.g., `1.0.0` → `2.0.0`)
5. Click **Run workflow** to confirm.

## What the Workflow Does

1. Checks out the repository from `main`.
2. Sets up Node.js 22.
3. Runs `npm version <type> --no-git-tag-version` inside `frontend/magic-performance-app` to update the version without creating a git tag.
4. Opens a pull request targeting `main` with:
   - Branch: `auto/pwa-version-bump`
   - Title: `chore(pwa): bump app version`
   - Labels: `automated`, `frontend`
   - Files changed: `package.json` and `package-lock.json`

## Reviewing and Merging

After the workflow runs, review the auto-generated pull request to confirm the version change is correct before merging. The PR description indicates it was created by the automated workflow.

## Versioning Convention

The project follows [Semantic Versioning](https://semver.org/):

| Increment type | When to use |
|---|---|
| `patch` | Backwards-compatible bug fixes |
| `minor` | New backwards-compatible functionality |
| `major` | Incompatible API changes or significant rewrites |

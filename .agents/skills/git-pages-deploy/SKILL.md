---
name: git-pages-deploy
description: Builds the React production bundle into /docs for GitHub Pages (preserving /docs/adr), commits the build artifacts following /git-commit-skill conventions, and pushes to GitHub. Use when the user asks to deploy to GitHub Pages, rebuild /docs, or update the live Pages site.
---

# GitHub Pages Deploy (`/docs`)

Builds the Vite React app into `/docs` for GitHub Pages, verifies the bundle, commits it using `/git-commit-skill` rules, and pushes to `origin`.

## Prerequisites

- `vite.config.ts` has `base: './'` and `build: { outDir: 'docs', emptyOutDir: false }` (so `docs/adr/` is never wiped).
- `src/main.tsx` uses `createHashHistory()` so deep links and refreshes work on GitHub Pages.

## Workflow

1. **Test and clean stale assets** (never delete `docs/` or `docs/adr/`):
   ```bash
   npm test && rm -rf docs/assets
   ```
2. **Build production bundle into `/docs`**:
   ```bash
   npm run build && touch docs/.nojekyll
   ```
3. **Verify `/docs/index.html`**:
   - Confirm `docs/index.html` references relative `./assets/...` paths (not `/assets/...`).
   - Confirm `docs/adr/` is still intact.
4. **Stage and commit using `/git-commit-skill`**:
   - Check `git status`. If source/config files are also modified, commit them separately from the build output.
   - Stage only the Pages artifacts:
     ```bash
     git add docs/index.html docs/assets/ docs/.nojekyll
     git commit -m "chore(pages): Update /docs production build"
     ```
   - Follow Conventional Commits: header ≤ 72 chars, sentence case description, no trailing period, and **no `Co-Authored-By` trailers**.
5. **Push to `origin`**:
   ```bash
   git push origin main
   ```
6. **Report**: Share the pushed commit SHA, `git log --oneline -n 3`, and the GitHub Pages URL (`https://jrtan1191dev.github.io/carpentry-modelling/`).

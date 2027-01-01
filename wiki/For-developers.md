# For developers

- [AGENTS.md](https://github.com/artogrulx/EXENTION/blob/main/AGENTS.md): commands, map of the code and rules
- [CONTRIBUTING.md](https://github.com/artogrulx/EXENTION/blob/main/CONTRIBUTING.md): how to send a change
- [CHANGELOG.md](https://github.com/artogrulx/EXENTION/blob/main/CHANGELOG.md): what changed in each version

## Workflows

| Workflow | When | What it does |
| --- | --- | --- |
| CI | Every pull request and push to `main` | Lint, unit and browser tests, dependency review |
| CodeQL | The same, and weekly | Security and quality analysis |
| Website | Push to `main` | Updates the `github-pages` branch |
| Wiki | `wiki/` changes | Updates these pages |
| Release | Started by hand | Tests, builds and publishes the version in `manifest.json` |

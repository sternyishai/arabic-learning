// Commit messages must follow Conventional Commits: "<type>(<optional scope>): <message>"
// Types: feat (→ minor release), fix / perf (→ patch release), and chore, docs, style, refactor, test, build, ci, revert (no release).
// "feat!:" or a "BREAKING CHANGE:" footer → major release.
export default { extends: ["@commitlint/config-conventional"] };

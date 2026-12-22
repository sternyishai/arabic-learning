# The backend is Python

The app is getting a backend (login, grading, LLM conversation). We're writing it in Python, not TypeScript, even though the web app is TypeScript and a TS backend could share one Practice core with it. Two reasons: agent SDKs (for the LLM conversation and coaching features) have their best support in Python, and learning to build and ship a production Python app is itself a goal of this project.

## Consequences

- The web app and the backend can't share code, so any Practice rule both sides need (e.g. how a Score moves a Box, for offline and guest practice) exists in two languages. Keep the two in step on purpose; don't let them drift the way `gemini.ts` and `graders.py` did.
- `libs/python/arabic_core` is the seed of the backend, not a Mac-only side project. The parts that only work on a Mac (iMessage/Instinct) stay at the edge as adapters.
- The Mac apps (`apps/local-server`, `apps/telegram-bot`, the `practice.py` CLI) stay supported: anyone with a Mac can clone the repo and run them. Changes to `arabic_core` must keep them working; don't retire them in favour of the backend.

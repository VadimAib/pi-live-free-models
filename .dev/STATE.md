# .dev/STATE.md — open decisions and analysis gaps

Migration: pi-free-catalog brought to Pi-compliant architecture (thin `AGENTS.md`, `.dev/` workspace, `.gitignore`).
No `guard.ts` (active development). No `.pi/skills/` (no foreign skills to port).

## Open decisions

| # | Decision | Status | Fact |
|---|---|---|---|
| 7 | History — completed plans / changelog exist | unverified | `spec-v0.md` has an "Open item" section; no changelog file present |
| Scope | Paths this run may touch | open | Only new files: `AGENTS.md`, `.dev/*`, `.gitignore`. Never touch `README.md`, `spec-v0.md`, `profiles/`, `fixtures/`, `test/`, `adapters/`, `lib/`, `index.ts`, `package.json`, `snapshot-*.json` |

## Analysis gaps (Step 1)

All blocks verified except Decision 7 (above). Non-ASCII lines: present in 6 files, share ≪ 25%.

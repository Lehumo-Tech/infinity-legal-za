# Task 2-d: P0 Frontend Fixes — Comms Gating + Payment Pages + Dropdowns + Sign-out

## Files Modified
1. `src/components/CommunicationsView.tsx` — Settings tab gated by `isManagement`
2. `src/app/api/payfast/success/route.ts` — Polished inline brand HTML (Option C)
3. `src/app/api/payfast/cancel/route.ts` — Polished inline brand HTML (Option C)
4. `src/components/HomePageClient.tsx` — Click-outside/Escape for dropdowns + AlertDialog sign-out

## Conflict Avoidance
- Did NOT touch: `LoginScreen.tsx`, `AppProviders.tsx`, `ThemeToggle.tsx` (all owned by Task 2-c)
- Did NOT touch any API routes other than the two PayFast ones

## Lint Status
- Clean on all 4 modified files (verified with `npx eslint <files>`)
- Only project-wide lint error is in `ThemeToggle.tsx` (Task 2-c's file)

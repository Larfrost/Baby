# Baby — product roadmap

## Product direction
A calm, mobile-first family hub for a child's daily care. The app should make logging effortless, help caregivers coordinate, preserve the family's data, and turn history into understandable context — without presenting itself as a medical diagnostic tool.

## Competitive patterns reviewed
- Huckleberry: sleep timing predictions, age-aware insights, schedule planning, quick/AI-assisted logging, caregiver sync, richer reports.
- Nara Baby: shared caregiver workspace, multiple children, health records, vaccines, milestones, notes and memories, data export.
- Glow Baby: forecasts, trend charts, weekly summaries, personalized reports, PDF/CSV export, family plans.

## Existing Baby capabilities to preserve
- Feeding, nursing timers, bottle, solids, pumping, sleep, diapers.
- Temperature, medication, growth measurements, notes.
- Multiple child profiles, milestones, vaccines, age-based ideas and food introduction.
- Sleep schedule guidance, daily dashboard, statistics, timeline, sounds, doctor report.
- JSON backup/import and light/dark themes.

## Prioritized roadmap

### P0 — trust and reliability
- Rolling local backup and recovery after malformed storage.
- Clear warning when storage cannot be saved; never silently imply data is safe.
- [x] Validate imports before replacing current data; retain the previous valid local snapshot.
- Correct date boundaries and split long timers across calendar days.
- [x] Automated build/type-check on pull requests.
- Verify export/import round-trip and timer lifecycle on mobile.

### P1 — premium-quality daily experience
- One-thumb quick actions and customizable home dashboard.
- Better timeline filters, search, editing and undo.
- Daily care summary with completed routines and last/next activity.
- Custom activities and reusable routines (bath, tummy time, walk, medicine, vitamin, etc.).
- [x] Feeding reminders with configurable quiet hours; per-activity controls remain planned.
- [x] CSV export alongside JSON backup and a shareable doctor report.
- [x] Personal feeding-interval and sleep-trend comparisons; continue expanding chart insights.

### P2 — smart, age-aware assistance
- [x] Sleep windows based on age plus actual logged sleep; show an expected wake-up range and explain uncertainty.
- Feeding interval estimates based on history, never as medical instruction.
- [x] Median feeding interval from logged history; usual bedtime and wake-window patterns remain planned.
- [x] First-food and allergen introduction log with date, amount and structured reaction notes; follow-up reminder remains planned.
- Milestone journal with photos and notes.
- [x] Caregiver hand-off summary for recent feeds, sleep, diapers, health entries and active timers; next-task planning remains planned.
- AI-assisted natural-language logging only after a secure backend and privacy controls exist.

### P3 — family sync and platform
- Separate parent accounts, invitations and roles.
- Shared child data with conflict-safe offline-first sync.
- Supabase authentication and row-level security; never expose service-role keys in the browser.
- Change history and caregiver attribution.
- PWA install, offline support, push notifications where supported, Android/iOS packaging.

## Safety and privacy principles
- No diagnosis, treatment recommendations, or claims that a prediction is guaranteed.
- Growth percentiles and age-based sleep ranges are informational and should be discussed with a pediatrician when there are concerns.
- Store only necessary child data; keep sharing explicit and revocable.
- Local-first until the family sync backend is implemented and security-reviewed.
- No analytics or advertising that expose a child's personal information.

## Delivery rule
Ship in small reviewed changes on a feature branch. Run build and type-check before merging. Do not deploy experimental work to the production branch.

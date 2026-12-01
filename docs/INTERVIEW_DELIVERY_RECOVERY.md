# Interview conversation fixes — 2026-12-01

## User-visible behavior

- Clicking Send immediately appends a local answer bubble marked as saving. A rejected save removes the unconfirmed bubble and keeps the draft. A successful save clears the input, loads authoritative conversation/progress, then asks for the next question. The saved answer is visible while AI generation is pending or fails; it is not submitted again merely because generation failed.
- Progress shows all ten main positions even when the API returns only already-answered questions. Main-answer progress comes from the latest conversation, not an old question-list response. Answered supplementary turns are shown separately from the ten main questions.
- Completing the final question does not request another question. A fully answered conversation has no first/next-question button, including after reload. Submission and evaluation continue to use the existing backend authority.
- Automatic repeated provider retries were removed from the browser. Backend question delivery handles transient outages using the approved question snapshot. Remaining failures retain an explicit user retry action.

## Regression evidence

Six focused room tests cover immediate answer display with delayed saving/model response, failed-save draft preservation, final answer completion, a partially disclosed question list, completed-page reload and generation failure after a confirmed save. The complete frontend suite passed: 163 suites / 910 tests. Typecheck, lint (zero errors, existing warnings) and production build passed.

Synthetic browser verification runs the actual production frontend against intercepted local fixture APIs, with no real candidate login or writes. It checks the pending/saved bubble before a delayed next question, deduplication, completed reload without another question, ten main progress rows, desktop/mobile rendering and page errors. This does not measure real provider latency or certify external provider availability.

## Shared catalog preservation

Shared project libraries and published bundled knowledge are system content, independent of whether accounts have activity. Restoring the catalogs does not require deleting accounts, interviews or recruitment schedules. The backend's matching document records catalog restoration and outage behavior.

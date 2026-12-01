# AI interface and release compatibility

The AI operations panel displays aggregate backend state. A configured credential is not labeled as verified capability. Loading, unavailable, error and refresh states remain explicit. Backend admin permissions remain authoritative.

Mentor FIFO identity, cancellation and polling are enabled only when the server advertises the optional ordering capability. Legacy responses continue to work. A retry keeps the same request identity; a new intent is distinct. Queued, generating, failed, unknown and canceled states remain visible. Drain old backend writers before enabling ordering for a mixed fleet.

The backend preserves automatic recruitment decisions and score bands. This interface does not add a mandatory human approval step. Backend validation, authorization, evidence and deterministic scores remain authoritative.

## Offline build and fonts

Be Vietnam Pro and JetBrains Mono are supplied as local licensed assets with their OFL/provenance records. Production builds do not download them from Google. Static generation is bounded to two workers. The build retains TypeScript checks and does not ignore errors. Local qualification passed 903 tests across 162 files; the full build required a bounded 3,000 MiB container profile.

## Exact release pair

`phase7-fullstack.yml` pins a reviewed 40-character backend commit. An explicitly supplied workflow-dispatch override must also be a valid exact commit. The job verifies both checked-out revisions and records the pair before the business/browser acceptance steps. Do not replace the pin with `main` or `latest`.

Keep the runtime/workflow contract tests, SQL Server 2019 fullstack journeys, production dependency audit and production image check. The deterministic backend evaluation guard tests schemas and synthetic invariants; it does not qualify model semantic quality.

Merge only after every applicable CI check passes on the current PR head. Publishing and qualifying code does not activate backend candidates, change production configuration or authorize a production deployment.

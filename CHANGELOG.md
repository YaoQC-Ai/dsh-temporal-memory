# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.5.2] - 2026-12-21

### Changed

- License switched from MIT to **MITNC-1.0** (MIT + NO CLAUDE, https://github.com/the-shop/mitnc): `LICENSE`
  replaced with the upstream text (copyright YaoQC-Ai), `package.json` `license` set to
  `SEE LICENSE IN LICENSE`, and README badges/sections updated. Versions up to 1.5.1 stay MIT.
- Version 1.5.2; runtime code unchanged.

## [1.5.1] - 2026-12-15

### Changed

- Recorded runtime verification on DSH `0.3.0-rc.2`: the upgraded host loads the plugin unchanged
  (`--dump-config` exits 0, `/memory-ui/api/health` answers 200, no plugin fails to activate).
- The existing `>=0.3.0-rc.1 <0.4.0-0` clause already admits `0.3.0-rc.2` (same `0.3.0` tuple), so
  `engines.dsh` and the `@deepseek-ai/dsh` peer range are unchanged and no source file changed.
- The `0.3.0-rc.1` → `0.3.0-rc.2` host delta (6 packages, 9 files: CUA bundle retirement migration,
  generated slot catalog, comment paths) contains no API break for this plugin.

## [1.5.0] - 2026-12-14

### Changed

- Declared support for DSH `0.3.0-rc.1`: `engines.dsh` and the `@deepseek-ai/dsh` peer range gain an
  explicit `>=0.3.0-rc.1 <0.4.0-0` clause, so the package now installs on `0.3.0-rc.1` and later `0.3.x`
  while still refusing `0.4.x`. The `>=0.2.1-rc.3 <0.3.0-0` and `>=0.2.2-rc.0 <0.3.0-0` branches are
  unchanged, so every host that installed 1.4.9 keeps installing this release.
- The range is written as explicit clauses on purpose: node-semver only admits a prerelease when a
  comparator on the same `major.minor.patch` tuple carries a prerelease tag. A single
  `>=0.2.1-rc.3 <0.4.0-0` would silently reject both `0.2.2-rc.5` and `0.3.0-rc.1` in strict mode.
- Verified against the `0.3.0-rc.1` source tree rather than at runtime: every host touchpoint is
  unchanged or additive only. `ctx.tools.register(tool)` keeps its single-argument form (only
  `register(tool, {when})` was removed), `webServer.register` is unchanged, `sessionQuery` and the
  `agent/pre-step`, `agent/request-error`, `agent/created`, `session/event` events still exist, and the
  client half keeps `window.__ModuleLoader__`, `require('react')` with `createElement`, and the
  `settings.section` slot under React 19. No runtime change was required; runtime verification on
  `0.3.0-rc.1` is still pending.
- The 1.4.9 admission gate degrades safely if `connection.requestRejection` is absent on a future host:
  it falls back to the same-origin check instead of blocking the console.

## [1.4.9] - 2026-12-12

### Fixed

- `/memory-ui` — the route registered into the host web server carried no admission check, so a page
  open in the user's browser could call the memory console directly. The route now asks the host's
  Connection service (`ctx.connection.requestRejection`) whether the request passes the host's own
  Host/Origin and browser-credential checks, and answers `403` with the host's status otherwise.
  Hosts without that service (headless, older builds) fall back to a same-origin check: cross-site
  `Sec-Fetch-Site`, foreign `Origin`, and requests without `Host` are refused; non-browser clients
  and LAN clients that address the host directly keep working.

## [1.4.8] - 2026-12-11

### Fixed

- The peer range `^0.2.1-rc.3` silently excluded later prerelease builds of the host. node-semver
  only admits a prerelease version when some comparator shares its exact `major.minor.patch` tuple
  and itself carries a prerelease tag, so `0.2.2-rc.5` matched nothing and installing it could fail
  with `ERESOLVE`. `engines.dsh` and `peerDependencies` now both declare an explicit second branch:
  `>=0.2.1-rc.3 <0.3.0-0 || >=0.2.2-rc.0 <0.3.0-0`.

### Added

- `assets/icon-180.png`: a raster storefront icon rendered from `icon.svg`, for plugin-market
  listings that refuse vector images.

## [1.4.7] - 2026-11-30

### Fixed

- `memory_search` with `scope='l0'` (or `exact=true`) could only reach the **oldest** 50 sessions.
  Both session sources (L1 records and the session catalog) are built by appending, so slicing the
  head of the list kept the oldest entries and returned `no_match` for every newer session once the
  history passed the cap — reporting "not found" for text that was never read. Sessions are now
  taken from the tail, and results carry `sessions: {scanned, available, truncated}` plus a note in
  `coverage`/`message` whenever the cap is hit, so a truncated miss can no longer be mistaken for
  an absent one.

## [1.4.6] - 2026-11-30

### Changed

- Verified against DSH `0.2.2-rc.5`. All twelve host touchpoints are unchanged or additive only:
  `PreStepDecision` keeps `reject | enter`, the `agent/request-error` and `agent/created` signatures
  are unchanged, `session/event` gains only `team/mode`, `Session.append` keeps its single-event
  overload alongside the new batch form, `readSession` is untouched (only `inspectSession` was
  added), and the plugin's other touchpoints are byte-identical where it matters. No runtime change
  was required.

### Fixed

- Recall and profile messages escape a literal `</system-reminder>` inside the memory body the same
  way DSH `0.2.2-rc.5` escapes its own runtime-context wrapper, so lifted conversation text cannot
  close the host's tag.

## [1.4.5] - 2026-11-05

### Changed

- Verified against the DSH `0.2.2-rc.1` source tree: every host touchpoint this plugin relies on is
  unchanged (step injection payload, session events, `sessionQuery`, tool registration and its
  `output` contract, `webServer` prefix routes, the `settings.section` slot, `__ModuleLoader__`, and
  the bundled cordis runtime are byte-identical where it matters), so no runtime code change was
  required. The declared range `>=0.2.1-rc.3 <0.3.0-0` already covered `0.2.2-rc.1`.
- README and compatibility notes updated for the `0.2.2-rc.1` source-level verification.

## [1.4.4] - 2026-11-03

### Fixed

- `appendNote` flattens the note to a single line. A long correction whose text contains newlines used to
  spill the dated note into multiple lines whose unprefixed continuation landed outside the
  `auto:candidate:end` marker, truncated mid-sentence, and survived later compiles. The fix covers
  correction, deletion, and invalidation notes alike.

## [1.4.3] - 2026-11-03

### Fixed

- Concept compilation counts each record once per concept, deduplicates source IDs, and merges case-only
  topic variants into one page with all evidence and aliases preserved.
- Short ASCII tokenizer fragments no longer create pages unless they are explicit entities. Newly created
  namespaced pages retain their namespace and appear in the correct index.
- Evidence is single-line and bounded, with source pointers for long or already-present text. Repeated
  compiles are idempotent, index rows have stable ordering, and topic truncation is deterministic.
- Human review can now close: an unchanged candidate keeps a manually confirmed page `active`, while new
  evidence reopens `needs-review`. Explicit `needs-update` remains sticky, and a closed supersession chain
  no longer leaves an automatic page permanently `needs-update`.
- `compile.maxTopics=0` disables automatic compilation. The compiler reports the number of eligible topics
  omitted by the limit as `truncated`.

## [1.4.2] - 2026-10-27

### Fixed

- The concept compiler now writes the index entry for a newly created page into that page's namespace
  instead of the default namespace. This fix was listed under 1.4.1 but was missing from the published
  1.4.1 package; it is included here with a regression test.
- A newline is no longer treated as a sentence boundary. A multi-line message is one record, not
  several records sharing the same quote. A newline is used only as a fallback for an overlong run
  without punctuation; if that still does not fit, the run is hard-chunked instead of being dropped.
  Stored text collapses newlines to spaces.
- A quoted string containing sentence punctuation is no longer treated as a topic or entity. One
  quoted clause could otherwise pollute every later search.
- `DEFAULTS.ui.port` is now `18790` instead of `8790`. The field is kept for compatibility; the host
  opens no listener, and an explicit port in an existing `config.json` is unchanged.

### Added

- Repository metadata, plugin icon, and packaging for the first public release.
- Chinese install guide (`docs/install-guide.zh.md`).

## [1.4.1] - 2026-10-26

### Fixed

- Event-day attribution no longer falls back to the whole message when a sentence contains no time
  phrase. Previously, a neighbouring sentence's "yesterday" could move an unrelated statement to the
  previous day.
- A time word used as the object of a request ("backfill yesterday's journal") is no longer treated as
  the event day; the record is filed at write time.

## [1.4.0] - 2026-10-26

### Changed

- **Breaking:** L2 journals are now authored by the Agent and read-only to the plugin. The plugin no
  longer generates, backfills, overwrites, indexes, or writes sidecars for journals. `memory_journal`
  reads a day or lists written days; no file means `no_data`. Corrections no longer rewrite journals;
  deletion scrubs matching lines only.
- Journal metadata is derived from the file itself: date from the filename, authored time from mtime.
  A journal is trusted only when it is at least as new as the day's latest L1 record.
- Removed the four `journal.*` settings. A legacy `journal` block in `config.json` is ignored without an
  unknown-key warning. The settings page now exposes 16 fields.
- `memory_day` reports the journal path and authored time instead of generating a day view.

### Added

- `journal-prompt.md`, the guided prompt for a daily journal task.

## [1.3.1] - 2026-10-26

### Fixed

- Tool output no longer includes `undefined` fields, which caused the host to reject the entire tool
  result during lossless JSON validation.

### Added

- L3 concept search with weighted title, alias, core, and full-text matching. `memory_search` accepts
  `scope=l3` and `scope=all`, and falls back to L3 when L1 has no match.
- `memory_get` can resolve a concept page by title or slug.

### Changed

- The injection topic trigger uses token coverage instead of requiring the full title to appear.

## [1.3.0] - 2026-10-26

### Added

- L4 user/Agent profile: monthly rule-based revision from the previous month's evidence, month
  versions, diffs, evidence files, one injection per session, and a permanent stop when the profile is
  edited by hand.
- A Memory section in DSH Settings with per-field help and effective-source labels.

### Fixed

- The host `/memory-ui` route is registered through optional injection, so it no longer disappears when
  `webServer` becomes available after plugin apply.

### Changed

- Default L1 retention is 365 days.

## [1.2.0] - 2026-10-26

### Added

- Settings page (`settings.section`) and three-source configuration: defaults, `config.json`, profile
  patch.
- Standalone configuration console with `--root`, port fallback, Host/Origin checks, and a read-only
  memory browser.
- Lightweight `memory_health` by default, with `deep=true` for a full scan and per-stage timings.
- `import-legacy --concepts` for importing old wiki-style concept pages as L3.

### Changed

- Tools moved into the host half of the plugin and share one resolved configuration, removing the
  double-root failure mode.

## [1.1.1] - 2026-10-26

### Fixed

- Namespace isolation now covers L2, L3, tools, and injection.
- Corrections and deletions propagate into L3 body content and keep the `needs-update` marker.
- Deletion matches exact sentence hashes instead of overwriting whole records.
- Retention prunes only when a fresh, complete journal covers the day; backfilled records age from
  `recorded_at`.
- Journal reads work for stale, legacy, and post-cleanup days; pure Q&A sessions still count for journal
  coverage; `scope=l0` can still enumerate sessions after cleanup.
- Privacy marking no longer spreads to unrelated sentences in the same turn.
- Tool results use one status contract; conflicting records are returned together.

## [1.1.0] - 2026-10-26

### Changed

- Adopted the five-layer model: L2 is a day-level journal built from L0 content and L1 semantics, L1 is
  a working memory with retention, L3 merges incrementally and protects human edits, and L4 is reserved
  for the profile and growth switch.
- Redaction narrowed to credentials, with an optional privacy switch for ordinary personal information.

### Added

- `memory_journal`; nine tools in total.
- Fuzzy-time routing through journals, with an explicit fallback to L1.

## [1.0.0] - 2026-10-26

### Added

- First release: dual-time L1 records, day/topic/keyword retrieval, selective injection and cold start,
  correction and deletion propagation, configuration validation, and a local configuration console.

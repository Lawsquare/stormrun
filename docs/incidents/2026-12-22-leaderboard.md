# Stormrun leaderboard incident report

**22 December 2026 - Production - v1.43**

The cleanup removed 25 test entries from the all-time leaderboard. Seven entries remained, and the highest displayed distance returned to 37,784 m. The temporary cleanup code has been removed. Preventing repeat submissions remains open.

## Impact and verification

The public all-time leaderboard reported 32 entries. All 15 visible positions used the name `probe`, including 13 scores of exactly 500,000 m. This displaced every other player from the visible top 15.

| Production check | Before cleanup | After cleanup |
| --- | ---: | ---: |
| All-time entries | 32 | 7 |
| Visible entries named `probe` | 15 of 15 | 0 of 7 |
| Highest displayed distance | 500,000 m | 37,784 m |
| Weekly entries | 0 | 0 |

The final checks covered both leaderboard scopes after removal of the temporary code. The count of 25 comes from the change in the all-time total. The cleanup did not change global deaths, cumulative distance, or advertising data. Those datasets were outside the scope of the audit.

## How the cleanup worked

The selection was limited to entries named `probe` with the network region code `SG` and an update time at or before 12:23:55 UTC on 22 December. Each entry also had to meet at least one of two conditions. Its distance was at least 300,000 m, or its hourly source hash matched a high-scoring `probe` submission within the cutoff. Shared network metadata does not establish who submitted a score.

The first deployment copied matching scores and their region records into the production D1 archive `score_archive_20261222` and removed the corresponding live rows in one database batch. A local SQLite test checked that unrelated rows survived and that running the cleanup twice did not duplicate archived records.

The second deployment removed the temporary task. The application source returned to its pre-cleanup state. The database changes persist independently of Git. No player records were exported to this repository.

## Recovery and follow-up

If a player disputes a removal, review the archived row against the current leaderboard before restoring it. Preserve any newer legitimate score and restore the corresponding region if needed. A Git rollback alone cannot restore the data. Production restoration has not been tested.

The incident shows that test scores reached the public leaderboard. The exact submission method was not independently verified. Recommended follow-up work includes server-side run validation, alerts for clusters of unusual scores, and a separate destination for authorized test runs.

## Deployment history

- [c875e5c - Archive and remove the test batch](https://github.com/Lawsquare/stormrun/commit/c875e5c101fd72aff91492f62b38956bc1543492)
- [b0d43a7 - Remove the one-time cleanup task](https://github.com/Lawsquare/stormrun/commit/b0d43a7c3085d97436c3dba0dc66d9dbde2f6769)

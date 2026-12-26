# Meeting Hub

Meeting Hub is a local workspace for recurring daily/weekly reviews. Its notes and meeting records are stored in the current browser profile under `ja-meetings-v1:<site>:<accountId>`; offline mode uses a separate local key. Web and extension profiles do not synchronize meeting notes with each other or with Jira.

## Included workflows

- **Review brief:** chooses a day or week, summarizes the currently loaded issue set, current Done issues updated during the period, synced worklog actuals (local unsynced drafts are excluded), and heuristically detected blockers (blocked-like status/label, overdue, stale for at least seven days, or unassigned). For connected users, Jira worklogs are loaded on request for the selected interval. The brief is not a complete team-wide Jira query and inherits the scope of the issue list already loaded in Work.
- **Agenda:** stores topics, optional issue links, owners and estimated discussion minutes separately for each daily or weekly review. Issues in the blocker/completed lists can be added as agenda topics.
- **Standup and minutes:** keeps per-person yesterday/today/blocker notes for a date and meeting decisions/notes separately for each selected daily/weekly meeting. Notes remain local. Export creates a Markdown file in the currently selected language.
- **Action item tracker:** stores owner, due date, related issue, planned date and optional estimated hours. Items can be completed, filtered and removed locally.
- **Capacity handoff:** after a preview and explicit confirmation, eligible open action items can be added as local Capacity allocations. Eligibility requires a valid issue key, date within the selected Capacity week, positive planned minutes and an owner matching a roster member uniquely (or by exact account ID). The allocations are marked dirty for the existing Capacity sync flow; this action does not call Jira, create worklogs or update ticket fields.
- **Meeting load:** estimated meeting hours per member/week are compared with that week's capacity and existing planned allocations. This estimate does not change Capacity member schedules or allocations.
- **Plan snapshots:** stores up to 100 local snapshots for the selected week and compares per-member planned-minute totals and allocation counts against a snapshot. Snapshots are local and do not replace the Capacity backup or Jira issue properties.

## Data semantics and limitations

- Worklog time is actual time; allocations and meeting hours are estimates. The UI and exported minutes label the distinction.
- Completed issues are inferred from the currently loaded status being Done and an update timestamp in the selected period; this is not a Jira status-transition history query.
- Blocker detection is heuristic and may include false positives. It is intended as a review prompt, not a workflow status update.
- Standup notes, decisions, agenda, actions, snapshots and meeting-hour estimates are not shared with teammates automatically. Export the minutes to share them.
- The issue list comes from the app's existing current query/search results. To broaden issue scope, use the Work search/JQL controls before opening Meeting Hub.
- Applying actions changes only local Capacity state after confirmation. The user must review/sync those allocations separately in Capacity Planner.

## Verification status

- Source implementation and VI/EN locale files added on 2026-12-19.
- TypeScript check was attempted with `node_modules/.bin/tsc.cmd --noEmit` but could not start because this worktree has no `node_modules`; no tests were run. Web/extension builds and Jira-real validation have not been run. The repository owner builds/reloads the extension.

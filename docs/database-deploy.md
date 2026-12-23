# Deploying database changes

The **Supabase migrations** workflow validates pull requests without production
credentials. Merging a new file under `supabase/changes/` into `main` triggers
deployment. This setup ships with no pending SQL. Existing files under
`supabase/migrations/` are historical references. The original database predates
them and some scripts were applied manually. Do not replay them with
`supabase db push` or enable a second deployment integration.

## One-time setup for the project owner

1. Verify a recent, restorable Supabase backup (including schema and data) and
   review the project against the [historical migrations](../supabase/migrations/README.md).
   A fingerprint records the current state. It cannot prove that previous manual
   SQL ran correctly. Check for custom DDL event triggers with external side effects.
2. Review and merge the automation PR. Protect `main` in GitHub Settings →
   Rules → Rulesets. Require a PR, trusted review of migrations, deployment
   scripts and workflows, and the **Database safety checks** status. Block
   force pushes and direct changes. Anyone who can change a workflow on main
   can potentially use the database password.
3. In GitHub Settings → Environments create **supabase-production**. Under
   deployment branches and tags select **Selected branches and tags**, allow
   only the **branch** `main` and no tags. For automatic deployment after merge,
   leave environment approvals off. Add a required reviewer here if you prefer
   a second approval before the job connects.
4. Open the intended Supabase project → Connect → **Session pooler** (port
   5432). The username is `postgres.<project-ref>`. In the GitHub environment
   above set these values. Keep credentials out of PRs, logs and chat.

   | GitHub field | Name | Value |
   | --- | --- | --- |
   | Environment secret | `SUPABASE_DB_PASSWORD` | Raw project database password for postgres, without URL encoding |
   | Environment variable | `SUPABASE_PROJECT_REF` | Project reference after the dot in the username |
   | Environment variable | `SUPABASE_POOLER_HOST` | Host only, e.g. `aws-0-ap-south-1.pooler.supabase.com` |

   No Supabase access token or application API keys are needed. The runner must
   be able to reach the pooler over verified TLS. If the database has network
   restrictions, use a trusted runner with approved egress for the production
   job. Keep the PR tests on GitHub-hosted runners. Never open the database
   to all IPs to fix connectivity.
5. In GitHub Actions → **Supabase migrations** → Run workflow, select `main`
   and **inspect**. This runs a read-only query. Confirm the project, zero pending
   files at setup and the expected current state. Copy the 64-character
   **Current public schema fingerprint** into the same GitHub environment as
   variable `SUPABASE_BASELINE`. The hash and counts are visible in public
   workflow logs. Re-run **inspect** and confirm the baseline matches.
   No SQL needs to be pasted into Supabase.

## Writing a change

Append one file per statement named `YYYYMMDDHHMMSS_description.sql` under
`supabase/changes/`. Use unique increasing UTC timestamps, unquoted lowercase
ASCII names beginning with a letter, line comments (`--`) and a final semicolon.
For example, each of these statements would be a separate file.

```sql
create table public.observations (id uuid primary key, description text not null);
```

```sql
alter table public.observations add column source_url text;
```

Supported types are text, boolean, integer, bigint, uuid, jsonb, date,
timestamptz and numeric. New tables have RLS enabled with access revoked from
PUBLIC, anon and authenticated. New columns must be nullable with no default.
Review existing grants, policies, REST responses and application consumers
before adding a column, especially for sensitive data.

Everything else, including function edits, data changes, policy changes, drops,
renames and indexes, needs separate review and testing on a restored copy.
Do not change the guard in a migration PR to bypass a rejection. Coordinate
app releases so code still runs if the migration is delayed or blocked.

## Checks and recovery

### When inspect cannot connect

The runner verifies the pooler's certificate chain and hostname with
`sslmode=verify-full` and [Supabase's production database roots](../scripts/database/supabase-production-ca.crt).
The operating system's web trust store may lack these roots. The bundle is
local to this database connection. It contains public certificates only.
See [Supabase's SSL guide](https://supabase.com/docs/guides/platform/ssl-enforcement).

The two PEM certificates come from the official Supabase CLI at commit
[`a1ee20f`](https://github.com/supabase/cli/blob/a1ee20f250a0794553ee520e1ca3459dd56e6584/apps/cli/src/command-internal/supabase-tls.ts).

| Production certificate | Expiration (UTC) |
| --- | --- |
| [prod-ca-2021](https://github.com/supabase/cli/blob/a1ee20f250a0794553ee520e1ca3459dd56e6584/apps/cli/src/command-internal/supabase-ca-templates/prod-ca-2021.ts) | 26 April 2031 |
| [prod-ca-2025](https://github.com/supabase/cli/blob/a1ee20f250a0794553ee520e1ca3459dd56e6584/apps/cli/src/command-internal/supabase-ca-templates/prod-ca-2025.ts) | 1 September 2035 |

Both have the same subject name. For a CA rotation, check the new fingerprint
against the official production certificate from Supabase, update the bundle
and the DER fingerprints in `scripts/database/test_deploy.py` together, and
review the change before use. Keep staging roots out of this bundle. Never
disable verification or trust a certificate copied from a failed connection.

Connection errors use fixed messages to keep server details and credentials
out of public logs. Check the reported category before retrying.

| Message | What to verify |
| --- | --- |
| Pooler account unknown | Copy the host and project reference from the same Supabase **Connect → Session pooler** entry. Use only the hostname, without a scheme or port. |
| Authentication failed | Check the raw database password in the `supabase-production` environment secret. |
| DNS, network or timeout | Check the hostname, project availability and the runner's permitted access to port 5432. |
| TLS hostname mismatch | Copy the exact Session pooler hostname from the project's Connect panel. |
| CA bundle or certificate validation | Check the project CA under Database settings → SSL Configuration against the production roots above. |
| TLS certificate date error | Check the runner's UTC clock and the certificate validity period. |
| Other connection failure | Check private Supabase pooler and Postgres logs at the job's UTC timestamp. |

An inspection that fails to connect has not checked the baseline. Leave an
existing baseline intact. After a runner fix, start a **new** workflow on the
latest `main` with **inspect**. Re-running an older job uses its original code.
Merging a script-only fix does not retry pending database changes. Confirm
the inspection passed, review the pending count, then run **deploy** manually
on `main`. Inspect again to confirm zero pending files.

### Migration safeguards

- PRs verify append-only history, compile a restricted grammar into fresh DDL
  and test on disposable PostgreSQL 17. Stand-ins for pre-Git tables are empty.
  This job cannot verify the actual Supabase schema or application behavior.
- After merge, the runner verifies the recorded filenames and SHA-256 checksums
  and compares public catalog metadata with the baseline or latest recorded
  fingerprint. It checks public relations, columns, constraints, views, indexes,
  enum labels, routines, triggers and policies. No application rows are read.
  Table inheritance, user triggers and detected function dependencies block
  column additions. Conservative text matches can also block safe changes.
- The job runs the entire pending batch inside a **rolled-back transaction on
  the target database**, checks that existing metadata remains intact, then
  repeats the checks and commits only if the result matches the rehearsal.
  This takes brief locks twice (2s lock timeout, 15s statement timeout).
  PostgreSQL advisory locking serializes cooperating jobs. Avoid concurrent
  manual DDL. Dynamic SQL, other schemas, external trigger effects and all
  client assumptions cannot be verified automatically.
- History lives in `antariksham_deploy.history` in the same transaction.
  After a timeout or lost connection, run **inspect** first. Fix transient
  connectivity or lock issues and run **deploy** on the latest main to retry.
  Applied files are skipped. Inspect includes all pending files in its count.
- On drift or a rejected dependency, stop. Compare a trusted schema backup
  to the actual definitions, review Supabase logs privately, and resolve the
  cause before retrying. After the first deployment, updating the baseline
  variable cannot override history. Never delete history or mark files applied
  to clear a check. A permanently invalid merged file or an intentional
  out-of-band change needs a reviewed recovery plan. A Git revert does not
  undo committed SQL. Use a reviewed forward fix or restore a verified backup.

## Local verification

Use a **disposable** PostgreSQL 17 cluster on loopback. Tests create roles
and temporary databases. Set `TEST_PORT` to its mapped port and `PGPASSWORD`
if the cluster requires it. On Linux x86-64 with Python 3.12 in a virtualenv run

```sh
python -m pip install --require-hashes --only-binary=:all: -r scripts/database/requirements.txt
python scripts/database/deploy.py check
python scripts/database/test_deploy.py -v
```

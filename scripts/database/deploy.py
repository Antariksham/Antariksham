"""Guarded, append-only SQL deployment. Run from the repository root."""
import hashlib
import json
import os
import re
import sys
from pathlib import Path

import psycopg

CATALOG = Path(__file__).with_name("catalog.sql").read_text()
DIRECTORY = Path("supabase/changes")
# Supabase's database CAs are separate from the public web trust store.
# The production roots and their provenance are documented in docs/database-deploy.md.
CA_BUNDLE = Path(__file__).resolve().with_name("supabase-production-ca.crt")
NAME = r"[a-z][a-z0-9_]{0,62}"
TYPE = r"(?:text|boolean|integer|bigint|uuid|jsonb|date|timestamptz|numeric)"
FILE = r"([0-9]{14})_[a-z][a-z0-9_]*\.sql"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def compile_change(source):
    # Treat SQL as input to a tiny grammar. Only execute reconstructed statements,
    # never raw file contents, even if a comment or separator fools the parser.
    code = re.sub(r"--[^\n]*", "", source).strip()
    require(code.isascii(), "Use ASCII identifiers")
    code = " ".join(code.lower().split())
    add = re.fullmatch(fr"alter table public\.({NAME}) add column ({NAME}) ({TYPE});", code)
    if add:
        table, column, kind = add.groups()
        return table, column, [f'ALTER TABLE ONLY public."{table}" ADD COLUMN "{column}" {kind}']

    create = re.fullmatch(fr"create table public\.({NAME}) ?\(([^()]+)\);", code)
    if create:
        table, fields = create.groups()
        columns = []
        for field in fields.split(","):
            match = re.fullmatch(fr"({NAME}) ({TYPE})( primary key| not null)?", field.strip())
            require(match, "Unsupported column in CREATE TABLE")
            name, kind, constraint = match.groups()
            columns.append(f'"{name}" {kind}{constraint or ""}')
        target = f'public."{table}"'
        return table, None, [
            f'CREATE TABLE {target} ({", ".join(columns)})',
            f'ALTER TABLE {target} ENABLE ROW LEVEL SECURITY',
            f'REVOKE ALL ON {target} FROM PUBLIC, anon, authenticated',
        ]
    raise ValueError("Unsupported SQL. See docs/database-deploy.md")


def changes(directory=DIRECTORY):
    result = []
    stamps = set()
    for path in sorted(directory.iterdir()):
        if path.name == "README.md":
            continue
        match = re.fullmatch(FILE, path.name)
        require(match and path.is_file() and not path.is_symlink(), "Unexpected migration path")
        stamp = match[1]
        require(stamp not in stamps and stamp > "20260731120000", "Duplicate or old timestamp")
        stamps.add(stamp)
        raw = path.read_bytes()
        try:
            plan = compile_change(raw.decode())
        except ValueError as error:
            raise ValueError(f"{path.name}: {error}") from error
        result.append((path.name, hashlib.sha256(raw).hexdigest(), plan))
    return result


def fingerprint(ref, rows):
    data = json.dumps([ref, sorted(rows)], separators=(",", ":"))
    return hashlib.sha256(data.encode()).hexdigest()


def guard_column(db, table, column):
    # A routine can retain its definition yet break when a row changes shape.
    # Reject dependencies and textual references, including untracked PL/pgSQL.
    relation = f'public."{table}"'
    db.execute(f'LOCK TABLE ONLY {relation} IN ACCESS EXCLUSIVE MODE')
    safe, = db.execute("""
        select r.relkind = 'r' and not r.relispartition
          and not exists (select from pg_inherits where inhparent = r.oid or inhrelid = r.oid)
          and not exists (select from pg_trigger where tgrelid = r.oid and not tgisinternal)
          and not exists (
            select from pg_proc p
            where p.prorettype = r.reltype or r.reltype = any(p.proargtypes)
               or (p.pronamespace = 'public'::regnamespace and
                   (p.prosrc ~* %s or p.prosrc ~* %s))
               or exists (select from pg_depend d where d.classid = 'pg_proc'::regclass
                          and d.objid = p.oid and d.refclassid = 'pg_class'::regclass
                          and d.refobjid = r.oid)
          )
        from pg_class r where r.oid = %s::regclass
    """, (rf"\m{table}\M", rf"\m{column}\M", relation)).fetchone()
    require(safe, "Table has routine/trigger dependencies or unsupported structure. Review separately.")


def run(db, ref, files, baseline, inspect=False, rehearsal=False, rehearsed=None):
    with db.transaction(force_rollback=rehearsal):
        if inspect:
            db.execute("SET TRANSACTION READ ONLY")
        db.execute("SET LOCAL search_path = pg_catalog")
        db.execute("SET LOCAL lock_timeout = '2s'")
        db.execute("SET LOCAL statement_timeout = '15s'")
        db.execute("SET LOCAL idle_in_transaction_session_timeout = '30s'")
        if not inspect:
            require(db.execute("SELECT pg_try_advisory_xact_lock(870231995)").fetchone()[0],
                    "Another migration is running")
        before = set(db.execute(CATALOG))
        require(any(row[0] == "relation" and row[1] == "articles" for row in before),
                "Expected Antariksham schema missing")
        current = fingerprint(ref, before)
        exists = db.execute("SELECT to_regnamespace('antariksham_deploy') is not null").fetchone()[0]
        history = []
        if exists:
            history = db.execute("""
                SELECT filename, checksum, fingerprint FROM antariksham_deploy.history
                ORDER BY filename COLLATE "C"
            """).fetchall()
            require(history, "Empty history. Investigate before continuing.")
        require([(n, h) for n, h, _ in history] == [(n, h) for n, h, _ in files[:len(history)]],
                "Applied migration edited, deleted or reordered")
        if inspect:
            print(f"Current public schema fingerprint: {current}")
            print(f"Recorded migrations: {len(history)}. Pending: {len(files) - len(history)}.")
            if not history and not baseline:
                print("First inspection only. Verify this schema before setting SUPABASE_BASELINE.")
                return current
        expected = history[-1][2] if history else baseline
        require(current == expected, "Missing baseline or schema drift. Stop and investigate.")
        if inspect:
            print("Inspection passed. The schema matches " +
                  ("the recorded deployment history." if history else "SUPABASE_BASELINE."))
        pending = files[len(history):]
        if inspect or not pending:
            return current
        require(not db.execute("""
            SELECT 1 FROM pg_event_trigger e JOIN pg_proc p ON p.oid = e.evtfoid
            WHERE e.evtenabled <> 'D' AND p.pronamespace = 'public'::regnamespace
        """).fetchone(), "Review public DDL event triggers before migrating")
        if not exists:
            db.execute("CREATE SCHEMA antariksham_deploy")
            db.execute("REVOKE ALL ON SCHEMA antariksham_deploy FROM PUBLIC, anon, authenticated")
            db.execute("""CREATE TABLE antariksham_deploy.history (
                filename text primary key, checksum text not null, fingerprint text not null,
                applied_at timestamptz not null default now()
            )""")
        for filename, digest, (table, column, statements) in pending:
            if column:
                guard_column(db, table, column)
            for statement in statements:
                db.execute(statement)
            after = set(db.execute(CATALOG))
            require(before < after, "Expected strictly additive changes to public objects")
            current = fingerprint(ref, after)
            db.execute("INSERT INTO antariksham_deploy.history VALUES (%s, %s, %s, now())",
                       (filename, digest, current))
            before = after
        if rehearsed is not None:
            require(current == rehearsed, "Schema result differed from rehearsal")
        return current


def connection_hint(error):
    # Only fixed messages may reach public logs. libpq errors can contain
    # usernames, addresses and server-provided text.
    message = str(error).lower()
    if "tenant or user not found" in message:
        return "Pooler account unknown. Check the project reference and Session pooler host together."
    if error.sqlstate == "28P01" or "password authentication failed" in message:
        return "Authentication failed. Check the raw database password in SUPABASE_DB_PASSWORD."
    if "does not match host name" in message or "hostname mismatch" in message:
        return "TLS hostname mismatch. Compare SUPABASE_POOLER_HOST with Connect → Session pooler."
    if "certificate has expired" in message or "certificate is not yet valid" in message:
        return "TLS certificate date error. Check the runner clock and Supabase certificate validity."
    if "certificate" in message or "root cert" in message:
        return "TLS certificate validation failed. Check the Supabase production CA bundle and pooler chain."
    if "ssl error" in message or "tls handshake" in message:
        return "TLS handshake failed. Check the pooler and the runner's TLS configuration."
    if "could not translate host" in message or "resolve host" in message or "name resolution" in message:
        return "DNS lookup failed. Check SUPABASE_POOLER_HOST and runner DNS."
    if "timeout" in message or "timed out" in message:
        return "Connection timed out. Check pooler availability and runner access to port 5432."
    if "connection refused" in message or "network is unreachable" in message:
        return "Network connection failed. Check pooler availability and runner access to port 5432."
    return "Connection failed. Check Supabase pooler and Postgres logs at the time of this run."


def connect_pooler(host, ref, password):
    require(password, "Missing SUPABASE_DB_PASSWORD in supabase-production")
    require(CA_BUNDLE.is_file(), "Supabase CA bundle missing. Check scripts/database/supabase-production-ca.crt.")
    try:
        return psycopg.connect(host=host, port=5432, user=f"postgres.{ref}", dbname="postgres",
                               password=password, connect_timeout=10,
                               sslmode="verify-full", sslrootcert=str(CA_BUNDLE),
                               autocommit=True, prepare_threshold=None)
    except psycopg.Error as error:
        raise ValueError(connection_hint(error)) from None


def main(mode):
    files = changes()
    if mode == "check":
        print(f"Validated {len(files)} migration files")
        return
    require(mode in ("inspect", "deploy"), "Unknown operation")
    host = os.environ["SUPABASE_POOLER_HOST"]
    ref = os.environ["SUPABASE_PROJECT_REF"]
    require(re.fullmatch(r"[a-z0-9-]+\.pooler\.supabase\.com", host), "Invalid session pooler host")
    require(re.fullmatch(r"[a-z0-9]{20}", ref), "Invalid project ref")
    baseline = os.getenv("SUPABASE_BASELINE", "")
    with connect_pooler(host, ref, os.environ["SUPABASE_DB_PASSWORD"]) as db:
        if mode == "inspect":
            run(db, ref, files, baseline, inspect=True)
        else:
            result = run(db, ref, files, baseline, rehearsal=True)
            print("Rehearsal rolled back. Rechecking schema before commit.")
            run(db, ref, files, baseline, rehearsed=result)
            print("Database is up to date.")


if __name__ == "__main__":
    try:
        main(sys.argv[1])
    except psycopg.Error as error:
        # Public Actions logs must not expose credentials, SQL or server details.
        sys.exit(f"Database operation failed (SQLSTATE {error.sqlstate or 'connection error'}). "
                 "Check Supabase logs and inspect history before retrying.")
    except (KeyError, ValueError) as error:
        sys.exit(str(error))

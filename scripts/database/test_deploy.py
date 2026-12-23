"""Integration tests against a throwaway local PostgreSQL instance only."""
import hashlib
import os
import re
import ssl
import tempfile
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

import psycopg

from deploy import CA_BUNDLE, changes, compile_change, connect_pooler, run


class PoolerConnection(unittest.TestCase):
    def test_bundle_contains_only_supabase_production_roots(self):
        # Both roots have the same subject. Check the exact file passed to libpq
        # independently of any extra roots preloaded by the Python environment.
        bundle = CA_BUNDLE.read_text(encoding="ascii").strip()
        certs = re.findall(r"-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----", bundle, re.S)
        self.assertEqual(len(certs), 2)
        self.assertEqual("\n".join(certs), bundle)
        ssl.create_default_context(cafile=str(CA_BUNDLE))
        fingerprints = {hashlib.sha256(ssl.PEM_cert_to_DER_cert(cert)).hexdigest() for cert in certs}
        self.assertEqual(fingerprints, {
            "807025ad50d4ed219d2c9c7d299c004f824eb00cf7f65afef607d07b72e6cafa",  # prod-ca-2021
            "5f9b77951a7aa1303f9b58eea9bfa89e358cfdc15f9786ff10d4930a722c9ae2",  # prod-ca-2025
        })

    @patch("deploy.psycopg.connect")
    def test_verified_tls_with_supabase_bundle(self, connect):
        connect_pooler("pooler.example", "sample", "raw%+password")
        options = connect.call_args.kwargs
        self.assertEqual(options["sslmode"], "verify-full")
        self.assertEqual(options["sslrootcert"], str(CA_BUNDLE))
        self.assertEqual(options["user"], "postgres.sample")
        self.assertEqual(options["port"], 5432)
        self.assertEqual(options["password"], "raw%+password")

    @patch("deploy.psycopg.connect")
    def test_missing_password_or_trust_store_fails_closed(self, connect):
        with self.assertRaisesRegex(ValueError, "Missing SUPABASE_DB_PASSWORD"):
            connect_pooler("pooler.example", "sample", "")
        with patch("deploy.CA_BUNDLE", Path("/nonexistent/ca.pem")):
            with self.assertRaisesRegex(ValueError, "CA bundle missing"):
                connect_pooler("pooler.example", "sample", "dummy")
        connect.assert_not_called()

    @patch("deploy.psycopg.connect")
    def test_only_fixed_connection_hints_reach_logs(self, connect):
        for detail, hint in [
            ("SSL error: certificate verify failed", "TLS certificate"),
            ("server certificate does not match host name", "TLS hostname mismatch"),
            ("certificate has expired", "TLS certificate date error"),
            ("SSL error: unexpected eof", "TLS handshake"),
            ("password authentication failed", "Authentication failed"),
            ("FATAL: Tenant or user not found", "Pooler account unknown"),
            ("failed to resolve host", "DNS lookup failed"),
            ("connection timeout expired", "Connection timed out"),
            ("connection refused", "Network connection failed"),
            ("unexpected failure", "Connection failed"),
        ]:
            with self.subTest(reason=hint):
                connect.side_effect = psycopg.OperationalError(detail + " PRIVATE-DATA")
                with self.assertRaisesRegex(ValueError, hint) as caught:
                    connect_pooler("pooler.example", "sample", "dummy")
                self.assertNotIn("PRIVATE-DATA", str(caught.exception))
                self.assertTrue(caught.exception.__suppress_context__)


class Policy(unittest.TestCase):
    def test_rejects_unsafe_or_ambiguous_sql(self):
        for sql in (
            "drop table public.articles;", "delete from public.articles;",
            "create or replace function public.f() returns int language sql as 'select 1';",
            "alter table public.articles add column x text default 'ok';",
            "alter table public.articles add column x text; commit;",
            "alter table public.articles add column x text; /* */ drop schema public;",
            "create table public.test (id uuid, x text); grant all on public.test to anon;",
            "alter table auth.users add column x text;", "do $$ begin end $$;",
            "alter table public.articles disable row level security;",
            "create table public.t (x text references public.articles);",
            "create table public.t (x text);\n\\i /tmp/sql",
        ):
            with self.subTest(sql=sql), self.assertRaises(ValueError):
                compile_change(sql)

    def test_names(self):
        with tempfile.TemporaryDirectory() as folder:
            directory = Path(folder)
            for name in ["20260801120000_first.sql", "20260801120000_duplicate.sql"]:
                (directory / name).write_text("create table public.notes (id uuid);")
            with self.assertRaisesRegex(ValueError, "timestamp"):
                changes(directory)


class Database(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.admin = psycopg.connect(host="127.0.0.1", port=int(os.environ["TEST_PORT"]),
                                    dbname="postgres", user="postgres", autocommit=True)
        cls.addClassCleanup(cls.admin.close)
        for role in ("anon", "authenticated"):
            if not cls.admin.execute("select 1 from pg_roles where rolname=%s", (role,)).fetchone():
                cls.admin.execute(f"CREATE ROLE {role}")

    def setUp(self):
        name = "test_" + uuid.uuid4().hex
        self.admin.execute(f"CREATE DATABASE {name}")
        self.addCleanup(self.admin.execute, f"DROP DATABASE {name}")
        self.db = psycopg.connect(host="127.0.0.1", port=self.admin.info.port, dbname=name,
                                  user="postgres", autocommit=True)
        self.addCleanup(self.db.close)
        self.db.execute("""
            create table public.articles (id int primary key, title text);
            insert into public.articles values (1, 'original');
            create function public.answer() returns integer language sql as 'select 42';
            alter default privileges in schema public grant all on tables to anon, authenticated;
        """)
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)
        self.first = self.directory / "20260801120000_notes.sql"
        self.first.write_text("-- note\nCREATE TABLE public.notes (id uuid primary key, body text);")
        self.second = self.directory / "20260802120000_caption.sql"
        self.second.write_text("alter table public.articles add column caption text;")
        self.baseline = self.inspect()

    def inspect(self):
        return run(self.db, "test", changes(self.directory), "", inspect=True)

    def apply(self, **options):
        return run(self.db, "test", changes(self.directory), self.baseline, **options)

    def test_rollback_deploy_and_retry(self):
        result = self.apply(rehearsal=True)
        self.assertEqual(self.baseline, self.inspect())
        self.assertIsNone(self.db.execute("select to_regnamespace('antariksham_deploy')").fetchone()[0])
        self.assertEqual(result, self.apply(rehearsed=result))
        self.assertEqual(result, self.apply())
        self.assertEqual(self.db.execute("select count(*) from antariksham_deploy.history").fetchone(), (2,))
        self.assertEqual(self.db.execute("select title, caption, answer() from articles").fetchone(),
                         ("original", None, 42))
        self.assertEqual(self.db.execute("""select relrowsecurity,
            has_table_privilege('anon','notes','select'),
            has_table_privilege('authenticated','notes','insert')
            from pg_class where oid = 'notes'::regclass""").fetchone(), (True, False, False))

    def test_rejects_wrong_baseline_and_changed_function(self):
        with self.assertRaisesRegex(ValueError, "drift"):
            run(self.db, "other", changes(self.directory), self.baseline)
        self.apply()
        self.db.execute("create or replace function answer() returns int language sql as 'select 1'")
        with self.assertRaisesRegex(ValueError, "drift"):
            self.apply()

    def test_changed_or_removed_file(self):
        self.apply()
        self.first.write_text(self.first.read_text() + "\n")
        with self.assertRaisesRegex(ValueError, "edited"):
            self.apply()
        self.first.unlink()
        with self.assertRaisesRegex(ValueError, "deleted"):
            self.apply()

    def test_second_statement_failure_rolls_back_entire_batch(self):
        self.second.write_text("alter table public.articles add column title text;")
        with self.assertRaises(psycopg.errors.DuplicateColumn):
            self.apply()
        self.assertEqual(self.inspect(), self.baseline)

    def test_rehearsal_mismatch(self):
        with self.assertRaisesRegex(ValueError, "differed"):
            self.apply(rehearsed="not-the-same")
        self.assertEqual(self.baseline, self.inspect())

    def test_repository_sql(self):
        # The original DB predates Git. Use empty stand-ins for legacy tables
        # to exercise new DDL without exposing production metadata to PRs.
        files = changes()
        if not files:
            self.skipTest("No automatic migrations yet")
        created = {table for _, _, (table, col, _) in files if col is None}
        targets = {table for _, _, (table, col, _) in files if col}
        self.db.execute("drop table public.articles")
        for table in (targets | {"articles"}) - created:
            self.db.execute(f'create table public."{table}" ()')
        baseline = run(self.db, "test", files, "", inspect=True)
        result = run(self.db, "test", files, baseline, rehearsal=True)
        run(self.db, "test", files, baseline, rehearsed=result)

    def test_function_dependency(self):
        self.db.execute("create function rows() returns setof articles language sql as 'select * from articles'")
        self.baseline = self.inspect()
        with self.assertRaisesRegex(ValueError, "dependencies"):
            self.apply()
        self.assertEqual(self.inspect(), self.baseline)


if __name__ == "__main__":
    unittest.main()

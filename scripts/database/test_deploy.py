"""Integration tests against a throwaway local PostgreSQL instance only."""
import os
import tempfile
import unittest
import uuid
from pathlib import Path

import psycopg

from deploy import changes, compile_change, run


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

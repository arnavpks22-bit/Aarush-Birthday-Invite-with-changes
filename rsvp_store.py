"""Parent-name RSVPs and totals, stored only on the Streamlit server."""
from __future__ import annotations

import csv
import hashlib
import io
import sqlite3
import uuid
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path


def validate_submission(event: dict) -> dict:
    attendance = event.get("attendance")
    if attendance not in ("yes", "no"):
        raise ValueError("Please choose Yes or No.")
    raw_name = event.get("parent_name")
    if not isinstance(raw_name, str):
        raise ValueError("Please enter the parent's name.")
    parent_name = " ".join(raw_name.split())
    if not parent_name or len(parent_name) > 80 or not any(c.isalpha() for c in parent_name):
        raise ValueError("Please enter a valid parent's name (up to 80 characters).")
    try:
        browser_id = str(uuid.UUID(str(event.get("guest_id", ""))))
    except (ValueError, TypeError, AttributeError):
        raise ValueError("Please reload the invitation and try again.")
    return {
        "voter": hashlib.sha256(browser_id.encode("utf-8")).hexdigest(),
        "attendance": attendance,
        "parent_name": parent_name,
        "public_name": int(event.get("public_notice") == "open-results-v1"),
    }


def responses_csv(rows: list[dict]) -> str:
    """Protect spreadsheet readers from interpreting names as formulas."""
    out = io.StringIO(newline="")
    writer = csv.writer(out)
    writer.writerow(["Parent's name", "Response"])
    for row in rows:
        name = row["Parent's name"]
        if name.lstrip().startswith(("=", "+", "-", "@")):
            name = "'" + name
        writer.writerow([name, row["Response"]])
    return out.getvalue()


@dataclass(frozen=True)
class RsvpStore:
    sqlite_path: Path

    def _connect(self):
        self.sqlite_path.parent.mkdir(parents=True, exist_ok=True)
        return sqlite3.connect(self.sqlite_path, timeout=15)

    @staticmethod
    def _ensure_table(db):
        db.execute("""CREATE TABLE IF NOT EXISTS anonymous_votes (
            voter TEXT PRIMARY KEY NOT NULL,
            attendance TEXT NOT NULL CHECK(attendance IN ('yes', 'no')),
            parent_name TEXT,
            public_name INTEGER NOT NULL DEFAULT 0
        )""")
        # In-place migration: existing anonymous votes remain included in totals.
        columns = {row[1] for row in db.execute("PRAGMA table_info(anonymous_votes)")}
        if "parent_name" not in columns:
            db.execute("ALTER TABLE anonymous_votes ADD COLUMN parent_name TEXT")
        # Earlier named responses were collected under a host-only notice.
        # Keep their counts, but do not show old names on the public dashboard.
        if "public_name" not in columns:
            db.execute("ALTER TABLE anonymous_votes ADD COLUMN public_name INTEGER NOT NULL DEFAULT 0")

    def save(self, data: dict) -> None:
        with closing(self._connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            self._ensure_table(db)
            db.execute("""INSERT INTO anonymous_votes(voter,attendance,parent_name,public_name) VALUES(?,?,?,?)
                ON CONFLICT(voter) DO UPDATE SET attendance=excluded.attendance,parent_name=excluded.parent_name,public_name=excluded.public_name""",
                (data["voter"], data["attendance"], data["parent_name"], data["public_name"]))

    def counts(self) -> dict[str, int]:
        with closing(self._connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            self._ensure_table(db)
            counts = {"yes": 0, "no": 0}
            counts.update(dict(db.execute(
                "SELECT attendance,COUNT(*) FROM anonymous_votes GROUP BY attendance"
            )))
        return counts

    def responses(self, *, include_prior_names: bool = False) -> list[dict]:
        with closing(self._connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            self._ensure_table(db)
            return [{"Parent's name": (
                        name if name and (is_public or include_prior_names)
                        else "(Earlier private response)" if name
                        else "(Earlier anonymous response)"),
                     "Response": attendance.title()}
                    for name, attendance, is_public in db.execute(
                        "SELECT parent_name,attendance,public_name FROM anonymous_votes ORDER BY attendance DESC, parent_name COLLATE NOCASE"
                    )]

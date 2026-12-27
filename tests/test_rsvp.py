"""Parent-name vote validation, migration, updating and export."""
import sqlite3
import tempfile
import unittest
import uuid
from pathlib import Path
from rsvp_store import RsvpStore, validate_submission, responses_csv


def event(voter, attendance, parent_name):
    return validate_submission({"guest_id": voter, "attendance": attendance, "parent_name": parent_name, "public_notice": "open-results-v1"})


class RsvpTests(unittest.TestCase):
    def test_name_required_both_answers(self):
        voter = str(uuid.uuid4())
        for answer in ("yes", "no"):
            for name in ("", "   ", "123", "A" * 81, None):
                with self.assertRaises(ValueError):
                    event(voter, answer, name)
            data = event(voter, answer, "  Anjali   Sharma ")
            self.assertEqual(data["parent_name"], "Anjali Sharma")
            self.assertEqual(set(data), {"parent_name", "voter", "attendance", "public_name"})
            self.assertNotEqual(data["voter"], voter)

    def test_counts_and_update(self):
        with tempfile.TemporaryDirectory() as folder:
            store = RsvpStore(Path(folder) / "data" / "rsvps.sqlite3")
            a, b = str(uuid.uuid4()), str(uuid.uuid4())
            self.assertEqual(store.counts(), {"yes": 0, "no": 0})
            store.save(event(a, "yes", "Anjali"))
            store.save(event(b, "no", "Neha"))
            self.assertEqual(store.counts(), {"yes": 1, "no": 1})
            store.save(event(a, "no", "Anjali Sharma"))
            self.assertEqual(store.counts(), {"yes": 0, "no": 2})
            self.assertEqual(store.responses(), [
                {"Parent's name": "Anjali Sharma", "Response": "No"},
                {"Parent's name": "Neha", "Response": "No"},
            ])
            self.assertIn("Anjali Sharma,No", responses_csv(store.responses()))

    def test_migrates_old_anonymous_votes(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "old.sqlite3"
            voter = str(uuid.uuid4())
            data = event(voter, "yes", "Anjali")
            with sqlite3.connect(path) as db:
                db.execute("CREATE TABLE anonymous_votes(voter TEXT PRIMARY KEY,attendance TEXT)")
                db.execute("INSERT INTO anonymous_votes VALUES(?,?)", (data["voter"], "yes"))
            store = RsvpStore(path)
            self.assertEqual(store.counts(), {"yes": 1, "no": 0})
            self.assertEqual(store.responses()[0]["Parent's name"], "(Earlier anonymous response)")
            store.save(event(voter, "no", "Anjali"))
            self.assertEqual(store.counts(), {"yes": 0, "no": 1})
            self.assertEqual(store.responses()[0]["Parent's name"], "Anjali")

    def test_migrates_old_private_names_without_disclosing_them(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "old.sqlite3"
            voter = str(uuid.uuid4())
            data = event(voter, "yes", "Earlier name")
            with sqlite3.connect(path) as db:
                db.execute("CREATE TABLE anonymous_votes(voter TEXT PRIMARY KEY,attendance TEXT,parent_name TEXT)")
                db.execute("INSERT INTO anonymous_votes VALUES(?,?,?)", (data["voter"], "yes", "Earlier name"))
            store = RsvpStore(path)
            self.assertEqual(store.counts(), {"yes": 1, "no": 0})
            self.assertEqual(store.responses()[0]["Parent's name"], "(Earlier private response)")
            self.assertEqual(store.responses(include_prior_names=True)[0]["Parent's name"], "Earlier name")
            store.save(event(voter, "no", "New name"))
            self.assertEqual(store.responses()[0]["Parent's name"], "New name")
            self.assertEqual(store.counts(), {"yes": 0, "no": 1})

    def test_stale_client_without_public_notice_stays_private(self):
        with tempfile.TemporaryDirectory() as folder:
            store = RsvpStore(Path(folder) / "rsvps.sqlite3")
            store.save(validate_submission({"guest_id": str(uuid.uuid4()), "attendance": "yes", "parent_name": "Old client"}))
            self.assertEqual(store.responses()[0]["Parent's name"], "(Earlier private response)")

    def test_invalid_and_spreadsheet_safety(self):
        for guest, answer in [("invalid", "yes"), (str(uuid.uuid4()), "maybe")]:
            with self.assertRaises(ValueError):
                event(guest, answer, "Anjali")
        self.assertIn("'=example,Yes", responses_csv([{"Parent's name":"=example", "Response":"Yes"}]))


if __name__ == "__main__":
    unittest.main()

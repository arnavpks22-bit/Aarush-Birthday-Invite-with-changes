"""Export parent-name responses from this machine (not the deployed server)."""
from pathlib import Path
from rsvp_store import RsvpStore, responses_csv

root = Path(__file__).resolve().parent
store = RsvpStore(root / "data" / "anonymous_rsvp.sqlite3")
(root / "rsvps.csv").write_text(responses_csv(store.responses(include_prior_names=True)), encoding="utf-8-sig", newline="")
print("Saved rsvps.csv on this computer. Keep this file private.")

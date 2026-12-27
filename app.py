"""Aarush's birthday invitation — run with: python -m streamlit run app.py"""
from pathlib import Path
from typing import Any
import streamlit as st
import streamlit.components.v1 as components
from rsvp_store import RsvpStore, validate_submission, responses_csv

# EDIT EVENT HERE. This is the celebration date, not the child's actual birthday.
EVENT = {
    "name": "AARUSH",
    "age": 5,
    "date": "1ST JANUARY 2027",
    "time": "7 PM ONWARDS",
    "venue": "CASARIO MAIN CLUB",
    "guests": "KIDS WITH MOMS ONLY",
    "dress_code": "RED & BLACK",
    "map": "",
}
ROOT = Path(__file__).resolve().parent

# Preserve the previous database and migrate its schema without deleting votes.
store = RsvpStore(ROOT / "data" / "anonymous_rsvp.sqlite3")
show_results = st.query_params.get("result") == "1" or st.query_params.get("results") == "1"
st.set_page_config(page_title="Aarush's RSVP Results" if show_results else "Aarush's Super 5th Birthday!",
                   page_icon="🕸️", layout="centered" if show_results else "wide",
                   initial_sidebar_state="collapsed", menu_items={})

def show_dashboard():
    st.title("Aarush's RSVP results")
    try:
        counts = store.counts()
    except Exception:
        st.error("Could not read the RSVP totals. Refresh and try again.")
        return
    yes, no = counts["yes"], counts["no"]
    columns = st.columns(3)
    columns[0].metric("✅ Yes", yes)
    columns[1].metric("✕ No", no)
    columns[2].metric("Total responses", yes + no)
    st.button("Refresh totals", use_container_width=True)
    st.download_button("Download counts (CSV)", data=f"Response,Count\nYes,{yes}\nNo,{no}\nTotal,{yes+no}\n",
                       file_name="aarush_rsvp_counts.csv", mime="text/csv", use_container_width=True)
    st.subheader("Parent RSVP list")
    try:
        rows = store.responses()
        if rows:
            st.dataframe(rows, hide_index=True, use_container_width=True)
            st.download_button("Download parent RSVP list (CSV)", data="\ufeff" + responses_csv(rows),
                               file_name="rsvps.csv", mime="text/csv", use_container_width=True)
        else:
            st.info("No responses yet.")
    except Exception:
        st.error("Could not read the RSVP list. Refresh and try again.")
    st.caption("This results page is accessible without a password. Anyone with the results URL can view the names and replies.")
    st.caption("RSVPs are saved on this Streamlit server only. Streamlit Cloud can reset local files after a reboot or redeployment. Download the list and counts regularly.")

if show_results:
    show_dashboard()
    st.stop()

st.markdown("""
<style>
html,body,.stApp,[data-testid="stAppViewContainer"],[data-testid="stMain"] {
  background:#0a1532!important;color:#fff!important;
}
[data-testid="stHeader"],[data-testid="stToolbar"],#MainMenu,footer,
[data-testid="stDecoration"],[data-testid="stStatusWidget"] {display:none!important}
[data-testid="stMainBlockContainer"],.block-container {
  padding:0!important;max-width:100%!important;width:100%!important;
}
[data-testid="stVerticalBlock"]{gap:0!important}
iframe{border:0!important;display:block;width:100%!important}
</style>
""", unsafe_allow_html=True)

invite = components.declare_component("birthday_invitation", path=str(ROOT / "invite"))
if "rsvp_ack" not in st.session_state:
    st.session_state.rsvp_ack = None

event: Any = invite(
    key="aarush_invitation_anonymous_v1",
    party=EVENT,
    storage_mode="parent_name",
    ack=st.session_state.rsvp_ack,
    default=None,
)
if isinstance(event, dict) and event.get("type") == "rsvp":
    request_id = event.get("request_id")
    last = st.session_state.rsvp_ack or {}
    if isinstance(request_id, str) and 1 <= len(request_id) <= 80 and request_id != last.get("request_id"):
        try:
            data = validate_submission(event)
            store.save(data)
            result = {"request_id": request_id, "ok": True}
        except ValueError as exc:
            result = {"request_id": request_id, "ok": False, "message": str(exc)}
        except Exception:
            result = {"request_id": request_id, "ok": False,
                      "message": "We couldn't save your response. Please try again in a moment."}
        st.session_state.rsvp_ack = result
        st.rerun()

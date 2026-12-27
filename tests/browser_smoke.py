"""Run against a fresh LOCAL Streamlit test app, not the deployed party site."""
from pathlib import Path
import os
import sqlite3
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
url=os.environ.get("INVITE_URL","http://127.0.0.1:8505").rstrip("/")
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),headless=True,args=["--no-sandbox"])
    # Two separate visitors and a third results-viewing session.
    first=browser.new_context(viewport={"width":390,"height":844})
    second=browser.new_context(viewport={"width":390,"height":844})
    pages=[]
    for context in [first,second]:
        page=context.new_page()
        page.add_init_script("localStorage.setItem('aarush-invite-2027-v1:opened','1')")
        page.goto(url,wait_until="networkidle")
        frame=page.frame_locator('iframe[title*="birthday_invitation"]')
        frame.locator("#invite").wait_for(state="visible",timeout=20000)
        assert frame.locator("#parentName").count()==1
        assert frame.locator("#rsvpForm button").count()==2
        pages.append((page,frame))
    a,fa=pages[0];b,fb=pages[1]
    fa.locator("#voteYes").click()
    assert "enter your name" in fa.locator("#formStatus").inner_text().lower()
    fa.locator("#parentName").fill("Anjali")
    fa.locator("#voteYes").click()
    fa.locator("#rsvpConfirmation").wait_for(state="visible",timeout=10000)
    assert fa.locator("#confirmationTitle").inner_text()=="See you soon, Anjali!"
    fb.locator("#parentName").fill("Neha")
    fb.locator("#voteNo").click()
    fb.locator("#rsvpConfirmation").wait_for(state="visible",timeout=10000)
    assert "Neha" in fb.locator("#confirmationTitle").inner_text() and "miss you" in fb.locator("#confirmationTitle").inner_text()
    fa.locator("#changeReply").click()
    fa.locator("#voteNo").click()
    fa.locator("#rsvpConfirmation").wait_for(state="visible",timeout=10000)
    results=browser.new_page()
    results.goto(url+"/?result=1",wait_until="networkidle")
    results.get_by_role("button",name="Download parent RSVP list (CSV)").wait_for(timeout=10000)
    assert results.get_by_text("Parent RSVP list",exact=True).count()==1
    assert not results.get_by_label("Results password").count()
    metrics=results.locator('[data-testid="stMetricValue"]')
    metrics.first.wait_for(timeout=10000)
    assert metrics.all_inner_texts()==["0","2","2"],metrics.all_inner_texts()
    fa.locator("#changeReply").click()
    fa.locator("#voteYes").click()
    fa.locator("#rsvpConfirmation").wait_for(state="visible")
    results.get_by_role("button",name="Refresh totals").click()
    results.wait_for_function("Array.from(document.querySelectorAll('[data-testid=stMetricValue]')).map(x=>x.textContent.trim()).join(',')==='1,1,2'",timeout=10000)
    with sqlite3.connect(root/"data"/"anonymous_rsvp.sqlite3") as db:
        assert db.execute("SELECT parent_name,attendance,public_name FROM anonymous_votes ORDER BY parent_name").fetchall()==[("Anjali","yes",1),("Neha","no",1)]
    if os.environ.get("SCREENSHOT_DIR"):
        results.screenshot(path=os.environ["SCREENSHOT_DIR"]+"/results.png")
    browser.close()
print("PASS: required parent name, personalized messages, edit reply, password-free list, shared totals.")

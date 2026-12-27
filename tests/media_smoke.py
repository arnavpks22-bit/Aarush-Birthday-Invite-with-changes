"""Optional browser smoke test for the real bundled video and full opening."""
import os
import time
from playwright.sync_api import sync_playwright

url=os.environ.get("INVITE_URL","http://127.0.0.1:8505")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),headless=True,
                       args=["--no-sandbox","--autoplay-policy=no-user-gesture-required"])
    page=b.new_page(viewport={"width":390,"height":844},device_scale_factor=1)
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto(url,wait_until="networkidle")
    frame=page.frame_locator('iframe[title*="birthday_invitation"]')
    frame.locator("#openInvite").click(timeout=20000)
    frame.locator("#photoReveal").wait_for(state="visible",timeout=5000)
    start=time.monotonic()
    for i in range(4):
        frame.locator(f'.photo-panel[data-photo="{i}"].active').wait_for(timeout=5000)
    frame.locator("#videoReveal").wait_for(state="visible",timeout=6000)
    elapsed=time.monotonic()-start
    assert 4.5<elapsed<9,(elapsed,"Expected about 6 seconds of photos")
    assert frame.locator("#birthdayMusic").evaluate("(a)=>a.paused")
    frame.locator("#sceneCurtain").wait_for(state="hidden",timeout=5000)
    video=frame.locator("#birthdayVideo")
    video.evaluate('(v)=>new Promise((resolve,reject)=>{if(v.readyState>=1)resolve();else{v.addEventListener("loadedmetadata",resolve,{once:true});setTimeout(()=>reject(Error("No video metadata")),25000)}})')
    duration=video.evaluate("(v)=>v.duration")
    assert 41<duration<42,duration
    assert frame.locator(".video-frame").evaluate('(e)=>e.classList.contains("landscape")')
    # Seek near the end to test the true ended event without waiting all 41 seconds.
    video.evaluate('(v)=>{v.currentTime=v.duration-0.6;return v.play()}')
    frame.locator("#invite").wait_for(state="visible",timeout=10000)
    assert frame.locator("#partyDate").inner_text()=="1ST JANUARY 2027"
    assert frame.locator("#partyTime").inner_text()=="7 PM ONWARDS"
    assert frame.locator("#partyVenue").inner_text()=="CASARIO MAIN CLUB"
    assert frame.locator("#partyGuests").inner_text()=="KIDS WITH MOMS ONLY"
    assert frame.locator("#partyDress").inner_text()=="RED & BLACK"
    assert frame.locator(".portrait-frame img").get_attribute("src")=="assets/aarush-new-01.webp"
    assert frame.locator("#parentName").count()==1
    assert frame.locator("#rsvpForm button").count()==2
    if os.environ.get("SCREENSHOT_DIR"):
        page.wait_for_timeout(900)
        page.screenshot(path=os.environ["SCREENSHOT_DIR"]+"/invite.png")
    page.reload(wait_until="networkidle")
    frame=page.frame_locator('iframe[title*="birthday_invitation"]')
    frame.locator("#invite").wait_for(state="visible",timeout=15000)
    assert frame.locator("#intro").is_hidden()
    assert not errors,errors
    b.close()
print(f"PASS: four photos in {elapsed:.1f}s, {duration:.2f}s video, automatic reveal, details, returning visitor.")

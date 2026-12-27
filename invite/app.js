(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const embedded = window.parent !== window;
  const media={videoSrc:"assets/birthday-video.mp4",photoHoldMs:1500,...(window.INVITE_MEDIA||{})};
  const photoHoldMs=Math.max(1500,Math.min(12000,Number(media.photoHoldMs)||1500));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const key = "aarush-invite-2027-v1:";
  const get = (k) => { try { return localStorage.getItem(key+k); } catch (_) { return null; } };
  const set = (k,v) => { try { localStorage.setItem(key+k,v); } catch (_) {} };
  const uuid = () => {
    if (globalThis.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
    if (!globalThis.crypto || !crypto.getRandomValues) throw new Error("Secure browser required");
    const a = crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;
    const h=Array.from(a,b=>b.toString(16).padStart(2,"0")).join("");
    return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);
  };
  let guestId = get("anonymous-vote-device");
  try {
    if (!guestId || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(guestId)) guestId = uuid();
    set("anonymous-vote-device",guestId);
  } catch (_) { guestId = ""; }

  // Minimal Streamlit Component v1 protocol. A regular static preview also works.
  function post(type, payload={}) {
    if (embedded) window.parent.postMessage({isStreamlitMessage:true,type,...payload},"*");
  }
  let lastHeight=0,resizeTimer=0,viewportHeight=0;
  function updateViewport() {
    try {
      const h=embedded?window.parent.innerHeight:window.innerHeight;
      if(h>300&&h<2200){viewportHeight=h;document.documentElement.style.setProperty("--view-h",h+"px");}
    }catch(_){}
  }
  updateViewport();
  function updateHeight() {
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(() => {
      // Measuring the actual main content avoids a resize feedback loop.
      const el = !$("intro").hidden ? $("intro") : !$("photoReveal").hidden ? $("photoReveal") : !$("videoReveal").hidden ? $("videoReveal") : $("invite");
      const h=Math.ceil(Math.max(el.offsetHeight+2,viewportHeight||0));
      if (Math.abs(h-lastHeight)>1 && h>0) {lastHeight=h;post("streamlit:setFrameHeight",{height:h});}
      drawWebs();
    },50);
  }
  const observer=new ResizeObserver(updateHeight);
  observer.observe($("intro"));observer.observe($("photoReveal"));observer.observe($("videoReveal"));observer.observe($("invite"));
  window.addEventListener("resize",()=>{updateViewport();updateHeight();});
  document.fonts?.ready.then(updateHeight);
  let ready=false, pending=null, lastAck=null, opened=false, opening=false, storageMode="preview";
  const defaultParty = {name:"AARUSH",age:5,date:"1ST JANUARY 2027",time:"7 PM ONWARDS",venue:"CASARIO MAIN CLUB",guests:"KIDS WITH MOMS ONLY",dress_code:"RED & BLACK",map:""};
  function renderParty(p) {
    // Text content, never innerHTML, to avoid injection from configuration.
    const x={...defaultParty,...(p||{})};
    $("heroName").textContent=x.name+"'S";
    $("partyDate").textContent=x.date;
    $("partyTime").textContent=x.time;
    $("partyVenue").textContent=x.venue;
    $("partyGuests").textContent=x.guests;
    $("partyDress").textContent=x.dress_code;
    const map=$("partyMap");
    try {
      const url=new URL(x.map);
      if(url.protocol==="https:"){map.href=url.href;map.hidden=false;}
      else map.hidden=true;
    }catch(_){map.hidden=true;}
  }
  function updateStorageNote(mode) {
    storageMode=mode;
    const note=$("storageNote");
    if(mode==="preview"){
      note.textContent="Static preview only — RSVP is not saved.";
      note.hidden=false;
    }else{note.hidden=true;}
  }
  function receive(event) {
    if(event.source!==window.parent || !event.data || event.data.type!=="streamlit:render") return;
    const args=event.data.args || {};
    ready=true;renderParty(args.party);updateStorageNote(args.storage_mode||"parent_name");
    if(args.ack?.request_id && args.ack.request_id!==lastAck) {
      lastAck=args.ack.request_id;
      if(pending && args.ack.request_id===pending.requestId) {
        const {attendance:chosen,parentName}=pending;
        pending=null;clearTimeout(submissionTimer);setVoteDisabled(false);
        if(args.ack.ok){
          showConfirmation(chosen,parentName);
        }else setStatus(args.ack.message||"Unable to save. Please try again.","error");
      }
    }
    updateHeight();
  }
  window.addEventListener("message",receive);
  post("streamlit:componentReady",{apiVersion:1});

  // Cityscape and subtle geometric web decoration.
  const skyline=$("skyline");
  for(let i=0;i<34;i++){
    const b=document.createElement("div");b.className="building";
    b.style.height=(24+((i*19+11)%57))+"%";b.style.flexGrow=String(.8+((i*7)%5)*.25);
    skyline.appendChild(b);
  }
  function setupCanvas(el) {
    const rect=el.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.6);
    const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
    if(el.width!==w||el.height!==h){el.width=w;el.height=h;}
    const ctx=el.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);
    return {ctx,w:rect.width,h:rect.height};
  }
  function web(ctx,x,y,r,rotation){
    ctx.save();ctx.translate(x,y);ctx.rotate(rotation);
    ctx.lineWidth=1.15;ctx.strokeStyle="rgba(202,227,255,.36)";
    const rays=11;
    for(let j=0;j<rays;j++){const a=j*Math.PI*2/rays;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(r*Math.cos(a),r*Math.sin(a));ctx.stroke()}
    for(let rr=r*.12;rr<=r;rr+=r*.16){
      ctx.beginPath();
      for(let j=0;j<=rays;j++){
        const a=j*Math.PI*2/rays,prev=(j-1)*Math.PI*2/rays,mid=a-Math.PI/rays;
        const px=rr*Math.cos(a),py=rr*Math.sin(a);
        if(j===0)ctx.moveTo(px,py);
        else ctx.quadraticCurveTo(rr*.91*Math.cos(mid),rr*.91*Math.sin(mid),px,py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawWebs(){
    const {ctx,w,h}=setupCanvas($("webs"));
    ctx.clearRect(0,0,w,h);
    const r=Math.min(255,w*.43);
    web(ctx,-18,-12,r,.25);web(ctx,w+20,4,r*.94,-.2);
    if(h>900){web(ctx,-20,h*.57,r*.72,.15);web(ctx,w+12,h*.8,r*.65,.1);}
  }

  // A scene switch uses a short, continuous comic-book wipe. Keep the viewport
  // stable, swap scene content at full cover, then uncover the painted scene.
  const curtain=$("sceneCurtain");
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let sceneSwitching=false;
  const paint=()=>new Promise(resolve=>{
    // rAF can pause in a background tab, so keep a timeout fallback.
    let settled=false;
    const done=()=>{if(!settled){settled=true;resolve();}};
    requestAnimationFrame(()=>requestAnimationFrame(done));setTimeout(done,85);
  });
  async function transitionScene(commit,after=()=>{}){
    if(sceneSwitching)return false;
    sceneSwitching=true;
    try{
      if(!reduceMotion&&!document.hidden){
        curtain.classList.add("covering");
        await sleep(270);
      }
      commit();
      updateHeight();
      if(!reduceMotion&&!document.hidden){
        await paint();
        curtain.classList.remove("covering");
        curtain.classList.add("uncovering");
        await sleep(410);
      }
      after();
      return true;
    }finally{
      curtain.classList.remove("covering","uncovering");
      sceneSwitching=false;
    }
  }

  // Original birthday adventure music. Gradual gain changes avoid audible cuts.
  const audio=$("birthdayMusic");
  const MUSIC_LEVEL=.40;
  audio.volume=MUSIC_LEVEL;
  let videoActive=false,resumeMusicAfterVideo=false,musicFadeId=0;
  function syncMusic(){
    const playing=!audio.paused;
    $("musicToggle").setAttribute("aria-pressed",String(playing));
    $("musicToggle").setAttribute("aria-label",playing?"Pause birthday music":"Play birthday music");
    $("musicText").textContent=playing?"Music on":"Music off";
  }
  function fadeMusic(to,duration=320){
    const id=++musicFadeId,start=performance.now(),from=audio.volume;
    const tick=now=>{
      if(id!==musicFadeId)return;
      const t=Math.min(1,(now-start)/Math.max(1,duration));
      try{audio.volume=from+(to-from)*t;}catch(_){}
      if(t<1)requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function pauseMusic(){
    ++musicFadeId;audio.pause();
    try{audio.volume=MUSIC_LEVEL;}catch(_){}
    syncMusic();
  }
  async function playMusic(){
    if(videoActive)return;
    try{
      if(audio.paused)audio.volume=0;
      await audio.play();
      if(videoActive){pauseMusic();return;}
      fadeMusic(MUSIC_LEVEL,420);
    }catch(_){ /* user can retry the music button */ }
    syncMusic();
  }
  $("musicToggle").addEventListener("click",()=>audio.paused?playMusic():pauseMusic());
  audio.addEventListener("play",syncMusic);audio.addEventListener("pause",syncMusic);
  audio.addEventListener("error",()=>{$("musicText").textContent="Music unavailable";});
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden && !audio.paused)pauseMusic();
  });

  // Confetti is canvas-based, with a single bounded animation loop.
  const palette=["#ffce59","#ff4960","#56bdff","#f7f1d3","#6bf0c0","#b499f9"];
  let particles=[],animFrame=0,lastParticle=0;
  function burstAt(el,count=105){
    if(reduceMotion)return;
    const r=el.getBoundingClientRect();
    const ox=r.left+r.width*.5,oy=r.top+Math.min(r.height*.5,120);
    for(let j=0;j<count;j++){
      const ang=Math.random()*Math.PI*2,speed=3+Math.random()*10;
      particles.push({x:ox,y:oy,vx:Math.cos(ang)*speed,vy:Math.sin(ang)*speed-4,
        size:4+Math.random()*7,color:palette[j%palette.length],spin:Math.random()*7-3.5,
        angle:Math.random()*6,life:1.8+Math.random()*1.5});
    }
    if(!animFrame){lastParticle=performance.now();animFrame=requestAnimationFrame(drawParticles)}
  }
  function drawParticles(now){
    const dt=Math.min(2,(now-lastParticle)/16.67);lastParticle=now;
    const {ctx,w,h}=setupCanvas($("confetti"));ctx.clearRect(0,0,w,h);
    for(const p of particles){
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.13*dt;p.vx*=.995;p.angle+=p.spin*.012*dt;p.life-=dt*.0167;
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.globalAlpha=Math.min(1,p.life*2);
      ctx.fillStyle=p.color;ctx.fillRect(-p.size/2,-p.size/4,p.size,p.size*.5);ctx.restore();
    }
    particles=particles.filter(p=>p.life>0&&p.y<h+70);
    if(particles.length)animFrame=requestAnimationFrame(drawParticles);
    else{animFrame=0;ctx.clearRect(0,0,w,h)}
  }

  // All visual character animation is created from the supplied poses.
  function playClass(el,name){el.classList.remove(name);void el.offsetWidth;el.classList.add(name);}
  function triggerSwing(){if(!videoActive&&!reduceMotion&&!document.hidden)playClass($("swingActor"),"stunt")}
  function triggerFlip(){if(!videoActive&&!reduceMotion&&!document.hidden)playClass($("flipActor"),"flipping")}
  function triggerWalk(){if(!reduceMotion&&!document.hidden&&opened)playClass($("walker"),"walking")}
  let walkInterval=null;
  const walkWatch=new IntersectionObserver(items=>{
    if(items.some(e=>e.isIntersecting)&&opened){
      triggerWalk();
      if(!walkInterval)walkInterval=setInterval(triggerWalk,6100);
    }else if(walkInterval){clearInterval(walkInterval);walkInterval=null}
  },{threshold:.1});
  walkWatch.observe(document.querySelector(".stunt-strip"));
  let heroVisible=true;
  const heroWatch=new IntersectionObserver(items=>{heroVisible=items.some(e=>e.isIntersecting)},{threshold:.15});
  heroWatch.observe(document.querySelector(".hero"));
  setInterval(()=>{if(opened&&heroVisible)triggerSwing();else if(!opened&&!opening)triggerSwing()},9700);
  setInterval(()=>{if(opened&&heroVisible)triggerFlip()},16800);

  // A short photo montage bridges the envelope and the actual invitation.
  const photoPanels=[...document.querySelectorAll(".photo-panel")];
  const progressDots=[...document.querySelectorAll(".photo-progress span")];
  let photoTimers=[];
  function clearPhotoTimers(){for(const t of photoTimers)clearTimeout(t);photoTimers=[];}
  function selectPhoto(index) {
    photoPanels.forEach((el,i)=>{
      el.classList.toggle("active",i===index);
      el.classList.toggle("exited",i<index);
    });
    progressDots.forEach((el,i)=>el.classList.toggle("current",i===index));
    updateHeight();
  }
  // Video is optional until the organiser supplies the file. Never guess its duration.
  const video=$("birthdayVideo");
  let videoSession=0,videoWaitTimer=0,videoFailTimer=0,videoFailed=false,videoPending=false,finishing=false;
  let videoPreparation=null,videoObjectUrl=null;
  function prepareVideo(){
    if(videoPreparation)return videoPreparation;
    videoPreparation=(async()=>{
      try {
        const src=new URL(String(media.videoSrc||"").trim(),window.location.href);
        if(!String(media.videoSrc||"").trim()||!["http:","https:"].includes(src.protocol))return false;
        // Streamlit's component-file route returns the whole file, not byte ranges.
        // A local Blob also lets phones that require byte-range video playback seek.
        if(src.origin===window.location.origin){
          const response=await fetch(src.href,{credentials:"same-origin",cache:"no-cache"});
          if(!response.ok)throw new Error("Video unavailable");
          const blob=await response.blob();
          videoObjectUrl=URL.createObjectURL(blob);
          video.src=videoObjectUrl;
        }else{
          video.src=src.href;
        }
        video.preload="auto";video.load();
        return true;
      }catch(_){return false;}
    })();
    return videoPreparation;
  }
  function clearVideoTimers(){
    clearTimeout(videoWaitTimer);clearTimeout(videoFailTimer);
  }
  function videoError(){
    if(!videoActive||videoFailed)return;
    videoFailed=true;clearVideoTimers();
    $("videoLoading").hidden=true;$("playVideo").hidden=true;
    $("videoStatus").textContent="Video unavailable. Opening the invitation…";
    $("videoStatus").hidden=false;
    videoFailTimer=setTimeout(()=>showInvite(true),1800);
  }
  async function tryVideoPlay(){
    if(!videoActive||videoFailed)return;
    const session=videoSession;
    try {
      await video.play();
    }catch(error){
      if(!videoActive||session!==videoSession||videoFailed)return;
      if(video.error){videoError();return;}
      if(error?.name==="NotAllowedError"||error?.name==="AbortError"){
        // Some phones require a second explicit tap, even after opening the envelope.
        $("videoLoading").hidden=true;
        $("videoStatus").textContent="Tap play to watch the video.";
        $("videoStatus").hidden=false;$("playVideo").hidden=false;
        clearTimeout(videoWaitTimer);
      }else videoError();
    }
  }
  // Decode the first frame before leaving the photo montage. On slow networks the
  // last photo stays visible and the guest can skip rather than seeing a blank player.
  function waitForFirstFrame(){
    if(video.readyState>=2)return Promise.resolve(true);
    if(video.error)return Promise.resolve(false);
    return new Promise(resolve=>{
      let finished=false;
      const finish=ok=>{
        if(finished)return;
        finished=true;clearTimeout(timer);
        video.removeEventListener("loadeddata",onReady);
        video.removeEventListener("canplay",onReady);
        video.removeEventListener("error",onError);
        resolve(ok);
      };
      const onReady=()=>finish(video.readyState>=2);
      const onError=()=>finish(false);
      const timer=setTimeout(()=>finish(false),22000);
      video.addEventListener("loadeddata",onReady,{once:true});
      video.addEventListener("canplay",onReady,{once:true});
      video.addEventListener("error",onError,{once:true});
    });
  }
  async function showVideo(){
    if(videoPending||videoActive||finishing||sceneSwitching||$("photoReveal").hidden)return;
    clearPhotoTimers();
    if(!String(media.videoSrc||"").trim()){showInvite(true);return;}
    videoPending=true;
    const session=++videoSession;
    let waitIndicator=0,deadline=0;
    waitIndicator=setTimeout(()=>{
      if(videoPending&&session===videoSession){
        $("photoWait").textContent="Preparing the birthday video…";
        $("photoWait").hidden=false;
      }
    },450);
    const ok=await Promise.race([
      prepareVideo().then(success=>success?waitForFirstFrame():false),
      new Promise(resolve=>{deadline=setTimeout(()=>resolve(false),25000)})
    ]);
    clearTimeout(waitIndicator);clearTimeout(deadline);
    if(!videoPending||session!==videoSession||finishing)return;
    videoPending=false;$("photoWait").hidden=true;
    if(!ok||video.error){
      $("photoWait").textContent="Video unavailable. Opening the invitation…";
      $("photoWait").hidden=false;
      setTimeout(()=>{if(!finishing&&session===videoSession&&!opened)showInvite(true)},750);
      return;
    }
    resumeMusicAfterVideo=!audio.paused;
    if(resumeMusicAfterVideo)fadeMusic(0,260);
    await transitionScene(()=>{
      // Swap only at full curtain coverage, with video loaded and landscape sized.
      $("intro").hidden=true;$("photoReveal").hidden=true;$("invite").hidden=true;
      videoActive=true;videoFailed=false;pauseMusic();
      document.body.classList.add("video-active");
      $("videoReveal").hidden=false;
      $("videoLoading").hidden=true;$("playVideo").hidden=true;$("videoStatus").hidden=true;
      try{video.currentTime=0;}catch(_){}
    },()=>{
      if(!videoActive||finishing)return;
      videoWaitTimer=setTimeout(()=>{if(videoActive&&video.readyState<2)videoError()},20000);
      // Start the video after the curtain is gone, so no opening footage is lost.
      tryVideoPlay();
      $("skipVideo").focus({preventScroll:true});
    });
  }
  function leaveVideo(){
    videoPending=false;videoSession++;clearVideoTimers();
    $("photoWait").hidden=true;
    if(!videoActive)return false;
    videoActive=false;
    video.pause();
    $("videoReveal").hidden=true;
    document.body.classList.remove("video-active");
    const resume=resumeMusicAfterVideo;resumeMusicAfterVideo=false;
    return resume;
  }
  video.addEventListener("playing",()=>{
    if(!videoActive)return;
    clearTimeout(videoWaitTimer);
    $("videoLoading").hidden=true;$("playVideo").hidden=true;$("videoStatus").hidden=true;
  });
  video.addEventListener("loadedmetadata",()=>{
    if(video.videoWidth && video.videoHeight){
      const frame=video.closest(".video-frame");
      frame.classList.toggle("landscape",video.videoWidth>=video.videoHeight);
      frame.style.setProperty("--video-aspect",video.videoWidth+"/"+video.videoHeight);
      updateHeight();
    }
  });
  video.addEventListener("loadeddata",()=>{
    if(videoActive)$("videoLoading").hidden=true;
  });
  video.addEventListener("ended",()=>{if(videoActive)showInvite(true)});
  video.addEventListener("error",videoError);
  $("playVideo").addEventListener("click",tryVideoPlay);
  $("skipVideo").addEventListener("click",()=>showInvite(true));

  function showPhotoReveal() {
    clearPhotoTimers();$("intro").hidden=true;$("invite").hidden=true;$("videoReveal").hidden=true;
    $("photoReveal").hidden=false;selectPhoto(0);updateHeight();
    prepareVideo();
    triggerSwing();setTimeout(()=>burstAt($("photoTitle")||$("photoReveal"),55),100);
    photoPanels.forEach((_,i)=>{
      if(i>0)photoTimers.push(setTimeout(()=>{selectPhoto(i);if(i===photoPanels.length-1)triggerFlip()},i*photoHoldMs));
    });
    photoTimers.push(setTimeout(showVideo,photoPanels.length*photoHoldMs));
    $("skipPhotos").focus({preventScroll:true});
  }
  async function showInvite(animate) {
    if(finishing||sceneSwitching)return;
    finishing=true;
    clearPhotoTimers();
    videoPending=false;videoSession++;
    $("photoWait").hidden=true;
    let resume=false;
    const commit=()=>{
      resume=leaveVideo();
      opened=true;opening=false;
      $("intro").hidden=true;$("photoReveal").hidden=true;$("videoReveal").hidden=true;
      // The cinematic curtain owns the reveal; avoid an overlapping entrance animation.
      $("invite").style.animation="none";
      $("invite").hidden=false;$("replay").hidden=false;
      set("opened","1");document.body.classList.add("invitation-open");
      updateHeight();
    };
    const after=()=>{
      if(resume&&!document.hidden)playMusic();
      if(animate){
        burstAt($("heroName"));setTimeout(triggerSwing,120);
        $("heroName").setAttribute("tabindex","-1");$("heroName").focus({preventScroll:true});
      }
      updateHeight();
    };
    try{
      if(animate)await transitionScene(commit,after);
      else{commit();after();}
    }finally{finishing=false;}
  }
  $("openInvite").addEventListener("click",()=>{
    if(opening||opened||sceneSwitching)return;
    opening=true;playMusic();triggerSwing();prepareVideo();
    $("openInvite").classList.add("opening");
    if(reduceMotion){showPhotoReveal();return}
    setTimeout(()=>burstAt($("openInvite"),75),280);
    setTimeout(()=>$("intro").classList.add("exiting"),550);
    setTimeout(showPhotoReveal,850);
  });
  $("skipPhotos").addEventListener("click",showVideo);
  $("skipOpening").addEventListener("click",()=>showInvite(true));
  $("replay").addEventListener("click",()=>{
    if(sceneSwitching||finishing)return;
    clearPhotoTimers();leaveVideo();opened=false;opening=false;document.body.classList.remove("invitation-open");$("photoReveal").hidden=true;$("videoReveal").hidden=true;$("invite").hidden=true;$("intro").hidden=false;
    $("intro").classList.remove("exiting");$("openInvite").classList.remove("opening");
    $("replay").hidden=true;updateHeight();
    window.scrollTo({top:0,behavior:"instant"});
    $("openInvite").focus({preventScroll:true});
  });


  // Parent-name RSVP. The server stores one choice per browser.
  function setStatus(message,style=""){
    const status=$("formStatus");status.textContent=message;status.className="status"+(style?" "+style:"");status.hidden=!message;
    updateHeight();
  }
  function setVoteDisabled(disabled){
    $("voteYes").disabled=disabled;$("voteNo").disabled=disabled;$("parentName").disabled=disabled;
  }
  function showConfirmation(attendance,parentName){
    const box=$("rsvpConfirmation");
    box.className="rsvp-confirmation "+attendance;
    $("rsvpTitle").textContent="RSVP RECEIVED";
    $("confirmationTitle").textContent=attendance==="yes"
      ? `See you soon, ${parentName}!`
      : `Sorry, ${parentName}! We'll miss you at the party.`;
    $("confirmationHero").src=attendance==="yes"?"assets/landing.webp":"assets/crouch.webp";
    $("confirmationMessage").textContent="Your RSVP has been saved.";
    $("rsvpForm").hidden=true;
    setStatus("");
    box.hidden=false;
    if(attendance==="yes"){burstAt(box,115);triggerFlip();}
    updateHeight();
  }
  $("changeReply").addEventListener("click",()=>{
    $("rsvpConfirmation").hidden=true;
    $("rsvpTitle").textContent="ARE YOU COMING?";
    $("rsvpForm").hidden=false;
    setVoteDisabled(false);setStatus("");
    updateHeight();
    $("parentName").focus({preventScroll:true});
  });
  let submissionTimer=0;
  function submitVote(attendance){
    if(pending)return;
    if(!embedded||storageMode==="preview"){setStatus("Preview only — no response was saved.","error");return}
    if(!ready){setStatus("Still connecting. Please try again shortly.","error");return}
    if(!guestId){setStatus("Please reload the invitation in a secure browser.","error");return}
    if(attendance!=="yes"&&attendance!=="no")return;
    const parentName=$("parentName").value.trim().replace(/\s+/g," ");
    if(!parentName||parentName.length>80||!/\p{L}/u.test(parentName)){
      setStatus("Please enter your name before choosing Yes or No.","error");
      $("parentName").focus();
      return;
    }
    let requestId;
    try{requestId=uuid()}catch(_){setStatus("Please reload in a secure browser.","error");return}
    pending={requestId,attendance,parentName};setVoteDisabled(true);
    setStatus("Saving your response…");
    post("streamlit:setComponentValue",{value:{type:"rsvp",request_id:requestId,guest_id:guestId,attendance,parent_name:parentName,public_notice:"open-results-v1"},dataType:"json"});
    submissionTimer=setTimeout(()=>{
      if(pending?.requestId===requestId){pending=null;setVoteDisabled(false);setStatus("Connection timed out. You can safely try again.","error")}
    },20000);
  }
  $("voteYes").addEventListener("click",()=>submitVote("yes"));
  $("voteNo").addEventListener("click",()=>submitVote("no"));

  if(get("opened")==="1") showInvite(false);
  else {
    $("intro").hidden=false; $("photoReveal").hidden=true; $("videoReveal").hidden=true; $("invite").hidden=true;
    updateHeight();
    // Warm up only on a new visitor's opening. Returning visitors need not fetch video.
    const preload=()=>{if(!opened)prepareVideo();};
    if("requestIdleCallback" in window)requestIdleCallback(preload,{timeout:800});
    else setTimeout(preload,400);
  }
  renderParty(defaultParty);updateStorageNote("preview");
  // Readiness message is sent after listener registration and initial rendering.
  updateHeight();
})();

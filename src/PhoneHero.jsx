import React, {useEffect, useRef, useState} from "react";
import "./PhoneHero.css";
import useMediaVisible from "./useMediaVisible";

export default function PhoneHero({onCreate,onCreateMyself} = {}) {
  const [stage, setStage] = useState(0);
  const demo=useRef(null);
  const visible=useMediaVisible(demo);
  const [enabled, setPlaying] = useState(() => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const playing=enabled && visible;
  const video = useRef(null);
  const [sound, setSound] = useState(false);
  const [ready, setReady] = useState(false);
  const [turned, setTurned] = useState(false);
  const [time, setTime] = useState(0);
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (!playing || stage === 2) return;
    const timer = setTimeout(() => setStage(stage + 1), stage === 0 ? 3400 : 2800);
    return () => clearTimeout(timer);
  }, [playing, stage]);
  useEffect(() => {
    if (!video.current) return;
    if (stage === 0) { video.current.currentTime = 0; setTime(0); setTurned(false); }
    if (playing && stage === 2 && ready && (turned || reducedMotion)) video.current.play()?.catch(() => setPlaying(false));
    else video.current.pause();
  }, [playing, stage, ready, turned, reducedMotion]);
  const speechTime = time / 1.16217;
  const caption = speechTime < 2 ? "Hey Daniel, Happy Birthday!" : speechTime < 4 ? "I hope your day is filled with laughter, love," : speechTime < 6 ? "and everything you enjoy most." : speechTime < 9 ? "You truly deserve all the happiness today." : speechTime < 11 ? "Remember, you're so special and loved." : speechTime < 12.2 ? "Enjoy every moment!" : "";
  return <section className="phone-hero" aria-labelledby="phone-hero-title">
    <div className="phone-hero-copy">
      <p className="eyebrow">YOUR PHOTO. YOUR WORDS. BROUGHT TO LIFE.</p>
      <h1 id="phone-hero-title">Let your photo<br/><em>say it for you.</em></h1>
      <p>Upload a photo and give it words to say. We turn it into a talking video, wrapped in a beautiful digital card.</p>
      <div className="photo-story-features">
        <div><span aria-hidden="true">01</span><p><strong>A photo that speaks</strong>Your portrait becomes a personal video message.</p></div>
        <div><span aria-hidden="true">02</span><p><strong>A little help with the words</strong>Write your message, speak it, or let AI help shape it.</p></div>
        <div><span aria-hidden="true">03</span><p><strong>Set the feeling</strong>Choose a voice, an atmosphere, and gentle background music.</p></div>
      </div>
      <div className="hero-music-preview"><label htmlFor="hero-music">A little music changes the feeling</label><audio id="hero-music" controls preload="none" src="/collection/warm.mp3" aria-label="Gentle background music sample"/></div>
      <div className="phone-hero-actions"><div className="hero-voice-entry"><div className="hero-floral-choices" role="group" aria-label="Create your card"><a className="hero-floral-choice hero-floral-ai" href="#create-with-ai" onClick={onCreate} aria-label="Create with AI help" aria-describedby="hero-voice-notice"><span className="hero-choice-flower" aria-hidden="true"/><span>AI Help</span><small>Type or speak</small></a><a className="hero-floral-choice hero-floral-myself" href="#create-with-ai" onClick={onCreateMyself} aria-label="Create it myself"><span className="hero-choice-flower" aria-hidden="true"/><span>Myself</span></a></div><small id="hero-voice-notice">Multilingual AI help • Type or speak in your language.</small></div><a className="phone-sample-link" href="/sample-card">Open a sample card</a></div>
      <p className="photo-story-delivery">Made by you. Opened on their phone. Shared with one link.</p>
    </div>
    <div ref={demo} className="phone-demo">
      <div className="phone-demo-photo">
        <img className="phone-hand" src="/phone-in-living-room-v2.png" width="1024" height="1536" alt="A hand holding a digital message card on a phone, with a softly blurred living room behind it" fetchPriority="high"/>
        <div className={"phone-demo-screen stage-"+stage}>
          <div className="phone-demo-brand">dmc <span>✦</span></div>
          <div className="phone-demo-content">
            <div className="phone-demo-video-page" aria-hidden={stage!==2}>
              <video ref={video} src="/demo/birthday-approved-girl-v7.mp4" poster="/demo/birthday-preview-v1.jpg" muted={!sound} playsInline preload="auto" onLoadedData={()=>setReady(true)} onTimeUpdate={event=>setTime(event.currentTarget.currentTime)} onEnded={()=>setStage(0)} aria-label="Example birthday video"/>
              <div className="phone-demo-subtitle">{caption}</div>
            </div>
            <div className={"phone-demo-message "+(stage===2 && ready ? "turning" : "")} style={{animationPlayState:playing ? "running" : "paused"}} onAnimationEnd={()=>setTurned(true)} aria-hidden={stage===0 || (stage===2 && turned)}><span>FOR SOMEONE SPECIAL</span><h2>You make life<br/>more beautiful.</h2><p>A little reminder that you are loved. Today and always.</p><i>With love, Alex</i></div>
            {stage < 2 && <div className={"phone-demo-cover "+(stage===1 ? "turning" : "")} style={{animationPlayState:playing ? "running" : "paused"}} aria-hidden={stage===1}><div className="gift-cover"><img src="/occasions-watercolor/single-bloom.webp" width="720" height="960" alt="A single pink watercolor poppy with a fine gold border"/><span className="gift-heading">Just for you</span></div><p>A little something for you</p></div>}
          </div>
          <p className="phone-demo-caption">{["A card, just for you", "Words from the heart", "A message brought to life"][stage]}</p>
        </div>
        {stage === 2 && ready && (turned || reducedMotion) && time > 0.15 && <div className="photo-story-source" aria-label="Illustration of turning a still portrait into a video"><img src="/demo/birthday-preview-v1.jpg" width="360" height="640" alt="Still frame of the sample portrait"/><span>Start with<br/><strong>one photo</strong></span><svg className="photo-story-arrow" viewBox="0 0 60 45" fill="none" aria-hidden="true"><path d="M3 40C25 43 42 31 48 8M36 15L49 5L56 20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></div>}
      </div>
      <div className="phone-demo-controls"><span>Photo → talking video → a card to keep</span><button type="button" onClick={()=>setPlaying(!enabled)}>{playing ? "Pause demo" : "Play demo"}</button><button type="button" onClick={()=>{setStage(0);setPlaying(true);}}>Replay</button><button type="button" aria-pressed={sound} onClick={()=>{if(!sound){setStage(2);setPlaying(true);}setSound(!sound);}}>{sound ? "Mute sample" : "Hear sample"}</button></div>
      <p className="phone-demo-note">Illustrative demo · Portrait shown is a still from the sample video · Sound starts only when you choose</p>
    </div>
  </section>;
}

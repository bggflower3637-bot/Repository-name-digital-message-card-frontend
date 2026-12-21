import React, {useEffect, useState} from "react";
import "./GiftCard.css";
import {MusicCredit} from "./MusicLibrary";

export const defaultCard = {id:"champagne-rose", version:1, title:"Just for you", message:""};
export const sampleCard = {...defaultCard, message:"A little reminder that you are loved. Wishing you a beautiful day."};

export function CardCover({card=defaultCard}) {
  return <div className="gift-cover">
    <img data-assistant-cover={card.id==="pink-poppy"?"pink-poppy":"champagne-rose"} src={card.id==="pink-poppy"?"/occasions-watercolor/single-bloom.webp":"/champagne-rose-v1.webp"} width="720" height="960" alt={card.id==="pink-poppy"?"Pink watercolor poppy with a fine gold border":"Champagne watercolor roses with a fine gold border"} />
    <span className={Array.from(card.title).reduce((n,c)=>n+(c.charCodeAt(0)>255?2:1),0)>60 ? "gift-heading dense" : Array.from(card.title).length > 26 ? "gift-heading long" : "gift-heading"}>{card.title}</span>
  </div>;
}

export function GiftCard({card, senderName, recipientName, videoUrl,musicCredit,onOpen}) {
  const [open,setOpen] = useState(false);
  return <div className="gift-experience">
    {!open ? <button className="gift-closed" onClick={()=>{setOpen(true);onOpen?.();}} aria-label="Open your card">
      <CardCover card={card}/><span className="gift-open-label">Tap to open your card</span>
    </button> : <div className="gift-inside">
      <div className="gift-opened-cover" aria-hidden="true"><CardCover card={card}/></div>
      <section aria-label="Your personal message">
        {recipientName && <h1>For {recipientName}</h1>}
        <p className="gift-message">{card.message}</p>
        {senderName && <p>With love, {senderName}</p>}
        {videoUrl && <video controls playsInline preload="none" src={videoUrl} aria-label="Play your personal video"/>}
        {musicCredit&&<MusicCredit track={musicCredit}/>}
        <button type="button" onClick={()=>setOpen(false)}>See the cover again</button>
      </section>
    </div>}
  </div>;
}

export default function RecipientCard({apiBase}) {
  const sample=window.location.pathname === "/sample-card";
  const compare=new URLSearchParams(window.location.search).has("compare");
  const [data,setData]=useState(sample ? {card:sampleCard,senderName:"DMC Greetings",recipientName:"You",videoUrl:"/collection/warm-study.mp4"} : null);
  const [error,setError]=useState("");
  const [token,setToken]=useState(()=>window.location.hash.slice(1));
  useEffect(()=>{const changed=()=>setToken(window.location.hash.slice(1));window.addEventListener("hashchange",changed);return()=>window.removeEventListener("hashchange",changed);},[]);
  useEffect(()=>{
    if(sample)return;
    const controller=new AbortController();
    setData(null);setError("");
    if(!/^[a-f0-9]{64}$/.test(token)){setError("Please use the complete card link from your email.");return;}
    fetch(apiBase+"/cards/"+token,{signal:controller.signal,cache:"no-store",referrerPolicy:"no-referrer"})
      .then(async response=>{if(!response.ok)throw Error("This card is not available yet. Please check the link or contact the sender.");return response.json();})
      .then(setData).catch(e=>{if(e.name!=="AbortError")setError(e.message);});
    return()=>controller.abort();
  },[apiBase,sample,token]);
  return <main className="gift-page">
    {sample && <p className="gift-sample-note">Public design sample · The video is a layout study, not a generated customer video.</p>}
    {error && <p role="alert">{error}</p>}
    {!data&&!error&&<p role="status">Opening your card…</p>}
    {data && (compare ? <div className="gift-comparison">
      <section><h2>Before payment</h2><CardCover card={data.card}/></section>
      <section><h2>Recipient’s card</h2><GiftCard key={token} {...data}/></section>
    </div> : <GiftCard key={token} {...data}/>)}
    {sample&&<a href="/card-studio#create-card">Create your own card</a>}
  </main>;
}

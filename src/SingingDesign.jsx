import React from 'react';
import {singers,savedPerformances,performer} from './SingingLibrary';
import SingingSong from './SingingSong';
import songs from './singing-songs.json';
function SingerIcon({photo}){return <svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="29" strokeOpacity=".25"/>{photo?<><rect x="13" y="14" width="27" height="36" rx="3"/><circle cx="26.5" cy="26" r="5"/><path d="M18 42c1-10 16-10 17 0M44 26v15M44 28l9-3v13"/><ellipse cx="41" cy="43" rx="3" ry="2"/><ellipse cx="50" cy="40" rx="3" ry="2"/></>:<><rect x="24" y="13" width="12" height="24" rx="6"/><path d="M19 30v2a11 11 0 0 0 22 0v-2M30 43v8M23 51h14M44 17l2-5 2 5 5 2-5 2-2 5-2-5-5-2zM16 15v10"/><ellipse cx="13" cy="27" rx="3" ry="2"/></>}</svg>;}
function ChoiceMark(){return <span className="singing-choice-mark" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none"><path d="m5 10 3 3 7-7"/></svg></span>;}
export default function SingingDesign({onLyricsStep,prior,value,allowKpopCheckout=false,onChange,photo,photoUrl,consent,onPhoto,onConsent,restoring=false,notice='',error='',apiBase,reviewToken,savedCards=[],onNew,onView,onResume,onStageChange}){
 const pet=value.photoSubject==='pet';
 const step=value.step||'choose';
 const artist=performer(value);
 const group=artist?.group||value.collection||'K-pop';
 return <section className="simple-making singing-design" id="create-card" tabIndex={-1} aria-label="Create your singing card">
  <div className="simple-mode-line"><span>SINGING CARD</span><p>Step 2 / {step==='library'?'Your singing cards':value.job?'Your performance':step==='photo'?pet?'Add your pet photo':'Add your photo':step==='character'?'Choose your '+group+' singer':step==='song'?'Choose your song':'Choose your singer'}</p></div>
  <div className="singing-design-paper"><p className="simple-kicker">A LITTLE SONG. A PERSONAL GIFT.</p><h2>{step==='library'?'Your singing cards.':value.job?'Your singing card.':step==='photo'?pet?'Add your pet photo.':'Add your photo.':step==='character'?'Your '+group+' singer.':step==='song'?'A song, just for you.':'Who will sing?'}</h2><p>{step==='library'?'Open a saved card, or start a fresh song.':value.job?'View your saved performance and its progress.':step==='photo'?pet?'Choose one dog or cat facing the camera, with its eyes and muzzle clearly visible. A generated voice will sing your lyrics.':'Choose a clear, front-facing portrait for your singing card.':step==='character'?'Choose the virtual performer for your celebration.':step==='song'?'Choose a feeling, then make the lyrics your own.':'Choose your portrait, your pet or a virtual performer.'}</p>
   {step==='library'&&<div className="singing-library">
    <button type="button" className="simple-button" onClick={onNew}>Create a new singing card</button>
    {onResume&&<button type="button" className="simple-button" onClick={onResume}>Continue my draft</button>}
    <div className="singing-saved-cards" role="group" aria-label="Saved singing cards">{savedPerformances().map(card=><article key={card.orderId}>
     {card.source==='character'&&performer(card)&&<img src={performer(card).portrait} alt={performer(card).name}/>}
     <h3>{card.source==='character'?performer(card)?.group+' singer · '+performer(card)?.name:card.photoSubject==='pet'?'My pet':'My photo'}</h3>
     <p>{songs.find(s=>s.id===card.songId)?.name}</p>
     <a className="simple-button" href={'/success?flow=singing&order_id='+card.orderId+'#session_id='+encodeURIComponent(card.token)}>{card.ready?'View my singing card':'Check saved production'}</a>
    </article>)}{savedCards.map(card=><article key={card.job.jobId}><h3>{card.source==='character'?performer(card)?.group+' singer · '+performer(card)?.name:card.photoSubject==='pet'?'My pet':'My photo'}</h3><p>{songs.find(song=>song.id===card.songId)?.name||'Singing card'}</p><p>{card.lyrics}</p><button type="button" className="simple-button" onClick={()=>onView(card)}>{card.job.status==="completed"?"View my singing card":"Check saved production"}</button></article>)}</div>
   </div>}
   {value.lyrics&&!value.job&&!['song','library'].includes(step)&&<section className="singing-lyric-preview" aria-label="Your lyric draft"><h3>Your lyric draft</h3><label htmlFor="singing-lyrics">Your lyrics</label><textarea id="singing-lyrics" rows={5} maxLength={180} value={value.lyrics} onChange={event=>onChange({...value,lyrics:event.target.value,lyricsConsent:false})}/><p className="singing-preview-note">Your draft is saved here. You can choose your singer and song next.</p></section>}
   {step==='choose'&&<div className="singing-sources" role="group" aria-label="Choose your singer">
    <button type="button" aria-pressed={value.source==='photo'&&!pet} onClick={()=>onChange({...value,source:'photo',photoSubject:undefined,singerId:undefined,gender:value.gender||'Female',step:'photo'})}><span className="singing-source-icon"><SingerIcon photo/></span>{value.source==='photo'&&!pet&&<ChoiceMark/>}<strong>My photo</strong><small>Turn your portrait into a singing card.</small></button>
    <button data-pet="" type="button" aria-pressed={pet} onClick={()=>onChange({...value,source:'photo',photoSubject:'pet',singerId:undefined,gender:value.gender||'Female',step:'photo'})}><span className="singing-source-icon"><svg aria-hidden="true" width="56" height="56" viewBox="0 0 64 64" fill="currentColor"><ellipse cx="11" cy="27" rx="6" ry="8"/><ellipse cx="24" cy="15" rx="6" ry="9"/><ellipse cx="40" cy="15" rx="6" ry="9"/><ellipse cx="53" cy="27" rx="6" ry="8"/><path d="M15 44Q32 13 49 44C57 61 40 54 32 53S7 61 15 44"/></svg></span>{pet&&<ChoiceMark/>}<strong>My pet</strong><small>Let your dog or cat sing your lyrics.</small></button>
    {['K-pop','Global Pop'].map(collection=><button type="button" key={collection} aria-pressed={value.source==='character'&&group===collection}
      onClick={()=>onChange({...value,source:'character',photoSubject:undefined,step:'character',collection,
       ...(artist?.group===collection?{}:{singerId:undefined,gender:undefined})})}>
      <span className="singing-cast">{singers.filter(s=>s.group===collection).slice(0,2).map(s=><img key={s.id} src={s.portrait} alt=""/>)}</span>
      {value.source==='character'&&group===collection&&<ChoiceMark/>}<strong>{collection} singer</strong><small>Choose from 10 virtual performers.</small>
    </button>)}
   </div>}
   {step==='photo'&&<div className="singing-photo-step">
    {restoring&&<p role="status">Restoring your saved portrait…</p>}
    {photoUrl&&<img className="singing-portrait-preview" src={photoUrl} alt={pet?'Your singing pet':'Your singing portrait'}/>}
    <label data-assistant-photo-action={photo?"change":"choose"} className="singing-upload-label" htmlFor="singing-photo"><span className="singing-source-icon"><SingerIcon photo/></span><strong>{pet?(photo?'Change pet photo':'Choose pet photo'):photo?'Change your photo':'Choose a photo'}</strong><small>JPG, PNG or WebP · Up to 10 MB</small></label>
    <input className="singing-file-input" id="singing-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>onPhoto(e.target.files?.[0])}/>
    <p id="singing-photo-next" className="singing-next-hint">{restoring?'Please wait while your saved photo is restored.':!photo?'Choose a photo first, then confirm permission to continue.':!consent?'Confirm photo permission below to choose your song.':'Your photo is ready. Choose your song below.'}</p>
    {photo&&<label className="singing-permission"><input type="checkbox" checked={consent} onChange={e=>onConsent(e.target.checked)}/>I have permission to use this {pet?'pet photo':'photo'} in an AI-generated singing video.</label>}
    {photo&&consent&&<p role="status" className="singing-photo-ready">Your photo is ready for your singing card.</p>}
    {notice&&<p role="status">{notice}</p>}{error&&<p role="alert" className="simple-error">{error}</p>}
   </div>}
   {step==='character'&&<>
    <p id="singing-singer-next" className="singing-next-hint">{artist?artist.name+' selected.':'Tap a portrait to choose your singer.'}</p>
    <div className="singing-performers" role="group" aria-label={'Choose your '+group+' singer'}>
     {singers.filter(s=>s.group===group).map(s=><button type="button" key={s.id}
       aria-label={['jae','aria'].includes(s.id)?s.gender:s.name+' · '+s.gender} aria-description={s.name}
       aria-pressed={artist?.id===s.id} onClick={()=>onChange({...value,gender:s.gender,singerId:s.id})}>
      <img src={s.portrait} alt={s.name}/>{artist?.id===s.id&&<ChoiceMark/>}<strong>{s.name}</strong><small>{s.gender}</small>
     </button>)}
    </div>
   </>}
   {['photo','character'].includes(step)&&<button type="button" className="simple-button singing-continue" aria-describedby={step==='photo'?'singing-photo-next':'singing-singer-next'} disabled={step==='photo'?(!photo||!consent||restoring):!artist} onClick={()=>onChange({...value,step:'song'})}>Choose my song</button>}
   {step==='song'&&<SingingSong onLyricsStep={onLyricsStep} prior={prior} allowKpopCheckout={allowKpopCheckout} photoUrl={photoUrl} value={value} onChange={onChange} photo={photo} consent={consent} apiBase={apiBase} reviewToken={reviewToken} generationEnabled={!!reviewToken} onStageChange={onStageChange}/>}
   {!['song','library'].includes(step)&&<p className="singing-preview-note">Singing card preview · Choose your singer, then personalize the lyrics.</p>}
  </div>
 </section>;
}

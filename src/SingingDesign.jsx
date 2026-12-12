import React from 'react';
function SingerIcon({photo}){return <svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="29" strokeOpacity=".25"/>{photo?<><rect x="13" y="14" width="27" height="36" rx="3"/><circle cx="26.5" cy="26" r="5"/><path d="M18 42c1-10 16-10 17 0M44 26v15M44 28l9-3v13"/><ellipse cx="41" cy="43" rx="3" ry="2"/><ellipse cx="50" cy="40" rx="3" ry="2"/></>:<><rect x="24" y="13" width="12" height="24" rx="6"/><path d="M19 30v2a11 11 0 0 0 22 0v-2M30 43v8M23 51h14M44 17l2-5 2 5 5 2-5 2-2 5-2-5-5-2zM16 15v10"/><ellipse cx="13" cy="27" rx="3" ry="2"/></>}</svg>;}
function ChoiceMark(){return <span className="singing-choice-mark" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none"><path d="m5 10 3 3 7-7"/></svg></span>;}
export default function SingingDesign({value,onChange}){
 return <section className="simple-making singing-design" id="create-card" tabIndex={-1} aria-label="Create your singing card">
  <div className="simple-mode-line"><span>SINGING CARD</span><p>Step 2 / Choose your singer</p></div>
  <div className="singing-design-paper"><p className="simple-kicker">A LITTLE SONG. A PERSONAL GIFT.</p><h2>Who will sing?</h2><p>Your own photo, or a K-pop character created for your card.</p>
   <div className="singing-sources" role="group" aria-label="Choose your singer">
    <button type="button" aria-pressed={value.source==='photo'} onClick={()=>onChange({...value,source:'photo'})}><span className="singing-source-icon"><SingerIcon photo/></span>{value.source==='photo'&&<ChoiceMark/>}<strong>My photo</strong><small>Turn your portrait into a singing card.</small></button>
    <button type="button" aria-pressed={value.source==='character'} onClick={()=>onChange({...value,source:'character'})}><span className="singing-source-icon"><SingerIcon/></span>{value.source==='character'&&<ChoiceMark/>}<strong>K-pop singer</strong><small>A virtual performer, made for your celebration.</small></button>
   </div>
   {value.source==='character'&&<div className="singing-performers" role="group" aria-label="Choose your K-pop singer">{['Male','Female'].map(gender=><button type="button" key={gender} aria-pressed={value.gender===gender} onClick={()=>onChange({...value,gender})}>{gender}</button>)}</div>}
   <p className="singing-preview-note">Design preview · Singing card creation is not available yet.</p>
  </div>
 </section>;
}

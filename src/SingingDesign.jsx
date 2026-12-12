import React from 'react';
export default function SingingDesign({value,onChange}){
 return <section className="simple-making singing-design" id="create-card" tabIndex={-1} aria-label="Create your singing card">
  <div className="simple-mode-line"><span>SINGING CARD</span><p>Step 2 / Choose your singer</p></div>
  <div className="singing-design-paper"><p className="simple-kicker">A LITTLE SONG. A PERSONAL GIFT.</p><h2>Who will sing?</h2><p>Your own photo, or a K-pop character created for your card.</p>
   <div className="singing-sources" role="group" aria-label="Choose your singer">
    <button type="button" aria-pressed={value.source==='photo'} onClick={()=>onChange({...value,source:'photo'})}><span aria-hidden="true">▧ ♪</span><strong>My photo</strong><small>Turn your portrait into a singing card.</small></button>
    <button type="button" aria-pressed={value.source==='character'} onClick={()=>onChange({...value,source:'character'})}><span aria-hidden="true">✧ ♪</span><strong>K-pop singer</strong><small>A virtual performer, made for your celebration.</small></button>
   </div>
   {value.source==='character'&&<div className="singing-performers" role="group" aria-label="Choose your K-pop singer">{['Male','Female'].map(gender=><button type="button" key={gender} aria-pressed={value.gender===gender} onClick={()=>onChange({...value,gender})}>{gender}</button>)}</div>}
   <p className="singing-preview-note">Design preview · Singing card creation is not available yet.</p>
  </div>
 </section>;
}

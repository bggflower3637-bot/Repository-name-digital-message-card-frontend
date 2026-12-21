import React from 'react';
import {backgroundFor,backgrounds,backgroundSource} from './MediaChoices';
import {musicFor} from './MusicLibrary';
import './ClassicPreview.css';

export default function ClassicPreview({plan}){
 const id=backgroundFor(plan),scene=backgrounds[id];
 return <section className="classic-preview" aria-labelledby="classic-preview-title">
  <span className="simple-kicker">YOUR CARD</span>
  <h3 id="classic-preview-title">Preview</h3>
  <div className="classic-frame" data-card-preview="true">
   <video key={id} preload="metadata" playsInline muted loop controls poster={scene.poster?'/video-library/'+scene.poster:undefined}
    src={backgroundSource(id)+'#t=0.1'} aria-label="Preview background"/>
   <blockquote tabIndex={0} dir="auto">{plan.message}</blockquote>
  </div>
  <div className="classic-summary">
   <div><small>Music</small><strong>{plan.musicEnabled?musicFor(plan).name:'No background music'}</strong></div>
   <div><small>Background</small><strong>{scene.name}</strong></div>
  </div>
  {plan.message!==plan.script&&<details><summary>Spoken words</summary><p dir="auto">{plan.script}</p></details>}
  <p className="classic-caption">Play the scene to see your words over the background. Listen to the music above. Narration and timed subtitles are added during production.</p>
 </section>;
}

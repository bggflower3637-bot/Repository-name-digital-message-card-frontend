import React,{useRef,useState,useId} from 'react';
import tracks from './music-catalog.json';
import {collection} from './CollectionStudio';
import './MediaLibrary.css';
export const musicMoods={happy:'Happy & fun',energetic:'Fast & energetic',gentle:'Slow & gentle',warm:'Warm & heartfelt',romantic:'Romantic',comfort:'Comfort & peace'};
export function musicFor(plan){return tracks.find(t=>t.id===plan.musicId)||{id:plan.tone,name:collection[plan.tone]?.name||collection.warm.name,src:'/collection/'+(collection[plan.tone]?plan.tone:'warm')+'.mp3'};}
export function musicSource(track){return track.src||'/music-library/'+track.file;}
export function soloMusic(event){event.currentTarget.closest('.media-choices')?.querySelectorAll('audio').forEach(audio=>{if(audio!==event.currentTarget)audio.pause();});}
export function MusicCredit({track}){return track.artist?<small className="media-credit">“{track.name}” — {track.artist} · <a href={track.licenseUrl} target="_blank" rel="noreferrer">{track.license}</a> · <a href={track.source} target="_blank" rel="noreferrer">Source</a>. Excerpt edited and mixed beneath speech.</small>:null;}
export default function MusicLibrary({plan,onChange}){
 const group=useId(),selected=musicFor(plan),[mood,setMood]=useState(selected.category||({playful:'happy',calm:'gentle',sympathy:'comfort'}[plan.tone]||plan.tone||'warm')),root=useRef(null);
 const choose=id=>onChange({...plan,musicId:id,musicEnabled:true,musicReason:'You chose this instrumental for your card.'});
 const songs=tracks.filter(t=>t.category===mood);
 const pages=Math.ceil(songs.length/2);
 const [page,setPage]=useState(0);
 function browse(next){
  const list=root.current;
  list.scrollTo({left:list.clientWidth*next,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 return <section className="media-library" aria-label="Music library">
  <div className="music-pager">
   <h4>Find your music</h4>
   <button type="button" aria-label="Previous tracks" disabled={!page} onClick={()=>browse(page-1)}>‹</button>
   <span aria-live="polite">{page+1} / {pages}</span>
   <button type="button" aria-label="Next tracks" disabled={page===pages-1} onClick={()=>browse(page+1)}>›</button>
  </div>
  <div className="media-category-buttons" role="group" aria-label="Music moods">
   {Object.entries(musicMoods).map(([id,label])=><button type="button" key={id} aria-pressed={mood===id}
    onClick={()=>{if(id!==mood){setMood(id);setPage(0);}}}>{label}</button>)}
  </div>
  <ol key={mood} ref={root} className="music-track-list" onScroll={e=>{
   const list=e.currentTarget;
   if(list.clientWidth)setPage(Math.max(0,Math.min(pages-1,Math.round(list.scrollLeft/list.clientWidth))));
  }}>
   {songs.map(t=><li key={t.id} className={selected.id===t.id?'selected':''}>
    <label><input type="radio" name={group} checked={selected.id===t.id} onChange={()=>choose(t.id)}/>
     <span>{t.name}<small>{t.artist}</small></span>
    </label>
    <audio controls preload="none" src={musicSource(t)} aria-label={'Preview '+t.name} onPlay={soloMusic}/>
   </li>)}
  </ol>
  <MusicCredit track={selected}/>
 </section>;
}

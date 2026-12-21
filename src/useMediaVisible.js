import {useEffect,useState} from 'react';

// Observe the element rather than measuring layout on each scroll event.
export default function useMediaVisible(ref){
 const [visible,setVisible]=useState(()=>typeof IntersectionObserver==='undefined');
 useEffect(()=>{
  let inView=typeof IntersectionObserver==='undefined';
  const update=()=>setVisible(inView&&!document.hidden);
  const observer=inView?null:new IntersectionObserver(entries=>{
   inView=entries[entries.length-1].isIntersecting;
   update();
  });
  observer?.observe(ref.current);
  document.addEventListener('visibilitychange',update);
  return ()=>{
   observer?.disconnect();
   document.removeEventListener('visibilitychange',update);
  };
 },[ref]);
 return visible;
}

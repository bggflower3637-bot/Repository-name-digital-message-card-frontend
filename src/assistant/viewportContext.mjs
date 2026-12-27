import controls from './viewport-controls.json';
// Send registered UI IDs only; never text fields, contact details, files or pixels.
export function viewportContext(root=document){
 const win=root.defaultView||window,view=win.visualViewport;
 const y=view?.offsetTop||0,x=view?.offsetLeft||0;
 const right=x+(view?.width||win.innerWidth),end=y+(view?.height||win.innerHeight);
 const modal=root.querySelector?.('.simple-app [data-card-preview][data-expanded=true]');
 const panel=root.querySelector?.('.conversation-window:not(.collapsed)');
 const box=modal?null:panel?.getBoundingClientRect();
 const visible=[],above=[],below=[],selected=[],disabled=[];
 for(const [id,{selector}] of Object.entries(controls)){
  for(const el of root.querySelectorAll('.simple-app '+selector.split(',').join(', .simple-app '))){
   if(modal&&!modal.contains(el))continue;
   let hidden=false;for(let n=el;n&&n!==root.documentElement;n=n.parentElement){const s=win.getComputedStyle(n);if(n.hidden||n.getAttribute('aria-hidden')==='true'||s.display==='none'||s.visibility==='hidden'||s.opacity==='0'){hidden=true;break;}}
   if(hidden)continue;
   const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
   let startY=y,endY=end;
   const center=(Math.max(x,r.left)+Math.min(right,r.right))/2;
   if(box&&center>=box.left&&center<=box.right){
    // A floating panel can leave usable space on both sides.
    const belowPanel=panel.dataset?.placed
     ? Math.min(end,r.bottom)-Math.max(box.bottom,r.top,y)>Math.min(box.top,r.bottom,end)-Math.max(y,r.top)
     : panel.classList.contains('at-top');
    if(belowPanel)startY=Math.max(y,box.bottom);
    else endY=Math.min(end,box.top);
   }
   let top=Math.max(startY,r.top),bottom=Math.min(endY,r.bottom);
   for(let parent=el.parentElement;parent;parent=parent.parentElement){if(/hidden|clip|auto|scroll/.test(win.getComputedStyle(parent).overflowY)){const pr=parent.getBoundingClientRect();if(pr.height){top=Math.max(top,pr.top);bottom=Math.min(bottom,pr.bottom);}}}
   const overlap=bottom-top;
   if(r.right<=x||r.left>=right)continue;
   const min=Math.min(20,r.height*.3);
   const bucket=overlap>=min?visible:r.bottom<startY+min?above:r.top>endY-min?below:null;
   if(bucket===visible&&root.elementFromPoint){
    // Do not recommend a button covered by a sticky header or a modal.
    const hit=root.elementFromPoint((Math.max(x,r.left)+Math.min(right,r.right))/2,(top+bottom)/2);
    if(hit&&!el.contains(hit)&&!hit.contains(el))continue;
   }
   if(!bucket)continue;if(!bucket.includes(id))bucket.push(id);
   if(bucket===visible){if(el.matches('[aria-pressed="true"],:checked')||el.classList.contains('selected'))selected.push(id);if(el.matches(':disabled,[aria-disabled="true"]'))disabled.push(id);}
  }
 }
 return {visible:visible.slice(0,32),above:above.filter(id=>!visible.includes(id)).slice(0,32),below:below.filter(id=>!visible.includes(id)).slice(0,32),selected:[...new Set(selected)],disabled:[...new Set(disabled)]};
}

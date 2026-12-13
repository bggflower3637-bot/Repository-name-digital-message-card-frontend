import controls from './viewport-controls.json';
// Send registered UI IDs only; never text fields, contact details, files or pixels.
export function viewportContext(root=document){
 const win=root.defaultView||window,w=win.innerWidth,h=win.visualViewport?.height||win.innerHeight;
 const visible=[],above=[],below=[],selected=[],disabled=[];
 for(const [id,{selector}] of Object.entries(controls)){
  for(const el of root.querySelectorAll('.simple-app '+selector.split(',').join(', .simple-app '))){
   let hidden=false;for(let n=el;n&&n!==root.documentElement;n=n.parentElement){const s=win.getComputedStyle(n);if(n.hidden||n.getAttribute('aria-hidden')==='true'||s.display==='none'||s.visibility==='hidden'||s.opacity==='0'){hidden=true;break;}}
   if(hidden)continue;
   const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
   let top=Math.max(0,r.top),bottom=Math.min(h,r.bottom);
   for(let parent=el.parentElement;parent;parent=parent.parentElement){if(/hidden|clip|auto|scroll/.test(win.getComputedStyle(parent).overflowY)){const pr=parent.getBoundingClientRect();if(pr.height){top=Math.max(top,pr.top);bottom=Math.min(bottom,pr.bottom);}}}
   const overlap=bottom-top;
   let bucket=r.bottom<=0?above:r.top>=h?below:overlap>=Math.min(20,r.height*.3)&&r.right>0&&r.left<w?visible:null;
   if(!bucket)continue;if(!bucket.includes(id))bucket.push(id);
   if(bucket===visible){if(el.matches('[aria-pressed="true"],:checked')||el.classList.contains('selected'))selected.push(id);if(el.disabled)disabled.push(id);}
  }
 }
 return {visible:visible.slice(0,32),above:above.filter(id=>!visible.includes(id)).slice(0,32),below:below.filter(id=>!visible.includes(id)).slice(0,32),selected:[...new Set(selected)],disabled:[...new Set(disabled)]};
}

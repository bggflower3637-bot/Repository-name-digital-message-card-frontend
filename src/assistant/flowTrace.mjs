const events=[];
// Bounded in-memory diagnostics. Never collect text, files, contact data or tokens.
export function traceFlow(event,{reason='',stage='',target='',revision=0,result=''}={}) {
 const clean=value=>String(value).replace(/[^a-zA-Z0-9_:-]/g,'').slice(0,60);
 events.push({at:Date.now(),event:clean(event),reason:clean(reason),stage:clean(stage),target:clean(target),revision:Number.isFinite(revision)?revision:0,result:clean(result)});
 if(events.length>150)events.splice(0,events.length-150);
}
export function readFlowTrace(){return events.map(e=>({...e}));}

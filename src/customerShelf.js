const key='dmc:my-cards-session';
export function currentCustomer(){
 try{
  const session=JSON.parse(sessionStorage.getItem(key));
  if(session?.until>Date.now()&&session.token)return session;
 }catch{}
 return null;
}
export function rememberCustomer(session){
 if(session)sessionStorage.setItem(key,JSON.stringify(session));
 else sessionStorage.removeItem(key);
}
export async function shelfRequest(base,path='',{method='GET',data,session=currentCustomer(),version,keepPhoto,signal}={}){
 const headers={};
 if(keepPhoto)headers['X-Keep-Portrait']='1';
 if(session)headers.Authorization='Bearer '+session.token;
 if(version)headers['If-Match']=version;
 const json=data&&!(data instanceof FormData);
 if(json)headers['Content-Type']='application/json';
 const r=await fetch(base+'/my-cards'+path,{method,headers,body:json?JSON.stringify(data):data,
  signal:signal?AbortSignal.any([signal,AbortSignal.timeout(35000)]):AbortSignal.timeout(35000),cache:'no-store',redirect:'error'});
 if(!r.ok){
  const message={400:'Check the email address or the card details.',401:path==='/login'?'Check the code or request a new one.':'Your session ended. Sign in again.',
   409:'This card changed elsewhere. Reopen it before saving.',413:'Storage limit reached. Try a smaller photo or remove an old draft.',
   429:'Please wait before requesting another code.',503:'My Cards is temporarily unavailable. Please try again.'};
  throw Object.assign(Error(message[r.status]||'Unable to open or save this card. Please try again.'),{status:r.status});
 }
 if(r.status===204)return;
 return path.includes('/image?')?r.blob():r.json();
}
export async function uploadDraft(base,session,card,photo,version='',keepPhoto=false){
 const data=new FormData();
 data.set('version',version);
 data.set('card',JSON.stringify({product:card.product,content:card.content}));
 if(photo&&!keepPhoto)data.set('photo',photo,'portrait');
 return shelfRequest(base,'/drafts/'+card.id,{session,method:'PUT',data,keepPhoto});
}
export function readyToReview(card){
 const c=card.content;
 if(!c)return false;
 if(card.product==='quick')return c.previewed;
 if(card.product==='photo')return c.hasPhoto&&!!c.draft?.message&&!c.editing&&(c.photoSubject==='pet'||!!c.draft.photoVoice);
 const s=c.singing;
 return !!(s?.songId&&s.lyrics?.trim()&&(s.source==='photo'?c.hasPhoto:s.singerId));
}

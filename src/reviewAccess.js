const KEY='dmc:review-access';
const valid=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
export function readReviewAccess(){
 try{
  const params=new URLSearchParams(window.location.hash.slice(1)),link=params.get('review');
  if(valid(link)){
   sessionStorage.setItem('dmc:review-token',link);
   localStorage.setItem(KEY,JSON.stringify({token:link,expiresAt:Date.now()+24*60*60*1000}));
   params.delete('review');window.history.replaceState(null,'',window.location.pathname+window.location.search+(params.toString()?'#'+params.toString():'#create-with-ai'));return link;
  }
  const session=sessionStorage.getItem('dmc:review-token');if(valid(session)){if(!localStorage.getItem(KEY))localStorage.setItem(KEY,JSON.stringify({token:session,expiresAt:Date.now()+24*60*60*1000}));return session;}
  const saved=JSON.parse(localStorage.getItem(KEY)||'null');
  if(saved&&valid(saved.token)&&Number.isFinite(saved.expiresAt)&&saved.expiresAt>Date.now()){sessionStorage.setItem('dmc:review-token',saved.token);return saved.token;}
  localStorage.removeItem(KEY);
 }catch{}
 return '';
}

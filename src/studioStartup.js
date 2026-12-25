const checkoutKey='dmc:checkout-return';
export function leaveForCheckout(url){
 // Keep only a short-lived marker in this tab. No copy of the card or payment data.
 sessionStorage.setItem(checkoutKey,String(Date.now()));
 try{window.location.assign(url);}catch(error){clearCheckoutReturn();throw error;}
}
export function clearCheckoutReturn(){try{sessionStorage.removeItem(checkoutKey);}catch{}}
export function returningFromCheckout(){
 try{
  const age=Date.now()-Number(sessionStorage.getItem(checkoutKey));
  return age>=0&&age<86400000&&['/','/card-studio','/card-studio/','/cancel'].includes(location.pathname)
   &&!location.hash.includes('request=')&&new URLSearchParams(location.search).get('source')!=='doordash';
 }catch{return false;}
}
// Runs once at document startup, before React or navigation-type detection.
export function resetStudioInputs(){
 if(returningFromCheckout())return;
 clearCheckoutReturn();
 try{
  const saved=JSON.parse(sessionStorage.getItem('dmc:simple-draft')||'null')||{};
  const cards=[...(saved.singing?.job?[saved.singing]:[]),...(Array.isArray(saved.singingCards)?saved.singingCards:[])].filter(c=>c?.job?.jobId);
  if(saved.singing?.attemptId&&!saved.singing.job)sessionStorage.setItem('dmc:singing-pending-request',JSON.stringify(saved.singing));
  sessionStorage.setItem('dmc:simple-draft',JSON.stringify({resetOnReload:true,singingCards:cards.filter((card,index)=>cards.findIndex(other=>other.job.jobId===card.job.jobId)===index)}));
 }catch{try{sessionStorage.removeItem('dmc:simple-draft');}catch{}}
}

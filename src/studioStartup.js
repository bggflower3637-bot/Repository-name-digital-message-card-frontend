// Runs once at document startup, before React or navigation-type detection.
export function resetStudioInputs(){
 try{
  const saved=JSON.parse(sessionStorage.getItem('dmc:simple-draft')||'null')||{};
  const cards=[...(saved.singing?.job?[saved.singing]:[]),...(Array.isArray(saved.singingCards)?saved.singingCards:[])].filter(c=>c?.job?.jobId);
  if(saved.singing?.attemptId&&!saved.singing.job)sessionStorage.setItem('dmc:singing-pending-request',JSON.stringify(saved.singing));
  sessionStorage.setItem('dmc:simple-draft',JSON.stringify({resetOnReload:true,singingCards:cards.filter((card,index)=>cards.findIndex(other=>other.job.jobId===card.job.jobId)===index)}));
 }catch{try{sessionStorage.removeItem('dmc:simple-draft');}catch{}}
}

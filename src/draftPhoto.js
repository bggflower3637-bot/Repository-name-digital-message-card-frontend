// The image stays in this browser. A per-tab key avoids sharing drafts across tabs.
function key(){let value=sessionStorage.getItem('dmc:photo-key');if(!value){value=crypto.randomUUID();sessionStorage.setItem('dmc:photo-key',value);}return value;}
function access(mode,operation){return new Promise((resolve,reject)=>{
 if(!globalThis.indexedDB)return reject(Error('Photo storage unavailable'));
 const open=indexedDB.open('dmc-drafts',1);
 open.onupgradeneeded=()=>open.result.createObjectStore('photos');
 open.onerror=()=>reject(open.error);
 open.onsuccess=()=>{const db=open.result;let transaction,request;try{transaction=db.transaction('photos',mode);request=operation(transaction.objectStore('photos'),key());}catch(error){db.close();reject(error);return;}
 transaction.oncomplete=()=>{db.close();resolve(request.result);};transaction.onerror=()=>{db.close();reject(transaction.error);};transaction.onabort=()=>{db.close();reject(transaction.error||Error('Photo storage interrupted'));};};
});}
export const loadDraftPhoto=async()=>{const value=await access('readonly',(store,id)=>store.get(id));if(value&&value.expiresAt<=Date.now()){await saveDraftPhoto(null,false);return null;}return value;};
export const saveDraftPhoto=(file,consent,singing=false,petSinger=false)=>access('readwrite',(store,id)=>file?store.put({file,consent,singing,petSinger,expiresAt:Date.now()+86400000},id):store.delete(id));

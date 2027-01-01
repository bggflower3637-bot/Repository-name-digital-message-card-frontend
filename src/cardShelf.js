// Local to this browser profile. Keep images out of list reads and text-only writes.
let opening;
function database(){
 if(!opening)opening=new Promise((resolve,reject)=>{
  const request=indexedDB.open('dmc-my-cards',1);
  request.onupgradeneeded=()=>{
   request.result.createObjectStore('cards',{keyPath:'id'});
   request.result.createObjectStore('images');
  };
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result;
   db.onversionchange=()=>{db.close();opening=null;};
   resolve(db);
  };
 }).catch(error=>{opening=null;throw error;});
 return opening;
}
async function access(mode,operation){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['cards','images'],mode);
  tx.onabort=()=>reject(tx.error||Error('Storage interrupted'));
  let result;
  try{result=operation(tx.objectStore('cards'),tx.objectStore('images'));}
  catch(error){tx.abort();reject(error);return;}
  tx.oncomplete=()=>resolve(result?.result);
 });
}
export const listCards=()=>access('readonly',cards=>cards.getAll());
export const readImage=id=>access('readonly',(_,images)=>images.get(id));
export const removeCard=id=>access('readwrite',(cards,images)=>{cards.delete(id);images.delete(id);});
export const writeCard=(record,image)=>access('readwrite',(cards,images)=>{
 cards.put(record);
 if(image===null)images.delete(record.id);
 else if(image)images.put(image,record.id);
});
export const names={quick:'Classic',photo:'Talking Photo',singing:'Singing'};
export function cardRecord(id,product,state,photo){
 const {creationStyle,consultations,editing,reviewEditing,classicMedia,draft,photoSubject,singing}=state;
 const isSong=product==='singing';
 const editor=consultations?.[product];
 const words=(isSong?singing.lyrics||singing.lyricStory:
  (editing?editor?.story:draft?.message)||editor?.story||editor?.plan?.message)?.trim();
 if(!words&&!photo&&!(isSong&&singing.singerId))return null;
 // Never archive checkout attempts, addresses, permission flags or conversation history.
 const content={creationStyle,choosing:false,hasPhoto:!!photo};
 if(isSong){
  const {step,source,collection,gender,singerId,songId,lyrics,lyricStory}=singing;
  content.singingSelected=true;
  content.singing={step:source==='photo'&&step==='song'?'photo':step,source,collection,gender,singerId,songId,lyrics,lyricStory};
  if(source==='photo'&&singing.photoSubject==='pet')content.singing.photoSubject='pet';
 }else{
  const {story,music,visual,plan,aiHelp}=editor||{};
  Object.assign(content,{mode:product,consultations:{[product]:{story,music,visual,plan,aiHelp}},
   editing,reviewEditing,draft,photoSubject,previewed:product==='quick'&&state.previewed===true,classicMedia:product==='quick'?classicMedia:undefined});
 }
 return {id,product,updated:Date.now(),title:words?.slice(0,90)||names[product],content};
}

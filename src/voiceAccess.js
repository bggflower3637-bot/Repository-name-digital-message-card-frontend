const KEY='dmc:voice-access';
const LEGACY='dmc:voice-review';
const valid=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const read=(storage,key)=>{try{return window[storage].getItem(key);}catch{return null;}};
const write=(storage,key,value)=>{try{window[storage].setItem(key,value);}catch{}};
export function clearVoiceAccess(){for(const storage of ['localStorage','sessionStorage'])for(const key of [KEY,LEGACY])try{window[storage].removeItem(key);}catch{}}
export function rememberVoiceAccess(code,expiresAt){
 if(!valid(code))return;
 const ceiling=Date.now()+7*24*60*60*1000,serverExpiry=Date.parse(expiresAt);
 const record=JSON.stringify({code,expiresAt:Number.isFinite(serverExpiry)?Math.min(ceiling,serverExpiry):ceiling});
 write('localStorage',KEY,record);write('sessionStorage',KEY,record);
}
export function voiceReviewCode(){
 let link;try{link=new URLSearchParams(window.location.hash.slice(1)).get('voice_review');}catch{}
 let stored;try{stored=JSON.parse(read('localStorage',KEY)||read('sessionStorage',KEY)||'null');}catch{}
 if(valid(link)&&link!==stored?.code){rememberVoiceAccess(link);return link;}
 if(stored){if(valid(stored.code)&&stored.expiresAt>Date.now())return stored.code;clearVoiceAccess();return '';}
 if(valid(link)){rememberVoiceAccess(link);return link;}
 const legacy=read('sessionStorage',LEGACY);
 if(valid(legacy)){rememberVoiceAccess(legacy);return legacy;}
 return '';
}
// Reuse existing approved access; this never creates a new grant or changes its expiry.
export function voiceDeviceLink(){
 const code=voiceReviewCode();
 return code?'https://dmcgreetings.com/card-studio#voice_review='+code:'';
}

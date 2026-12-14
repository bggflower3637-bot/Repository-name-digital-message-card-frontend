// Ignore incidental scroll changes; only redirect speech after a settled move
// to substantially different controls. Stage changes are handled separately.
export function meaningfulScrollChange(before,after){
 const previous=before.split(',').filter(Boolean),next=after.split(',').filter(Boolean);
 if(!previous.length||!next.length)return false;
 const shared=previous.filter(id=>next.includes(id)).length;
 return shared/Math.min(previous.length,next.length)<.5;
}

// Keep this calculation identical in the studio and checkout. Reserve 3s for padding and fade.
export function photoTime(value,subject='person'){
 const text=value.normalize('NFC').trim(),pet=subject==='pet';
 let speech=0;
 for(const [part] of text.matchAll(/[가-힣ぁ-ヿ\p{Script=Han}]|\p{N}+|(?:(?![가-힣ぁ-ヿ\p{Script=Han}])[\p{L}\p{M}])+|[.!?。！？…\n]+|[,،，、:;]+/gu)){
  if(/[가-힣]/.test(part))speech+=.22;
  else if(/[ぁ-ヿ]/.test(part))speech+=.17;
  else if(/\p{Script=Han}/u.test(part))speech+=.27;
  else if(/\p{N}/u.test(part))speech+=part.length*.38;
  else if(/\p{L}/u.test(part))speech+=Math.max(.39,part.length*.076);
  else speech+=/[,،，、:;]/.test(part) ? .16 : .32;
 }
 const seconds=text?Math.ceil((speech+(pet?0:3))*10-1e-7)/10:0;
 const max=pet?10:20,limit=pet?80:160;
 return {seconds,max,limit,over:seconds>max||value.trim().length>limit};
}

export const selectors = {
  card: '.simple-paths', source: '.singing-sources, .singing-library', singer: '.singing-performers',
  photo: '#singing-photo, #simple-photo', permission: '.singing-photo-step .singing-permission, .simple-consent',
  contacts: '#card-request-details', production_details_review: '#production-review-action', story: '.concierge-story-control textarea', message: '.simple-written-message, .concierge-story-control textarea',
  lyrics: '#singing-lyrics', music: '.singing-song-options, .simple-atmosphere',
  lyrics_permission: '.singing-song .singing-permission', result: '.singing-finished-video, #message-preview', open_finished_video: '.singing-open-video', check_video_status: '.singing-check-status', recover_saved_video: '.singing-recover-video',
  error: '#studio-review-error, .simple-error, [role="alert"]', back: '.simple-step-back button'
};
const stages = new Set(['choose','story','message_review','production_review','preview_send','order_status','singing_library','singing_source','singing_singer','singing_photo','singing_lyrics','generating','finished']);
export const interactionSelectors={classic_choice:'.simple-paths > button:nth-child(1)',photo_choice:'.simple-paths > button:nth-child(2)',singing_choice:'.simple-paths > button:nth-child(3)',...selectors};
const flags = ['photo','consent','storyReady','messageReady','musicSelected','singerSelected','lyricsPermission','contactReady','orderNumberReady'];
export function sanitizeDmc(raw = {}) {
  const state = {performerSource:['photo','character'].includes(raw.performerSource)?raw.performerSource:'unselected',stage: stages.has(raw.stage) ? raw.stage : 'choose', product: ['classic','photo','singing'].includes(raw.product) ? raw.product : 'unselected', error: ['input','upload','network','generation','delivery'].includes(raw.error) ? raw.error : ''};
  if(state.product==='singing'){
    if(state.performerSource==='character'){
      if(['K-pop','Global Pop'].includes(raw.collection))state.collection=raw.collection;
      if(typeof raw.singerId==='string'&&/^[a-z]{1,24}$/.test(raw.singerId))state.singerId=raw.singerId;
    }
    if(state.stage==='singing_lyrics'&&['choose','manual','story','generate','writing','review'].includes(raw.lyricsStep))state.lyricsStep=raw.lyricsStep;
    if(typeof raw.songId==='string'&&/^[a-z-]{1,40}$/.test(raw.songId))state.songId=raw.songId;
  }
  if(["person","pet"].includes(raw.photoSubject))state.photoSubject=raw.photoSubject;
  for (const key of flags) state[key] = raw[key] === true;
  if(state.product==='classic'&&state.stage==='message_review'&&['playing','review'].includes(raw.classicPlayback))state.classicPlayback=raw.classicPlayback;
  if(state.product==='classic'){state.classicStep=['story','message','music','details','confirm'].includes(raw.classicStep)?raw.classicStep:'';state.classicReady=raw.classicReady===true;state.nextTarget=['message','music','review','advance_classic'].includes(raw.nextTarget)?raw.nextTarget:'';state.nextControl=['story','contacts','production_details_review','message_preview','classic_next'].includes(raw.nextControl)?raw.nextControl:'';}
  return state;
}
const hint = (id, target, text) => ({id, target, text});
export function nextDmc(state) {
  if (state.error) return hint('error_' + state.error, 'error', 'There is a problem on this step. Let’s check the highlighted message; your work stays here.');
  switch (state.stage) {
    case 'choose': return hint('choose', 'card', 'Choose Classic for a spoken message, Talking photo for a portrait that speaks, or Singing for a personal song.');
    case 'singing_library': return hint('saved_or_new', 'source', 'Choose Create a new singing card to start fresh, or View my singing card to open a saved performance.');
    case 'singing_source': return hint('singing_source', 'source', 'Choose My photo, My pet for a dog or cat, or a K-pop or Global Pop singer.');
    case 'singing_singer': return state.singerSelected ? hint('song_next', 'singer', 'Your singer is selected. Choose my song opens the music and lyrics step.') : hint('singer', 'singer', 'Choose Male or Female, then choose your song.');
    case 'singing_photo':
      if (!state.photo) return hint('upload', 'photo', state.photoSubject==='pet'?'Choose a clear front-facing photo of one dog or cat.':'Choose a clear portrait.');
      if (!state.consent) return hint('permission', 'permission', 'Your photo is selected. Confirm permission to use it, then choose your song.');
      return hint('photo_ready', 'permission', 'Your portrait and permission are ready. Choose my song to continue.');
    case 'singing_lyrics':
      if (!state.musicSelected) return hint('music', 'music', 'Choose a song style first. You can write your own lyrics for it.');
      if(lyricsHint(state)) return hint('lyrics','lyrics',lyricsHint(state));
      if (!state.messageReady) return hint('lyrics', 'lyrics', 'Write the lyrics you want your singer to sing.');
      if (!state.lyricsPermission) return hint('lyrics_permission', 'lyrics_permission', 'Your lyrics are entered. Confirm that you wrote them or have permission to use them.');
      return hint('creation_ready', 'lyrics', 'Confirm your singer, exact lyrics and song style, then approve production. Generating uses paid services; later content changes need a new production with an additional cost. Only you can press Create my singing video.');
    case 'story':
      if (state.product === 'photo' && !state.photo) return hint('portrait', 'photo', 'Choose a portrait, then tell me who the card is for and what you want to say.');
      if (state.product === 'photo' && !state.consent) return hint('portrait_permission', 'permission', 'Your portrait is selected. Confirm permission before continuing.');
      return state.storyReady ? hint('story_ready', 'story', 'Your story is entered. You can request a recommendation or keep your own words.') : hint('story', 'story', 'Tell me who it is for and the feeling you want to share. You can type or use voice.');
    case 'message_review':
      if(state.product==='classic')return hint('classic_scroll','message','Your words are ready. Scroll down for music, background and a preview.');
      return state.contactReady ? hint('review_details', 'production_details_review', 'Review production details checks your final settings before approval. It does not start production.') : hint('complete_details', 'contacts', 'After reviewing words and music, Continue to details opens order and contact information.');
    case 'production_review': return hint('production_approval','result','Confirm your photo, exact words, voice and music. Only approve production when everything is final. Changes after generation require a new production with an additional cost.');
    case 'preview_send': return hint('preview', 'result', 'Inspect the finished card first. Sending or confirming an order is always your decision.');
    case 'generating': return hint('generating', 'result', 'Your saved request is being processed. Keep this page or check its status; there is no need to start another video.');
    case 'finished': return hint('finished', 'result', 'Your video is ready. Play it here, or choose Open my finished video to view it in a new tab and share its link. Opening does not generate another video or send an email.');
    case 'order_status': return hint('order_status', 'result', 'This request has already been submitted. Check its status rather than submitting again.');
    default: return null;
  }
}
export function dmcAdapter(applySuggestion) { return {sanitize: sanitizeDmc, next: nextDmc, targets: Object.keys(selectors), editable: ['message','lyrics'], applySuggestion}; }

export function lyricsHint(state){
 if(state.product!=='singing'||state.stage!=='singing_lyrics'||!state.musicSelected)return '';
 return ({
  choose:'Style selected. Choose Write my own lyrics or Create lyrics with AI.',
  manual:state.messageReady?'':'Write your lyrics in up to 6 lines and 180 characters.',
  story:'Who is it for? Type your story or tap Dictate your story.',
  generate:'Tap Generate lyrics to turn your story into a draft.',
  writing:'Writing your lyrics…',
  review:'Review the draft. Tap Use these lyrics to apply it or Edit myself to make changes.'
 })[state.lyricsStep]||'';
}

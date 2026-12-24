import {test,expect,afterEach,vi} from 'vitest';
import {viewportContext} from './viewportContext.mjs';
afterEach(()=>{document.body.innerHTML='';vi.restoreAllMocks();});
function rect(el,top){el.getBoundingClientRect=()=>({top,bottom:top+60,left:10,right:310,width:300,height:60});}
test('actual viewport replaces workflow guesses after scroll, and hidden choices are excluded',()=>{
 document.body.innerHTML='<main class="simple-app"><div class="simple-paths"><button>Classic</button><button>Photo</button><button>Singing</button></div><textarea id="singing-lyrics">private story</textarea><input type="email" value="secret@example.test"/></main>';
 const buttons=document.querySelectorAll('button'),lyrics=document.querySelector('textarea');
 buttons.forEach((el,i)=>rect(el,20+i*80));rect(lyrics,window.innerHeight+100);
 let state=viewportContext();expect(state.visible).toContain('classic_choice');expect(state.below).toContain('lyrics');expect(JSON.stringify(state)).not.toMatch(/private|secret/);
 buttons.forEach(el=>rect(el,-100));rect(lyrics,40);state=viewportContext();expect(state.visible).toContain('lyrics');expect(state.visible).not.toContain('classic_choice');expect(state.above).toContain('classic_choice');
 document.querySelector('.simple-paths').hidden=true;expect(viewportContext().above).not.toContain('classic_choice');
});
test('only the actual visible cover asset is described, not a hidden cover or private image contents',()=>{
 document.body.innerHTML='<main class="simple-app"><div aria-hidden="true"><img data-assistant-cover="pink-poppy"/></div><img data-assistant-cover="champagne-rose"/><img alt="Your selected portrait" src="blob:private"/></main>';
 document.querySelectorAll('img').forEach(el=>rect(el,30));const state=viewportContext();expect(state.visible).toContain('cover_champagne-rose');expect(state.visible).not.toContain('cover_pink-poppy');expect(state.visible).toContain('portrait');expect(JSON.stringify(state)).not.toContain('blob:');
});

test('portrait action labels follow the actual classic/photo and singing controls',()=>{
 document.body.innerHTML='<main class="simple-app"><input id="simple-photo" type="file"/><label class="singing-upload-label" data-assistant-photo-action="choose">Choose a photo</label></main>';
 document.querySelectorAll('input,label').forEach(el=>rect(el,20));let state=viewportContext();expect(state.visible).toContain('photo');expect(state.visible).toContain('singing_photo_choose');
 document.querySelector('label').dataset.assistantPhotoAction='change';state=viewportContext();expect(state.visible).toContain('singing_photo_change');expect(state.visible).not.toContain('singing_photo_choose');
});

test('request details and next action are recognized without exposing entered contact values',()=>{
 document.body.innerHTML='<main class="simple-app"><button data-assistant-continue-details="true">Continue to details</button><div id="card-request-details"><input data-assistant-order="true" value="PRIVATE-ORDER"/><input type="email" value="private@example.test"/></div></main>';
 document.querySelectorAll('button,div,input').forEach(el=>rect(el,20));const s=viewportContext();expect(s.visible).toEqual(expect.arrayContaining(['contacts','order','continue_details']));expect(JSON.stringify(s)).not.toMatch(/PRIVATE|private@/);
});

test('keyboard offsets, disabled controls and overlays affect tap guidance',()=>{
 document.body.innerHTML='<main class="simple-app"><div class="simple-paths"><button disabled>Classic</button><button>Photo</button><button>Singing</button></div></main><aside>Overlay</aside>';
 const [classic,photo,singing]=document.querySelectorAll('button');
 rect(classic,120);rect(photo,20);rect(singing,380);
 vi.stubGlobal('visualViewport',{height:250,width:390,offsetTop:100,offsetLeft:0});
 try{
  const state=viewportContext();
  expect(state.disabled).toContain('classic_choice');
  expect(state.above).toContain('photo_choice');
  expect(state.below).toContain('singing_choice');
  const root={defaultView:window,querySelectorAll:q=>document.querySelectorAll(q),elementFromPoint:()=>document.querySelector('aside')};
  expect(viewportContext(root).visible).not.toContain('classic_choice');
 }finally{vi.unstubAllGlobals();}
});

test('a card behind the floating conversation needs scrolling until the panel moves',()=>{
 document.body.innerHTML='<main class="simple-app"><div class="simple-paths"><button>Classic</button></div></main><section class="conversation-window"></section>';
 const panel=document.querySelector('section');
 rect(document.querySelector('button'),window.innerHeight-100);
 rect(panel,window.innerHeight-130);
 expect(viewportContext().below).toContain('classic_choice');
 panel.classList.add('at-top');rect(panel,10);
 expect(viewportContext().visible).toContain('classic_choice');
 rect(document.querySelector('button'),5);
 expect(viewportContext().above).toContain('classic_choice');
});

test('a freely positioned conversation leaves both sides visible',()=>{
 document.body.innerHTML='<main class="simple-app"><div class="simple-paths"><button>Classic</button><button>Photo</button><button>Singing</button></div></main><section class="conversation-window" data-placed="true"></section>';
 const panel=document.querySelector('section');
 rect(panel,240);
 const cards=document.querySelectorAll('button');
 cards.forEach((button,i)=>rect(button,40+200*i));
 const state=viewportContext();
 expect(state.visible).toContain('classic_choice');
 expect(state.visible).toContain('singing_choice');
 expect(state.visible).not.toContain('photo_choice');
});

test('preview masks Back and reuse actions until closed',()=>{
 document.body.innerHTML='<main class="simple-app"><div class="simple-step-back"><button>Back</button></div><dialog data-card-preview data-expanded="true" open><button class="classic-expand">Close</button></dialog><button data-reuse-words>Use words</button><button data-lyrics-help>Lyrics</button><button data-reuse-story>Story</button></main>';
 document.querySelectorAll('dialog,button').forEach(el=>rect(el,50));
 expect(viewportContext().visible).toContain('preview_close');
 expect(viewportContext().visible).not.toContain('back');
 document.querySelector('dialog').dataset.expanded='false';
 expect(viewportContext().visible).toEqual(expect.arrayContaining(['back','reuse_words','lyrics_help','reuse_story']));
 expect(viewportContext().visible).not.toContain('preview_close');
});

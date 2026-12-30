import React from 'react';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {test,expect,vi,afterEach} from 'vitest';
import SimpleStudio from './SimpleStudio';

// Point DMC_OFFLINE_BACKEND at the server checkout. No provider client is constructed.
const root=process.env.DMC_OFFLINE_BACKEND;
const integration=test.skipIf(!root);
const initial='설명은 한국어, 카드는 스페인어';
const good={stage:'draft',title:'Para mamá',reply:'따뜻한 문구를 준비했어요.',question:'조금 더 다듬을까요?',
 message:'Gracias por estar siempre a mi lado.',script:'Gracias por todo tu cariño, mamá.',
 tone:'warm',voiceStyle:'female_soft',musicEnabled:false,musicReason:'없음',visualReason:'꽃',backgroundId:'blossoms'};
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.restoreAllMocks();});

function studio(){
 const require=createRequire(join(root,'package.json'));
 const {installConcierge}=require('./lib/concierge');
 let handler,answer;
 const requests=[],responses=[],prompts=[];
 installConcierge({app:{post(path,fn){expect(path).toBe('/card-concierge');handler=fn;}},
  enabled:()=>true,maxPerIp:20,openai:{chat:{completions:{create:async args=>{
   prompts.push(args.messages);
   return {choices:[{finish_reason:'stop',message:{content:JSON.stringify(answer)}}]};
  }}}}});
 vi.stubGlobal('fetch',async(url,opts)=>{
  expect(url).toBe('/api/card-concierge');
  const body=JSON.parse(opts.body);requests.push(body);
  let status=200,json;
  await handler({body,ip:'127.0.0.1'},{set(){},status(n){status=n;return this;},json(result){json=result;}});
  responses.push({status,json});
  return {ok:status===200,json:async()=>json};
 });
 sessionStorage.clear();localStorage.clear();
 window.history.replaceState(null,'','/card-studio?classic-steps=1');
 window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();
 render(<SimpleStudio assistantV1 apiBase="/api"/>);
 fireEvent.click(screen.getByRole('link',{name:'Create with AI help'}));
 fireEvent.click(screen.getByRole('button',{name:/01 \/ CLASSIC/}));
 const input=screen.getByRole('textbox',{name:'Message AI Help'});
 const editor=screen.getByRole('textbox',{name:/Who is it for/});
 async function send(story,plan){
  answer=plan;
  const before=prompts.length;
  fireEvent.change(input,{target:{value:story}});
  fireEvent.click(screen.getByRole('button',{name:'Send'}));
  await waitFor(()=>expect(input.readOnly).toBe(false));
  expect(prompts.length).toBe(before+1);
  expect(requests.length).toBe(prompts.length);
  return responses.at(-1);
 }
 return {send,input,editor,prompts,requests};
}

integration('real text handler through Classic editor retains distinct body and narration',async()=>{
 const {send,editor}=studio();
 const response=await send(initial,good);
 expect(response.status).toBe(200);
 const log=screen.getByRole('log');
 expect(log).toHaveTextContent(good.reply);expect(log).toHaveTextContent(good.question);
 expect(editor).toHaveValue('');
 fireEvent.click(screen.getByRole('button',{name:'Use this draft'}));
 expect(await screen.findByRole('region',{name:'Message inside your card'})).toHaveTextContent(good.message);
 fireEvent.click(await screen.findByRole('button',{name:'Edit',exact:true}));
 expect(screen.getByLabelText('Message inside your card')).toHaveValue(good.message);
 expect(screen.getByLabelText('Your message')).toHaveValue(good.script);
});

for(const [field,value] of Object.entries({reply:'I prepared the draft for you.',question:'Would you like another version?',message:'Thank you for always being there.',script:'항상 함께해 주셔서 감사해요.'})){
 integration('reject '+field+' and retain input and applied draft',async()=>{
  const {send,input}=studio();
  await send(initial,good);
  fireEvent.click(screen.getByRole('button',{name:'Use this draft'}));
  const applied=await screen.findByRole('region',{name:'Message inside your card'});
  const result=await send('더 짧게',{...good,[field]:value});
  expect.soft(result.status).toBe(502);expect.soft(result.json.fields).toEqual([field]);
  expect.soft(input).toHaveValue('더 짧게');expect.soft(applied).toBeInTheDocument();expect.soft(applied).toHaveTextContent(good.message);
  expect.soft(screen.getByRole('log')).not.toHaveTextContent(value);
  expect.soft(screen.queryByRole('button',{name:'Use this draft'})).toBeNull();
  expect(screen.getAllByRole('alert').filter(node=>node.closest('.conversation-window')&&/다시/.test(node.textContent))).toHaveLength(1);
 });
}
integration('language choices survive truncation through the actual chat window',async()=>{
 const {send,prompts,requests}=studio();
 const english={...good,reply:'Here is your message.',question:'Would you like a change?'};
 const japan={...english,message:'いつもありがとう。',script:'心から感謝しています。'};
 const turns=[[initial,good,'ko','es'],['이제 설명만 영어로',english,'en','es'],['카드만 일본어로',japan,'en','ja'],
  ...Array.from({length:4},()=>['더 짧게',{...japan,message:'ありがとう。'},'en','ja']),
  ['다른 버전',{...english,stage:'clarify',message:'',script:''},'en','ja']];
 for(const [story,answer,consultation,card] of turns){
  const {status,json}=await send(story,answer);
  expect(status).toBe(200);expect(json.plan).toMatchObject(answer);
  expect.soft(JSON.parse(prompts.at(-1).at(-1).content).languageIntent).toEqual({consultation,card});
  const last=screen.getByRole('log').lastElementChild;
  expect(last).toHaveTextContent(answer.reply);expect(last).toHaveTextContent(answer.question);
 }
 expect(requests.at(-1).history).toHaveLength(6);
 expect(JSON.stringify(requests.at(-1).history)).not.toContain('일본어');
 expect(screen.queryByRole('button',{name:'Use this draft'})).toBeNull();
});

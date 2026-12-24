import React from "react";
import {render,screen,fireEvent} from "@testing-library/react";
import App from "./App";
beforeEach(()=>{sessionStorage.clear();localStorage.clear();window.history.replaceState({},"","/");Object.defineProperty(global,"crypto",{configurable:true,value:{randomUUID:()=>"test-request-1234567890"}});global.fetch=jest.fn();window.scrollTo=jest.fn();HTMLElement.prototype.scrollIntoView=jest.fn();});
afterEach(()=>sessionStorage.clear());
function doorDashDetails(){if(screen.queryByLabelText("Order number")){fireEvent.change(screen.getByLabelText("Order number"),{target:{value:"DD-TEST-1234"}});fireEvent.change(screen.getByLabelText("Name on your order"),{target:{value:"Test customer"}});}}
function words(){fireEvent.click(screen.getByRole("button",{name:/Start with your words/}));fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"A message chosen by the customer."}});fireEvent.click(screen.getByRole("button",{name:"Use my words as written"}));}

test('closing and reopening AI help preserves the manual message',()=>{
 render(<App/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself',exact:true}));fireEvent.click(screen.getByRole('button',{name:/Start with your words/}));fireEvent.change(screen.getByRole('textbox',{name:'Your message',exact:true}),{target:{value:'Keep my own words'}});fireEvent.click(screen.getByRole('button',{name:'Speak your language',exact:true}));
 expect(screen.getByRole('textbox',{name:'Message AI Help'})).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Close AI conversation'}));
 expect(screen.getByRole('textbox',{name:'Your message'})).toHaveValue('Keep my own words');
 fireEvent.click(screen.getByRole('button',{name:'Speak your language'}));
 expect(screen.getByRole('button',{name:'Use voice guidance'})).toBeEnabled();
 expect(fetch).not.toHaveBeenCalled();
});

test('saved processing singing cards reopen their status without creating another video',async()=>{
 sessionStorage.setItem('dmc:simple-draft',JSON.stringify({singingCards:[{source:'character',gender:'Male',songId:'love-ballad',lyrics:'Saved words',job:{jobId:'pending-a',accessToken:'saved-token',status:'processing'}}]}));fetch.mockResolvedValue({ok:true,json:async()=>({status:'processing',step:'animating_singer'})});render(<App/>);fireEvent.click(screen.getByRole('button',{name:/Let your photo sing/}));fireEvent.click(await screen.findByRole('button',{name:'Check saved production',exact:true}));expect(await screen.findByRole('status',{name:'Production progress'})).toHaveTextContent('Animating your singer');expect(fetch.mock.calls.every(([,options])=>options.method!=='POST')).toBe(true);
});

test('a private request link overrides old review access and survives a reload without returning to top',async()=>{
 const id='dd_11111111-2222-4333-8444-555555555555',token='b'.repeat(64);localStorage.setItem('dmc:review-access',JSON.stringify({token:'a'.repeat(64),expiresAt:Date.now()+60000}));window.history.replaceState({},'','/card-studio#request='+id+'&access='+token);const nav=jest.spyOn(window.performance,'getEntriesByType').mockReturnValue([{type:'reload'}]);
 try{fetch.mockResolvedValue({ok:true,json:async()=>({status:'awaiting_review',intakeStatus:'pending'})});render(<App/>);await screen.findByText('Your request is saved.');expect(window.location.hash).toContain('request='+id);expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/orders/'+id),expect.objectContaining({headers:{Authorization:'Bearer '+token}}));expect(fetch.mock.calls.every(([,o])=>o.method!=='POST')).toBe(true);}finally{nav.mockRestore();}
});

test.each([/Start with your words/,/Let your photo speak/])('manual back-edit-continue applies the current words on every visit: %s',choice=>{
 render(<App/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself',exact:true}));fireEvent.click(screen.getByRole('button',{name:choice}));
 fireEvent.change(screen.getByRole('textbox',{name:'Your message',exact:true}),{target:{value:'First message'}});fireEvent.click(screen.getByRole('button',{name:'Review wording',exact:true}));
 for(const text of ['Second message','Third message','Final message']){
  if(choice.source.includes('Start')){
   fireEvent.click(screen.getByRole('button',{name:'Edit'}));
   fireEvent.change(screen.getByRole('textbox',{name:'Message inside your card'}),{target:{value:text}});
   fireEvent.click(screen.getByRole('button',{name:'Done'}));
   expect(screen.getByRole('region',{name:'Message inside your card'})).toHaveTextContent(text);
   continue;
  }
  fireEvent.click(screen.getByRole('button',{name:'Back',exact:true}));fireEvent.change(screen.getByRole('textbox',{name:'Your message',exact:true}),{target:{value:text}});fireEvent.click(screen.getByRole('button',{name:/Review updated wording/}));expect(screen.getByRole('region',{name:'Message inside your card',exact:true})).toHaveTextContent(text);
 }
 expect(fetch).not.toHaveBeenCalled();
});

test('Myself pet editor retains long input but blocks review past 80 characters',()=>{
 render(<App/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself',exact:true}));fireEvent.click(screen.getByRole('button',{name:/Let your photo speak/}));fireEvent.click(screen.getByRole('button',{name:'Pet',exact:true}));
 const field=screen.getByRole('textbox',{name:'Your message'});
 fireEvent.change(field,{target:{value:'A'.repeat(81)}});
 expect(field).toHaveValue('A'.repeat(81));
 expect(screen.getByRole('button',{name:'Review wording'})).toBeDisabled();
 expect(fetch).not.toHaveBeenCalled();
});

test('switching from Pet into Singing does not reuse the animal photo or its permission',async()=>{
 render(<App/>);fireEvent.click(screen.getByRole('link',{name:'Create it myself',exact:true}));fireEvent.click(screen.getByRole('button',{name:/Let your photo speak/}));fireEvent.click(screen.getByRole('button',{name:'Pet',exact:true}));
 const file=new File(['test'], 'dog.jpg',{type:'image/jpeg'});fireEvent.change(screen.getByLabelText('Add your pet photo'),{target:{files:[file]}});fireEvent.click(screen.getByRole('checkbox',{name:/permission to use this pet photo/}));
 fireEvent.click(screen.getByRole('button',{name:'Back',exact:true}));fireEvent.click(screen.getByRole('button',{name:/Let your photo sing/}));fireEvent.click(screen.getByRole('button',{name:/My photo.*Turn/}));
 expect(screen.queryByRole('checkbox',{name:/permission to use this photo in an AI-generated singing video/})).not.toBeInTheDocument();expect(screen.queryByRole('img',{name:'Your singing portrait'})).not.toBeInTheDocument();expect(screen.getByRole('button',{name:'Choose my song',exact:true})).toBeDisabled();
});

test('Talking Photo switches Person and Pet without erasing words and requires renewed permission',()=>{
 render(<App/>);fireEvent.click(screen.getByRole('button',{name:/Let your photo speak/}));
 expect(screen.getByRole('button',{name:'Person',exact:true})).toHaveAttribute('aria-pressed','true');
 const field=screen.getByRole('textbox',{name:/Who is it for/});fireEvent.change(field,{target:{value:'Hi Mom! I love you!'}});
 fireEvent.click(screen.getByRole('checkbox',{name:/permission to use this photo/}));
 fireEvent.click(screen.getByRole('button',{name:'Pet',exact:true}));
 expect(screen.getByLabelText('Add your pet photo')).toBeVisible();expect(field).toHaveValue('Hi Mom! I love you!');
 expect(screen.getByRole('checkbox',{name:/permission to use this pet photo/})).not.toBeChecked();
 expect(screen.getByText(/One dog or cat/)).toBeVisible();expect(field).toHaveAttribute('maxlength','2000');expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Person',exact:true}));expect(screen.getByLabelText('Add your portrait')).toBeVisible();expect(field).toHaveValue('Hi Mom! I love you!');
});

test("creation navigation smoothly brings the newly available step into focus",()=>{
 render(<App/>);fireEvent.click(screen.getByRole("link",{name:/Create with AI help/}));
 expect(screen.getByRole('region',{name:'AI conversation'})).toBeVisible();
 expect(screen.getByRole("button",{name:"Use voice guidance"})).toBeVisible();
 expect(screen.getByRole("group",{name:"Choose how to create"})).toBeVisible();
 expect(screen.getByRole("button",{name:/Start with your words/}).querySelector("svg")).not.toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Close AI conversation"}));
 fireEvent.click(screen.getByRole("button",{name:/Start with your words/}));
 expect(document.getElementById("create-card")).toHaveFocus();
 expect(screen.queryByRole("group",{name:"Choose how to create"})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Back"}));fireEvent.click(screen.getByRole("button",{name:/Let your photo speak/}));
 expect(document.getElementById("create-card")).toHaveFocus();
 expect(screen.getByLabelText("Add your portrait")).toBeVisible();expect(fetch).not.toHaveBeenCalled();
});
test("voice review access survives navigation from the hero into the editor",()=>{
 const token="a".repeat(64);window.history.replaceState({},"","/#voice_review="+token);render(<App/>);
 expect(JSON.parse(localStorage.getItem("dmc:voice-access")).code).toBe(token);
 window.history.replaceState({},"","/#create-with-ai");fireEvent.click(screen.getByRole("button",{name:/Start with your words/}));
 fireEvent.click(screen.getByRole("button",{name:"Speak your language"}));expect(screen.getByRole("button",{name:"Use voice guidance"})).toBeEnabled();expect(JSON.parse(localStorage.getItem("dmc:voice-access")).code).toBe(token);
});
test("the public creation flow includes singing without the old character gallery UI",()=>{
 render(<App/>);expect(screen.getByRole("button",{name:/Start with your words/})).toBeVisible();expect(screen.getByRole("button",{name:/Let your photo speak/})).toBeVisible();
 expect(screen.queryByText("The Quiet Collection")).not.toBeInTheDocument();expect(screen.queryByText("Character")).not.toBeInTheDocument();expect(screen.queryByText("Your video")).not.toBeInTheDocument();expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});

test("message review is read-only until Edit and Done keeps the edits",()=>{
 render(<App/>);words();
 expect(screen.getByRole("region",{name:"Message inside your card"})).toHaveTextContent("A message chosen by the customer.");
 expect(screen.queryByRole("button",{name:"Speak your card message"})).not.toBeInTheDocument();expect(screen.getByLabelText("Choose background music")).toBeVisible();
 fireEvent.click(screen.getByRole("button",{name:"Edit"}));expect(screen.getByRole("button",{name:"Speak your card message"})).toBeVisible();
 fireEvent.change(screen.getByLabelText("Message inside your card"),{target:{value:"My final message."}});fireEvent.change(screen.getByLabelText("Choose background music"),{target:{value:"calm"}});
 fireEvent.click(screen.getByRole("button",{name:"Done"}));expect(screen.getByRole("region",{name:"Message inside your card"})).toHaveTextContent("My final message.");expect(screen.queryByRole("textbox",{name:"Message inside your card"})).not.toBeInTheDocument();expect(screen.queryByRole("button",{name:"Speak your card message"})).not.toBeInTheDocument();expect(screen.getByLabelText("Your background music")).toHaveAttribute("src","/collection/calm.mp3");expect(fetch).not.toHaveBeenCalled();
});

test("previous steps preserve consultation preferences, edited message and delivery details",()=>{
 window.history.replaceState({},'','/card-studio?source=doordash');
 render(<App/>);words();
 const tap=name=>fireEvent.click(screen.getByRole('button',{name}));
 const change=(label,value)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
 tap('Edit');change('Message inside your card','My edited message');tap('Done');
 change('Choose background music','calm');change('Choose background video','blossoms');
 change('Your email','review@example.test');tap('Back');tap(/Start with your words/);
 expect(screen.getByLabelText('Choose background music')).toHaveValue('calm');
 expect(screen.getByLabelText('Choose background video')).toHaveValue('blossoms');
 expect(screen.getByLabelText('Your email')).toHaveValue('review@example.test');

 doorDashDetails();fireEvent.click(screen.getByRole("button",{name:/Review production details/}));fireEvent.click(screen.getByRole("button",{name:"Back"}));expect(screen.queryByRole("status",{name:"Message preview"})).not.toBeInTheDocument();expect(screen.getByRole("region",{name:"Message inside your card"})).toHaveTextContent("My edited message");expect(fetch).not.toHaveBeenCalled();
});

test("a selected photo and its consent remain when returning from card selection",()=>{
 URL.createObjectURL=jest.fn(()=>"blob:portrait");URL.revokeObjectURL=jest.fn();
 render(<App/>);fireEvent.click(screen.getByRole("button",{name:/Let your photo speak/}));
 fireEvent.change(screen.getByLabelText("Add your portrait"),{target:{files:[new File(["portrait"],"portrait.jpg",{type:"image/jpeg"})]}});fireEvent.click(screen.getByRole("checkbox",{name:/I have permission/}));
 fireEvent.click(screen.getByRole("button",{name:"Back"}));fireEvent.click(screen.getByRole("button",{name:/Let your photo speak/}));
 expect(screen.getByAltText("Your selected portrait")).toHaveAttribute("src","blob:portrait");expect(screen.getByRole("checkbox",{name:/I have permission/})).toBeChecked();expect(screen.getByLabelText("Change your portrait")).toBeVisible();expect(fetch).not.toHaveBeenCalled();
});

test("a finished consultation opens Classic review with editable words",async()=>{
 fetch.mockResolvedValue({ok:true,json:async()=>({ok:true,plan:{stage:"draft",title:"For you",message:"Wishing you good health.",script:"Wishing you good health.",tone:"warm",voiceStyle:"female_soft",musicEnabled:true,musicReason:"Gentle piano.",visualReason:"Soft flowers."}})});
 render(<App/>);fireEvent.click(screen.getByRole("button",{name:/Start with your words/}));
 fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"A health wish"}});fireEvent.click(screen.getByRole("button",{name:"Help me create something personal"}));
 expect(await screen.findByRole("region",{name:"Message inside your card"})).toHaveTextContent("Wishing you good health.");
 expect(screen.getByLabelText('Choose background music')).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Edit'}));
 expect(screen.getByRole('textbox',{name:'Message inside your card'})).toHaveValue('Wishing you good health.');

});
test("a classic preview preserves exact text and never takes payment or fabricates generated media",()=>{
 window.history.replaceState({},"","/card-studio?source=doordash"); const {container}=render(<App/>);words();fireEvent.change(screen.getByLabelText("Your email"),{target:{value:"review@example.test"}});doorDashDetails();fireEvent.click(screen.getByRole("button",{name:/Review production details/}));
 expect(screen.getByRole("status",{name:"Message preview"})).toHaveFocus();expect(screen.getByRole("status",{name:"Message preview"})).toHaveTextContent("A message chosen by the customer.");expect(screen.getByRole("status",{name:"Message preview"})).toHaveTextContent("The store also verifies your order before starting paid production.");expect(fetch).not.toHaveBeenCalled();expect(container.querySelector('video[aria-label="Your generated card video"]')).toBe(null);
});

test("review brings a validation error into focus rather than silently staying in place",()=>{
 window.history.replaceState({},"","/card-studio?source=doordash"); render(<App/>);words();fireEvent.click(screen.getByRole("button",{name:/Review production details/}));
 expect(screen.getByRole("alert")).toHaveTextContent("Enter your email address for this request.");expect(screen.getByRole("alert")).toHaveFocus();expect(screen.queryByRole("status",{name:"Message preview"})).not.toBeInTheDocument();expect(fetch).not.toHaveBeenCalled();
});
test("talking-photo review blocks missing photo and permission without requesting payment",()=>{
 window.history.replaceState({},"","/card-studio?source=doordash"); render(<App/>);fireEvent.click(screen.getByRole("button",{name:/Let your photo speak/}));fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"Happy birthday"}});fireEvent.click(screen.getByRole("button",{name:"Use my words as written"}));doorDashDetails();fireEvent.click(screen.getByRole("button",{name:/Review production details/}));expect(screen.getByRole("alert")).toHaveTextContent("Choose a portrait and confirm permission");expect(fetch).not.toHaveBeenCalled();
});

test("the final private-review button creates an order, polls it and shows actual emailed video",async()=>{
 window.history.replaceState({},"","/#review="+"a".repeat(64));
 fetch.mockImplementation(async url=>url.endsWith("/review-card")?{ok:true,json:async()=>({orderId:"review_example",accessToken:"order-capability"})}:{ok:true,json:async()=>({status:"completed",emailSent:true,videoUrl:"https://api.example.test/outputs/actual.mp4",cardUrl:"https://cards.example.test/card#private"})});
 render(<App/>);words();fireEvent.change(screen.getByLabelText("Your email"),{target:{value:"approved@example.test"}});doorDashDetails();fireEvent.click(screen.getByRole("button",{name:/Review production details/}));fireEvent.click(screen.getByRole("checkbox",{name:/I approve these final/}));fireEvent.click(screen.getByRole("button",{name:"Approve & create video"}));
 await screen.findByText("Your finished card has been emailed.");expect(screen.getByLabelText("Your generated card video")).toHaveAttribute("src","https://api.example.test/outputs/actual.mp4");
 expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer "+"a".repeat(64));const data=JSON.parse(fetch.mock.calls[0][1].body.get("messageData"));expect(data.mode).toBe("quick");expect(data.card.id).toBe("pink-poppy");expect(data.backgroundId).toBe("emerald-surf");expect(data.customText).toBe("A message chosen by the customer.");
 expect(fetch.mock.calls[1][1].headers.Authorization).toBe("Bearer order-capability");window.history.replaceState({},"","/");
});

test("restored requests can go back, resume and start a separate draft without losing their capability",async()=>{
 const active={orderId:'dd_11111111-2222-4333-8444-555555555555',accessToken:'a'.repeat(64)};
 sessionStorage.setItem('dmc:doordash-active',JSON.stringify(active));
 fetch.mockResolvedValue({ok:true,json:async()=>({status:'awaiting_review',intakeStatus:'pending',card:{title:'Saved greeting',message:'Submitted words'}})});
 const first=render(<App/>);await screen.findByText('Your request is saved.');
 expect(screen.getByRole('button',{name:'Back'})).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'Back'}));
 expect(screen.getByRole('region',{name:'Submitted request'})).toHaveTextContent('Submitted words');
 expect(document.querySelector('[aria-current="step"]')).toHaveTextContent('Review your message');
 expect(screen.queryByRole('region',{name:'Card generation status'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:/Return to preview & send/}));
 expect(screen.getByRole('region',{name:'Card generation status'})).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Back'}));fireEvent.click(screen.getByRole('button',{name:'Back'}));
 expect(screen.getByRole('group',{name:'Choose how to create'})).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:/Start with your words/}));
 expect(screen.getByRole('textbox',{name:/Who is it for/})).toHaveValue('');
 expect(sessionStorage.getItem('dmc:doordash-active')).toBe(null);
 expect(JSON.parse(sessionStorage.getItem('dmc:doordash-active:previous'))).toEqual(active);
 first.unmount();render(<App/>);
 fireEvent.click(screen.getByRole('button',{name:/Return to saved request/}));
 await screen.findByText('Your request is saved.');
 expect(JSON.parse(sessionStorage.getItem('dmc:doordash-active'))).toEqual(active);
 expect(fetch.mock.calls.every(([,options])=>!options.method)).toBe(true);
});

test('refresh restores the edit step and status failures remain visible',async()=>{
 const first=render(<App/>);words();fireEvent.click(screen.getByRole('button',{name:'Edit'}));fireEvent.change(screen.getByLabelText('Message inside your card'),{target:{value:'Preserved edit'}});first.unmount();
 const second=render(<App/>);expect(screen.getByLabelText('Message inside your card')).toHaveValue('Preserved edit');second.unmount();
 sessionStorage.setItem('dmc:doordash-active',JSON.stringify({orderId:'dd_test',accessToken:'private'}));fetch.mockRejectedValue(Error('offline'));
 render(<App/>);expect(await screen.findByRole('alert')).toHaveTextContent('We could not check delivery');expect(screen.getByRole('button',{name:'Check again'})).toBeEnabled();
});

test('Classic shows music, scene and preview in order without requesting contact data',()=>{
 render(<App/>);words();
 const music=screen.getByLabelText('Choose background music');
 const scene=screen.getByLabelText('Choose background video');
 const preview=screen.getByRole('button',{name:'Play preview'});
 expect(music.compareDocumentPosition(scene)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(scene.compareDocumentPosition(preview)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(screen.queryByLabelText('Your email')).toBeNull();
 expect(screen.queryByLabelText('Order number')).toBeNull();
 expect(screen.getByRole('button',{name:/Buy Classic/})).toBeVisible();
 expect(fetch).not.toHaveBeenCalled();
});

test('switching cards preserves separate work and sends the source to AI without applying it',async()=>{
 window.history.replaceState({},'','/card-studio');
 render(<App/>);
 const click=name=>fireEvent.click(screen.getByRole('button',{name}));
 const field=()=>screen.getByRole('textbox',{name:'Your message'});
 const type=text=>fireEvent.change(field(),{target:{value:text}});
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));
 click(/01 \/ CLASSIC/);
 type('From the first card');
 fireEvent.change(screen.getByRole('combobox',{name:/Choose background music/}),{target:{value:'romantic'}});
 click('Back');click(/02 \/ TALKING PHOTO/);
 expect(field()).toHaveValue('');
 click('Speak your language');
 fetch.mockResolvedValueOnce({ok:true,json:async()=>({ok:true,textChat:true,plan:{stage:'clarify',reply:'Ready to adapt.'}})});
 fireEvent.change(screen.getByLabelText('Message AI Help'),{target:{value:'Can we reuse it?'}});
 click('Send');
 await screen.findByText(/Ready to adapt/);
 expect(JSON.parse(fetch.mock.calls.find(([url])=>url.endsWith('/card-concierge'))[1].body)).toMatchObject({
  originalStory:'Classic: From the first card',screen:{product:'photo'}
 });
 click('Close AI conversation');
 expect(field()).toHaveValue('');
 click('Use my Classic words');expect(field()).toHaveValue('From the first card');
 type('Photo version');click('Review wording');click('Back');
 type('Unfinished edit');click('Back');click(/01 \/ CLASSIC/);
 expect(field()).toHaveValue('From the first card');
 expect(screen.getByRole('combobox',{name:/Choose background music/})).toHaveValue('romantic');
 click('Back');click(/02 \/ TALKING PHOTO/);
 expect(field()).toHaveValue('Unfinished edit');
});

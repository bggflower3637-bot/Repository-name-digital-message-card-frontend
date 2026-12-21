import React from "react";
import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import CardConcierge from "./CardConcierge";
import App from "./App";
const plan={reply:"A warm birthday gift.",title:"For Mom",message:"엄마 사랑해요.",script:"Happy birthday, Mom. I love you.",tone:"calm",voiceStyle:"female_soft",musicEnabled:false,musicReason:"Keep the focus on your words.",visualReason:"A peaceful setting.",question:"Would you like it brighter?"};
test('recommendation title follows the selected track and the music off switch',()=>{
 render(<CardConcierge apiBase="/api" mode="quick" onApply={jest.fn()} initialPlan={{...plan,musicEnabled:true,musicId:'happy-01'}}/>);
 expect(screen.getByRole('heading',{name:'Music & atmosphere · Carefree'})).toBeVisible();
 fireEvent.click(screen.getByRole('checkbox',{name:'Include background music'}));
 expect(screen.getByRole('heading',{name:'Music & atmosphere · No background music'})).toBeVisible();
});
beforeEach(()=>{sessionStorage.clear();global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>({ok:true,plan})});});

test("text and live voice are separate modes and switching preserves typed input",()=>{
 render(<CardConcierge apiBase="https://api.example.test" mode="quick" onApply={jest.fn()}/>);
 const text=screen.getByRole("textbox",{name:/Who is it for/});fireEvent.change(text,{target:{value:"Keep this story"}});
 expect(screen.getByRole("button",{name:"Dictate your story"})).toBeVisible();expect(screen.queryByRole("button",{name:"Talk to the card assistant"})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("tab",{name:"Talk with AI"}));expect(screen.getByRole("button",{name:"Talk to the card assistant"})).toBeVisible();expect(screen.queryByRole("textbox")).not.toBeInTheDocument();expect(screen.queryByRole("button",{name:"Dictate your story"})).not.toBeInTheDocument();
 fireEvent.keyDown(screen.getByRole("tab",{name:"Talk with AI"}),{key:"ArrowLeft"});expect(screen.getByRole("tab",{name:"Type your story"})).toHaveFocus();expect(screen.getByRole("textbox",{name:/Who is it for/})).toHaveValue("Keep this story");expect(fetch).not.toHaveBeenCalled();
});
test("a clarification cannot be applied and its answer keeps the original brief",async()=>{
 const brief={recipient:"",occasion:"birthday",intent:"",style:"",details:"",avoid:""};
 fetch.mockResolvedValueOnce({ok:true,json:async()=>({ok:true,plan:{...plan,stage:"clarify",brief,message:"",script:"",question:"Who is the birthday card for?"}})});
 render(<CardConcierge apiBase="https://api.example.test" mode="quick" onApply={jest.fn()}/>);
 fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"Birthday card"}});fireEvent.click(screen.getByRole("button",{name:"Help me create something personal"}));
 await screen.findByText("Who is the birthday card for?");expect(screen.queryByRole("button",{name:"Use this draft in my card"})).not.toBeInTheDocument();
 fireEvent.change(screen.getByRole("textbox",{name:"Tell us a little more"}),{target:{value:"For my wife"}});fireEvent.click(screen.getByRole("button",{name:"Continue with my answer"}));
 await screen.findByRole("button",{name:"Use this draft in my card"});const body=JSON.parse(fetch.mock.calls[1][1].body);expect(body.originalStory).toBe("Birthday card");expect(body.brief).toEqual(brief);
});
afterEach(()=>{jest.restoreAllMocks();window.history.replaceState({},"","/");});
test("recommendation requires an explicit apply and follow-up includes the original conversation",async()=>{
 const onApply=jest.fn();render(<CardConcierge apiBase="https://api.example.test" mode="photo" onApply={onApply}/>);
 fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"My mom’s birthday"}});
 fireEvent.click(screen.getByRole("button",{name:"Help me create something personal"}));
 await screen.findByText("엄마 사랑해요.");expect(onApply).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Use this draft in my card"}));expect(onApply).toHaveBeenCalledWith(expect.objectContaining(plan));
 fireEvent.change(screen.getByRole("textbox",{name:/Tell us what/}),{target:{value:"A little brighter"}});fireEvent.click(screen.getByRole("button",{name:"Refine my recommendation"}));
 await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));const body=JSON.parse(fetch.mock.calls[1][1].body);expect(body.history[0].content).toBe("My mom’s birthday");expect(body.history[1].role).toBe("assistant");
});
test("applying AI plan fills written message, spoken script, voice and atmosphere without opening checkout",async()=>{
 window.history.replaceState({},"","/card-studio");render(<App/>);
 fireEvent.click(screen.getByRole("button",{name:/Start with your words/}));fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"Mom birthday"}});fireEvent.click(screen.getByRole("button",{name:"Help me create something personal"}));
 await screen.findByRole("button",{name:"Use this draft in my card"});fireEvent.click(screen.getByRole("button",{name:"Use this draft in my card"}));

 fireEvent.click(screen.getByRole("button",{name:"Edit"}));expect(screen.getByLabelText("Message inside your card")).toHaveValue(plan.message);expect(screen.getByLabelText("Your message")).toHaveValue(plan.script);
 expect(fetch.mock.calls.every(([url])=>!url.includes("checkout"))).toBe(true);
});
test("assistant failure preserves the story and never fabricates a recommendation",async()=>{
 fetch.mockResolvedValue({ok:false,json:async()=>({error:"Assistant unavailable"})});render(<CardConcierge apiBase="https://api.example.test" mode="quick" onApply={jest.fn()}/>);
 const story=screen.getByRole("textbox",{name:/Who is it for/});fireEvent.change(story,{target:{value:"A personal memory"}});fireEvent.click(screen.getByRole("button",{name:"Help me create something personal"}));
 await screen.findByRole("alert");expect(story).toHaveValue("A personal memory");expect(screen.queryByRole("button",{name:"Use this draft in my card"})).not.toBeInTheDocument();
});

test("refining from the simple editor retains the current message as context",async()=>{
 render(<CardConcierge apiBase="https://api.example.test" mode="quick" onApply={jest.fn()} simple initialPlan={plan}/>);
 fireEvent.change(screen.getByRole("textbox",{name:/Tell us what/}),{target:{value:"Make it warmer"}});
 fireEvent.click(screen.getByRole("button",{name:"Refine my recommendation"}));
 await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(1));
 const body=JSON.parse(fetch.mock.calls[0][1].body);expect(body.mode).toBe("quick");expect(body.history[0].content).toBe(plan.message);expect(JSON.parse(body.history[1].content).script).toBe(plan.script);
});

test("empty-story buttons explain the next step and focus the story without calling AI",()=>{
 const onApply=jest.fn();render(<CardConcierge apiBase="https://api.example.test" mode="quick" onApply={onApply} simple/>);
 const story=screen.getByRole("textbox",{name:/Who is it for/});
 const help=screen.getByRole("button",{name:"Help me create something personal"});
 const direct=screen.getByRole("button",{name:"Use my words as written"});
 expect(help).toBeEnabled();expect(direct).toBeEnabled();fireEvent.click(help);
 expect(screen.getByRole("alert")).toHaveTextContent("Tell us a little about your message first");expect(story).toHaveFocus();expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(direct);expect(onApply).not.toHaveBeenCalled();
 fireEvent.change(story,{target:{value:"With love, today and always."}});fireEvent.click(direct);expect(onApply).toHaveBeenCalledWith(expect.objectContaining({script:"With love, today and always."}));
});

test("music and background are chosen independently and request details survive applying",async()=>{
 const onApply=jest.fn();render(<CardConcierge apiBase="https://api.example.test" mode="quick" onApply={onApply}/>);
 fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"A birthday greeting"}});fireEvent.change(screen.getByRole("textbox",{name:/Music you have/}),{target:{value:"Gentle and warm"}});fireEvent.change(screen.getByRole("textbox",{name:/Background you have/}),{target:{value:"An ocean sunset"}});fireEvent.click(screen.getByRole("button",{name:"Help me create something personal"}));await screen.findByRole("button",{name:"Use this draft in my card"});
 expect(JSON.parse(fetch.mock.calls[0][1].body).visual).toBe("An ocean sunset");fireEvent.change(screen.getByLabelText("Choose background music"),{target:{value:"playful"}});fireEvent.change(screen.getByLabelText("Choose background video"),{target:{value:"butterflies"}});expect(screen.getByLabelText("Selected background video")).toHaveAttribute("src","/backgrounds/butterflies.mp4");fireEvent.click(screen.getByRole("button",{name:"Use this draft in my card"}));expect(onApply).toHaveBeenCalledWith(expect.objectContaining({tone:"playful",backgroundId:"butterflies",musicPreference:"Gentle and warm",visualPreference:"An ocean sunset"}));
});

test("refinement keeps the original story across the editor and latest changes",async()=>{
 const originalStory="엄마 생신이고 군 복무 중이라 멀리 있어요.";render(<CardConcierge apiBase="https://api.example.test" mode="quick" onApply={jest.fn()} simple initialPlan={{...plan,originalStory}}/>);fireEvent.change(screen.getByRole("textbox",{name:/Tell us what/}),{target:{value:"배경만 바꿔줘"}});fireEvent.click(screen.getByRole("button",{name:"Refine my recommendation"}));await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(1));const data=JSON.parse(fetch.mock.calls[0][1].body);expect(data.originalStory).toBe(originalStory);expect(data.history[0].content).toBe(originalStory);expect(JSON.parse(data.history[1].content).message).toBe(plan.message);
});

test('manual message limits are visible before review and do not truncate an existing long draft',()=>{
 const onApply=jest.fn();render(<CardConcierge apiBase="/api" mode="photo" selfDirected simple initialPlan={{...plan,message:'x'.repeat(170),script:'x'.repeat(170)}} onApply={onApply}/>);
 const field=screen.getByRole('textbox',{name:'Your message'});expect(field).toHaveAttribute('maxlength','2000');expect(field).toHaveValue('x'.repeat(170));expect(screen.getByText(/170 \/ 160 characters/)).toBeVisible();
 expect(screen.getByRole('button',{name:'Review wording'})).toBeDisabled();fireEvent.click(screen.getByRole('button',{name:'Edit myself'}));expect(onApply).not.toHaveBeenCalled();expect(field).toHaveFocus();expect(screen.getByText(/Over the character limit/)).toBeVisible();
 fireEvent.change(field,{target:{value:'My short personal message'}});fireEvent.click(screen.getByRole('button',{name:'Review wording'}));expect(onApply).toHaveBeenCalledWith(expect.objectContaining({script:'My short personal message'}));
});
test('AI story input stays long while exact-word handoff explains the video limit',()=>{
 const onApply=jest.fn();render(<CardConcierge apiBase="/api" mode="photo" simple onApply={onApply}/>);const field=screen.getByRole('textbox',{name:/Who is it for/});expect(field).toHaveAttribute('maxlength','2000');fireEvent.change(field,{target:{value:'x'.repeat(161)}});fireEvent.click(screen.getByRole('button',{name:'Use my words as written'}));expect(onApply).not.toHaveBeenCalled();expect(field).toHaveValue('x'.repeat(161));expect(screen.getByText(/160 characters/)).toBeVisible();
});

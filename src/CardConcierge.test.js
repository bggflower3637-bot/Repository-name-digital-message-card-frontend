import React from "react";
import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import CardConcierge from "./CardConcierge";
import App from "./App";
const plan={reply:"A warm birthday gift.",title:"For Mom",message:"엄마 사랑해요.",script:"Happy birthday, Mom. I love you.",tone:"calm",voiceStyle:"female_soft",musicEnabled:false,musicReason:"Keep the focus on your words.",visualReason:"A peaceful setting.",question:"Would you like it brighter?"};
beforeEach(()=>{global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>({ok:true,plan})});});
afterEach(()=>{jest.restoreAllMocks();window.history.replaceState({},"","/");});
test("recommendation requires an explicit apply and follow-up includes the original conversation",async()=>{
 const onApply=jest.fn();render(<CardConcierge apiBase="https://api.example.test" mode="photo" onApply={onApply}/>);
 fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"My mom’s birthday"}});
 fireEvent.click(screen.getByRole("button",{name:"Help me create something personal"}));
 await screen.findByText("엄마 사랑해요.");expect(onApply).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Use this draft in my card"}));expect(onApply).toHaveBeenCalledWith(plan);
 fireEvent.change(screen.getByRole("textbox",{name:/Tell us what/}),{target:{value:"A little brighter"}});fireEvent.click(screen.getByRole("button",{name:"Refine my recommendation"}));
 await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));const body=JSON.parse(fetch.mock.calls[1][1].body);expect(body.history[0].content).toBe("My mom’s birthday");expect(body.history[1].role).toBe("assistant");
});
test("applying AI plan fills written message, spoken script, voice and atmosphere without opening checkout",async()=>{
 window.history.replaceState({},"","/card-studio");render(<App/>);
 fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"Mom birthday"}});fireEvent.click(screen.getByRole("button",{name:"Help me create something personal"}));
 await screen.findByRole("button",{name:"Use this draft in my card"});fireEvent.click(screen.getByRole("button",{name:"Use this draft in my card"}));
 fireEvent.click(screen.getByRole("button",{name:/Classic video/}));fireEvent.click(screen.getByRole("button",{name:"Continue",exact:true}));
 expect(screen.getByLabelText("Message inside your card")).toHaveValue(plan.message);expect(screen.getByLabelText("Your message")).toHaveValue(plan.script);
 expect(fetch.mock.calls.every(([url])=>!url.includes("checkout"))).toBe(true);
});
test("assistant failure preserves the story and never fabricates a recommendation",async()=>{
 fetch.mockResolvedValue({ok:false,json:async()=>({error:"Assistant unavailable"})});render(<CardConcierge apiBase="https://api.example.test" mode="quick" onApply={jest.fn()}/>);
 const story=screen.getByRole("textbox",{name:/Who is it for/});fireEvent.change(story,{target:{value:"A personal memory"}});fireEvent.click(screen.getByRole("button",{name:"Help me create something personal"}));
 await screen.findByRole("alert");expect(story).toHaveValue("A personal memory");expect(screen.queryByRole("button",{name:"Use this draft in my card"})).not.toBeInTheDocument();
});

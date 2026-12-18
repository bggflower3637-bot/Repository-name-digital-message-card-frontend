import React from "react";
import {render,screen,fireEvent,waitFor,cleanup} from "@testing-library/react";
import {vi,test,expect,afterEach} from "vitest";
import SenderCardReview from "./SenderCardReview";
const order={orderId:"dd_test",accessToken:"private-capability"};
const status={mode:"quick",emailSent:false,videoUrl:"/outputs/finished.mp4",senderReview:{ready:true,required:true,revision:2,jobId:"render_v2",approved:false,deliveryEmail:"sender@example.test",card:{id:"pink-poppy",version:1,title:"For you",message:"Wishing you well."},script:"Wishing you well.",tone:"warm",musicEnabled:true,backgroundId:"blossoms",voiceStyle:"female_soft",senderName:"Alex",recipientName:"Mom"}};
afterEach(()=>{cleanup();sessionStorage.clear();vi.restoreAllMocks();});
test("actual card preview does not send until the sender confirms this version and email",async()=>{
 global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({ok:true})});const refresh=vi.fn();render(<SenderCardReview apiBase="https://api.example.test" order={order} status={status} onRefresh={refresh}/>);
 expect(fetch).not.toHaveBeenCalled();expect(screen.getByRole("button",{name:"Confirm & send card"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Open your card"}));expect(screen.getByLabelText("Play your personal video")).toHaveAttribute("src","https://api.example.test/outputs/finished.mp4");
 fireEvent.click(screen.getByRole("checkbox"));fireEvent.change(screen.getByLabelText("Delivery email"),{target:{value:"recipient@example.test"}});expect(screen.getByRole("button",{name:"Confirm & send card"})).toBeDisabled();
 fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(screen.getByRole("button",{name:"Confirm & send card"}));
 await waitFor(()=>expect(refresh).toHaveBeenCalled());expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({revision:2,jobId:"render_v2",email:"recipient@example.test",confirmed:true});expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer private-capability");expect(screen.getByRole("button",{name:"Confirm & send card"})).toBeDisabled();
});
test("editing requests a new version and removes the old version's send controls",async()=>{
 global.fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({revision:3})});render(<SenderCardReview apiBase="https://api.example.test" order={order} status={status} onRefresh={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Request a remake"}));fireEvent.change(screen.getByLabelText("Spoken message and subtitles"),{target:{value:"A revised message."}});expect(screen.queryByRole("button",{name:"Confirm & send card"})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("checkbox",{name:/I approve these revised details/}));fireEvent.click(screen.getByRole("button",{name:"Approve & request additional-cost remake"}));await screen.findByText("Your remake request is saved.");expect(fetch.mock.calls[0][0]).toMatch(/\/revision$/);expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(expect.objectContaining({revision:2,jobId:"render_v2",script:"A revised message."}));expect(screen.queryByRole("button",{name:"Confirm & send card"})).not.toBeInTheDocument();
});
test("a rejected send remains visible as an error, never as successful delivery",async()=>{
 global.fetch=vi.fn().mockResolvedValue({ok:false,json:async()=>({error:"This card changed."})});render(<SenderCardReview apiBase="https://api.example.test" order={order} status={status} onRefresh={vi.fn()}/>);
 fireEvent.click(screen.getByRole("checkbox"));fireEvent.click(screen.getByRole("button",{name:"Confirm & send card"}));expect(await screen.findByRole("alert")).toHaveTextContent("This card changed.");expect(screen.queryByText("Your approved card has been emailed.")).not.toBeInTheDocument();
});

test('editing the finished version survives remount but send confirmation does not',()=>{
 sessionStorage.clear();const first=render(<SenderCardReview apiBase="https://api.example.test" order={order} status={status} onRefresh={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'Request a remake'}));fireEvent.change(screen.getByLabelText('Spoken message and subtitles'),{target:{value:'Preserved revision'}});
 first.unmount();const second=render(<SenderCardReview apiBase="https://api.example.test" order={order} status={status} onRefresh={vi.fn()}/>);
 expect(screen.getByLabelText('Spoken message and subtitles')).toHaveValue('Preserved revision');
 fireEvent.click(screen.getByRole('button',{name:'Cancel editing'}));fireEvent.click(screen.getByRole('checkbox'));second.unmount();
 render(<SenderCardReview apiBase="https://api.example.test" order={order} status={status} onRefresh={vi.fn()}/>);
 expect(screen.getByRole('checkbox')).not.toBeChecked();expect(screen.getByRole('button',{name:'Confirm & send card'})).toBeDisabled();sessionStorage.clear();
});

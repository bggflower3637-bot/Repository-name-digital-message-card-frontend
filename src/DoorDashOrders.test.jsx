import React from "react";
import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import App from "./App";
beforeEach(()=>{sessionStorage.clear();window.history.replaceState({},"","/card-studio?source=doordash");global.fetch=vi.fn();Object.defineProperty(global,"crypto",{configurable:true,value:{randomUUID:()=>"11111111-2222-4333-8444-555555555555",getRandomValues:a=>{a.fill(7);return a;}}});});
function draft(){fireEvent.click(screen.getByRole("button",{name:/Start with your words/}));fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"A customer's exact message."}});fireEvent.click(screen.getByRole("button",{name:"Use my words as written"}));fireEvent.change(screen.getByLabelText("Delivery email"),{target:{value:"customer@example.test"}});}
test("the default studio accepts DoorDash details without payment or generation",async()=>{
 window.history.replaceState({},"","/card-studio");
 fetch.mockImplementation(async url=>url.endsWith("/doordash-submissions")?{ok:true,json:async()=>({orderId:"dd_11111111-2222-4333-8444-555555555555",accessToken:"a".repeat(64)})}:{ok:true,json:async()=>({status:"awaiting_review",intakeStatus:"pending",orderReference:"DD-12345"})});
 render(<App/>);draft();fireEvent.click(screen.getByRole("button",{name:/Review my message/}));expect(screen.getByRole("alert")).toHaveTextContent("Enter your order number");expect(fetch).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText("Order number"),{target:{value:"DD-12345"}});fireEvent.change(screen.getByLabelText("Name on your order"),{target:{value:"Customer"}});fireEvent.change(screen.getByLabelText("Phone number (optional)"),{target:{value:"+1 555 123 4567"}});fireEvent.click(screen.getByRole("button",{name:/Review my message/}));
 expect(screen.queryByRole("button",{name:/Continue to secure payment/})).not.toBeInTheDocument();fireEvent.click(screen.getByRole("button",{name:"Submit for order review"}));
 await screen.findByText("Your request is saved.");await screen.findByText(/The store will check your order before starting your card/);
 const form=fetch.mock.calls[0][1].body;expect(form.get("orderReference")).toBe("DD-12345");expect(form.get("customerName")).toBe("Customer");expect(form.get("accessToken")).toHaveLength(64);expect(JSON.parse(form.get("messageData")).senderPhone).toBe("+1 555 123 4567");expect(JSON.parse(form.get("messageData")).situation).toBe("A customer's exact message.");
 expect(fetch.mock.calls.some(([url])=>/checkout|review-card|create-video/.test(url))).toBe(false);expect(screen.getByRole("link",{name:"Your private request status link"}).href).toContain("#request=dd_");
});
test("private request link restores customer status using a bearer capability",async()=>{
 window.history.replaceState({},"","/card-studio?source=doordash#request=dd_11111111-2222-4333-8444-555555555555&access="+"a".repeat(64));fetch.mockResolvedValue({ok:true,json:async()=>({status:"awaiting_review",intakeStatus:"pending"})});render(<App/>);expect(screen.getByText("Checking your request.")).toBeVisible();expect(screen.queryByText("Your words are coming to life.")).not.toBeInTheDocument();await screen.findByText("Your request is saved.");expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer "+"a".repeat(64));
});
test("operator must authenticate and explicitly verify an order before production",async()=>{
 window.history.replaceState({},"","/doordash-orders");const item={orderId:"dd_example",orderReference:"DD-12345",customerName:"Customer",mode:"quick",intakeStatus:"pending",card:{message:"Exact words"},script:"Exact words",createdAt:new Date().toISOString()};
 fetch.mockImplementation(async(url,opts)=>({ok:true,json:async()=>opts?.method==="POST"?{ok:true}:{items:[item]}}));render(<App/>);expect(fetch).not.toHaveBeenCalled();fireEvent.change(screen.getByLabelText("관리자 접속키"),{target:{value:"operator-test-key"}});fireEvent.click(screen.getByRole("button",{name:"접수 목록 열기"}));
 fireEvent.click(await screen.findByRole("button",{name:/DD-12345/}));const approve=screen.getByRole("button",{name:"주문 확인 완료 · 카드 제작 시작"});expect(approve).toBeDisabled();fireEvent.change(screen.getByLabelText("확인한 주문번호"),{target:{value:"DD-12345"}});fireEvent.click(screen.getByRole("checkbox"));expect(approve).toBeEnabled();fireEvent.click(approve);
 await waitFor(()=>expect(fetch.mock.calls.some(([url])=>url.endsWith("/approve"))).toBe(true));const call=fetch.mock.calls.find(([url])=>url.endsWith("/approve"));expect(call[1].headers.Authorization).toBe("Bearer operator-test-key");expect(JSON.parse(call[1].body)).toEqual({verifiedReference:"DD-12345",orderConfirmed:true,authorizeGeneration:true});expect(sessionStorage.getItem("operator-test-key")).toBe(null);
});

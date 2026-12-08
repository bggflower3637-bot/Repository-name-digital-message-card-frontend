import React from "react";
import {render,screen,waitFor} from "@testing-library/react";
import CheckoutReturn from "./CheckoutReturn";
afterEach(()=>{window.history.replaceState({},"","/");sessionStorage.clear();jest.restoreAllMocks();});
test("a cancelled new card returns to its own draft without polling payment",()=>{
 window.history.replaceState({},"","/cancel?order_id=order_new&flow=card");sessionStorage.setItem("dmc:card-draft","saved");global.fetch=jest.fn();
 render(<CheckoutReturn apiBase="https://api.example.test" enabled/>);
 expect(screen.getByRole("link",{name:/Return to your message/})).toHaveAttribute("href","/card-studio#create-card");expect(sessionStorage.getItem("dmc:card-draft")).toBe("saved");expect(fetch).not.toHaveBeenCalled();
});
test("a cancelled legacy order keeps its existing return path",()=>{
 window.history.replaceState({},"","/cancel?order_id=order_old");render(<CheckoutReturn apiBase="https://api.example.test" enabled/>);
 expect(screen.getByRole("link",{name:/Return to your message/})).toHaveAttribute("href","/");
});
test("a finished card clears its own draft and preserves an unrelated legacy draft",async()=>{
 window.history.replaceState({},"","/success?order_id=order_new&flow=card");sessionStorage.setItem("dmc:card-draft","card saved");sessionStorage.setItem("dmc:draft","legacy saved");
 global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>({status:"completed",emailSent:true,card:{id:"champagne-rose",version:1,title:"Just for you",message:"Hello"},reference:"example"})});
 render(<CheckoutReturn apiBase="https://api.example.test" enabled/>);await screen.findByRole("heading",{name:"Your video is ready."});
 await waitFor(()=>expect(sessionStorage.getItem("dmc:card-draft")).toBe(null));expect(sessionStorage.getItem("dmc:draft")).toBe("legacy saved");
});

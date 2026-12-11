import {render,screen,fireEvent} from "@testing-library/react";
import {GiftCard,CardCover,sampleCard} from "./GiftCard";

test("a recipient starts with a closed card and chooses when to play",()=>{
 render(<GiftCard card={sampleCard} senderName="James" recipientName="Mom" videoUrl="/example.mp4"/>);
 expect(screen.queryByText(sampleCard.message)).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Open your card"}));
 expect(screen.getByText(sampleCard.message)).toBeInTheDocument();
 const video=screen.getByLabelText("Play your personal video");
 expect(video.autoplay).toBe(false);expect(video.controls).toBe(true);
 fireEvent.click(screen.getByRole("button",{name:"See the cover again"}));
 expect(screen.getByRole("button",{name:"Open your card"})).toBeInTheDocument();
});

test("purchase and recipient use the same frozen artwork and greeting",()=>{
 const card={...sampleCard,title:"Happy Anniversary"};
 const {container}=render(<><CardCover card={card}/><GiftCard card={card}/></>);
 const images=container.querySelectorAll("img");
 expect(images[0].getAttribute("src")).toBe("/champagne-rose-v1.webp");
 expect(images[1].getAttribute("src")).toBe(images[0].getAttribute("src"));
 expect(screen.getAllByText("Happy Anniversary")).toHaveLength(2);
});

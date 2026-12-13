import {render,screen,fireEvent,act,cleanup} from "@testing-library/react";
import {vi,afterEach,test,expect} from "vitest";
import PhoneHero from "./PhoneHero";

afterEach(()=>{cleanup();vi.useRealTimers();vi.clearAllMocks();});
test("video is prepared behind the pages and starts only after the second page turns",()=>{
 vi.useFakeTimers();
 const {container}=render(<PhoneHero/>);
 const video=screen.getByLabelText("Example birthday video");
 const page=container.querySelector(".phone-demo-message");
 expect(video.preload).toBe("auto");expect(video.play).not.toHaveBeenCalled();
 act(()=>vi.advanceTimersByTime(3400));
 act(()=>vi.advanceTimersByTime(2800));
 expect(page).not.toHaveClass("turning");
 fireEvent.loadedData(video);
 expect(page).toHaveClass("turning");expect(video.play).not.toHaveBeenCalled();
 fireEvent(page,new Event("webkitAnimationEnd",{bubbles:true}));
 expect(video.play).toHaveBeenCalledTimes(1);
 fireEvent.click(screen.getByRole("button",{name:"Pause demo"}));
 expect(video.pause).toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Replay"}));
 expect(screen.getByLabelText("Example birthday video")).toBe(video);
 expect(video.currentTime).toBe(0);expect(page).not.toHaveClass("turning");
});
test("premium captions follow playback and the portrait bubble stays off the cover",()=>{
 const {container}=render(<PhoneHero/>);
 expect(screen.queryByLabelText("Illustration of turning a still portrait into a video")).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Hear sample"}));
 const video=screen.getByLabelText("Example birthday video");
 expect(screen.queryByLabelText("Illustration of turning a still portrait into a video")).toBeNull();
 fireEvent.loadedData(video);
 expect(screen.queryByLabelText("Illustration of turning a still portrait into a video")).toBeNull();
 fireEvent(container.querySelector(".phone-demo-message"),new Event("webkitAnimationEnd",{bubbles:true}));
 expect(screen.queryByLabelText("Illustration of turning a still portrait into a video")).toBeNull();
 fireEvent.timeUpdate(video,{target:{currentTime:7*1.16217}});
 expect(container.querySelector(".phone-demo-subtitle")).toHaveTextContent("You truly deserve all the happiness today.");
 expect(screen.getByLabelText("Illustration of turning a still portrait into a video")).toBeInTheDocument();
 fireEvent.ended(video);
 expect(screen.queryByLabelText("Illustration of turning a still portrait into a video")).toBeNull();
});


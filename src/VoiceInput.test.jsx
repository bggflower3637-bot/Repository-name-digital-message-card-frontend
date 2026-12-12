import React,{useState} from "react";
import {render,screen,fireEvent,waitFor,act} from "@testing-library/react";
import VoiceInput from "./VoiceInput";
import App from "./App";
const stopTrack=jest.fn();
class Recorder {
 static isTypeSupported=()=>true;
 constructor(){this.state="inactive";this.mimeType="audio/webm;codecs=opus";}
 start(){this.state="recording";}
 stop(){this.state="inactive";this.ondataavailable({data:new Blob(["recorded-audio"],{type:this.mimeType})});this.onstop();}
}
function Field(){const [value,setValue]=useState("Existing text.");return <><VoiceInput apiBase="https://api.example.test" value={value} onChange={setValue} label="Speak your card message"/><textarea aria-label="Message" value={value} onChange={e=>setValue(e.target.value)}/></>;}
beforeEach(()=>{stopTrack.mockClear();Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:jest.fn().mockResolvedValue({getTracks:()=>[{stop:stopTrack}]})}});global.MediaRecorder=Recorder;global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>({ok:true,text:"엄마 사랑해요."})});});
afterEach(()=>jest.restoreAllMocks());
test("record, stop and append the transcript without replacing text typed while converting",async()=>{
 let resolve;fetch.mockReturnValue(new Promise(r=>{resolve=r;}));render(<Field/>);
 fireEvent.click(screen.getByRole("button",{name:"Speak your card message"}));
 await screen.findByRole("button",{name:"Stop & add text"});
 fireEvent.click(screen.getByRole("button",{name:"Stop & add text"}));
 expect(stopTrack).toHaveBeenCalled();expect(screen.getByRole("button",{name:"Converting recording…"})).toBeDisabled();
 fireEvent.change(screen.getByLabelText("Message"),{target:{value:"Typed during conversion."}});
 await act(async()=>resolve({ok:true,json:async()=>({ok:true,text:"엄마 사랑해요."})}));
 expect(screen.getByLabelText("Message")).toHaveValue("Typed during conversion.\n엄마 사랑해요.");
 expect(fetch.mock.calls[0][0]).toBe("https://api.example.test/transcribe-audio");
 expect(fetch.mock.calls[0][1].body.get("audio").type).toBe("audio/webm");
});
test("denied microphone permission preserves the message and does not submit audio",async()=>{
 navigator.mediaDevices.getUserMedia.mockRejectedValue(Object.assign(Error("Denied"),{name:"NotAllowedError"}));render(<Field/>);
 fireEvent.click(screen.getByRole("button",{name:"Speak your card message"}));
 await screen.findByText(/Microphone access was denied/);expect(screen.getByLabelText("Message")).toHaveValue("Existing text.");expect(fetch).not.toHaveBeenCalled();
});
test("leaving the field cancels recording and never inserts a transcript into another field",async()=>{
 const view=render(<Field/>);fireEvent.click(screen.getByRole("button",{name:"Speak your card message"}));await screen.findByRole("button",{name:"Stop & add text"});view.unmount();
 expect(stopTrack).toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
});
test("failed conversion leaves the existing text available for retry",async()=>{
 fetch.mockResolvedValue({ok:false,json:async()=>({ok:false})});render(<Field/>);
 fireEvent.click(screen.getByRole("button",{name:"Speak your card message"}));await screen.findByRole("button",{name:"Stop & add text"});fireEvent.click(screen.getByRole("button",{name:"Stop & add text"}));
 await waitFor(()=>expect(screen.getByRole("button",{name:"Speak your card message"})).toBeEnabled());expect(screen.getByLabelText("Message")).toHaveValue("Existing text.");expect(screen.getByText(/We could not convert/)).toBeInTheDocument();
});

test("dictation in the simple editor preserves a separately edited script",async()=>{
 sessionStorage.clear();window.history.replaceState({},"","/");render(<App/>);
 fireEvent.click(screen.getByRole("button",{name:/Start with your words/}));
 fireEvent.change(screen.getByRole("textbox",{name:/Who is it for/}),{target:{value:"Original message"}});
 fireEvent.click(screen.getByRole("button",{name:"Use my words as written"}));fireEvent.click(screen.getByRole("button",{name:"Edit"}));
 fireEvent.click(screen.getByRole("button",{name:"Speak your card message"}));await screen.findByRole("button",{name:"Stop & add text"});fireEvent.click(screen.getByRole("button",{name:"Stop & add text"}));
 await waitFor(()=>expect(screen.getByLabelText("Message inside your card")).toHaveValue("Original message\n엄마 사랑해요."));
 expect(screen.getByLabelText("Your message")).toHaveValue("Original message\n엄마 사랑해요.");
 fireEvent.change(screen.getByLabelText("Your message"),{target:{value:"A separately edited script."}});
 fireEvent.click(screen.getByRole("button",{name:"Speak your card message"}));await screen.findByRole("button",{name:"Stop & add text"});fireEvent.click(screen.getByRole("button",{name:"Stop & add text"}));
 await waitFor(()=>expect(screen.getByLabelText("Message inside your card")).toHaveValue("Original message\n엄마 사랑해요.\n엄마 사랑해요."));
 expect(screen.getByLabelText("Your message")).toHaveValue("A separately edited script.");sessionStorage.clear();
});


describe("live browser dictation",()=>{
 let recognition;
 beforeEach(()=>{window.SpeechRecognition=class{constructor(){recognition=this;}start(){this.onstart();}stop(){this.onend();}abort(){}};});
 afterEach(()=>{delete window.SpeechRecognition;delete window.webkitSpeechRecognition;});
 const result=(text,isFinal=false)=>({results:[Object.assign([{transcript:text}],{isFinal})]});
 test("interim words appear before stopping and revisions do not duplicate text",()=>{
  render(<Field/>);fireEvent.click(screen.getByRole("button",{name:"Speak your card message"}));expect(recognition.interimResults).toBe(true);
  act(()=>recognition.onresult(result("엄마")));expect(screen.getByLabelText("Message")).toHaveValue("Existing text.\n엄마");
  act(()=>recognition.onresult(result("엄마 사랑해요.",true)));expect(screen.getByLabelText("Message")).toHaveValue("Existing text.\n엄마 사랑해요.");expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Stop dictation"}));expect(screen.getByLabelText("Message")).toHaveValue("Existing text.\n엄마 사랑해요.");
 });
 test("manual edits are never overwritten by a late speech result",()=>{
  render(<Field/>);fireEvent.click(screen.getByRole("button",{name:"Speak your card message"}));act(()=>recognition.onresult(result("Hello")));fireEvent.change(screen.getByLabelText("Message"),{target:{value:"My typed correction"}});act(()=>recognition.onresult(result("Hello there")));expect(screen.getByLabelText("Message")).toHaveValue("My typed correction");expect(screen.getByText(/paused to keep your typed edits/)).toBeVisible();
 });
 test("speech-service failure retains text and offers the existing recording fallback",async()=>{
  render(<Field/>);fireEvent.click(screen.getByRole("button",{name:"Speak your card message"}));act(()=>recognition.onerror({error:"network"}));expect(screen.getByLabelText("Message")).toHaveValue("Existing text.");fireEvent.click(screen.getByRole("button",{name:"Speak your card message"}));await screen.findByRole("button",{name:"Stop & add text"});
 });
});

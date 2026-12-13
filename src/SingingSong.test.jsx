import React,{useState} from 'react';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {test,expect,vi,afterEach} from 'vitest';
import SingingSong from './SingingSong';
afterEach(cleanup);
test('generation submits once, displays finished video and reload only polls the saved job',async()=>{
 let saved;
 const initial={source:'photo',gender:'Female',songId:'birthday-pop',lyrics:'A little song for you',lyricsConsent:true};
 function Harness({initialValue=initial}){const [value,setValue]=useState(initialValue);return <SingingSong value={value} onChange={v=>{saved=v;setValue(v);}} photo={new File(['portrait'],'portrait.jpg',{type:'image/jpeg'})} consent apiBase="/api" reviewToken="private-review"/>;}
 global.fetch=vi.fn(async(url,options)=>({ok:true,json:async()=>options?.method==='POST'?{jobId:'sing_saved',accessToken:'private-job',status:'queued',step:'waiting'}:{jobId:'sing_saved',status:'completed',step:'ready',videoUrl:'https://example.test/finished.mp4'}}));
 const view=render(<Harness/>);const button=screen.getByRole('button',{name:'Create my singing video'});
 fireEvent.click(button);fireEvent.click(button);
 await screen.findByText('Your singing card is ready.');
 expect(fetch.mock.calls.filter(([,o])=>o?.method==='POST')).toHaveLength(1);
 const body=fetch.mock.calls.find(([,o])=>o?.method==='POST')[1].body;
 expect(body.get('source')).toBe('photo');expect(body.get('lyrics')).toBe(initial.lyrics);expect(body.get('photo').name).toBe('portrait.jpg');
 expect(document.querySelector('video')).toHaveAttribute('src','https://example.test/finished.mp4');
 view.unmount();fetch.mockClear();render(<Harness initialValue={saved}/>);
 await waitFor(()=>expect(document.querySelector('video')).toBeInTheDocument());
 expect(fetch.mock.calls.every(([,o])=>o?.method!=='POST')).toBe(true);
});
test('uncertain responses keep the same request id on retry',async()=>{
 let saved;
 function Harness(){const [value,setValue]=useState({source:'character',gender:'Male',songId:'thank-you',lyrics:'Thank you',lyricsConsent:true});return <SingingSong value={value} onChange={v=>{saved=v;setValue(v);}} apiBase="/api" reviewToken="private-review"/>;}
 global.fetch=vi.fn().mockRejectedValue(Error('Connection lost.'));render(<Harness/>);
 fireEvent.click(screen.getByRole('button',{name:'Create my singing video'}));await screen.findByRole('alert');
 const id=saved.attemptId;expect(screen.getByLabelText('Your lyrics')).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Retry the same request'}));
 await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));
 expect(fetch.mock.calls[0][1].body.get('requestId')).toBe(id);expect(fetch.mock.calls[1][1].body.get('requestId')).toBe(id);
});

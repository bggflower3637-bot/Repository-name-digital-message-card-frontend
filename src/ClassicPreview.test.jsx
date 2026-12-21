import React from 'react';
import {render,screen,fireEvent,cleanup,act} from '@testing-library/react';
import {beforeEach,afterEach,vi,test,expect} from 'vitest';
import ClassicPreview from './ClassicPreview';

const card={message:'Happy day',script:'Happy day',musicEnabled:true,tone:'romantic',backgroundId:'blossoms'};
const view=plan=><div data-classic-scroll><div className="media-choices"><audio title="sample"/></div><ClassicPreview plan={plan}/></div>;
const click=async(name='Play preview')=>act(async()=>{fireEvent.click(screen.getByRole('button',{name}));});
let play,pause;
beforeEach(()=>{
 play=vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
 pause=vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

test('one tap plays both selections with the message, pause and resume preserve time',async()=>{
 const {container}=render(view(card));
 const video=container.querySelector('video'),audio=container.querySelector('.classic-frame audio');
 expect(video.src).toContain('/backgrounds/blossoms.mp4');
 expect(audio.src).toContain('/collection/romantic.mp3');
 expect(video.muted).toBe(true);
 expect(play).not.toHaveBeenCalled();
 await click();
 expect(play.mock.contexts).toEqual([video,audio]);
 expect(screen.getByText(card.message)).toBeVisible();
 audio.currentTime=video.currentTime=3;
 await click('Pause preview');
 expect(pause.mock.contexts).toEqual([video,audio]);
 await click();
 expect(audio.currentTime).toBe(3);
 fireEvent.play(screen.getByTitle('sample'));
 expect(screen.getByRole('button',{name:'Play preview'})).toBeVisible();
});
test('changing either selection stops both, library music and silent mode work',async()=>{
 const {container,rerender}=render(view(card));
 await click();
 const library={...card,musicId:'happy-01'};
 rerender(view(library));
 expect(pause.mock.contexts).toEqual(play.mock.contexts);
 expect(container.querySelector('.classic-frame audio').src).toContain('/music-library/happy-01.mp3');
 await click();
 rerender(view({...library,backgroundId:'garden-bees'}));
 expect(pause.mock.contexts).toEqual(play.mock.contexts);
 expect(container.querySelector('video').src).toContain('/video-library/garden-bees.mp4');
 rerender(view({...library,musicEnabled:false}));
 play.mockClear();
 await click();
 expect(play.mock.contexts).toEqual([container.querySelector('video')]);
});
test('rejected audio stops the scene and permits a retry',async()=>{
 render(view(card));
 play.mockResolvedValueOnce().mockRejectedValueOnce(new Error('blocked'));
 await click();
 expect(pause.mock.contexts).toEqual(play.mock.contexts);
 expect(screen.getByRole('alert')).toBeVisible();
 await click();
 expect(screen.queryByRole('alert')).toBeNull();
});

test('full screen preserves both media elements and message and plays on request',async()=>{
 const {container}=render(view(card));
 const video=container.querySelector('video'),audio=container.querySelector('.classic-frame audio');
 await click('Full screen');
 expect(play).not.toHaveBeenCalled();
 await click();
 expect(container.querySelector('[data-expanded=true]')).toHaveTextContent(card.message);
 expect(screen.getByRole('button',{name:'Pause preview'})).toBeVisible();
 await click('Close');
 expect(container.querySelector('video')).toBe(video);
 expect(container.querySelector('.classic-frame audio')).toBe(audio);
 expect(pause.mock.contexts).toEqual([video,audio]);
 expect(play).toHaveBeenCalledTimes(2);
});

test('Play preview centers the whole card and Close stops the music and video',async()=>{
 const {container}=render(view(card));
 const box=screen.getByRole('dialog',{name:'Card player'});
 await click();
 expect(box).toHaveAttribute('data-expanded','true');
 await click('Close');
 expect(box).toHaveAttribute('data-expanded','false');
 expect(pause.mock.contexts).toEqual([container.querySelector('video'),container.querySelector('.classic-frame audio')]);
});
test('music time updates never seek the looping background even at a loop boundary',async()=>{
 const {container}=render(view(card));
 const clip=container.querySelector('video'),song=container.querySelector('.classic-frame audio');
 Object.defineProperty(clip,'duration',{value:10});
 Object.defineProperty(song,'duration',{value:90});
 await click();
 clip.currentTime=9.95;
 song.currentTime=10.05;
 fireEvent.timeUpdate(song);
 expect(clip.currentTime).toBe(9.95);
});

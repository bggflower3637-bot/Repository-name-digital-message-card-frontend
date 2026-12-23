import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {test,expect,vi,beforeEach,afterEach} from 'vitest';
import App from './App';
beforeEach(()=>{
 sessionStorage.clear();localStorage.clear();
 window.history.replaceState({},'','/card-studio');
 window.scrollTo=vi.fn();HTMLElement.prototype.scrollIntoView=vi.fn();
 vi.stubGlobal('fetch',vi.fn());
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const tap=name=>fireEvent.click(screen.getByRole('button',{name}));
function start(){
 render(<App/>);
 fireEvent.click(screen.getByRole('link',{name:'Create it myself'}));
 tap(/01 \/ CLASSIC/);
 fireEvent.change(screen.getByRole('textbox',{name:'Your message'}),{target:{value:'For Mom'}});
}
test.each(['warm','calm','playful'])('inline %s music reaches the preview with the selected scene and exact message',tone=>{
 start();
 fireEvent.change(screen.getByLabelText('Choose background music'),{target:{value:tone}});
 fireEvent.change(screen.getByLabelText('Choose background video'),{target:{value:'blossoms'}});
 const card=screen.getByRole('dialog',{name:'Card player'});
 expect(card).toHaveTextContent('For Mom');
 expect(card.querySelector('audio').src).toContain('/collection/'+tone+'.mp3');
 expect(card.querySelector('video').src).toContain('blossoms.mp4');
 expect(screen.queryByRole('button',{name:/Continue to/})).toBeNull();
 expect(fetch).not.toHaveBeenCalled();
});
test('repeated previews never start payment or change the editor',()=>{
 start();
 for(let i=0;i<2;i++){
  tap('Play preview');
  expect(screen.getByRole('dialog')).toHaveAttribute('data-expanded','true');
  tap('Close');
  expect(screen.getByRole('dialog')).toHaveAttribute('data-expanded','false');
 }
 expect(screen.getByRole('textbox',{name:'Your message'})).toHaveValue('For Mom');
 expect(fetch).not.toHaveBeenCalled();
});
test('Back and reselect restores manual words and scene together',()=>{
 start();
 fireEvent.change(screen.getByLabelText('Choose background video'),{target:{value:'blossoms'}});
 tap('Back');tap(/01 \/ CLASSIC/);
 expect(screen.getByRole('textbox',{name:'Your message'})).toHaveValue('For Mom');
 expect(screen.getByLabelText('Choose background video')).toHaveValue('blossoms');
});
test('clearing the message removes the stale preview and purchase controls',()=>{
 start();
 const field=screen.getByRole('textbox',{name:'Your message'});
 expect(screen.getByRole('button',{name:/Buy Classic/})).toBeVisible();
 fireEvent.change(field,{target:{value:''}});
 expect(screen.queryByRole('button',{name:'Play preview'})).toBeNull();
 expect(screen.queryByRole('button',{name:/Buy Classic/})).toBeNull();
 expect(fetch).not.toHaveBeenCalled();
});

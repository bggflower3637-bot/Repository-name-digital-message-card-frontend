import React from 'react';
import {test,expect,vi} from 'vitest';
import {render,screen,fireEvent,within} from '@testing-library/react';
import ConversationWindow from './ConversationWindow';

test('minimizing keeps only the animated cloud and preserves the unsent draft and voice state',()=>{
 const close=vi.fn();
 const view=render(<ConversationWindow enabled open active onClose={close}><textarea aria-label="Draft"/></ConversationWindow>);
 const panel=within(screen.getByRole('region',{name:'AI conversation'}));
 fireEvent.change(panel.getByLabelText('Draft'),{target:{value:'Hello'}});
 fireEvent.click(panel.getByRole('button',{name:'Minimize AI conversation'}));
 const cloud=panel.getByRole('button',{name:'Expand AI conversation'});
 expect(panel.getAllByRole('button')).toHaveLength(1);
 expect(cloud).toHaveTextContent(/^$/);
 expect(cloud.querySelector('.language-cloud')).toBeInTheDocument();
 expect(cloud).toHaveAttribute('aria-description','Voice on');
 expect(panel.queryByRole('textbox')).toBeNull();
 expect(close).not.toHaveBeenCalled();
 fireEvent.click(cloud);
 expect(panel.getByRole('textbox')).toHaveValue('Hello');
 fireEvent.click(panel.getByRole('button',{name:'End voice and close AI conversation'}));
 expect(close).toHaveBeenCalledOnce();
 view.unmount();
});

test('a touch keeps its target until click and dragging does not toggle the cloud',()=>{
 const view=render(<ConversationWindow enabled open/>);
 const cloud=screen.getByRole('button',{name:'Minimize AI conversation'});
 cloud.setPointerCapture=vi.fn();
 const touch={pointerType:'touch',isPrimary:true,pointerId:1,button:0,clientX:25,clientY:25};
 fireEvent.pointerDown(cloud,touch);
 expect(cloud.setPointerCapture).toHaveBeenCalledWith(1);
 fireEvent.pointerUp(cloud,touch);
 expect(cloud).toHaveAttribute('aria-expanded','true');
 fireEvent.click(cloud,{detail:1});
 expect(cloud).toHaveAttribute('aria-expanded','false');
 fireEvent.pointerDown(cloud,touch);
 fireEvent.pointerMove(cloud,{...touch,clientX:90});
 fireEvent.pointerUp(cloud,{...touch,clientX:90});
 fireEvent.click(cloud,{detail:1});
 expect(cloud).toHaveAttribute('aria-expanded','false');
 view.unmount();
});

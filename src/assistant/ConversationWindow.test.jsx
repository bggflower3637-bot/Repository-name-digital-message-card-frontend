import React from 'react';
import {test,expect,vi} from 'vitest';
import {render,screen,fireEvent,within} from '@testing-library/react';
import ConversationWindow from './ConversationWindow';

test('dragging from a field, transcript or button moves the panel without activating a control',()=>{
 const close=vi.fn();
 render(<ConversationWindow enabled open onClose={close}>
  <textarea aria-label="Draft" defaultValue="Keep this"/>
  <div className="conversation-log"><p>Earlier reply</p></div>
 </ConversationWindow>);
 const panel=screen.getByRole('region',{name:'AI conversation'});
 const button=screen.getByRole('button',{name:'Close AI conversation'});
 const touch={pointerType:'touch',isPrimary:true,pointerId:3,button:0,clientX:20,clientY:110};
 for(const target of [screen.getByLabelText('Draft'),screen.getByText('Earlier reply'),button]){
  panel.style.removeProperty('--drag-y');
  fireEvent.pointerDown(target,touch);
  fireEvent.pointerMove(target,{...touch,clientY:50});
  fireEvent.pointerUp(target,{...touch,clientY:50});
  fireEvent.click(target,{detail:1});
  expect(panel.style.getPropertyValue('--drag-y')).toBe('-60px');
  expect(close).not.toHaveBeenCalled();
 }
 expect(screen.getByLabelText('Draft')).toHaveValue('Keep this');
 fireEvent.pointerDown(button,touch);
 fireEvent.pointerMove(button,{...touch,clientY:108});
 fireEvent.pointerUp(button,touch);
 fireEvent.click(button,{detail:1});
 expect(close).toHaveBeenCalledOnce();
});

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
test('expanded panel follows a drag on the help text and leaves text entry alone',()=>{
 const view=render(<ConversationWindow enabled open><p className="language-intro">Hello</p><textarea aria-label="Message"/></ConversationWindow>);
 const panel=screen.getByRole('region',{name:'AI conversation'});
 panel.setPointerCapture=vi.fn();
 const touch={pointerType:'touch',isPrimary:true,pointerId:5,button:0,clientX:30,clientY:150};
 fireEvent.pointerDown(screen.getByLabelText('Message'),touch);
 expect(panel.setPointerCapture).not.toHaveBeenCalled();
 fireEvent.pointerDown(screen.getByText('Hello'),touch);
 fireEvent.pointerMove(panel,{...touch,clientY:55});
 fireEvent.pointerUp(panel,touch);
 expect(panel).toHaveAttribute('data-placed','true');
 expect(panel.style.getPropertyValue('--drag-y')).toBe('-95px');
 expect(screen.getByRole('button',{name:'Minimize AI conversation'})).toBeVisible();
 view.unmount();
});

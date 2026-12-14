import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {vi,test,expect,afterEach} from 'vitest';
import OnlineAssistant from './assistant/OnlineAssistant';
afterEach(cleanup);

test('returning after a paused voice session exposes a working resume control',()=>{
 const onVoice=vi.fn(),onEnable=vi.fn();const view=render(<OnlineAssistant intent mode="ai" snapshot={{stage:'choose'}} voiceActive={false} onEnable={onEnable} onVoice={onVoice}/>);
 fireEvent.click(screen.getByRole('button',{name:'Use voice guidance'}));expect(onEnable).toHaveBeenCalledWith(true);
 view.rerender(<OnlineAssistant intent mode="ai" snapshot={{stage:'story'}} voiceActive onEnable={onEnable} onVoice={onVoice}/>);expect(screen.queryByRole('button',{name:'Resume voice guidance'})).toBeNull();
 view.rerender(<OnlineAssistant intent mode="ai" snapshot={{stage:'story'}} voiceActive={false} onEnable={onEnable} onVoice={onVoice}/>);fireEvent.click(screen.getByRole('button',{name:'Resume voice guidance'}));expect(onVoice).toHaveBeenCalledTimes(1);
});

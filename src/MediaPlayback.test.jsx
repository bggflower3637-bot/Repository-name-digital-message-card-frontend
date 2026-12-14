import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {test,expect,vi,afterEach} from 'vitest';
import MediaChoices from './MediaChoices';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
test('selected music and library previews stop one another in either direction',()=>{
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
 render(<MediaChoices plan={{tone:'warm',musicEnabled:true,backgroundId:'blossoms'}} onChange={vi.fn()}/>);
 const main=screen.getByLabelText('Your background music'),preview=screen.getByLabelText('Preview Life of Riley');
 const stopMain=vi.fn(),stopPreview=vi.fn();Object.defineProperty(main,'pause',{value:stopMain});Object.defineProperty(preview,'pause',{value:stopPreview});
 fireEvent.play(preview);expect(stopMain).toHaveBeenCalledTimes(1);expect(stopPreview).not.toHaveBeenCalled();
 stopMain.mockClear();fireEvent.play(main);expect(stopPreview).toHaveBeenCalledTimes(1);expect(stopMain).not.toHaveBeenCalled();
});

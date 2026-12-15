import React from 'react';
import {render,screen,cleanup} from '@testing-library/react';
import {afterEach,test,expect} from 'vitest';
import ProductionProgress from './ProductionProgress';
afterEach(cleanup);
test('merchant review is clearly distinguished from paid production',()=>{
 render(<ProductionProgress pendingReview/>);expect(screen.getByRole('status')).toHaveTextContent('Video production has not started yet');expect(screen.getByRole('status')).toHaveTextContent('close this tab');
});
test('processing explains the stage and that checking does not create another video',()=>{
 render(<ProductionProgress status="processing" step="creating_photo_video" hasStatusLink/>);expect(screen.getByRole('status')).toHaveTextContent('Animating your photo');expect(screen.getByRole('status')).toHaveTextContent('only refreshes this saved request');expect(screen.getByRole('status')).toHaveTextContent('will not be emailed until');
});
test('a failed singing job does not promise an email or suggest automatic recreation',()=>{
 render(<ProductionProgress status="interrupted" singing/>);expect(screen.getByRole('status')).toHaveTextContent('needs our attention');expect(screen.getByRole('status')).toHaveTextContent('before starting another video');expect(screen.getByRole('status')).not.toHaveTextContent('will not be emailed');
});

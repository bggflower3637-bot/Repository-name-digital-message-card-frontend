import React,{useState} from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {test,expect,afterEach} from 'vitest';
import MusicLibrary,{musicMoods,musicFor} from './MusicLibrary';
import tracks from './music-catalog.json';
import MediaChoices,{backgrounds,backgroundSource} from './MediaChoices';
afterEach(cleanup);
function Editor(){const [plan,setPlan]=useState({tone:'warm',musicEnabled:true,backgroundId:'blossoms'});return <><MediaChoices plan={plan} onChange={setPlan}/><output aria-label="Chosen music">{musicFor(plan).name}</output></>;}
test('six mood buttons each reveal ten distinct playable tracks',()=>{
 render(<MusicLibrary plan={{tone:'warm'}} onChange={()=>{}}/>);expect(tracks).toHaveLength(60);expect(new Set(tracks.map(t=>t.id)).size).toBe(60);
 for(const label of Object.values(musicMoods)){fireEvent.click(screen.getByRole('button',{name:new RegExp(label)}));expect(screen.getAllByRole('radio')).toHaveLength(10);expect(screen.getAllByLabelText(/^Preview /)).toHaveLength(10);}
});
test('a selected track remains selected after browsing other moods',()=>{
 render(<Editor/>);fireEvent.click(screen.getByRole('button',{name:/Romantic/}));const name=tracks.find(t=>t.category==='romantic').name;fireEvent.click(screen.getByRole('radio',{name:new RegExp(name)}));expect(screen.getByLabelText('Chosen music')).toHaveTextContent(name);fireEvent.click(screen.getByRole('button',{name:/Happy & fun/}));expect(screen.getByLabelText('Chosen music')).toHaveTextContent(name);expect(screen.getByLabelText('Your background music').getAttribute('src')).toContain('romantic-01.mp3');
});
test('video themes offer real scene choices and keep preview tied to selection',()=>{
 render(<Editor/>);fireEvent.click(screen.getByRole('button',{name:'Water & rivers'}));const [id,scene]=Object.entries(backgrounds).find(([,s])=>s.category==='water');fireEvent.click(screen.getByRole('button',{name:scene.name}));expect(screen.getByLabelText('Selected background video')).toHaveAttribute('src',backgroundSource(id));
});
test('music paging follows horizontal swipes and resets on mood change',()=>{
 render(<MusicLibrary plan={{tone:'warm'}} onChange={()=>{}}/>);
 const list=screen.getByRole('list');
 const previous=screen.getByRole('button',{name:'Previous tracks'});
 const next=screen.getByRole('button',{name:'Next tracks'});
 expect(previous).toBeDisabled();
 Object.defineProperty(list,'clientWidth',{value:300});
 fireEvent.scroll(list,{target:{scrollLeft:1200}});
 expect(screen.getByText('5 / 5')).toBeVisible();
 expect(next).toBeDisabled();
 expect(previous).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'Romantic'}));
 expect(previous).toBeDisabled();
 expect(next).toBeEnabled();
 expect(screen.getByRole('list').scrollLeft).toBe(0);
});

import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import {vi,test,expect,afterEach} from 'vitest';
import RecipientCard from './GiftCard';
afterEach(()=>{vi.restoreAllMocks();window.history.replaceState({},'', '/');});
test('another recipient link replaces the previous card and starts with its cover',async()=>{
 const one='a'.repeat(64),two='b'.repeat(64);window.history.replaceState({},'', '/card#'+one);
 global.fetch=vi.fn(async url=>({ok:true,json:async()=>({card:{id:'pink-poppy',version:1,title:url.endsWith(one)?'First card':'Second card',message:url.endsWith(one)?'First message':'Second message'},videoUrl:'/finished.mp4'})}));
 render(<RecipientCard apiBase="https://api.example.test"/>);fireEvent.click(await screen.findByRole('button',{name:'Open your card'}));expect(screen.getByText('First message')).toBeVisible();
 window.history.replaceState({},'', '/card#'+two);fireEvent(window,new Event('hashchange'));
 expect(await screen.findByText('Second card')).toBeVisible();expect(screen.queryByText('First message')).not.toBeInTheDocument();expect(screen.queryByText('Second message')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Open your card'}));expect(screen.getByText('Second message')).toBeVisible();expect(fetch).toHaveBeenLastCalledWith('https://api.example.test/cards/'+two,expect.any(Object));
});

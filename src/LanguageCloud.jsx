import React from 'react';

export default function LanguageCloud(){
 const paint=React.useId();
 return <svg className="language-cloud" viewBox="0 0 112 84" aria-hidden="true" focusable="false">
  <defs>
   <linearGradient id={paint} x2=".24" y2="1">
    <stop stopColor="#fff"/><stop offset=".56" stopColor="#f3faff"/><stop offset=".88" stopColor="#d9e4ff"/><stop offset="1" stopColor="#cbbdf3"/>
   </linearGradient>
  </defs>
  <g stroke="#73638f" strokeWidth="1.7" strokeLinecap="round">
   <path d="M32 37 24 12M51 28V4M76 34 84 10"/>
  </g>
  <g transform="translate(24 12) rotate(-18)">
   <path fill="#fff" stroke="#ddd9eb" d="M0 0h18v12H0z"/><path fill="#3156bc" d="M0 0h6v12H0z"/><path fill="#ef4b63" d="M12 0h6v12h-6z"/>
  </g>
  <g transform="translate(51 4)">
   <path fill="white" stroke="#dad5ee" d="M0 0h19v13H0z"/><circle fill="#e43356" cx="9.5" cy="6.5" r="4"/>
  </g>
  <g transform="translate(84 10) rotate(18)">
   <path fill="#ec4352" d="M0 0h18v12H0z"/><path fill="#ffda50" d="M0 3h18v6H0z"/><path fill="#b62d48" d="M4 5h2v3H4z"/>
  </g>
  <path fill={`url(#${paint})`} stroke="#9788cc" strokeWidth="1.8" d="M24 74a18 18 0 0 1-3-35Q24 25 39 28C48 11 76 15 80 35Q95 32 98 47C112 56 103 75 89 74Z"/>
  <path d="M44 30q10-13 24-5" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round"/>
  <g fill="#ffa1b5"><ellipse cx="30" cy="59" rx="6" ry="3.6"/><ellipse cx="80" cy="59" rx="6" ry="3.6"/></g>
  <g className="cloud-look"><g className="cloud-blink">
   {[40,70].map(x=><g key={x}><ellipse fill="#171525" cx={x} cy="49" rx="5.5" ry="8.5"/><circle fill="white" cx={x+1.5} cy="45.5" r="1.8"/></g>)}
  </g></g>
  <path d="M50 57q5 7 10 0" stroke="#242038" strokeWidth="2.6" strokeLinecap="round" fill="none"/>
  <path fill="#eca339" d="M10 20q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8"/>
  <path fill="#ae86db" d="M103 26q1 5 6 6-5 1-6 6-1-5-6-6 5-1 6-6"/>
 </svg>;
}

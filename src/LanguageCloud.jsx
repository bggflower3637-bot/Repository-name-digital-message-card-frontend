import React from 'react';

export default function LanguageCloud(){
 const id=React.useId();
 const silhouette="M24 65C2 65-2 37 17 30C18 19 28 14 37 16C47-3 78 1 81 24C94 20 105 30 103 42C114 56 99 72 85 67C79 78 66 79 57 73C47 84 28 80 24 65Z";
 return <svg className="language-cloud" viewBox="0 0 112 84" aria-hidden="true" focusable="false">
  <defs>
   <linearGradient id={id} x2=".18" y2="1">
    <stop stopColor="#fff"/><stop offset=".48" stopColor="#f4faff"/>
    <stop offset=".82" stopColor="#e2eaff"/><stop offset="1" stopColor="#cec8f4"/>
   </linearGradient>
   <radialGradient id={id+'mist'} cx=".49" cy=".54" r=".53">
    <stop stopColor="white"/><stop offset=".38" stopColor="#fff" stopOpacity=".91"/>
    <stop offset=".77" stopColor="#fff" stopOpacity=".06"/><stop offset="1" stopColor="#fff" stopOpacity=".65"/>
   </radialGradient>
   <clipPath id={id+'edge'}><path d={silhouette}/></clipPath>
  </defs>
  <g clipPath={`url(#${id}edge)`}>
   <path fill={`url(#${id})`} d={silhouette}/>
   <g opacity=".38">
    <g transform="translate(18 24) rotate(-15)">
     <path fill="white" d="M0 0h25v15H0z"/>
     <path stroke="#c73556" strokeWidth="1.5" d="M0 1h25M0 4h25M0 7h25M0 10h25M0 13h25"/>
     <path fill="#244492" d="M0 0h11v8H0z"/>
     <path stroke="white" strokeDasharray="1 2" d="M2 2h8M2 5h8"/>
    </g>
    <g transform="translate(51 10) rotate(8)">
     <path fill="white" d="M0 0h24v16H0z"/><circle fill="#df2348" cx="12" cy="8" r="5"/>
    </g>
    <g transform="translate(80 24) rotate(14)">
     <path fill="white" d="M0 0h24v16H0z"/><path fill="#154abb" d="M0 0h8v16H0z"/><path fill="#e23956" d="M16 0h8v16h-8z"/>
    </g>
    <g transform="translate(8 50) rotate(-12)">
     <path fill="white" d="M0 0h22v15H0z"/><path fill="#019369" d="M0 0h7v15H0z"/><path fill="#ed3b47" d="M15 0h7v15h-7z"/>
    </g>
    <g transform="translate(83 48) rotate(11)">
     <path fill="#16a16a" d="M0 0h23v16H0z"/><path fill="#ffdf38" d="M2 8l10-7 9 7-9 7z"/><circle fill="#1d428c" cx="12" cy="8" r="4"/>
    </g>
   </g>
   <path fill={`url(#${id}mist)`} d={silhouette}/>
  </g>
  <path d={silhouette} fill="none" stroke="#aea7cf" strokeWidth="1.25"/>
  <g className="cloud-look"><g className="cloud-blink">
   {[42,69].map(x=><g key={x}>
    <ellipse fill="#151421" cx={x} cy="43" rx="5.2" ry="7.6"/>
    <circle fill="white" cx={x-1.3} cy="40" r="1.55"/>
   </g>)}
  </g></g>
 </svg>;
}

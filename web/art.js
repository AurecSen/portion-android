'use strict';
// Small food illustrations for the ledger. They render offline at any pixel density.
const ink=(shapes,cls='illustration')=>`<svg class="${cls}" width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true" stroke="#352921" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>`;
const tomato=ink(`<path fill="#e54023" stroke="none" d="M23 12C9 6 1 18 4 30c3 13 17 14 23 13 15-1 21-15 16-25-4-8-11-9-20-6"/>
<path fill="#254b32" stroke="none" d="M22 12Q19 8 11 7q2 5 7 6l-8 5q7 1 13-3l6 7-2-7q5 2 10 0l-9-3 7-6q-6 0-10 5l-1-9-4 1z"/>
<path stroke="#ffb09a" stroke-width="3.5" d="M10 25q-1 4 2 7"/>`,'tomato');
const bowlBase=`<path fill="#fff8e4" d="M4 21c1 12 8 19 20 19s19-7 20-19z"/><path fill="#396891" d="M4 21c0 5 11 8 20 8s20-3 20-8c-12 6-28 6-40 0Z"/><path d="M8 30q16 10 32 0M19 40v2h10v-2" stroke="#34526e"/>`;
const dishes={
 yogurt:`<path d="m29 19 9-15q4-3 4 2l-11 14" fill="#c7d7d2"/><ellipse cx="24" cy="20" rx="20" ry="8" fill="#fffced"/>
 <path d="M14 17q7-6 13 0t12 1M9 19q3 3 8 1" stroke="#bc9879"/>
 <path d="M6 17Q6 9 13 9t4 10q-9 6-11-2Z" fill="#eb534a"/><path fill="#688840" d="m7 8 4 2 1-5 2 5 5-1-4 4-5-1z"/>
 <g fill="#454e85"><circle cx="20" cy="15" r="4"/><circle cx="25" cy="12" r="4"/><circle cx="28" cy="19" r="4.5"/></g>
 <path stroke="#f5d7eb" d="m19 14 1-1m4-2 1-1m1 8 1-1"/><path stroke="#cb792b" stroke-width="2.5" d="m16 22 1 1m4-3 1 1m11-7 2 2m1 4 2-1"/>${bowlBase}`,
 egg:`<path fill="#f2b658" d="M9 16C15 3 31 6 36 14c5 8 10 4 9 14s-9 15-17 13S14 44 7 36Q-1 28 9 16Z"/>
 <path fill="#fffdf3" stroke-width="1.15" d="M10 15C17 3 31 6 35 14s12 5 8 16-13 8-19 8S8 42 5 32s1-10 5-17Z"/>
 <circle cx="23" cy="23" r="10" fill="#ffb420"/><path d="M17 21q1-4 5-4" stroke="white" stroke-width="2.5"/><path d="M11 29h.3M34 32h.3M38 24h.3M14 32h.3M31 13h.3"/>`,
 apple:`<path fill="#ed4931" d="M23 14C9 6 1 20 8 33q6 13 16 8c10 5 17-8 18-17S35 8 23 14Z"/><path fill="#648842" d="M24 13q1-11 13-10-2 11-13 10Z"/><path d="M19 15q5 4 10 0M24 16Q24 8 18 4" stroke-width="2"/><path d="M12 25q-1-5 4-7" stroke="#ffd3bd" stroke-width="3"/>`,
 banana:`<path fill="#ffd151" d="M6 32Q32 36 33 10l-2-5 6-2 1 7q10 12-3 25T4 36Z"/><path d="M7 35q15 6 25-6M34 11l4-1M5 33l3 4" stroke-width="2"/>`,
 bread:`<path fill="#b66631" d="M10 22Q1 6 25 5q23 0 16 17v15q0 4-5 5l-23-2Q7 40 9 34Z"/><path fill="#ffde99" d="M7 21C-5 5 46 0 37 21l-1 17q0 5-6 4L9 40Q4 40 6 35Z"/><path fill="#ffefd0" d="M11 20Q3 12 22 11q17-1 11 10l-1 17-22-2Z"/><path d="m16 19 1-1m8 10 1-1m-9 4h.5" stroke="#af7233" stroke-width="2"/>`,
 cup:`<path d="M34 20q13-3 9 7-2 5-10 5M15 12q-4-3 0-7M23 10q-4-3 0-7" stroke-width="2"/><path d="M6 18q0 22 11 22h9q10 0 10-22z" fill="#efa84f"/><ellipse cx="21" cy="18" rx="15" ry="5" fill="#fff9e2"/><ellipse cx="21" cy="19" rx="12" ry="3.5" fill="#8a4931"/><path d="M11 26q0 7 5 9" stroke="#fff9e2" stroke-width="3"/>`,
 bowl:`<ellipse cx="24" cy="20" rx="20" ry="7" fill="#e2dbbd"/><path fill="#fffef4" d="M6 20q-2-6 4-6-1-5 6-4 3-6 9-1 6-3 8 4 9-2 9 7Z"/>
 <path fill="#83a351" d="M9 20Q2 15 9 12q0-5 5-4 4-3 6 2 7 1 4 7l-6 6Z"/><path d="m11 14 6 6-1-7m1 7 5-6" stroke="#335934"/>
 <path fill="#d98641" d="m17 20 13-9 9 4-10 9zm-8 1 9-5 9 6-5 5z"/><path d="m27 14 5 3m-9 0 5 3m-12-1 5 3" stroke="#743e2b"/>
 <path fill="#f35c35" d="M29 24q-1-9 8-7 5 1 3 6Z"/>${bowlBase}`,
 rice:`<path fill="#fffef6" d="M4 21q-1-6 5-6 1-6 6-5 4-6 9-3 6-2 9 4 5-2 6 5 5-1 5 5z"/><path d="m13 15 1-1m4 4 1 1m5-9 2 1m0 6 2-1m4 4 2-1m2-5 1 2m-15 6 1 1" stroke="#b99868"/>${bowlBase}`,
 meat:`<path d="M6 38q-4-2 0-6l4-1 8-9 6 6-10 8q1 6-4 6-3 0-4-4Z" fill="#ffefcf"/><path fill="#d57736" d="M15 22Q22-2 37 8q12 9 0 18c-6 5-11 3-17 7q-11-1-5-11Z"/><path d="M23 14q3-4 8-4" stroke="#ffce83" stroke-width="3"/><path d="M25 25q7-1 10-5" stroke="#884221" stroke-width="2"/>`
};
function foodIcon(x){
 const n=x.name.toLowerCase();
 const key=/yogurt|yoghurt|berr|granola|oat/.test(n)?'yogurt':x.items?'bowl':/banana/.test(n)?'banana':/apple|fruit|pear|orange/.test(n)?'apple':/egg/.test(n)?'egg':/coffee|tea\b|milk|shake|juice/.test(n)?'cup':/bread|toast|bagel|butter/.test(n)?'bread':/rice|grain|quinoa/.test(n)?'rice':/chicken|turkey|meat/.test(n)?'meat':'bowl';
 return ink(dishes[key])
}

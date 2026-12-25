import chromium from '@sparticuz/chromium';
import {launch} from 'puppeteer-core';
import assert from 'node:assert/strict';
const b=await launch({executablePath:await chromium.executablePath(),headless:'shell',args:chromium.args,defaultViewport:{width:390,height:844,deviceScaleFactor:2}});
try{
 const p=await b.newPage(), errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.setRequestInterception(true);
 p.on('request',r=>{
  const u=new URL(r.url());
  if(u.hostname==='api.tvmaze.com'){
   const endpoints={
    '/shows/44933/episodes':[{id:1,name:'Good News About Hell',season:1,number:1,airdate:'2022-02-18'},{id:2,name:'Half Loop',season:1,number:2,airdate:'2022-02-18'}],
    '/search/shows':[{show:{id:66,name:'The Expanse',premiered:'2015-12-14',genres:['Sci-fi'],summary:'<p>A TV show</p>'}}]
   };
   const body=endpoints[u.pathname];
   if(body)r.respond({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)});
   else r.respond({status:404,headers:{'access-control-allow-origin':'*'},body:'{}'});
  }else if(u.hostname==='static.tvmaze.com')r.respond({status:404,body:''});
  else r.continue();
 });
 await p.goto('http://127.0.0.1:8991/',{waitUntil:'load'});
 const here=async(label,role)=>{const q=(role?`[role="${role}"]`:'')+`[aria-label="${label}"]`;await p.waitForSelector(q,{timeout:10000,visible:true});await p.click(q);};
 const wait=txt=>p.waitForFunction(t=>document.body.innerText.includes(t),{timeout:10000},txt);
 await wait('Discover this week');
 await p.screenshot({path:'Traky-Explore.png'});
 await p.type('[aria-label="Search movies and shows"]','Expanse');
 await wait('The Expanse');await here('Clear search');
 await here('Open Severance','button');
 await wait('Good News About Hell');
 await here('+  Watchlist','button');
 await here('Log Good News About Hell','button');
 await wait('1 watch');
 await here('☆  Rate','button');await here('8','button');await wait('★ 8/10');
 await here('✎  Private review','button');
 await p.type('[aria-label="Review text"]','A first watch note.');
 await here('Contains spoilers','button');await here('Save review','button');await wait('Reveal spoiler');await here('Reveal spoiler','button');await wait('A first watch note.');
 await here('Back','button');await here('Watchlist','tab');await wait('Half Loop');
 await p.screenshot({path:'Traky-Watchlist.png'});
 await here('Profile','tab');await here('+  New list','button');
 await p.type('[aria-label="List name"]','Weekend queue');await here('Create list','button');await wait('Weekend queue');
 await here('Back','button');await p.reload();
 await here('Watchlist','tab');await wait('Half Loop');
 await here('Profile','tab');await wait('Weekend queue');await wait('Watch history');
 assert.deepEqual(errors,[]);
 console.log('PASS: TV search, show details, watchlist, next episode, ratings, spoiler notes, custom lists, and persistence');
}finally{await b.close()}

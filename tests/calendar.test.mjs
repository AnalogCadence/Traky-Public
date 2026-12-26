import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calendarPath,calendarLookbackPath,loadCalendar,readCalendar,groupCalendarEpisodes} from '../src/calendar.mjs';
import {makeTraktSession} from '../src/trakt-session.mjs';

test('calendar calls are TV-only and use a supported window',async()=>{
 const now=new Date('2026-12-13T15:07:35Z');
 assert.equal(calendarPath('all',now),'/calendars/all/shows/2026-12-13/7?extended=full');
 const hits=[];await makeTraktSession(async(path)=>{hits.push(path);return []}).calendar(now);
 assert.deepEqual(hits,[
  '/calendars/my/shows/2026-12-13/30?extended=full',
  '/calendars/my/shows/2026-12-06/7?extended=full',
 ]);
 assert.equal(calendarLookbackPath('all',new Date('2027-01-02T00:30:00Z')),'/calendars/all/shows/2026-12-26/7?extended=full');
});
test('upcoming removes aired entries and duplicates, keeps more than one future episode per show',()=>{
 const now=new Date('2026-12-13T15:07:35Z');
 const show={title:'Series',year:2025,ids:{trakt:222}};
 const row=(first_aired,number)=>({first_aired,show,episode:{season:2,number,title:'Episode '+number,ids:{trakt:number}}});
 const today=row('2026-12-13T15:15:00Z',7), next=row('2026-12-20T13:00:00Z',8);
 const out=readCalendar([next,today,next,row('2026-12-13T15:00:00Z',6),row('not a date',9)],now);
 assert.deepEqual(out.map(x=>x.episode.number),[7,8]);
 assert.equal(out[0].at,Date.parse(today.first_aired));
 assert.throws(()=>readCalendar({error:'not loaded'},now),/invalid/i);
});

test('a date-only Trakt release is retained without inventing a timestamp',()=>{
 const now=new Date(2026,11,23,13);
 const show={title:'Series',ids:{trakt:222}};
 const row=(first_aired,number)=>({first_aired,show,episode:{season:1,number,ids:{trakt:number}}});
 const rows=readCalendar([row('2026-12-23',1),row('2026-12-22',2),row('2027-02-30',3)],now);
 assert.equal(rows.length,1);
 assert.equal(rows[0].at,null);
 assert.equal(groupCalendarEpisodes(rows,now).groups[0].rows[0].airtime,'TIME TBA');
});


test('streaming-indexed Dexter episode stays in upcoming calendar until Trakt air time',async()=>{
 const now=new Date('2026-12-26T07:53:30Z');
 const show={title:'Dexter: Resurrection',year:2025,ids:{trakt:249647}};
 const e9={show,first_aired:'2026-12-28T01:00:00.000Z',episode:{season:2,number:9,title:'Credit Where Credit Is Due',ids:{trakt:13610805}}};
 const aired={show,first_aired:'2026-12-21T01:00:00.000Z',episode:{season:2,number:8,ids:{trakt:123}}};
 const e10={show,first_aired:'2027-01-04T01:00:00.000Z',episode:{season:2,number:10,ids:{trakt:456}}};
 const calls=[];
 const result=await loadCalendar(async path=>{
  calls.push(path);
  return path.includes('/2026-12-19/')?[aired,e9,e10]:[e10];
 },'my',now);
 assert.deepEqual(calls,['/calendars/my/shows/2026-12-26/30?extended=full','/calendars/my/shows/2026-12-19/7?extended=full']);
 assert.equal(result.partial,false);
 assert.deepEqual(result.rows.map(x=>x.episode.number),[9,10]);
 const {groups}=groupCalendarEpisodes(result.rows,now);
 assert.equal(groups[0].label,'THIS MONTH');
 assert.equal(groups[0].rows[0].releaseAt,Date.parse(e9.first_aired));
 assert.equal(groups[0].rows[0].countdown.days,2);
 const after=groupCalendarEpisodes(result.rows,new Date('2026-12-28T01:00:00.001Z'));
 assert.deepEqual(after.groups.flatMap(g=>g.rows.map(x=>x.episode.number)),[10]);
});

test('failed lookback retains current-window releases and reports partial result',async()=>{
 const now=new Date('2026-12-26T07:53:30Z');
 const row={first_aired:'2026-12-29T00:00:00Z',show:{title:'Series',ids:{trakt:1}},episode:{season:1,number:1,ids:{trakt:2}}};
 const result=await loadCalendar(async path=>{
  if(path.includes('/2026-12-19/'))throw new Error('temporary network error');
  return [row];
 },'all',now);
 assert.equal(result.partial,true);
 assert.equal(result.rows.length,1);
 await assert.rejects(loadCalendar(async path=>{if(path.includes('/2026-12-26/'))throw new Error('main unavailable');return [];},'all',now),/main unavailable/);
});

test('current feed overrides a stale future date in the lookback',async()=>{
 const now=new Date('2026-12-26T07:53:30Z');
 const row={show:{title:'Series',ids:{trakt:1}},episode:{season:1,number:1,ids:{trakt:2}}};
 const result=await loadCalendar(async path=>[{...row,first_aired:path.includes('/2026-12-19/')?'2026-12-28T01:00:00Z':'2026-12-25T01:00:00Z'}],'all',now);
 assert.deepEqual(result.rows,[]);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calendarPath,readCalendar,groupCalendarEpisodes} from '../src/calendar.mjs';
import {makeTraktSession} from '../src/trakt-session.mjs';

test('calendar calls are TV-only and use a supported window',async()=>{
 const now=new Date('2026-12-13T15:07:35Z');
 assert.equal(calendarPath('all',now),'/calendars/all/shows/2026-12-13/7?extended=full');
 let hit;await makeTraktSession(async(path)=>{hit=path;return []}).calendar(now);
 assert.equal(hit,'/calendars/my/shows/2026-12-13/30?extended=full');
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

import test from 'node:test';
import assert from 'node:assert/strict';
import {airCountdown,calendarWatchProgress,displayRelease,episodeAirLabel,groupCalendarEpisodes} from '../src/calendar.mjs';

test('prefers known Trakt episode progress before the local guide',()=>{
 assert.deepEqual(calendarWatchProgress({watched:6,total:8},{watched:2,total:4}),{watched:6,total:8,percent:75});
 assert.deepEqual(calendarWatchProgress(undefined,{watched:0,total:8}),{watched:0,total:8,percent:0});
});
test('does not invent counts for missing, invalid or contradictory data',()=>{
 assert.equal(calendarWatchProgress(null,{watched:0,total:0},{watched:4,total:2},{watched:NaN,total:2}),null);
});

test('upcoming episode details show the precise release time when available',()=>{
 const releaseAt=Date.parse('2026-12-18T12:00:00Z');
 const episode={releaseAt,airdate:'2026-12-19'};
 assert.equal(episodeAirLabel(episode,new Date('2026-12-14T00:00:00Z')),'Airs '+displayRelease(releaseAt));
 assert.equal(episodeAirLabel(episode,new Date('2026-12-20T00:00:00Z')),'Aired '+displayRelease(releaseAt));
});
test('date-only releases display a day without inventing an air time',()=>{
 const episode={airdate:'2026-12-18'};
 assert.match(episodeAirLabel(episode,new Date(2026,11,14)),/^Airs .*2026$/);
 assert.match(episodeAirLabel(episode,new Date(2026,11,20)),/^Aired /);
 assert.equal(episodeAirLabel({airdate:'2026-02-30'}),'');
 assert.equal(episodeAirLabel({}),'');
});

test('countdowns follow local dates and omit already-aired timestamps',()=>{
 const now=new Date(2026,11,14,23,50);
 const tomorrow=+new Date(2026,11,15,0,5);
 assert.deepEqual(airCountdown(tomorrow,'2026-12-30',now),{days:1});
 assert.deepEqual(airCountdown(+new Date(2026,11,14,23,59),null,now),{days:0});
 assert.deepEqual(airCountdown(+new Date(2026,11,21,3),null,now),{days:7});
 assert.equal(airCountdown(+now,'2026-12-20',now),null);
});
test('date-only countdowns never invent an airtime or show unknown and past dates',()=>{
 const now=new Date(2026,11,14,18);
 assert.deepEqual(airCountdown(undefined,'2026-12-14',now),{days:0});
 assert.deepEqual(airCountdown(undefined,'2027-01-01',now),{days:18});
 for(const day of [null,'2026-12-13','2026-02-30','unknown'])assert.equal(airCountdown(undefined,day,now),null);
});

test('calendar groups by local day, sorts releases, and preserves later episodes',()=>{
 const now=new Date(2026,11,23,15,0); // Wednesday
 const row=(key,date,at)=>({key,item:{title:key},episode:{airdate:date},at});
 const rows=[
  row('month','2026-12-28',+new Date(2026,11,28,9)),
  row('later','2027-01-04',+new Date(2027,0,4,9)),
  row('tomorrow','2026-12-24'),
  row('today-later','2026-12-23',+new Date(2026,11,23,20,30)),
  row('today-first','2026-12-23',+new Date(2026,11,23,18,0)),
  row('today-unknown','2026-12-23'),
  row('sunday','2026-12-27'),
  row('past','2026-12-23',+new Date(2026,11,23,12)),
  row('invalid','2026-02-30'),
 ];
 const {groups,total}=groupCalendarEpisodes(rows,now);
 assert.equal(total,7);
 assert.deepEqual(groups.map(g=>[g.label,g.rows.map(r=>r.key)]),[
  ['THIS WEEK',['today-first','today-later','today-unknown','tomorrow','sunday']],
  ['THIS MONTH',['month']],['LATER',['later']],
 ]);
 assert.equal(groups[0].rows[0].airtime,new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(rows[4].at));
 assert.equal(groups[0].rows[2].airtime,'TIME TBA');
 assert.equal(groups[0].rows[2].releaseAt,undefined);
 const page=groupCalendarEpisodes(rows,now,4);
 assert.equal(page.total,7);
 assert.deepEqual(page.groups.map(g=>g.label),['THIS WEEK']);
});

test('the week boundary moves tomorrow into this month and grouping follows the device timezone',()=>{
 const now=new Date(2026,11,27,23,50); // Sunday
 const row=(key,at)=>({key,item:{title:key},episode:{airdate:'2026-12-27'},at});
 const {groups}=groupCalendarEpisodes([row('late',+new Date(2026,11,29,0,5)),row('next',+new Date(2026,11,28,0,5))],now);
 assert.deepEqual(groups.map(g=>g.label),['THIS MONTH']);
 assert.deepEqual(groups[0].rows[0].countdown,{days:1});
});

test('week has priority over month at year-end; later is the next calendar month beyond this week',()=>{
 const now=new Date(2026,11,30,9);
 const row=(key,date)=>({key,item:{title:key},episode:{airdate:date}});
 const {groups}=groupCalendarEpisodes([row('later','2027-01-04'),row('week','2027-01-01'),row('today','2026-12-30')],now);
 assert.deepEqual(groups.map(g=>[g.label,g.rows.map(r=>r.key)]),[['THIS WEEK',['today','week']],['LATER',['later']]]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {planEpisodeAlerts,episodeAlertPrefix as prefix,episodeAlertLimit} from '../src/episode-alerts.mjs';

const now=100000;
const row=(key,at,season=1)=>({key,at,item:{title:'My Show'},episode:{season,number:2,name:'Pilot'}});
const pending=(identifier,airAt,title,body)=>({identifier,content:{title,body,data:{airAt}}});

test('episode alerts are future-only, ordered, capped, and deduplicated',()=>{
 const rows=Array.from({length:70},(_,i)=>row(String(i),now+1000*(i+1))).reverse();
 const result=planEpisodeAlerts([...rows,row('0',now+2000),row('past',now),row('special',now+500,0)],[],now);
 assert.equal(result.schedule.length,episodeAlertLimit);
 assert.deepEqual(result.schedule.slice(0,2).map(x=>x.id),[prefix+'0',prefix+'1']);
 assert.equal(result.schedule[0].at,now+1000);
 assert.equal(result.schedule[0].body,'S01 E02 · Pilot is scheduled to air now.');
});

test('refresh keeps matching alerts, replaces changed air times, and removes untracked shows',()=>{
 const first=row('keep',now+1000);
 const [old]=planEpisodeAlerts([first],[],now).schedule;
 const result=planEpisodeAlerts([first,row('reschedule',now+4000)],[
  pending(old.id,old.at,old.title,old.body),
  pending(prefix+'reschedule',now+2000),
  pending(prefix+'drop',now+3000),
  pending('unrelated',now+3000),
 ],now);
 assert.deepEqual(result.cancel,[prefix+'reschedule',prefix+'drop']);
 assert.equal(result.schedule.length,1);
 assert.equal(result.schedule[0].at,now+4000);
});

test('turning off alerts cancels only Traky episode reminders',()=>{
 assert.deepEqual(planEpisodeAlerts([], [pending(prefix+'1',now+1000),pending('other',now+2000)], now),{cancel:[prefix+'1'],schedule:[]});
});

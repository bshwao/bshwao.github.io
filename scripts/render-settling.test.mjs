import test from 'node:test';
import assert from 'node:assert/strict';
import { waitForRenderIdle } from './render-settling.js';

function fixture(sample){
  let time=0;
  return {now:()=>time,delay:async ms=>{time+=ms;},sample:()=>({visible:true,moving:false,...sample(time)})};
}

test('a slow frame cadence cannot be mistaken for settled rendering',async()=>{
  const clock=fixture(time=>({frames:Math.min(5,Math.floor(time/120))}));
  await waitForRenderIdle(clock);
  assert.ok(clock.now()>=800,'Five delayed frames must finish, followed by sustained inactivity');
});

test('motion and continuously arriving frames must finish before the quiet window',async()=>{
  const clock=fixture(time=>({frames:1,moving:time<420}));
  await waitForRenderIdle({...clock,requireFrame:false});
  assert.ok(clock.now()>=620);
  const continuous=fixture(time=>({frames:Math.floor(time/80)}));
  await assert.rejects(waitForRenderIdle({...continuous,timeoutMs:900}),/did not settle/);
});

test('a hidden audit fails with an actionable instruction',async()=>{
  const clock=fixture(()=>({frames:1,visible:false}));
  await assert.rejects(waitForRenderIdle(clock),/Keep this test tab visible/);
});

test('fresh-frame checks wait for a render while an already-idle check can finish',async()=>{
  const clock=fixture(()=>({frames:1}));
  await assert.rejects(waitForRenderIdle({...clock,timeoutMs:500}),/did not settle/);
  await waitForRenderIdle({...clock,requireFrame:false});
});

/** Wait for sustained render inactivity, rather than one gap between frames. */
export async function waitForRenderIdle({sample,delay,now,requireFrame=true,quietMs=200,timeoutMs=10000}) {
  const started=now(),initial=sample().frames;
  let previous=initial,quietSince=null;
  while(now()-started<timeoutMs){
    const state=sample(),time=now();
    if(!state.visible)throw new Error('Keep this test tab visible throughout the run, then refresh to retry');
    if(state.moving||state.frames!==previous||requireFrame&&state.frames<=initial)quietSince=null;
    else if(quietSince===null)quietSince=time;
    else if(time-quietSince>=quietMs)return;
    previous=state.frames;
    await delay(35);
  }
  throw new Error(`Scene did not settle within ${timeoutMs/1000} seconds`);
}

export function fieldsFor(e) {
  if (e.kind === 'strength') return ['reps','kg'];
  if (e.kind === 'functional') return ['Thruster','Kettlebell swing'].includes(e.name) || e.allowLoad ? ['reps','kg'] : ['reps'];
  if (e.kind === 'rest') return ['seconds'];
  return ['seconds','meters'];
}
export function complete(e, log) {
  if (log?.skipped) return !!e.optional;
  if (!log?.done) return false;
  const positive = n => Number.isFinite(Number(n)) && Number(n)>0;
  if (e.kind === 'strength') return Array.from({length:e.strengthSets},(_,i)=>positive(log.sets?.[i]?.reps)).every(Boolean);
  if (e.kind === 'functional') return positive(log.reps);
  if (e.kind === 'run' || e.distanceMeters) return positive(log.meters) && positive(log.seconds);
  return positive(log.seconds);
}
export function metrics(session) {
  let meters=0, runSeconds=0, reps=0, volume=0;
  session.snapshot.exercises.forEach((e,i)=>{
    const log=session.results[i];
    if (!log || log.skipped || !log.done) return;
    if (e.kind==='run' || (e.kind==='warmup' && e.distanceMeters)) {
      meters+=Number(log.meters)||0; runSeconds+=Number(log.seconds)||0;
    } else if(e.kind==='functional') reps+=Number(log.reps)||0;
    else if(e.kind==='strength') for(const s of Object.values(log.sets||{})) volume+=(Number(s.kg)||0)*(Number(s.reps)||0)*(e.perSide?2:1);
  });
  return {meters,reps,volume,pace:meters && runSeconds ? runSeconds*1000/meters : null};
}
export function clock(n) {
  const s=Math.max(0,Math.floor(n||0));
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,'0')).join(':');
}

export function fieldsFor(e) {
  if (e.kind === 'strength') return ['reps','kg'];
  if (e.kind === 'functional') return ['Thruster','Kettlebell swing'].includes(e.name) || e.allowLoad ? ['reps','kg'] : ['reps'];
  if (e.kind === 'rest') return ['seconds'];
  if (e.kind === 'run' || e.distanceMeters) return ['meters','seconds'];
  return ['seconds','meters'];
}
export function complete(e, log) {
  if (log?.skipped) return !!e.optional;
  if (!log?.done) return false;
  const positive = n => Number.isFinite(Number(n)) && Number(n)>0;
  if (e.kind === 'strength') return strengthSeriesComplete(e,log);
  if (e.kind === 'functional') return positive(log.reps);
  if (e.kind === 'run' || e.distanceMeters) return positive(log.meters) && positive(log.seconds);
  return positive(log.seconds);
}
export function strengthSeriesComplete(exercise, log) {
  return exercise.strengthSets > 0 && Array.from({length:exercise.strengthSets},(_,index)=>{
    const set=log.sets?.[index];
    return set && (set.done ?? log.done) && Number.isInteger(Number(set.reps)) && Number(set.reps)>0;
  }).every(Boolean);
}

export function lastStrengthValues(sessions) {
  const values=new Map();
  const finished=sessions.filter(session=>session.finished_at)
    .sort((a,b)=>Date.parse(b.finished_at)-Date.parse(a.finished_at));
  for (const session of finished) {
    session.snapshot.exercises.forEach((exercise,index)=>{
      if (exercise.kind!=='strength') return;
      const key=strengthHistoryKey(exercise);
      const log=session.results[index];
      if (values.has(key) || !log?.done || log.skipped) return;
      const sets=Object.fromEntries(Object.entries(log.sets||{}).filter(([,set])=>set.done!==false && Number(set.reps)>0));
      if (Object.keys(sets).length) values.set(key,sets);
    });
  }
  return values;
}

export function strengthHistoryKey(exercise) {
  return exerciseKey(exercise)+(exercise.perSide?':por-lado':'');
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

export const exerciseKey=e=>e.kind+':'+e.name.trim().normalize('NFC').toLocaleLowerCase('pt-BR');

export function originalSession(row) {
  const {plan,sets,start,end}=row.payload;
  const results={};
  const exercises=plan.map((name,i)=>{
    const recorded=Array.isArray(sets[i])?sets[i]:[];
    results[i]={done:recorded.some(s=>s?.done),sets:Object.fromEntries(recorded.filter(s=>s?.done).map((s,j)=>[j,{kg:s.kg,reps:s.rep}]))};
    return {name,kind:'strength',strengthSets:recorded.length};
  });
  return {id:'original-'+row.workout_date+'-'+row.day,plan_id:'original',snapshot:{name:'Treino '+row.day,planName:'Treino atual',exercises},results,started_at:new Date(start).toISOString(),finished_at:end?new Date(end).toISOString():null};
}

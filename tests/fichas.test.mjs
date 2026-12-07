import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {complete,metrics,clock,exerciseKey,originalSession,lastStrengthValues,strengthHistoryKey} from '../lib/execucao.mjs';

const [strength,hyrox]=JSON.parse(await readFile(new URL('../data/workout-plans.json',import.meta.url),'utf8'));
test('prescrição da planilha mantém seis dias e 94 séries',()=>{
  assert.deepEqual(strength.templates.map(t=>t.exercises.reduce((n,e)=>n+e.strengthSets,0)),[25,7,21,7,24,10]);
  assert.equal(strength.templates.flatMap(t=>t.exercises).filter(e=>e.kind==='cardio'&&e.optional).length,3);
});
test('HYROX em oito etapas e métricas separadas',()=>{
  const snapshot=hyrox.templates[0],results={};
  assert.deepEqual(snapshot.exercises.map(e=>e.order),[1,2,3,4,5,6,7,8]);
  snapshot.exercises.forEach((e,i)=>{results[i]={done:true,meters:e.distanceMeters,seconds:e.durationSeconds||300,reps:e.repetitions};assert(complete(e,results[i]));});
  assert.equal(snapshot.exercises[4].durationSeconds,90);
  assert.deepEqual(metrics({snapshot,results}),{meters:3400,reps:80,volume:0,pace:900000/3400});
  assert.equal(clock(90),'00:01:30');
});

test('sessão anterior preserva as séries concluídas e compartilha identidade compatível',()=>{
  const session=originalSession({day:1,workout_date:'2026-12-06',payload:{
    start:1796584388437,end:1796584988437,plan:['Abdominal remador'],
    sets:[[{done:true,kg:5,rep:10},{done:false,kg:30,rep:20}]],
  }});
  assert.equal(session.plan_id,'original');
  assert.equal(metrics(session).volume,50);
  assert.equal(exerciseKey(session.snapshot.exercises[0]),exerciseKey({name:' abdominal remador ',kind:'strength'}));
  assert.notEqual(exerciseKey(session.snapshot.exercises[0]),exerciseKey({name:'Abdominal remador',kind:'functional'}));
});

test('conclusão individual respeita registros novos e antigos',()=>{
  const exercise={name:'Agachamento',kind:'strength',strengthSets:2};
  const first={reps:10,kg:30};
  assert(complete(exercise,{done:true,sets:{0:first,1:first}}));
  assert(!complete(exercise,{done:true,sets:{0:{...first,done:true},1:{...first,done:false}}}));
  assert(complete(exercise,{done:true,sets:{0:{...first,done:true},1:{...first,done:true}}}));
  assert(!complete(exercise,{done:true,sets:{0:first,1:{reps:2.5,done:true}}}));
});

test('a coluna Anterior procura a sessão compatível mais recente entre fichas',()=>{
  const exercise={name:'Agachamento',kind:'strength',strengthSets:1};
  const session=(timestamp,reps,variant=exercise)=>({
    finished_at:timestamp,snapshot:{exercises:[variant]},results:{0:{done:true,sets:{0:{kg:30,reps,done:true}}}}
  });
  const previous=lastStrengthValues([
    session('2026-11-01T12:00:00Z',8),
    session('2026-11-02T12:00:00Z',10),
    session('2026-11-03T12:00:00Z',5,{...exercise,perSide:true}),
    session('2026-11-04T12:00:00Z',20,{...exercise,kind:'functional'})
  ]);
  assert.equal(previous.get(strengthHistoryKey(exercise))[0].reps,10);
  assert.equal(previous.get(strengthHistoryKey({...exercise,perSide:true}))[0].reps,5);
});

test('histórico real do treinador usa tupla com exercícios no quinto campo',()=>{
  const session=originalSession({day:1,workout_date:'2026-12-06',payload:{start:1796584388437,end:1796584988437,plan:['Seg','Costas',45,'Força',[['Remada',3,'10–12',90],['Rosca',2,'12 por lado',60]]],sets:[[{done:false,kg:'10',rep:'8'},{done:true,kg:'20',rep:'10'}],[{done:true,kg:'5',rep:'12'}]]}});
  assert.equal(session.snapshot.name,'Costas');
  assert.deepEqual(session.snapshot.exercises.map(e=>e.name),['Remada','Rosca']);
  assert.equal(session.results[0].sets[1].reps,'10');
  assert.equal(session.snapshot.exercises[1].perSide,true);
  assert.equal(metrics(session).volume,320);
});

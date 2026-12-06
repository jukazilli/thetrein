import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {complete,metrics,clock,exerciseKey,originalSession} from '../lib/execucao.mjs';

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

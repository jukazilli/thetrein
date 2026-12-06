import {neon} from '@neondatabase/serverless';
import {z} from 'zod';
import {auth} from '../../../lib/auth';
import {complete,originalSession} from '../../../lib/execucao.mjs';

export const dynamic='force-dynamic';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const name=z.string().trim().min(1).max(160);
const uuid=z.string().uuid();
const number=z.number().finite().min(0).max(1000000);
const plannedSet=z.object({kg:number.nullish(),reps:z.string().trim().max(32).optional()});
const exercise=z.object({name,kind:z.enum(['strength','run','warmup','cardio','functional','rest']),strengthSets:z.number().int().min(0).max(50).optional(),plannedSets:z.array(plannedSet).max(50).optional(),target:z.string().max(120).optional(),distanceMeters:number.nullish(),durationSeconds:number.nullish(),repetitions:number.nullish(),restSeconds:number.nullish(),perSide:z.boolean().optional(),optional:z.boolean().optional(),instruction:z.string().max(500).optional(),group:name.optional(),allowLoad:z.boolean().optional(),order:number.optional()}).refine(e=>e.kind!=='strength'||(e.strengthSets>0&&(!e.plannedSets||e.plannedSets.length===e.strengthSets)));
const templates=z.array(z.object({name,weekdays:z.array(z.number().int().min(1).max(7)).max(7),timeOfDay:name.optional(),scheduleMinutes:number.optional(),exercises:z.array(exercise).max(100)})).max(50);
const val=z.union([number,z.string().regex(/^\d{0,7}(\.\d{0,3})?$/)]);
const index=z.string().regex(/^\d{1,3}$/);
const logs=z.record(index,z.object({kg:val.optional(),reps:val.optional(),meters:val.optional(),seconds:val.optional(),sets:z.record(index,z.object({kg:val.optional(),reps:val.optional(),done:z.boolean().optional()})).optional(),done:z.boolean().optional(),skipped:z.boolean().optional(),restUntil:z.number().finite().optional()}));
async function handle(req,write) {
  try {
    const {data}=await auth.getSession();
    if(!data?.user?.id) return json({error:'Entre na sua conta.'},401);
    const owner=data.user.id;
    const databaseUrl=process.env.FICHAS_DATABASE_URL || (process.env.VERCEL_ENV!=='preview' && process.env.DATABASE_URL);
    if(!databaseUrl) return json({error:'Banco das fichas indisponível.'},503);
    const sql=neon(databaseUrl);
    if(!write) {
      await sql`INSERT INTO treino_fichas(owner_id,seed_key,name,templates) SELECT ${owner},key,prescription->>'name',prescription->'templates' FROM treino_catalogo ON CONFLICT(owner_id,seed_key) DO NOTHING`;
      const [plans,sessions,original]=await Promise.all([sql`SELECT id,name,templates,archived,revision,seed_key FROM treino_fichas WHERE owner_id=${owner} ORDER BY seed_key ASC NULLS LAST,name`,sql`SELECT id,plan_id,snapshot,results,started_at,finished_at,revision FROM treino_execucoes WHERE owner_id=${owner} ORDER BY started_at DESC`,sql`SELECT workout_date,day,payload FROM workout_sessions WHERE user_id=${owner} ORDER BY workout_date DESC,day`]);
      const legacy=original.filter(row=>Array.isArray(row.payload?.plan)&&Array.isArray(row.payload?.sets)&&Number.isFinite(row.payload?.start)).map(originalSession);
      return json({plans,sessions,legacy});
    }
    if(req.headers.get('origin') && new URL(req.headers.get('origin')).host!==new URL(req.url).host) return json({error:'Origem inválida'},403);
    const raw=await req.text();
    if(raw.length>300000) return json({error:'Registro muito grande'},413);
    const b=JSON.parse(raw);
    let rows;
    if(b.action==='create') rows=await sql`INSERT INTO treino_fichas(owner_id,name,templates) VALUES(${owner},${name.parse(b.name)},${JSON.stringify(templates.parse(b.templates||[]))}::jsonb) RETURNING id,revision`;
    else if(b.action==='edit') rows=await sql`UPDATE treino_fichas SET name=${name.parse(b.name)},templates=${JSON.stringify(templates.parse(b.templates))}::jsonb,archived=${z.boolean().parse(b.archived)},revision=revision+1 WHERE owner_id=${owner} AND id=${uuid.parse(b.id)} AND revision=${number.parse(b.revision)} RETURNING id,revision`;
    else if(b.action==='start') {
      const i=z.number().int().min(0).parse(b.index);
      rows=await sql`INSERT INTO treino_execucoes(id,owner_id,plan_id,snapshot) SELECT ${uuid.parse(b.sessionId)},owner_id,id,(templates->${i}::int)||jsonb_build_object('planName',name) FROM treino_fichas WHERE owner_id=${owner} AND id=${uuid.parse(b.id)} AND NOT archived AND jsonb_array_length(templates->${i}::int->'exercises')>0 ON CONFLICT DO NOTHING RETURNING id,revision`;
    } else if(['save','finish'].includes(b.action)) {
      const id=uuid.parse(b.id), results=logs.parse(b.results);
      const [session]=await sql`SELECT snapshot FROM treino_execucoes WHERE owner_id=${owner} AND id=${id} AND finished_at IS NULL`;
      if(!session) return json({error:'Sessão indisponível.'},409);
      if(b.action==='finish' && !session.snapshot.exercises.every((e,i)=>complete(e,results[i]))) return json({error:'Confira as etapas pendentes.'},400);
      rows=await sql`UPDATE treino_execucoes SET results=${JSON.stringify(results)}::jsonb,finished_at=CASE WHEN ${b.action==='finish'} THEN now() ELSE NULL END,revision=revision+1 WHERE owner_id=${owner} AND id=${id} AND revision=${number.parse(b.revision)} AND finished_at IS NULL RETURNING id,revision`;
    } else return json({error:'Ação inválida.'},400);
    return rows.length?json(rows[0]):json({error:'O registro mudou. Recarregue para continuar.'},409);
  } catch(e) { return e instanceof z.ZodError || e instanceof SyntaxError ? json({error:'Confira os dados informados.'},400) : json({error:'Não foi possível acessar as fichas.'},503); }
}
export const GET=req=>handle(req,false);
export const POST=req=>handle(req,true);

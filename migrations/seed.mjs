import {readFile} from 'node:fs/promises';
import {neon} from '@neondatabase/serverless';

const url=process.env.FICHAS_DATABASE_URL;
if(!url) throw Error('Defina FICHAS_DATABASE_URL para o banco de destino.');
const sql=neon(url);
const plans=JSON.parse(await readFile(new URL('../data/workout-plans.json',import.meta.url),'utf8'));
await sql.transaction(plans.map(plan=>sql`INSERT INTO treino_catalogo(key,prescription) VALUES(${plan.key},${JSON.stringify(plan)}::jsonb) ON CONFLICT(key) DO NOTHING`));

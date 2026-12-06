import {NextResponse} from 'next/server';

export function proxy(request) {
  if(process.env.VERCEL_ENV==='preview' && (request.nextUrl.pathname==='/mcp' || request.method!=='GET')) {
    return NextResponse.json({error:'Operação disponível no ambiente original.'},{status:403});
  }
  return NextResponse.next();
}
export const config={matcher:['/api/workouts','/mcp']};

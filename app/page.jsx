import {auth} from '../lib/auth';
import Trainer from './trainer';
import Fichas from './fichas';

export const dynamic = 'force-dynamic';
export default async function Page() {
  const {data} = await auth.getSession();
  return data?.user ? <Fichas key={data.user.id} userId={data.user.id}/> : <Trainer user={null}/>;
}

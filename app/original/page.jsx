import {auth} from '../../lib/auth';
import Trainer from '../trainer';
import Icon from '../fichas-icons';
import '../fichas.css';

export const dynamic='force-dynamic';
export default async function Page() {
  const {data}=await auth.getSession();
  const user=data?.user?{name:data.user.name,id:data.user.id}:null;
  return <>{user&&<div className="ft-legacy-header"><a href="/"><Icon name="back"/> Minhas fichas</a></div>}<Trainer user={user}/></>;
}

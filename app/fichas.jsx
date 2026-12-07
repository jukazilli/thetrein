'use client';
import {useEffect,useState,useRef,useMemo} from 'react';
import {clock,complete,fieldsFor,metrics,exerciseKey,strengthHistoryKey,lastStrengthValues,strengthSeriesComplete} from '../lib/execucao.mjs';
import './fichas.css';
import Icon from './fichas-icons';
import {SeriesGrid} from './fichas-series';

const days=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
const kinds={strength:'Musculação',functional:'Funcional',run:'Corrida',cardio:'Cardio',warmup:'Aquecimento',rest:'Descanso'};
const labels={reps:'Repetições',kg:'Carga (kg)',meters:'Distância (m)',seconds:'Tempo (s)'};
const api='/api/fichas';
const tabs={'Início':'home','Histórico':'history','Evolução':'trend','Perfil':'user'};
const initialRoute={screen:'Início',selected:null,index:null,sessionId:null};
const routes={'Início':'','Ficha':'ficha','Execução':'execucao','Resumo':'resumo','Histórico':'historico','Evolução':'evolucao','Perfil':'perfil'};
function routeHash(route) {
  return [routes[route.screen],route.selected,route.index,route.sessionId].filter(value=>value!==null&&value!==undefined&&value!=='').join('/');
}
function readRoute() {
  const [page,id,workout]=window.location.hash.slice(1).split('/');
  const screen=Object.keys(routes).find(key=>routes[key]===page)||'Início';
  return {...initialRoute,screen,selected:screen==='Ficha'?id:null,index:/^\d+$/.test(workout)?Number(workout):null,sessionId:screen==='Resumo'?id:null};
}
function CardTitle({icon,name,description}) {
  return <div className="ft-card-heading"><div className={'ft-icon ft-icon-'+icon}><Icon name={icon}/></div><div><strong>{name}</strong>{description&&<small>{description}</small>}</div><Icon name="next"/></div>;
}
const localDate=value=>new Date(value).toLocaleDateString('sv-SE');
const plannedSummary=e=>e.plannedSets?.map(set=>[set.kg!=null?set.kg+' kg':null,set.reps?set.reps+' reps':null].filter(Boolean).join(' × ')).filter(Boolean).join(' / ');
const title=e=>[e.strengthSets?e.strengthSets+' séries':null,e.target||plannedSummary(e),e.repetitions?e.repetitions+' reps':null,e.distanceMeters?e.distanceMeters.toLocaleString('pt-BR')+' m':null,e.durationSeconds?clock(e.durationSeconds):null,e.perSide&&!(typeof e.target==='string'&&e.target.includes('/lado'))?'por lado':null,e.optional?'opcional':null].filter(Boolean).join(' · ');

async function request(body) {
  const response=await fetch(api,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
  const result=await response.json().catch(()=>null);
  if(!response.ok) throw Error(result?.error||'Não foi possível carregar. Tente novamente.');
  if(!result || typeof result!=='object') throw Error('Resposta inválida. Tente novamente.');
  return result;
}

export default function Fichas({userId}) {
  const [data,setData]=useState(null),[route,setRoute]=useState(initialRoute);
  const [editor,edit]=useState(null),[error,fail]=useState(''),[busy,working]=useState(false),[summary,summarize]=useState(null);
  const [draft,setDraft]=useState(null);
  const pending=useRef(null), saving=useRef(null);
  const {screen,selected,index,sessionId}=route;
  const executionReturn=useRef(initialRoute);
  const plan=data?.plans.find(p=>p.id===selected), template=plan?.templates[index];
  const active=data?.sessions.find(s=>!s.finished_at);
  const storage='nosso-treino:fichas:'+userId;
  const today=new Date().getDay()||7;

  async function load() {
    const state=await request();
    if(!Array.isArray(state.plans)||!Array.isArray(state.sessions)||!Array.isArray(state.legacy)) throw Error('Não foi possível carregar as fichas e o histórico. Tente novamente.');
    const validExercise=e=>e && typeof e.name==='string' && typeof e.kind==='string' && (!e.plannedSets || Array.isArray(e.plannedSets));
    const validTemplate=t=>t && typeof t.name==='string' && Array.isArray(t.weekdays) && Array.isArray(t.exercises) && t.exercises.every(validExercise);
    if(!state.plans.every(p=>p && Array.isArray(p.templates) && p.templates.every(validTemplate)) || ![...state.sessions,...state.legacy].every(s=>s && s.snapshot && typeof s.snapshot.name==='string' && Array.isArray(s.snapshot.exercises) && s.snapshot.exercises.every(validExercise) && s.results && typeof s.results==='object')) throw Error('Há registros que precisam ser revisados. Seus dados não foram alterados.');
    const session=state.sessions.find(s=>!s.finished_at);
    let cached=null;
    try {cached=JSON.parse(localStorage.getItem(storage));} catch {}
    pending.current=cached?.id===session?.id && cached?.revision===session?.revision ? cached : null;
    setDraft(pending.current?.results ?? session?.results ?? null);
    setData(state);
  }
  useEffect(()=>{load().catch(e=>fail(e.message));},[userId]);
  useEffect(()=>{
    const sync=()=>{setRoute(readRoute());edit(null);};
    sync();
    window.addEventListener('popstate',sync);
    window.addEventListener('hashchange',sync);
    return ()=>{window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync);};
  },[]);
  useEffect(()=>{window.scrollTo(0,0);},[screen,selected,index,!!editor]);

  async function action(fn) {
    working(true);fail('');
    try {await fn();} catch(e) {fail(e.message);} finally {working(false);}
  }
  function record(results) {
    setDraft(results);
    pending.current={id:active.id,revision:active.revision,results};
    try {localStorage.setItem(storage,JSON.stringify(pending.current));} catch {}
  }
  useEffect(()=>{
    if(!active || !draft || !pending.current || busy) return;
    const entry=pending.current;
    const timer=setTimeout(()=>{
      if(saving.current) return;
      saving.current=request({action:'save',...entry}).then(saved=>{
        const current=pending.current;
        if(current===entry) {pending.current=null;try {localStorage.removeItem(storage);} catch {}}
        else if(current?.id===entry.id) {
          pending.current={...current,revision:saved.revision};
          try {localStorage.setItem(storage,JSON.stringify(pending.current));} catch {}
        }
        setData(d=>({...d,sessions:d.sessions.map(s=>s.id===entry.id?{...s,revision:saved.revision,results:entry.results}:s)}));
        return saved;
      }).catch(e=>{fail(e.message);return null;}).finally(()=>{saving.current=null;});
    },900);
    return ()=>clearTimeout(timer);
  },[active?.revision,draft,busy]);

  function navigate(next,{replace=false}={}) {
    const hash=routeHash(next);
    const href=hash?'#'+hash:window.location.pathname+window.location.search;
    if(window.location.hash!==(hash?'#'+hash:'')) window.history[replace?'replaceState':'pushState']({fichasParent:replace?window.history.state?.fichasParent:routeHash(route)},'',href);
    setRoute({...initialRoute,...next});
    edit(null);
  }
  function go(screen) {
    if(screen==='Execução') executionReturn.current=route;
    navigate({screen});
  }
  function home() {go('Início');}
  function open(p) {navigate({screen:'Ficha',selected:p.id,index:p.templates.length===1?0:null});}
  function pick(index) {navigate({screen:'Ficha',selected,index});}
  function back() {
    if(editor) return edit(null);
    let target=initialRoute;
    if(screen==='Ficha'&&index!==null&&plan?.templates.length>1) target={screen:'Ficha',selected};
    if(screen==='Execução') target=executionReturn.current;
    if(screen==='Resumo') target={screen:'Histórico'};
    if(window.history.state?.fichasParent===routeHash(target)) window.history.back();
    else navigate(target,{replace:true});
  }
  function finish() {
    action(async()=>{
      const result=draft;
      const saved=await saving.current;
      await request({action:'finish',id:active.id,revision:saved?.revision??pending.current?.revision??active.revision,results:result});
      try {localStorage.removeItem(storage);} catch {} pending.current=null;
      summarize({...active,results:result,finished_at:new Date().toISOString()});
      navigate({screen:'Resumo',sessionId:active.id},{replace:true});await load();
    });
  }
  function savePlan(e) {
    e.preventDefault();
    action(async()=>{
      await request({...editor,action:editor.id?'edit':'create'});
      await load();edit(null);home();
    });
  }
  const completed=summary?.id===sessionId?summary:data?.sessions.find(s=>s.id===sessionId&&s.finished_at);
  const internal=screen!=='Início'||!!editor;
  let content;
  if(editor) content=<Editor value={editor} change={edit} save={savePlan} cancel={()=>edit(null)} busy={busy} plans={data.plans}/>;
  else if(screen==='Execução'&&active&&draft) content=<Execution key={active.id} session={active} results={draft} history={data} update={record} finish={finish} busy={busy}/>;
  else if(screen==='Resumo'&&completed) content=<><h1>Treino concluído</h1><Result session={completed}/><button onClick={()=>go('Histórico')}>Ver histórico</button></>;
  else if(screen==='Ficha'&&plan) content=<><h1>{template?.name||plan.name}</h1>
    {template?<><p>{template.weekdays.map(d=>days[d-1]).join(' · ')} {template.timeOfDay==='morning'?'· Manhã':''}</p><ol className="ft-list">{template.exercises.map((e,i)=><li key={i}><strong>{e.name}</strong><small>{title(e)}</small>{e.instruction&&<small>{e.instruction}</small>}</li>)}</ol><button className="ft-primary" disabled={busy||!template.exercises.length||!!active} onClick={()=>action(async()=>{await request({action:'start',id:plan.id,index,sessionId:crypto.randomUUID()});await load();go('Execução');})}>Iniciar treino</button>{active&&<button onClick={()=>go('Execução')}>Continuar sessão em andamento</button>}</>:plan.templates.map((t,i)=><button className="ft-card" key={i} onClick={()=>pick(i)}><CardTitle icon="weights" name={t.name} description={(t.weekdays.includes(today)?'Hoje · ':'')+t.exercises.length+' exercícios'}/></button>)}
    {!plan.templates.length&&<button onClick={()=>edit(plan)}>Adicionar treino</button>}</>;
  else if(['Histórico','Evolução'].includes(screen)&&data) content=<History data={data} evolution={screen==='Evolução'}/>;
  else if(screen==='Perfil') content=<><h1>Perfil</h1><a href="/original">Abrir perfil e preferências do treino original</a></>;
  else if(internal) content=<><h1>{screen==='Execução'?'Sessão em andamento':screen}</h1>
    {data?<p>{screen==='Execução'?'Nenhuma sessão em andamento.':'Conteúdo indisponível.'}</p>:<p role="status">{error?'Falha ao carregar.':'Carregando…'}</p>}
    {error&&<button onClick={()=>action(load)}>Tentar novamente</button>}</>;
  else content=<><h1>Minhas fichas</h1>{data?.legacy.some(s=>!s.finished_at)&&<a className="ft-card" href="/original"><CardTitle icon="play" name="Continuar treino original"/></a>}{active&&<button className="ft-primary" onClick={()=>go('Execução')}>Continuar {active.snapshot.name}</button>}
    <a className="ft-card" href="/original"><CardTitle icon="weights" name="Treino atual" description="Musculação · Ficha original"/></a>
    {data?.plans.filter(p=>!p.archived).map(p=>{
      const w=[...new Set(p.templates.flatMap(t=>t.weekdays))].sort();
      const es=p.templates.flatMap(t=>t.exercises), strength=es.reduce((n,e)=>n+(e.strengthSets||0),0);
      return <article className="ft-card" key={p.id}><button className="ft-open" onClick={()=>open(p)}><CardTitle icon={p.seed_key==='hyrox'?'timer':'weights'} name={p.name} description={`${p.seed_key==='hyrox'?'Híbrido':strength?'Musculação':'Ficha de treino'} · ${p.templates.length} ${p.templates.length===1?'treino':'treinos'}${w.includes(today)?' · Hoje':''}`}/></button>
        <small>{w.map(n=>days[n-1]).join(' · ')} {strength?' · '+strength+' séries de força':p.seed_key==='hyrox'?' · '+es.length+' etapas':''}</small>
        <details className="ft-manage"><summary><Icon name="more"/> Gerenciar</summary><div className="ft-actions"><button onClick={()=>edit(p)}>Editar</button><button disabled={busy} onClick={()=>action(async()=>{await request({action:'create',name:p.name+' (cópia)',templates:p.templates});await load();})}>Duplicar</button><button disabled={busy} onClick={()=>action(async()=>{await request({...p,action:'edit',archived:true});await load();})}>Arquivar</button></div></details></article>;
    })}
    {!data&&!error&&<p role="status">Carregando fichas…</p>}
    {!data&&error&&<button onClick={()=>action(load)}>Tentar novamente</button>}
    <button className="ft-new" onClick={()=>edit({name:'',templates:[],archived:false})} disabled={!data}><Icon name="plus"/> Nova ficha de treino</button>
    {data?.plans.some(p=>p.archived)&&<details><summary>Fichas arquivadas</summary>{data.plans.filter(p=>p.archived).map(p=><div className="ft-actions" key={p.id}><span>{p.name}</span><button disabled={busy} onClick={()=>action(async()=>{await request({...p,action:'edit',archived:false});await load();})}>Restaurar</button></div>)}</details>}</>;
  return <main className="ft"><header className="ft-header">{internal?<button className="ft-back" type="button" onClick={back}><Icon name="back"/> Voltar</button>:<strong>Nosso Treino</strong>}</header>{error&&<p role="alert" className="ft-error">{error}</p>}{content}
    <nav aria-label="Navegação">{Object.entries(tabs).map(([s,icon])=><button key={s} aria-current={(screen===s||s==='Início'&&!tabs[screen])?'page':undefined} onClick={()=>go(s)}><Icon name={icon}/>{s}</button>)}</nav>
  </main>;
}

function Editor({value,change,save,cancel,busy,plans}) {
  const catalog=[...new Map(plans.flatMap(plan=>plan.templates.flatMap(template=>template.exercises.map(e=>[exerciseKey(e),e])))).values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const setTemplates=templates=>change({...value,templates});
  const setTemplate=(i,t)=>setTemplates(value.templates.map((v,j)=>i===j?t:v));
  return <form onSubmit={save}><h1>{value.id?'Editar ficha':'Nova ficha de treino'}</h1><label>Nome da ficha<input required maxLength={160} value={value.name} onChange={e=>change({...value,name:e.target.value})}/></label>
    {value.templates.map((t,i)=>{
      const exercises=xs=>setTemplate(i,{...t,exercises:xs.map((ex,j)=>({...ex,order:j+1}))});
      return <section className="ft-workout-form" key={i}><h2>{t.name||'Treino '+(i+1)}</h2>
        <label>Nome do treino<input required value={t.name} onChange={e=>setTemplate(i,{...t,name:e.target.value})}/></label>
        <details className="ft-manage"><summary>Agenda do treino</summary><div className="ft-actions">{days.map((day,d)=><button type="button" aria-pressed={t.weekdays.includes(d+1)} key={day} onClick={()=>setTemplate(i,{...t,weekdays:t.weekdays.includes(d+1)?t.weekdays.filter(n=>n!==d+1):[...t.weekdays,d+1]})}>{day}</button>)}</div></details>
        {t.exercises.map((e,j)=>{
          const update=patch=>exercises(t.exercises.map((v,k)=>k===j?{...v,...patch}:v));
          const move=direction=>{const list=[...t.exercises];[list[j],list[j+direction]]=[list[j+direction],list[j]];exercises(list);};
          return <section className="ft-program-exercise" key={j} aria-label={e.name||'Exercício '+(j+1)}>
            <div className="ft-form-pair">
              <label>Exercício<input required maxLength={160} value={e.name} onChange={event=>update({name:event.target.value})}/></label>
              <label>Modalidade<select value={e.kind} onChange={event=>update({kind:event.target.value,strengthSets:event.target.value==='strength'?Math.max(1,e.strengthSets||1):0,plannedSets:undefined})}>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
            </div>
            {e.kind==='strength'?<>
              <div className="ft-form-pair">
                <label>Descanso (s)<input type="number" min="0" value={e.restSeconds??''} onChange={event=>update({restSeconds:event.target.value===''?null:Number(event.target.value)})}/></label>
                <label className="ft-inline"><input type="checkbox" checked={!!e.perSide} onChange={event=>update({perSide:event.target.checked})}/> Reps por lado</label>
              </div>
              <SeriesGrid exercise={e} onPlan={plannedSets=>update({plannedSets,strengthSets:plannedSets.length,target:undefined})}/>
            </>:<>
              <label>Meta<input value={e.target||''} onChange={event=>update({target:event.target.value})}/></label>
              <div className="ft-form-pair">{Object.entries({distanceMeters:'Distância (m)',durationSeconds:'Duração (s)',repetitions:'Repetições'}).filter(([k])=>({run:['distanceMeters'],warmup:['distanceMeters','durationSeconds'],cardio:['distanceMeters','durationSeconds'],functional:['repetitions'],rest:['durationSeconds']}[e.kind]||[]).includes(k)).map(([k,label])=><label key={k}>{label}<input type="number" min="0" value={e[k]??''} onChange={event=>update({[k]:event.target.value===''?null:Number(event.target.value)})}/></label>)}</div>
            </>}
            <details className="ft-manage"><summary><Icon name="more"/> Opções do exercício</summary>
              <label><input type="checkbox" checked={!!e.optional} onChange={event=>update({optional:event.target.checked})}/> Opcional</label>
              <div className="ft-actions"><button type="button" disabled={!j} onClick={()=>move(-1)}>Subir</button><button type="button" disabled={j===t.exercises.length-1} onClick={()=>move(1)}>Descer</button><button type="button" onClick={()=>exercises(t.exercises.filter((_,k)=>k!==j))}>Remover</button></div>
            </details>
          </section>;
        })}
        <label>Adicionar exercício<select value="" onChange={event=>{
          const key=event.target.value;
          if(!key) return;
          const exercise=key==='custom'?{name:'',kind:'strength',strengthSets:1}:catalog.find(e=>exerciseKey(e)===key);
          if(exercise) exercises([...t.exercises,exercise]);
        }}><option value="">Selecionar exercício</option><option value="custom">Criar exercício</option>{catalog.map(e=><option key={exerciseKey(e)} value={exerciseKey(e)}>{e.name} · {kinds[e.kind]}</option>)}</select></label>
        <button type="button" onClick={()=>setTemplates(value.templates.filter((_,j)=>j!==i))}>Remover treino</button>
      </section>;
    })}
    <div className="ft-actions"><button type="button" onClick={()=>setTemplates([...value.templates,{name:'',weekdays:[],exercises:[]}])}>Adicionar treino</button><button type="button" onClick={cancel}>Cancelar</button><button className="ft-primary" disabled={busy}>Salvar ficha</button></div>
  </form>;
}

function Execution({session,results,history,update,finish,busy}) {
  const [now,time]=useState(Date.now),[edited,choose]=useState(null);
  useEffect(()=>{const timer=setInterval(()=>time(Date.now()),500);return ()=>clearInterval(timer);},[]);
  const previous=useMemo(()=>lastStrengthValues([...history.sessions,...history.legacy]),[history.sessions,history.legacy]);
  const exercises=session.snapshot.exercises;
  const next=exercises.findIndex((e,i)=>!complete(e,results[i]));
  const index=edited??next, current=exercises[index];
  const finishReady=next===-1;
  const save=(i,patch)=>update({...results,[i]:{...results[i],...patch}});
  const restUntil=Math.max(0,...exercises.map((e,i)=>e.kind==='strength'?results[i]?.restUntil||0:0));
  const strengthRest=Math.max(0,Math.ceil((restUntil-now)/1000));

  function updateSet(i,row,patch) {
    const exercise=exercises[i], log=results[i]||{};
    const sets=Object.fromEntries(Object.entries(log.sets||{}).map(([key,set])=>[key,{...set,done:set.done??!!(log.done&&!log.skipped)}]));
    const set={...sets[row],...patch};
    if(patch.reps!==undefined && !(Number(set.reps)>0&&Number.isInteger(Number(set.reps)))) set.done=false;
    sets[row]=set;
    const nextLog={...log,sets,skipped:false,done:strengthSeriesComplete(exercise,{sets})};
    const nextResults={...results,[i]:nextLog};
    if(patch.done===true&&exercise.restSeconds>0) {
      exercises.forEach((e,j)=>{
        if(e.kind==='strength'&&j!==i&&nextResults[j]?.restUntil) nextResults[j]={...nextResults[j],restUntil:0};
      });
      nextLog.restUntil=Date.now()+exercise.restSeconds*1000;
      time(Date.now());
    }
    if(nextLog.done&&edited===i) choose(null);
    update(nextResults);
  }

  function block(e,i) {
    const log=results[i]||{};
    const rest=log.restUntil?Math.max(0,Math.ceil((log.restUntil-now)/1000)):null;
    const finishStep=patch=>{save(i,patch);choose(null);};
    return <section className="ft-log-exercise" key={i} aria-label={e.name}>
      {i===index&&<small>Etapa {i+1} de {exercises.length}</small>}<h2>{e.name}</h2>
      {title(e)&&<small>{title(e)}</small>}{e.instruction&&<small>{e.instruction}</small>}
      {e.kind==='strength'?<>
        {e.restSeconds>0&&<small>Descanso · {e.restSeconds} s</small>}
        <SeriesGrid exercise={e} log={log} previous={previous.get(strengthHistoryKey(e))} onSet={(row,patch)=>updateSet(i,row,patch)} onToggle={(row,done)=>updateSet(i,row,{done})}/>
      </>:<>
        <div className="ft-form-pair">{fieldsFor(e).map(k=><label key={k}>{labels[k]}<input type="number" min="0" step={k==='kg'?'0.001':'1'} inputMode={k==='kg'?'decimal':'numeric'} value={log[k]??''} onChange={event=>save(i,{[k]:event.target.value})}/></label>)}</div>
        {e.kind==='rest'&&<button onClick={()=>save(i,{restUntil:Date.now()+(e.durationSeconds||0)*1000})}>Iniciar pausa · {e.durationSeconds||0} s</button>}
        {rest!==null&&<p className="ft-clock">{clock(rest)}</p>}
        {log.meters>0&&log.seconds>0&&<p>{clock(log.seconds*1000/log.meters).slice(3)} min/km</p>}
        <div className="ft-actions">
          <button className="ft-primary" disabled={!complete(e,{...log,done:true,skipped:false})} onClick={()=>finishStep({done:true,skipped:false})}>Concluir etapa</button>
          {e.kind==='rest'&&log.restUntil&&rest===0&&<button onClick={()=>finishStep({seconds:e.durationSeconds,done:true,skipped:false})}>Registrar pausa concluída</button>}
        </div>
      </>}
      {e.optional&&<button onClick={()=>finishStep({skipped:true})}>Pular etapa</button>}
    </section>;
  }

  const strengthWorkout=exercises.some(e=>e.kind==='strength')&&!exercises.some(e=>e.kind==='run'||e.kind==='functional');
  return <>
    <div className="ft-session-bar"><div><h1>{session.snapshot.name}</h1><time className="ft-clock">{clock((now-Date.parse(session.started_at))/1000)}</time></div><button className="ft-primary" disabled={busy||!finishReady} onClick={finish}>Finalizar</button></div>
    {strengthRest>0&&<div className="ft-rest" role="timer"><Icon name="timer"/> Descanso <strong>{clock(strengthRest)}</strong></div>}
    {strengthWorkout?exercises.map((e,i)=>e.kind==='strength'||i===index?block(e,i):<section className="ft-log-exercise" key={i}>
      <h2>{e.name}</h2><small>{title(e)}</small><button onClick={()=>choose(i)}>{complete(e,results[i])?'Corrigir etapa':'Registrar etapa'}</button>
    </section>):<>
      {current&&block(current,index)}
      <ol className="ft-list">{exercises.map((e,i)=><li key={i}>{complete(e,results[i])?<button onClick={()=>choose(i)}>{e.name} · {results[i].skipped?'Pulada':'Concluída'} · Corrigir</button>:<>{e.name}<small>{title(e)}</small></>}</li>)}</ol>
    </>}
  </>;
}
function Result({session}) {
  const m=metrics(session);
  return <details className="ft-card"><summary>{session.snapshot.name} · {new Date(session.started_at).toLocaleDateString('pt-BR')}</summary>
    <small>{session.snapshot.planName} · {clock((Date.parse(session.finished_at)-Date.parse(session.started_at))/1000)}</small>
    {m.meters>0&&<p>{(m.meters/1000).toLocaleString('pt-BR')} km · {m.pace?clock(m.pace).slice(3)+' min/km':''}</p>}{m.reps>0&&<p>{m.reps} repetições funcionais</p>}{m.volume>0&&<p>{m.volume.toLocaleString('pt-BR')} kg de volume</p>}
    <ul>{session.snapshot.exercises.map((e,i)=>{const l=session.results[i]||{};return <li key={i}>{e.name} {l.skipped?'· Pulada':''}{l.seconds?' · '+clock(l.seconds):''}{l.reps?' · '+l.reps+' reps':''}{l.kg?' · '+l.kg+' kg':''}
      {l.sets&&<small>{Object.values(l.sets).filter(s=>s.done!==false).map(s=>s.reps+' reps'+(s.kg?' × '+s.kg+' kg':'')).join(' · ')}</small>}</li>;})}</ul>
  </details>;
}
function History({data,evolution}) {
  const [plan,setPlan]=useState(''),[exercise,setExercise]=useState(''),[from,setFrom]=useState(''),[until,setUntil]=useState('');
  const all=[...data.sessions,...data.legacy].filter(s=>s.finished_at).sort((a,b)=>Date.parse(b.started_at)-Date.parse(a.started_at));
  const exercises=new Map(all.flatMap(s=>s.snapshot.exercises.map(e=>[exerciseKey(e),e.name+' · '+kinds[e.kind]])));
  const shown=all.filter(s=>(!plan||s.plan_id===plan)&&(!exercise||s.snapshot.exercises.some(e=>exerciseKey(e)===exercise))&&(!from||localDate(s.started_at)>=from)&&(!until||localDate(s.started_at)<=until));
  return <><h1>{evolution?'Evolução':'Histórico'}</h1><div className="ft-inputs">
    <label>Ficha<select value={plan} onChange={e=>setPlan(e.target.value)}><option value="">Todas as fichas</option><option value="original">Treino atual</option>{data.plans.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label>Exercício<select value={exercise} onChange={e=>setExercise(e.target.value)}><option value="">Todos</option>{[...exercises].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>
    <label>De<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Até<input type="date" value={until} onChange={e=>setUntil(e.target.value)}/></label>
  </div><p>{shown.length} sessões concluídas</p>{evolution&&exercise.startsWith("strength:")&&shown.length>0&&<p>Maior carga no período · {Math.max(0,...shown.flatMap(s=>s.snapshot.exercises.flatMap((e,i)=>exerciseKey(e)===exercise?Object.values(s.results[i]?.sets||{}).map(set=>Number(set.kg)||0):[])))} kg</p>}{shown.map(s=><Result key={s.id} session={s}/>)}
  <a href="/original">{evolution?'Evolução':'Histórico'} do treino original</a></>;
}

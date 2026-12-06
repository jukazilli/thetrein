
export function plannedRows(exercise) {
  return Array.from({length:exercise.strengthSets||1},(_,index)=>
    exercise.plannedSets?.[index]??{reps:exercise.target?.replace(/\/lado$/,'').trim()||''}
  );
}

export function SeriesGrid({exercise,log,previous,onPlan,onSet,onToggle}) {
  const planning=!!onPlan;
  const rows=plannedRows(exercise);
  const updateRow=(index,patch)=>onPlan(rows.map((row,i)=>i===index?{...row,...patch}:row));
  return <>
    <table className={'ft-series '+(planning?'ft-series-plan':'ft-series-log')} aria-label={'Séries de '+exercise.name}>
      <thead><tr><th scope="col">Série</th>{!planning&&<th scope="col">Anterior</th>}<th scope="col">kg</th><th scope="col">{exercise.perSide?'Reps/lado':'Reps'}</th><th scope="col"><span className="ft-sr">{planning?'Remover':'Concluir'}</span>{planning?'':'✓'}</th></tr></thead>
      <tbody>{rows.map((plan,index)=>{
        const set=log?.sets?.[index];
        const done=set?.done??(log?.done&&!log?.skipped);
        const prior=previous?.[index];
        return <tr key={index} className={done?'ft-series-done':undefined}>
          <th scope="row">{index+1}</th>
          {!planning&&<td className="ft-series-prev">{prior?.kg!==undefined&&prior.kg!==null&&prior.kg!==''?<>{prior.kg} kg<br/>{prior.reps} reps</>:prior?.reps?prior.reps+' reps':'—'}</td>}
          <td><input aria-label={'Carga da série '+(index+1)} type="number" min="0" max="1000000" step="0.001" inputMode="decimal" placeholder={!planning&&plan.kg!=null?String(plan.kg):'—'} value={(planning?plan.kg:set?.kg)??''} onChange={event=>{
            const value=event.target.value;
            if(planning) updateRow(index,{kg:value===''?null:Number(value)});
            else onSet(index,{kg:value});
          }}/></td>
          <td><input aria-label={(exercise.perSide?'Repetições por lado':'Repetições')+' da série '+(index+1)} type={planning?'text':'number'} min={planning?undefined:1} step={planning?undefined:1} maxLength={planning?32:undefined} inputMode={planning?'text':'numeric'} placeholder={planning?'Ex. 10–12':plan.reps||'—'} value={(planning?plan.reps:set?.reps)??''} onChange={event=>planning?updateRow(index,{reps:event.target.value}):onSet(index,{reps:event.target.value})}/></td>
          <td>{planning?<button className="ft-row-action" type="button" aria-label={'Remover série '+(index+1)} disabled={rows.length===1} onClick={()=>onPlan(rows.filter((_,i)=>i!==index))}>×</button>:<button className="ft-row-action" type="button" aria-pressed={!!done} aria-label={(done?'Desmarcar':'Concluir')+' série '+(index+1)} disabled={!done&&!(Number(set?.reps)>0&&Number.isInteger(Number(set?.reps)))} onClick={()=>onToggle(index,!done)}>✓</button>}</td>
        </tr>;
      })}</tbody>
    </table>
    {planning?<button type="button" className="ft-add-series" disabled={rows.length>=50} onClick={()=>onPlan([...rows,{...rows.at(-1)}])}>＋ Adicionar série</button>:exercise.perSide&&<small>Registre as repetições de um lado.</small>}
  </>;
}

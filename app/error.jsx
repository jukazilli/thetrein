'use client';
import {useEffect} from 'react';
export default function Error({error,reset}) {
  useEffect(()=>{console.error('Nosso Treino: falha de interface',error?.message);},[error]);
  return <main className="ft" style={{padding:'24px',maxWidth:480,margin:'auto'}}><h1>Não foi possível abrir esta tela</h1><p>Seus treinos salvos não foram apagados. Tente novamente ou volte para a ficha original.</p><button onClick={()=>reset()}>Tentar novamente</button>{' '}<button onClick={()=>window.location.reload()}>Recarregar app</button><p><a href="/original">Abrir treino original</a></p></main>;
}

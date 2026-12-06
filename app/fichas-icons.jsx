const paths={
  home:'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',
  history:'M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7m2-6v6l4 2',
  trend:'M3 20h18M5 16v-3m5 3V9m5 7V6m5 10V3',
  user:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  weights:'M6 7H3v10h3m0-12h4v14H6zm4 7h4m0-7h4v14h-4zm4 2h3v10h-3',
  timer:'M9 2h6m-3 7v4m0 8a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  back:'m14 5-7 7 7 7M7 12h14',
  next:'m9 5 7 7-7 7',
  plus:'M12 5v14M5 12h14',
  play:'m8 4 13 8-13 8z',
  more:'M5 12h.01M12 12h.01M19 12h.01'
};
export default function Icon({name}) {
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} strokeWidth={name==='more'?3:undefined}/></svg>;
}

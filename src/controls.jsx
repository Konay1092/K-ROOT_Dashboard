import {currentToken,expireSession} from './session';
import React, {useEffect, useRef, useState} from 'react';

const API = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/$/, '');
export const photoSource = url => url?.startsWith('/') ? API + url : url;
export async function api(path, options = {}) {
  const headers = {};
  if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const admin = path.startsWith('/admin/');
  const token = admin ? currentToken() : null;
  if (admin && !token) {
    expireSession();
    throw new Error('Session expired. Please log in again.');
  }
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(API + path, {...options, headers});
  if (res.status === 401 && token && token === localStorage.getItem('nway_token')) expireSession();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed. Please try again.');
  return data;
}

const paths = {
  school:'M2 9l10-6 10 6M4 9v12h16V9M9 21v-7h6v7M12 8v2',
  teacher:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  courses:'M2 8l10-5 10 5-10 5zM6 10v7q6 5 12 0v-7M22 8v8',
  inquiries:'M2 5h20v14H2zM2 5l10 8L22 5',
  'spin-titles':'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M12 2v7m0 6v7M2 12h7m6 0h7',
  vocabulary:'M2 5h12M8 2v3m4 0C11 10 8 14 3 16m2-8c1 3 3 5 6 7m1 6 5-12 5 12m-8-4h6',
  paragraphs:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
  plus:'M12 5v14M5 12h14', down:'m6 9 6 6 6-6', prev:'m15 6-6 6 6 6',next:'m9 6 6 6-6 6',
  edit:'m4 16 13-13 4 4-13 13-5 1zM14 6l4 4', check:'m5 12 4 4 10-10',
  exit:'M10 4H4v16h6m5-13 5 5-5 5m5-5H9',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  file:'M5 3h10l4 4v14H5zM9 11h6m-6 4h5'
};
export function Icon({name}) {
  return <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

export function usePage(resource, search, page, limit, spinTitleId='', refresh=0) {
  const [state,set] = useState({});
  // The current API interprets search as a regular expression. Match literal user input.
  const literal = Array.from(search.trim(), c => '^$.*+?()[]{}|\\'.includes(c) ? '\\'+c : c).join('');
  const url = '/admin/'+resource+'?'+new URLSearchParams({search:['courses','inquiries'].includes(resource)?search.trim():literal,page,limit,...(spinTitleId && {spinTitleId})});
  const [retry,again] = useState(0);
  const key = [url,refresh,retry].join('|');
  useEffect(()=>{
    const abort = new AbortController();
    const timer = setTimeout(async()=>{
      try {
        const data = await api(url,{signal:abort.signal});
        if (!abort.signal.aborted) set({key,data});
      } catch(e) {
        if (!abort.signal.aborted) set({key,error:e.message});
      }
    },literal ? 220 : 0);
    return ()=>{clearTimeout(timer);abort.abort()};
  },[key,url,literal]);
  const current = state.key === key ? state : {};
  return {...current,retry:()=>again(n=>n+1)};
}

export function Search({label,value,change,focus=false}) {
  return <div className="search"><Icon name="search"/><input autoFocus={focus} type="search" aria-label={label} placeholder={label} value={value} onChange={e=>change(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}/></div>;
}

export function Status({result}) {
  return <div className="status" role="status">{result.error ? <>{result.error} <button type="button" onClick={result.retry}>Retry</button></> : result.data ? 'No matching records' : 'Loading…'}</div>;
}

export function Pager({data,go,resize}) {
  if (!data) return null;
  const {total,page,limit,totalPages}=data;
  const start = Math.max(1,Math.min(page-1,totalPages-2));
  return <div className="pager">
    <span>{total ? (page-1)*limit+1 : 0}–{Math.min(total,page*limit)} of {total}</span>
    {resize && <label>Rows <select value={limit} onChange={e=>resize(+e.target.value)}>{[5,10,25,50].map(n=><option key={n}>{n}</option>)}</select></label>}
    <div className="numbers">
      <button type="button" aria-label="Previous page" disabled={page<=1} onClick={()=>go(page-1)}><Icon name="prev"/></button>
      {Array.from({length:Math.min(3,totalPages)},(_,i)=>start+i).map(n=><button type="button" key={n} aria-current={n===page?'page':undefined} onClick={()=>go(n)}>{n}</button>)}
      <button type="button" aria-label="Next page" disabled={page>=totalPages} onClick={()=>go(page+1)}><Icon name="next"/></button>
    </div>
  </div>;
}

export function Picker({multi=false,filter=false,value,onChange}) {
  const [open,setOpen]=useState(false);
  const wrap=useRef(null), trigger=useRef(null);
  function close(){setOpen(false);trigger.current.focus()}
  useEffect(()=>{
    if(!open)return;
    const outside=e=>{if(!wrap.current.contains(e.target))setOpen(false)};
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[open]);
  const label=multi?'Vocabulary':filter?'Filter by spin title':'Spin title';
  return <div className={'picker '+(filter?'filter':'')} ref={wrap}
    onKeyDown={e=>{if(open && e.key==='Escape'){e.preventDefault();close()}}}
    onBlur={e=>{if(e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
    <button type="button" ref={trigger} aria-expanded={open} aria-label={label+' selection'} className="trigger" onClick={()=>setOpen(!open)}>
      {multi ? value.length ? value.length+' selected' : 'Select vocabulary' : value?.name || (filter?'All spin titles':'Select a spin title')}<Icon name="down"/>
    </button>
    {open && <Options {...{multi,filter,value}} choose={next=>{onChange(next);close()}}/>}
    {multi && value.length>0 && <div className="chips">{value.map(w=><button key={w._id} type="button" aria-label={'Remove '+w.korean} onClick={()=>onChange(value.filter(x=>x._id!==w._id))}>{w.korean} · {w.english} ×</button>)}</div>}
  </div>;
}

function Options({multi,filter,value,choose}) {
  const [draft,setDraft]=useState(multi?value:[]);
  const [search,setSearch]=useState('');
  const [page,go]=useState(1);
  const result=usePage(multi?'vocabulary':'spin-titles',search,page,8);
  const panel=useRef(null);
  useEffect(()=>{
    const rect=panel.current.getBoundingClientRect();
    if(rect.bottom>window.innerHeight-12) panel.current.scrollIntoView({block:'nearest'});
  },[result.data]);
  function title(t){
    const selected=t?._id===value?._id;
    return <button type="button" className="option" aria-pressed={selected} key={t?._id||'all'} onClick={()=>choose(t)}>
      {t?.name||'All spin titles'}{selected && <Icon name="check"/>}
    </button>;
  }
  return <div className="options" ref={panel}>
    <Search focus label={multi?'Search vocabulary':'Search spin titles'} value={search} change={s=>{setSearch(s);go(1)}}/>
    <div className="results" key={page+search}>
      {filter && !search && title(null)}
      {!result.data?.items.length && <Status result={result}/>}
      {result.data?.items.map(w=>{
        if(!multi)return title(w);
        const checked=draft.some(x=>x._id===w._id);
        return <label className="option" key={w._id}>
          <input type="checkbox" checked={checked} onChange={()=>setDraft(checked?draft.filter(x=>x._id!==w._id):[...draft,w])}/>
          <span><b>{w.korean}</b> · {w.burmese} / {w.english}</span>
        </label>;
      })}
    </div>
    {result.data?.totalPages>1 && <Pager data={result.data} go={go}/>}
    {multi && <button type="button" className="apply" onClick={()=>choose(draft)}>Apply selection ({draft.length})</button>}
  </div>;
}

import {logout} from './session';
import WordPhoto from './WordPhoto';
import React,{useEffect,useState} from 'react';
import {api,Icon,Picker,Search,Status,Pager,usePage,photoSource} from './controls';

const Details=React.lazy(()=>import('./Details'));

// Use measured heights so wrapped navigation and headings never cover the next sticky row.
function useStickyHeight(property,screen){
  const ref=React.useRef(null);
  React.useLayoutEffect(()=>{
    const node=ref.current;
    if(!node)return;
    const parent=node.parentElement;
    const measure=()=>parent.style.setProperty(property,node.offsetHeight+'px');
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(node);
    return ()=>{observer.disconnect();parent.style.removeProperty(property)};
  },[property,screen]);
  return ref;
}

function Working({children}){
  return <span className="working" role="status"><i aria-hidden="true"/>{children}</span>;
}

function TableSkeleton({columns,count}){
  return Array.from({length:Math.min(count,10)},(_,row)=>
    <tr className="loading-row" key={row} aria-hidden="true">
      {Array.from({length:columns},(_,col)=>
        <td key={col}><span className="placeholder" style={{width:(56+(row*13+col*19)%39)+'%'}}/></td>)}
    </tr>);
}

function DetailsSkeleton({resource}){
  return <div className="panel sheet loading-details" role="status" aria-label="Loading details">
    <span className="placeholder"/>
    <span className="placeholder"/>
    {Array.from({length:resource==='paragraphs'?6:2},(_,i)=>
      <span className="placeholder" key={i}/>)}
  </div>;
}

const socialExamples={
  facebook:'https://www.facebook.com/yourpage',
  telegram:'https://t.me/yourchannel',
  tiktok:'https://www.tiktok.com/@youraccount'
};
const modules = {
  school:{label:'School profile',profile:true,fields:{name:'School name',about:'About the school',focus:'Teaching goals',facebook:'Facebook',telegram:'Telegram',tiktok:'TikTok'}},
  teacher:{label:'Teacher profile',profile:true,fields:{name:'Display name',about:'Teacher biography',focus:'Inside a lesson'}},
  courses:{label:'Courses',single:'course',hint:'Publish classes or save them as drafts.',fields:{name:'Course name',level:'Level',schedule:'Start date and schedule (Myanmar time)',format:'Format and duration',fee:'Tuition fee',description:'What students will learn',status:'Visibility'}},
  inquiries:{label:'Inquiries',single:'inquiry',hint:'Review student messages and track follow-up.',fields:{status:'Inquiry status'}},
  'spin-titles': {label:'Spin titles',single:'spin title',hint:'Organize paragraphs by topic for the spin wheel.',fields:{name:'Spin title'}},
  vocabulary: {label:'Vocabulary',single:'word',hint:'Manage Korean words and their Burmese and English meanings.',fields:{korean:'Korean',burmese:'Burmese',english:'English'}},
  paragraphs: {label:'Paragraphs',single:'paragraph',hint:'Manage Korean passages and their vocabulary.',fields:{title:'Paragraph title',description:'Paragraph text'}}
};
const date = value => value ? new Date(value).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) : '—';
function relations(row){
  const map=new Map((row.vocabulary||[]).map(w=>[w._id,w]));
  return (row.vocabIds||[]).map(id=>map.get(id)||{_id:id,korean:'Unavailable word',burmese:'—',english:'—'});
}
function Confirmation({title,children,action,confirm,cancel,busy=false,destructive=false}){
  const ref=React.useRef(null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} className="confirmation" data-delete={destructive}
    aria-labelledby="confirm-heading" aria-describedby="confirm-copy"
    onCancel={event=>{event.preventDefault();if(!busy)cancel()}}>
    <div className="confirm-symbol"><Icon name={destructive?'trash':'exit'}/></div>
    <h2 id="confirm-heading">{title}</h2>
    <p id="confirm-copy">{children}</p>
    <div className="confirm-buttons">
      <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
      <button type="button" className="primary" disabled={busy} onClick={confirm}>
        {busy?<Working>Deleting…</Working>:action}
      </button>
    </div>
  </dialog>
}

export default function Dashboard({notify}){
  const [active,setActive]=useState('spin-titles');
  const nav=useStickyHeight('--nav-height');
  const [confirmLogout,setConfirmLogout]=useState(false);
  return <div className="shell">
    <aside ref={nav}>
      <div className="brand"><img src="/brand.svg?v=sprout" width="36" height="36" alt=""/> K-ROOT</div>
      <nav>{Object.entries(modules).map(([key,m])=><button key={key} aria-current={active===key?'page':undefined} onClick={()=>setActive(key)}><Icon name={key}/>{m.label}</button>)}</nav>
      <div className="account"><span>SH</span><strong>SaeHa</strong><button title="Log out" aria-label="Log out" onClick={()=>setConfirmLogout(true)}><Icon name="exit"/></button></div>
    </aside>
    {confirmLogout&&<Confirmation title="Log out of K-ROOT?" action="Log out"
      cancel={()=>setConfirmLogout(false)} confirm={logout}>
      You’ll need to log in again to access the dashboard. Any unsaved changes will be lost.
    </Confirmation>}
    <div className="workspace">
      <main>{modules[active].profile?<Profile key={active} resource={active} notify={notify}/>:<Module key={active} resource={active} notify={notify}/>}</main>
      <footer className="dashboard-footer">
        <span><img src="/brand.svg?v=sprout" width="23" height="23" alt=""/>© 2026 K-ROOT</span>
        <span>Developed by <strong>SaeHa</strong></span>
      </footer>
    </div>
  </div>
}

function Module({resource,notify}){
  const [screen,show]=useState('list'),[item,setItem]=useState(null);
  const heading=useStickyHeight('--heading-height',screen);
  const config=modules[resource];
  const inbox=resource==="inquiries", course=resource==="courses";
  const [page,go]=useState(1),[limit,resize]=useState(10);
  const [search,setSearch]=useState(''),[topic,setTopic]=useState(null);
  const [busy,setBusy]=useState(false);
  const subject=config.single[0].toUpperCase()+config.single.slice(1);
  const [pendingDelete,setPendingDelete]=useState(null);
  const [version,refresh]=useState(0);
  const result=usePage(resource,search,page,limit,topic?._id,version);
  const rows=result.data?.items;
  const loading=!result.data&&!result.error;
  useEffect(()=>{
    if(result.data && page>1 && !rows.length)go(Math.max(1,result.data.totalPages));
  },[result.data,page]);
  useEffect(()=>{window.scrollTo(0,0)},[screen]);
  function open(view,row=null){setItem(row);show(view)}
  async function remove(){
    if(!pendingDelete||busy)return;
    setBusy(true);
    try{
      await api('/admin/'+resource+'/'+pendingDelete._id,{method:'DELETE'});
      refresh(n=>n+1);notify(subject+' deleted');
    }catch(e){notify('Couldn’t delete '+config.single,e.message||'Please try again.')}finally{setBusy(false);setPendingDelete(null)}
  }
  function saved(){
    if(!item){setSearch('');setTopic(null);go(1)}
    refresh(n=>n+1);open('list');notify(subject+(item?' updated':' created'));
  }
  if(screen!=='list')return <div className="single">
    <button className="back" onClick={()=>open('list')}><Icon name="prev"/>All {config.label.toLowerCase()}</button>
    {inbox || (course&&screen==='details')?
      <article className="panel sheet academy-record">
        <h1>{item.name}</h1>
        <p>{date(item.createdAt)}</p>
        <dl>{Object.entries(inbox?{contact:'Contact',courseName:'Course',message:'Question'}:config.fields).map(([key,label])=>
          <div key={key}><dt>{label}</dt><dd>{item[key]}</dd></div>)}</dl>
        {inbox?<Editor {...{resource,item,saved,notify}} cancel={()=>open('list')}/>:
          <button className="primary" onClick={()=>show('edit')}>Edit course</button>}
      </article>:
    screen==='details'?<React.Suspense fallback={<DetailsSkeleton resource={resource}/>}>
      <Details {...{resource,item,date}} words={relations(item)} single={config.single} edit={()=>show('edit')}/>
    </React.Suspense>:
      <Editor {...{resource,item,saved,notify}} cancel={()=>open('list')}/>}
  </div>;
  const paragraph=resource==='paragraphs';
  const headers=inbox?['Student','Course','Status','Received']:course?['Course','Schedule','Fee','Visibility']:paragraph?['Title','Paragraph','Spin title','Vocab','Created','Updated']:resource==='vocabulary'?['Photo','Korean','Burmese','English']:['Spin title','Created','Updated'];
  return <>
    <header className="module-heading" ref={heading}><div><h1>{config.label}</h1><p>{config.hint}</p></div>
      {!inbox&&<button className="primary" onClick={()=>open('edit')}><Icon name="plus"/>Add {config.single}</button>}
    </header>
    {pendingDelete&&<Confirmation title={'Delete this '+config.single+'?'} action="Delete"
      destructive busy={busy} cancel={()=>setPendingDelete(null)} confirm={remove}>
      <strong>“{pendingDelete.title||pendingDelete.korean||pendingDelete.name}”</strong> will be permanently deleted. This can’t be undone.
    </Confirmation>}
    <section className="panel">
      <div className="tools">
        <Search label={'Search '+config.label.toLowerCase()} value={search} change={s=>{setSearch(s);go(1)}}/>
        {resource==='paragraphs'&&<Picker filter value={topic} onChange={t=>{setTopic(t);go(1)}}/>}
      </div>
      <div className={paragraph?'paragraph-list':resource==='vocabulary'?'vocabulary-list':undefined}>
      <table className="records" aria-label={config.label} aria-busy={loading}>
        <thead><tr>{headers.map(h=><th key={h}>{h}</th>)}<th>Actions</th></tr></thead>
        <tbody>{loading?<TableSkeleton columns={headers.length+1} count={limit}/>:rows?.map((row,i)=>{
          const vocab=relations(row);
          return <tr key={row._id}>
            {course||inbox ? <>
              <td><strong className="title">{row.name}</strong></td>
              <td data-label={headers[1]}>{inbox?row.courseName:row.schedule}</td>
              <td data-label={headers[2]}>{inbox?row.status:row.fee}</td>
              <td data-label={headers[3]}>{inbox?date(row.createdAt):row.status}</td>
            </> : paragraph ? <>
              <td><strong className="title">{row.title}</strong></td>
              <td data-label="Paragraph"><span className="preview" lang="ko" title={row.description}>{row.description}</span></td>
              <td data-label="Spin title">{row.spinTitle?.name||'Unavailable title'}</td>
              <td data-label="Vocab"><span title={vocab.map(w=>w.korean).join(', ')}>{vocab.length} {vocab.length===1?'vocab':'vocabs'}</span></td>
              <td data-label="Created">{date(row.createdAt)}</td>
              <td data-label="Updated">{date(row.updatedAt)}</td>
            </> : resource==='vocabulary' ? <>
              <td data-label="Photo"><WordPhoto word={row}/></td>
              <td data-label="Korean"><strong className="title" lang="ko">{row.korean}</strong></td>
              <td data-label="Burmese" lang="my">{row.burmese}</td>
              <td data-label="English">{row.english}</td>
            </> : <>
              <td><div className="title"><span className={'tile t'+i%5}><Icon name={resource}/></span>{row.name}</div></td>
              <td data-label="Created">{date(row.createdAt)}</td>
              <td data-label="Updated">{date(row.updatedAt)}</td>
            </>}
            <td><div className="actions">
              <button className="view" onClick={()=>open('details',row)}>View details</button>
              {!inbox&&<button onClick={()=>open('edit',row)}>Edit</button>}
              <button className="danger" disabled={busy} aria-label={'Delete '+(row.title||row.korean||row.name)} title="Delete" onClick={()=>setPendingDelete(row)}><Icon name="trash"/></button>
            </div></td>
          </tr>
        })}</tbody>
      </table>
      </div>
      {!loading&&!rows?.length&&<Status result={result}/>}
      <Pager data={result.data} go={go} resize={n=>{resize(n);go(1)}}/>
    </section>
  </>
}

function PhotoPicker({label="Flashcard",original,file,change,removed,remove,reportError}){
  const [preview,setPreview]=useState('');
  useEffect(()=>{
    if(!file){setPreview('');return}
    const url=URL.createObjectURL(file);
    setPreview(url);
    return ()=>URL.revokeObjectURL(url);
  },[file]);
  const src=preview||(!removed&&photoSource(original));
  function select(e){
    const next=e.target.files[0];
    e.target.value='';
    if(!next)return;
    if(!['image/jpeg','image/png','image/webp'].includes(next.type)||next.size>5*1024*1024){
      reportError('Choose a JPEG, PNG or WebP file up to 5 MB.');
      return;
    }
    change(next);
    remove(false);
  }
  return <div className="field">
    <label htmlFor="photo">{label} photo (optional)</label>
    <div className="photo-picker">
      {src&&<img src={src} alt={label+" preview"} onError={()=>{
        if(file){change(null);reportError('Could not read this photo. Choose another image.')}
      }}/>}
      <div>
        <input type="file" id="photo" accept="image/jpeg,image/png,image/webp" onChange={select}/>
        <small>{file?file.name:'JPEG, PNG or WebP · Up to 5 MB'}</small>
        {file&&<button type="button" className="link-button" onClick={()=>change(null)}>Cancel selection</button>}
        {!file&&original&&<button type="button" className="link-button" onClick={()=>remove(!removed)}>{removed?'Restore photo':'Remove photo'}</button>}
      </div>
    </div>
  </div>
}

function Editor({resource,item,saved,cancel,notify}){
  const config=modules[resource];
  const [spin,setSpin]=useState(item?.spinTitle||null);
  const [words,setWords]=useState(()=>relations(item||{}));
  const [photo,setPhoto]=useState(null);
  const [removed,setRemoved]=useState(false);
  const [busy,setBusy]=useState(false);
  function reportError(message){
    notify('Couldn’t '+(item?'update ':'create ')+config.single,message||'Please try again.');
  }
  const paragraph=resource==='paragraphs';
  async function submit(e){
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    const body={};
    for(const [key,label] of Object.entries(config.fields)){
      body[key]=form.get(key).trim();
      if(!body[key]&&(!config.profile||key==='name'))return reportError('Enter '+label.toLowerCase()+'.');
    }
    if(paragraph){
      if(!spin?._id)return reportError('Select a spin title.');
      body.spinTitleId=spin._id;
      body.vocabIds=words.map(w=>w._id);
    }
    setBusy(true);
    try{
      let payload=JSON.stringify(body);
      if(photo||removed){
        payload=new FormData();
        for(const [key,value] of Object.entries(body))payload.set(key,value);
        if(photo)payload.set('photo',photo);
        if(removed)payload.set('removePhoto','true');
      }
      await api('/admin/'+resource+(item&&!config.profile?'/'+item._id:''),{method:item?'PATCH':'POST',body:payload});
      saved();
    }catch(e){reportError(e.message);setBusy(false)}
  }
  function input(key){
    if(resource==='school' && socialExamples[key])return <label key={key}>{config.fields[key]} link (optional)
      <input type="url" name={key} placeholder={socialExamples[key]} maxLength={500} defaultValue={item?.[key]||''}/>
    </label>;
    if(key==='status'){
      const choices=resource==='courses'?['Draft','Published']:['New','Contacted','Enrolled','Closed'];
      return <label key={key}>{config.fields[key]}<select name={key} defaultValue={item?.status||choices[0]}>{choices.map(c=><option key={c}>{c}</option>)}</select></label>
    }
    if(['about','focus','description'].includes(key))return <label key={key}>{config.fields[key]}<textarea name={key} rows="5" maxLength={config.profile?3000:4000} defaultValue={item?.[key]} required={!config.profile}/></label>;
    return <label key={key}>{config.fields[key]}<input name={key} defaultValue={item?.[key]||''} required maxLength={key==='schedule'?300:resource==='courses'||config.profile?150:undefined} minLength={['title','name'].includes(key)&&!config.profile&&resource!=='courses'?2:1}/></label>
  }
  function invalid(event){
    event.preventDefault();
    const input=event.target;
    if(input!==event.currentTarget.querySelector(':invalid:not(fieldset)'))return;
    input.focus();
    reportError(input.validationMessage);
  }
  return <form className={resource==='inquiries'?'':'panel sheet'} onSubmit={submit} onInvalid={invalid}>
    {resource!=='inquiries'&&<h1>{config.profile?config.label:(item?'Edit ':'Add ')+config.single}</h1>}
    <fieldset disabled={busy}>
      {paragraph?<>

        <div className="pair">{input('title')}<div className="field">Spin title<Picker value={spin} onChange={setSpin}/></div></div>
        <label>Paragraph text<textarea lang="ko" name="description" rows="5" defaultValue={item?.description||''} required/></label>
        <div className="field">Vocabulary (optional)<Picker multi value={words} onChange={setWords}/></div>
      </>:Object.keys(config.fields).map(input)}
      {(resource==='vocabulary'||config.profile)&&<PhotoPicker label={config.profile?config.label:undefined} reportError={reportError} original={item?.photoUrl} file={photo} change={setPhoto} removed={removed} remove={setRemoved}/>}
      <div className="save"><button type="button" onClick={cancel}>{config.profile?"Reset changes":"Cancel"}</button><button className="primary" aria-busy={busy}>{busy?<Working>{item?'Updating…':'Creating…'}</Working>:'Save changes'}</button></div>
    </fieldset>
  </form>
}

function Profile({resource,notify}){
  const [record,setRecord]=useState(null);
  const [version,reload]=useState(0);
  const [error,setError]=useState('');
  useEffect(()=>{
    const control=new AbortController();
    setError('');
    setRecord(null);
    window.scrollTo(0,0);
    api('/admin/'+resource,{signal:control.signal}).then(data=>{
      if(!control.signal.aborted)setRecord(data);
    }).catch(e=>{if(!control.signal.aborted)setError(e.message)});
    return ()=>control.abort();
  },[resource,version]);
  const reset=()=>reload(n=>n+1);
  return <div className="single">
    {error?<Status result={{error,retry:reset}}/>:record?
      <Editor resource={resource} item={record} notify={notify} cancel={reset}
        saved={()=>{notify(modules[resource].label+' updated');reset()}}/>:
      <DetailsSkeleton resource={resource}/>}
  </div>
}

import WordPhoto from './WordPhoto';
import React,{useEffect} from 'react';
import {Icon} from './controls';

export default function Details({resource,item,edit,words,date,single}){
  const paragraph=resource==='paragraphs';
  const word=resource==='vocabulary';
  const heading=React.useRef(null);
  useEffect(()=>{heading.current.focus({preventScroll:true})},[]);
  return <article className={paragraph?'details passage':'panel sheet details'} aria-labelledby="record-title">
    <header>
      <div>
        {!paragraph && <div className="record-type"><Icon name={resource}/>
          {word?'Korean word':'Spin title'}
        </div>}
        <h1 id="record-title" tabIndex={-1} ref={heading} lang={word?'ko':undefined}>
          {paragraph ? <><span className="field-label">Title:</span><span>{item.title}</span></> : item.name||item.korean}
        </h1>
        {paragraph && <p className="topic-line"><span className="field-label">Spin title:</span><strong>{item.spinTitle?.name||'Unavailable title'}</strong></p>}
      </div>
      <button className="view" onClick={edit}><Icon name="edit"/>Edit {single}</button>
    </header>
    {word && <div className="word-summary">
      <WordPhoto word={item} large/>
      <dl className="meanings">
      <div><dt>Burmese</dt><dd lang="my">{item.burmese}</dd></div>
      <div><dt>English</dt><dd lang="en">{item.english}</dd></div>
      </dl>
    </div>}
    {paragraph && <>
      <section className="panel passage-text" aria-labelledby="passage-label">
        <h2 id="passage-label">Paragraph</h2>
        <p className="reading" lang="ko">{item.description}</p>
      </section>
      <details className="panel linked" open>
      <summary><h2 id="linked-words">Vocabulary <span>{words.length}</span></h2><Icon name="down"/></summary>
      {words.length ? <table className="translations" aria-labelledby="linked-words">
        <thead><tr>{['Korean','Burmese','English'].map(name=><th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody>{words.map(w=><tr key={w._id}>
          <td lang="ko" data-label="Korean">{w.korean}</td>
          <td lang="my" data-label="Burmese">{w.burmese}</td>
          <td lang="en" data-label="English">{w.english}</td>
        </tr>)}</tbody>
      </table> : <p>No vocabulary linked.</p>}
      </details>
    </>}
    <footer><span>Created {date(item.createdAt)}</span>
      {(!paragraph || date(item.updatedAt)!==date(item.createdAt)) && <span>Last updated {date(item.updatedAt)}</span>}
    </footer>
  </article>
}

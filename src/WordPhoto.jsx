import React,{useRef,useState} from 'react';
import {Icon,photoSource} from './controls';

export default function WordPhoto({word,large=false}){
  const src=photoSource(word.photoUrl);
  const [failed,setFailed]=useState(null);
  const dialog=useRef(null);
  const [opened,setOpened]=useState(false);
  if(!src||failed===src){
    const label=src?'Photo unavailable':'No photo';
    return large?<span className="photo-empty">{label}</span>:
      <span className="tile" title={label} aria-label={label} role="img"><Icon name="vocabulary"/></span>;
  }
  function open(){
    setOpened(true);
    dialog.current.showModal();
  }
  function close(){
    const modal=dialog.current;
    if(modal.classList.contains('closing'))return;
    modal.classList.add('closing');
    Promise.allSettled(modal.getAnimations().map(animation=>animation.finished)).then(()=>{
      modal.close();
      modal.classList.remove('closing');
    });
  }
  return <>
    <button type="button" className={'photo-trigger'+(large?' large':'')} onClick={open}
      aria-label={'View full photo of '+word.korean} aria-haspopup="dialog" title="View full photo">
      <img className={large?'word-photo':'word-thumbnail'} src={src}
        alt="" referrerPolicy="no-referrer" decoding="async"
        loading={large?'eager':'lazy'} onError={()=>setFailed(src)}/>
      {large&&<span aria-hidden="true"><Icon name="search"/></span>}
    </button>
    <dialog ref={dialog} className="photo-dialog" aria-label={'Photo of '+word.korean}
      onCancel={event=>{event.preventDefault();close()}} onClose={()=>setOpened(false)}
      onClick={event=>{if(event.target===event.currentTarget)close()}}>
      <div className="photo-bar">
        <strong lang="ko">{word.korean}</strong>
        <button type="button" aria-label="Close photo" onClick={close}>×</button>
      </div>
      {opened&&<img src={src} alt={word.korean} referrerPolicy="no-referrer" onError={()=>{close();setFailed(src)}}/>}
    </dialog>
  </>;
}

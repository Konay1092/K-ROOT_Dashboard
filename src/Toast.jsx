import React,{useEffect,useState} from 'react';
import {Icon} from './controls';

export function useToast(){
  const [toast,setToast]=useState(null);
  const sequence=React.useRef(0);
  const dismiss=React.useCallback(()=>setToast(null),[]);
  const notify=React.useCallback((title,error,detail)=>{
    setToast({id:++sequence.current,title,error,detail});
  },[]);
  const notification=toast&&<Toast key={toast.id} {...toast} dismiss={dismiss}/>;
  return {notify,dismiss,notification};
}

function Toast({title,error,detail,dismiss}){
  const [leaving,close]=useState(false);
  const [paused,pause]=useState(false);
  useEffect(()=>{
    if(paused&&!leaving)return;
    const timer=setTimeout(leaving?dismiss:()=>close(true),leaving?180:error||detail?7000:3500);
    return ()=>clearTimeout(timer);
  },[paused,leaving,error,detail,dismiss]);

  return <div className="dashboard-toast" data-leaving={leaving} data-error={!!error}
    onMouseEnter={()=>pause(true)} onMouseLeave={()=>pause(false)}
    onFocus={()=>pause(true)} onBlur={()=>pause(false)}>
    <span className="toast-symbol" aria-hidden="true">{error?'!':<Icon name="check"/>}</span>
    <div role={error?'alert':'status'}>
      <strong>{title}</strong>
      {(error||detail)&&<p>{error==='Failed to fetch'?'Check your connection and try again.':error||detail}</p>}
    </div>
    <button type="button" aria-label="Dismiss notification" onClick={()=>close(true)}>×</button>
  </div>
}

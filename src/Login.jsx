import React,{useEffect,useState} from 'react';
import {api} from './controls';

const flowers=[
  [6,37,18,4],[92,42,21,14],[14,30,19,15],[84,32,20,6],
  [27,28,16,9],[72,36,18,16],[38,25,20,10],[63,33,21,3],
  [18,40,22,2],[81,34,24,19],[22,27,20,12],[76,26,23,16],
  [11,44,24,22],[89,28,18,8],[46,29,18,7],[57,31,22,19],
  [4,45,21,11],[95,38,22,4],[8,30,17,6],[91,37,20,19],
  [25,26,19,6],[74,36,18,11],[34,32,24,16],[68,27,22,8],
];
function validateField(event,notify){
  event.preventDefault();
  const input=event.target;
  if(input!==event.currentTarget.querySelector(':invalid'))return;
  input.focus();
  notify(input.labels[0].textContent,input.validationMessage);
}

export default function Login({reset=false,initialForgot=false,notify,dismiss,loggedIn}){
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [forgot,setForgot]=useState(initialForgot);
  const [paused,pause]=useState(false);
  const [busy,setBusy]=useState(false);
  function switchMode(){
    setForgot(!forgot);
    dismiss();
    setPassword('');
  }
  async function submit(event){
    event.preventDefault();
    if(busy)return;
    dismiss();
    setBusy(true);
    try{
      if(forgot){
        const result=await api('/auth/forgot-password',{method:'POST',body:JSON.stringify({email})});
        notify('Reset link requested',null,result.message);
      }else{
        const result=await api('/auth/login',{method:'POST',body:JSON.stringify({email,password})});
        localStorage.setItem('nway_token',result.accessToken);
        loggedIn();
      }
    }catch(error){
      notify(forgot?'Couldn’t request a reset link':'Couldn’t log in',error.message);
    }finally{setBusy(false)}
  }
  return <div className="auth-shell" data-no-hover={!reset} data-paused={paused}>
    <div className="auth-flowers" aria-hidden="true">
      {flowers.map(([left,size,duration,delay],i)=>
        <span key={i} style={{left:left+'%',width:size+'px',animationDuration:duration+'s',animationDelay:-delay+'s'}}/>)}
    </div>
    <button className="auth-motion" aria-label={paused?'Resume flowers':'Pause flowers'} onClick={()=>pause(!paused)}>
      <img alt="" src="/mugunghwa.svg" width="32" height="32"/><span>{paused?'▶':'Ⅱ'}</span>
    </button>
    <section className="auth-card" aria-labelledby="auth-heading">
      <div className="auth-banner">
        <div className="brand"><img src="/brand.svg?v=sprout" width="40" height="40" alt=""/> K-ROOT</div>
        <span>Admin portal</span>
      </div>
      {reset?<ResetPassword notify={notify} dismiss={dismiss}/>:<div className="auth-content" key={String(forgot)}>
        <h1 id="auth-heading">{forgot?'Forgot password?':'Welcome back'}</h1>
        <p className="auth-copy">{forgot?'Enter your admin email to request a password reset.':'Log in to manage your Korean learning content.'}</p>
        <form onSubmit={submit} onInvalid={event=>validateField(event,notify)}>
          <label>Email address
            <input type="email" name="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/>
          </label>
          {!forgot&&<PasswordField label="Password" name="password" autoComplete="current-password"
            value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password">
            <button className="auth-link" type="button" disabled={busy} onClick={switchMode}>Forgot password?</button>
          </PasswordField>}
          <button className="primary" disabled={busy} type="submit">
            {busy?<Loading>{forgot?'Requesting link…':'Logging in…'}</Loading>:forgot?'Request reset link →':'Log in →'}
          </button>
        </form>
        {forgot&&<button className="auth-link" disabled={busy} onClick={switchMode}>← Back to login</button>}
      </div>}
    </section>
  </div>;
}

function PasswordField({label, name, children, ...input}) {
  const [visible, setVisible] = useState(false);
  const action = (visible ? 'Hide ' : 'Show ') + label.toLowerCase();
  return <div className="auth-password">
    <label htmlFor={name}>{label}</label>
    <div>
      <input {...input} id={name} name={name} type={visible?'text':'password'} required minLength={8}/>
      <button type="button" aria-label={action} aria-controls={name} disabled={input.disabled}
        onClick={()=>setVisible(current=>!current)}>
        <svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">
          {visible ? <path d="M3 10Q12 21 21 10M5 12L2.5 15M9 15L8 18.5M15 15L16 18.5M19 12L21.5 15"/>
            : <><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></>}
        </svg>
      </button>
    </div>
    {children}
  </div>;
}

function Loading({children}) {
  return <span role="status" className="auth-loading"><i aria-hidden="true"/>{children}</span>;
}

function ResetPassword({notify,dismiss}) {
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get('token'));
  const [state, setState] = useState('checking');
  const [retryLink, setRetryLink] = useState(false);
  const saving = state === 'saving';

  useEffect(() => {
    if (!/^[a-f0-9]{64}$/.test(token || '')) {
      setState('invalid');
      return;
    }
    const controller = new AbortController();
    api('/auth/validate-reset-token', {
      method: 'POST', body: JSON.stringify({token}), signal: controller.signal,
    }).then(result => setState(result.valid ? 'ready' : 'invalid'))
      .catch(() => { if (!controller.signal.aborted) setState('offline'); });
    return () => controller.abort();
  }, [token]);

  useEffect(()=>{
    if(state==='invalid')notify('Link unavailable','Request a new password reset link.');
    if(state==='offline')notify('Couldn’t check your link','Check your connection and try again.');
  },[state,notify]);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const {password, confirm} = event.currentTarget.elements;
    if (password.value !== confirm.value) return notify('Passwords don’t match','Enter the same password in both fields.');
    dismiss();
    setState('saving');
    try {
      await api('/auth/reset-password', {
        method: 'POST', body: JSON.stringify({token, password: password.value}),
      });
      localStorage.removeItem('nway_token');
      history.replaceState({}, '', '/admin/login');
      setState('done');
      notify('Password reset successfully');
    } catch (err) {
      notify('Couldn’t reset password',err.message);
      setRetryLink(true);
      setState('ready');
    }
  }

  if (state === 'checking') return <div className="auth-content auth-skeleton" aria-busy="true">
    <h1 id="auth-heading"><Loading>Checking your link…</Loading></h1>
    <div aria-hidden="true"/><div aria-hidden="true"/><div aria-hidden="true"/>
  </div>;

  const messages = {
    done: ['Password updated', 'You can now log in with your new password.', 'Log in', '/admin/login'],
    invalid: ['Link unavailable', 'This link is invalid, expired or already used. Request a new link to reset your password.', 'Request a new link', '/admin/forgot-password'],
    offline: ['Couldn’t check your link', 'Check your connection and try opening the link again.', 'Try again', location.href],
  };
  if (messages[state]) {
    const [heading, copy, action, href] = messages[state];
    return <div className="auth-content" role="status">
      <h1 id="auth-heading">{heading}</h1>
      <p className="auth-copy">{copy}</p>
      <button className="primary" type="button" onClick={()=>state==='offline'?location.reload():location.replace(href)}>{action} →</button>
    </div>;
  }

  return <div className="auth-content">
    <h1 id="auth-heading">Reset password</h1>
    <p className="auth-copy">Choose a new password with at least 8 characters.</p>
    <form onSubmit={submit} onInvalid={event=>validateField(event,notify)}>
      <PasswordField label="New password" name="password" autoComplete="new-password" placeholder="Enter new password" disabled={saving}/>
      <PasswordField label="Confirm password" name="confirm" autoComplete="new-password" placeholder="Repeat new password" disabled={saving}/>
      {retryLink&&<a className="auth-link" href="/admin/forgot-password">Request a new link</a>}
      <button type="submit" className="primary" disabled={saving}>{saving?<Loading>Saving password…</Loading>:'Reset password →'}</button>
    </form>
    <button className="auth-link" disabled={saving} onClick={()=>location.replace('/admin/login')}>← Back to login</button>
  </div>;
}

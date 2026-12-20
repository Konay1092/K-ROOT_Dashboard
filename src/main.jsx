import React from 'react';
import {createRoot} from 'react-dom/client';
import {useToast} from './Toast';
import {currentToken,watchSession,takeExpiryNotice} from './session';
import Dashboard from './Dashboard';
import Login from './Login';
import './styles.css';

import './login.css';

function App() {
  const {notify,dismiss,notification}=useToast();
  const [path,setPath]=React.useState(window.location.pathname);
  const dashboard=path==='/admin/dashboard' && !!currentToken();
  const reset=path==='/admin/reset-password';
  React.useEffect(()=>{
    if(dashboard)return watchSession();
    if(reset)return;
    const expiredOnLoad=path==='/admin/dashboard' && localStorage.getItem('nway_token') && !currentToken();
    if(expiredOnLoad)localStorage.removeItem('nway_token');
    if(path!=='/admin/login')history.replaceState({},'', '/admin/login');
    if(path==='/admin/dashboard')setPath('/admin/login');
    if(takeExpiryNotice() || expiredOnLoad){
      notify('Your session has expired.', 'Please log in again.');
    }
  },[dashboard,reset,path,notify]);

  function loggedIn(){
    history.replaceState({},'', '/admin/dashboard');
    setPath('/admin/dashboard');
    notify('Logged in successfully');
  }
  return <>
    {dashboard?<Dashboard notify={notify}/>:<Login reset={reset} initialForgot={path==='/admin/forgot-password'}
      notify={notify} dismiss={dismiss} loggedIn={loggedIn}/>}
    {notification}
  </>;
}
createRoot(document.getElementById('root')).render(<App/>);

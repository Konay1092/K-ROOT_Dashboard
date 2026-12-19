import React from 'react';
import {createRoot} from 'react-dom/client';
import {useToast} from './Toast';
import Dashboard from './Dashboard';
import Login from './Login';
import './styles.css';

import './login.css';

function App() {
  const {notify,dismiss,notification}=useToast();
  const [path,setPath]=React.useState(window.location.pathname);
  const dashboard=path==='/admin/dashboard' && !!localStorage.getItem('nway_token');
  const reset=path==='/admin/reset-password';
  React.useEffect(()=>{
    if(!dashboard && !reset && path!=='/admin/login') history.replaceState({},'', '/admin/login');
  },[dashboard,reset,path]);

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

import {useEffect,useState} from 'react';
import {Search,ShieldCheck,ArrowRight} from 'lucide-react';
import {api} from './api.js';
import App from './App.jsx';

export default function ReviewGate(){
  const [authenticated,setAuthenticated]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{let alive=true;api('review-session').then(r=>{if(alive)setAuthenticated(r.authenticated);}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[]);
  async function login(event){
    event.preventDefault();setBusy(true);setError('');
    const form=new FormData(event.currentTarget);
    try{await api('review-login','POST',{username:form.get('username'),password:form.get('password')});setAuthenticated(true);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function logout(){
    try{await api('review-logout','POST');setError('');setAuthenticated(false);}
    catch(e){window.alert(e.message);}
  }
  if(authenticated)return <App onLogout={logout}/>;
  return <div className="review-screen"><section className="review-card">
    <div className="review-brand"><span className="brand-mark"><Search size={25}/></span><strong>FindBack<small>Campus lost &amp; found</small></strong></div>
    <div className="review-lock"><ShieldCheck size={27}/></div>
    <h1>Project review sign in</h1><p>Use the demo credentials to access the project. Only fictional records belong in this workspace.</p>
    {error&&<div className="review-error" role="alert">{error}</div>}
    <form onSubmit={login}>
      <label>Username<input name="username" autoComplete="username" required maxLength={64}/></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={256}/></label>
      <button className="primary" disabled={busy||loading} type="submit">{loading?'Checking session…':busy?'Signing in…':'Sign in'} <ArrowRight size={17}/></button>
    </form>
  </section></div>;
}

import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import IssueList from './IssueList';
import IssueForm from './IssueForm';
import { Failure, Loading } from './Feedback';
import { api } from './api';
import './style.css';

function useResource(load, key) {
  const [state, setState] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    load(signal).then(data => {
      if (!signal.aborted) setState({ key, data });
    }).catch(error => {
      if (!signal.aborted) setState({ key, error: error.message });
    });
    return () => controller.abort();
  }, [key]);
  return state.key === key ? state : {};
}


import IssueDetail from './IssueDetail';
import { options } from './IssueForm';

function Dashboard() {
  const [page,setPage] = useState(1);
  const [filters,setFilters] = useState({});
  const [epoch,setEpoch] = useState(0);
  const detailRequest = useRef(null);
  const [opening,setOpening] = useState(null);
  const [selected,select] = useState(null);
  const [editing,edit] = useState(false);
  const [message,announce] = useState('');
  const refresh = () => setEpoch(value=>value+1);
  const stats = useResource(api.stats,epoch);
  const params = {...filters,page,limit:10};
  const list = useResource(signal=>api.list(params,signal),JSON.stringify([params,epoch]));
  const filtered = Object.keys(filters).length > 0;

  function filter(name,value) {
    const next = {...filters};
    if (value) next[name] = value;
    else delete next[name];
    setFilters(next);
    setPage(1);
  }
  async function openIssue(id) {
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setOpening({id});
    announce('');
    window.scrollTo(0,0);
    try {
      const {issue} = await api.detail(id,controller.signal);
      if (!controller.signal.aborted) show(issue);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error.status === 404) {
        show(null);
        announce('This issue is no longer available.');
        refresh();
      } else setOpening({id,error:error.message});
    }
  }

  function show(issue) {
    detailRequest.current?.abort();
    detailRequest.current = null;
    setOpening(null);
    select(issue);
    edit(false);
    announce('');
    window.scrollTo(0,0);
  }
  function finish(issue, notice) {
    const created = issue && !selected;
    if (created) setFilters({});
    if (!issue || created) setPage(1);
    show(issue);
    announce(notice ?? (created ? 'Issue created.' : issue ? 'Issue updated.' : 'Issue deleted.'));
    refresh();
  }

  return <main>
    <header><strong>DevTrack</strong><small>Local workspace</small></header>
    <div role="status">{message}</div>
    {opening ? <section className="panel">
      <button onClick={()=>{show(null); refresh();}}>← All issues</button>
      {opening.error ? <Failure message={opening.error} retry={()=>openIssue(opening.id)}/> :
        <p role="status">Loading issue…</p>}
    </section> : editing ? <IssueForm issue={selected} onSaved={finish} onCancel={latest=>{ show(latest); refresh(); }}/> :
      selected ? <IssueDetail issue={selected} onStart={()=>announce('')} onEdit={()=>{announce(''); edit(true);}} onLatest={select}
        onDeleted={notice=>finish(null,notice)} onClose={()=>{show(null); refresh(); }}/> : <>
      <section className="heading"><h1>Issue dashboard</h1>
        <button className="primary" onClick={()=>{edit(true); announce('');}}>+ New issue</button>
      </section>
      {stats.error ? <Failure message={stats.error} retry={refresh}/> : !stats.data ? <Loading/> :
        <dl>{Object.entries({ total:'All issues',open:'Open',inProgress:'In progress',resolved:'Resolved' })
          .map(([key,label])=><div key={key}><dt>{label}</dt><dd>{stats.data[key]}</dd></div>)}</dl>}
      <section className="panel">
        <h2>Issues</h2>
        <div className="filters">
          <input type="search" aria-label="Search issues" placeholder="Search title or description" maxLength={100}
            value={filters.q ?? ''} onChange={event=>filter('q',event.target.value)}/>
          {['status','priority','type'].map(name=><select key={name} aria-label={name} value={filters[name] ?? ''}
            onChange={event=>filter(name,event.target.value)}>
            <option value="">All {name === 'status' ? 'statuses' : name === 'priority' ? 'priorities' : 'types'}</option>
            {options[name].map(value=><option key={value}>{value}</option>)}
          </select>)}
        </div>
        {filtered && <button className="clear" onClick={()=>{setFilters({});setPage(1);}}>Clear filters</button>}
        {list.error ? <Failure message={list.error} retry={refresh}/> : !list.data ? <Loading/> :
          <IssueList {...list.data} onPage={setPage} onOpen={issue=>openIssue(issue._id)} filtered={filtered}/>}
      </section>
    </>}
  </main>;
}

createRoot(document.getElementById('root')).render(<Dashboard/>);

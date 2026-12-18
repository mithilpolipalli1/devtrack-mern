import React, { useState } from 'react';
import { api } from './api';
import { diagnostics } from './IssueForm';
import { Failure } from './Feedback';

export default function IssueDetail({ issue, onStart, onEdit, onClose, onDeleted, onLatest }) {
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [unconfirmed,setUnconfirmed] = useState(false);

  async function checkDeletion() {
    setBusy(true);
    try {
      const { issue: latest } = await api.detail(issue._id);
      onLatest(latest);
      setUnconfirmed(false);
      setError('Issue still exists. Review the latest version before confirming deletion again.');
    } catch (failure) {
      if (failure.status === 404) return onDeleted('Issue is no longer present.');
      setUnconfirmed(true);
      setError('Deletion unconfirmed. Retry checks the issue without deleting it again.');
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!window.confirm('Permanently delete “'+issue.title+'” and its history?')) return;
    onStart();
    setError('');
    setBusy(true);
    try {
      await api.remove(issue._id,issue.revision);
      onDeleted();
    } catch (failure) {
      if (failure.status === 404) onDeleted('Issue is no longer present.');
      else if (!failure.status || failure.status === 409 || failure.status >= 500) await checkDeletion();
      else setError(failure.message);
    } finally { setBusy(false); }
  }
  return <article className="panel">
    <button disabled={busy} onClick={onClose}>← All issues</button>
    <h1>{issue.title}</h1>
    <p>{issue.type} · {issue.status} · {issue.priority} priority · {issue.severity} severity</p>
    <h3>Description</h3><p>{issue.description}</p>
    {issue.type === 'Bug' && Object.entries(diagnostics).map(([field,label]) =>
      <section key={field}><h3>{label}</h3><p>{issue[field]}</p></section>)}
    <h2>Status history</h2>
    <ol>{issue.statusHistory.map((entry,index)=><li key={index}>
      {entry.from ?? 'Created'} → {entry.to}
      <time dateTime={entry.changedAt}>{new Date(entry.changedAt).toLocaleString()}</time>
    </li>)}</ol>
    {error && <Failure message={error} retry={unconfirmed && !busy ? checkDeletion : undefined}/>}
    {!unconfirmed && <footer><button className="error" disabled={busy} onClick={remove}>Delete issue</button>
      <button className="primary" disabled={busy} onClick={onEdit}>Edit issue</button></footer>}
  </article>;
}

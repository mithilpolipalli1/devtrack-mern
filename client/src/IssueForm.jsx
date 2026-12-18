import { reconcile } from './reconcile';
import React, { useRef, useState } from 'react';
import { api } from './api';
import { Failure } from './Feedback';

export const options = {
  type: ['Task','Bug'], priority: ['Low','Medium','High','Urgent'],
  severity: ['Minor','Moderate','Major','Critical'], status: ['Open','In Progress','Resolved']
};
export const diagnostics = { reproductionSteps:'Steps to reproduce', expectedBehavior:'Expected behavior', actualBehavior:'Actual behavior' };
const labels = { title:'Title', description:'Description', type:'Type', priority:'Priority', severity:'Severity', status:'Status', ...diagnostics };
const fields = Object.keys(labels);
const initial = { type:'Task', priority:'Medium', severity:'Moderate', status:'Open' };
const limit = name => name === 'title' ? 120 : name === 'description' ? 5000 : 2000;

export default function IssueForm({ issue, onSaved, onCancel }) {
  const [base,setBase] = useState(issue);
  const [draft,setDraft] = useState(issue ?? initial);
  const [errors,setErrors] = useState({});
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const [uncertain,setUncertain] = useState(false);
  const [conflicts,setConflicts] = useState([]);
  const [conversion,setConversion] = useState(false);
  const blocked = conversion || conflicts.length > 0;
  const key = useRef(null);
  const form = useRef(null);
  const visible = fields.filter(name => draft.type === 'Bug' || !(name in diagnostics));
  const removing = base?.type === 'Bug' && draft.type === 'Task';

  function invalid(problems) {
    setErrors(problems);
    const first = visible.find(name => problems[name]);
    if (first) requestAnimationFrame(() => form.current?.elements.namedItem(first)?.focus());
    else setMessage('Review the issue fields and try again.');
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || blocked) return;
    setMessage('');
    setErrors({});
    const changes = {}, problems = {};
    for (const name of visible) {
      const value = (draft[name] ?? '').trim();
      if (!value) problems[name] = labels[name] + ' is required.';
      else if (value.length > limit(name)) problems[name] = 'Use at most ' + limit(name) + ' characters.';
      if (value !== base?.[name]) changes[name] = value;
    }
    if (Object.keys(problems).length) return invalid(problems);
    if (!Object.keys(changes).length) return setMessage('No changes to save.');
    if (removing && !window.confirm('Remove all stored bug diagnostics and convert to a Task?')) return;
    setBusy(true);
    try {
      key.current ??= crypto.randomUUID();
      const result = base ? await api.update(base._id, changes, base.revision) : await api.create(changes,key.current);
      onSaved(result.issue);
    } catch (error) {
      const ambiguous = !error.status || error.status >= 500 || error.status < 400;
      if (base && (error.status === 409 || ambiguous)) {
        const prefix = ambiguous ? 'Save unconfirmed. ' : 'Another edit was saved. ';
        try {
          const { issue: latest } = await api.detail(base._id);
          const result = reconcile(base,draft,changes,latest,Object.keys(diagnostics));
          setBase(latest);
          setDraft(result.merged);
          setConflicts(result.conflicts);
          setConversion(result.incompatible);
          setMessage(prefix + (result.pending
            ? 'Review your changes against the latest version.'
            : 'The requested values are already present. No further save is needed.'));
        } catch {
          setMessage(prefix + 'Could not check the current issue. Your draft is retained. Retry when connected.');
        }
      } else if (error.fields) {
        setUncertain(false);
        invalid(error.fields);
      } else if (!base && ambiguous) {
        setUncertain(true);
        setMessage('Save unconfirmed. Retry this same submission to check it safely.');
      } else setMessage(error.message);
    } finally { setBusy(false); }
  }

  return <form ref={form} onSubmit={submit} noValidate>
    <h2>{base ? 'Edit issue' : 'New issue'}</h2>
    {message && <Failure message={message} />}
    {base && base !== issue && <details><summary>Compare latest saved values</summary>
      {fields.map(name => <p key={name}>{labels[name]} — {base[name] ?? '—'}</p>)}</details>}
    {conflicts.map(name => <section className="resolution" key={name}>
      <h3>Choose a value for {labels[name]}</h3>
      <p>Local: {draft[name]}</p><p>Server: {base[name]}</p>
      <button type="button" onClick={()=>setConflicts(conflicts.filter(item=>item!==name))}>Keep local {labels[name]}</button>
      <button type="button" onClick={()=>{
        setDraft({...draft,[name]:base[name]});
        setConflicts(conflicts.filter(item=>item!==name));
      }}>Use server {labels[name]}</button>
    </section>)}
    {conversion && <section className="resolution">
      <h3>This Bug is now a Task. Choose how to handle your draft.</h3>
      {Object.entries(diagnostics).map(([name,label])=><p key={name}>{label}: {draft[name]}</p>)}
      <button type="button" onClick={()=>{
        const next = {...draft};
        for (const name of Object.keys(diagnostics)) delete next[name];
        setDraft(next);
        setConversion(false);
      }}>Discard diagnostics</button>
      <button type="button" onClick={()=>{
        setDraft({...draft,type:'Bug'});
        setConversion(false);
      }}>Restore Bug</button>
    </section>}
    <fieldset disabled={busy || uncertain || blocked}>
      {visible.map(name => {
        const props = {
          id:name, name, required:true, value:draft[name] ?? '',
          'aria-invalid': Boolean(errors[name]), 'aria-describedby': errors[name] ? name+'-error' : undefined,
          onChange: event => {
            setDraft({...draft,[name]:event.target.value});
            setErrors({...errors,[name]:undefined});
          }
        };
        return <div key={name} className={options[name] ? 'choice' : 'wide'}>
          <label htmlFor={name}>{labels[name]}</label>
          {options[name] ? <select {...props}>{options[name].map(v=><option key={v}>{v}</option>)}</select> :
            name === 'title' ? <input {...props} maxLength={120}/> : <textarea {...props} maxLength={limit(name)}/>}
          {errors[name] && <small className="error" id={name+'-error'}>{errors[name]}</small>}
        </div>;
      })}
    </fieldset>
    {removing && <p className="error">Saving as Task removes all stored bug diagnostics.</p>}
    <footer><button type="button" disabled={busy} onClick={()=>{
      if (!uncertain || window.confirm('This issue may already exist. Leave this draft and check the list before creating another?')) onCancel(base);
    }}>Cancel</button>
    <button className="primary" disabled={busy || blocked}>{busy ? 'Saving…' : base ? 'Save changes' : 'Create issue'}</button></footer>
  </form>;
}

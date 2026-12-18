import React from 'react';

export default function IssueList({ issues, page, total, limit, onPage, onOpen, filtered }) {
  return <>
    <ul>
      {issues.map(issue => <li key={issue._id}>
        <div><small>{issue.type} · <b data-priority={issue.priority}>{issue.priority} priority</b></small>
          <h3><button className="title" onClick={()=>onOpen(issue)}>{issue.title}</button></h3></div>
        <span data-status={issue.status}>{issue.status}</span>
      </li>)}
    </ul>
    {!issues.length && <p>{filtered ? 'No matching issues. Try clearing filters.' : page > 1 ? 'No more issues.' : 'No issues yet. Create your first issue to start tracking work.'}</p>}
    {(page > 1 || total > limit) && <nav aria-label="Issue pages">
      <button disabled={page === 1} onClick={() => onPage(page - 1)}>Previous</button>
      Page {page}
      <button disabled={page * limit >= total} onClick={() => onPage(page + 1)}>Next</button>
    </nav>}
  </>;
}

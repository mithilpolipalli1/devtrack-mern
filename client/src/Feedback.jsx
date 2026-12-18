import React from 'react';

export function Loading() {
  return <p role="status">Loading workspace…</p>;
}

export function Failure({ message, retry }) {
  return <div role="alert">{message} {retry && <button onClick={retry}>Retry</button>}</div>;
}

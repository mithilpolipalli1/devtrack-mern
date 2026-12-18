// Compare only editable fields. Never copy a stale revision or history into a write.
export function reconcile(base, draft, changes, latest, diagnostics) {
  const merged = { ...latest };
  const conflicts = [];
  const incompatible = latest.type === 'Task' && draft.type === 'Bug' &&
    base.type === 'Bug' && diagnostics.some(name => name in changes);
  let pending = incompatible;
  for (const [name, value] of Object.entries(changes)) {
    if (latest[name] === value || (incompatible && diagnostics.includes(name))) continue;
    pending = true;
    merged[name] = value;
    if (latest[name] !== base[name]) conflicts.push(name);
  }
  if (incompatible) {
    for (const name of diagnostics) merged[name] = draft[name];
  }
  return { merged, conflicts, incompatible, pending };
}

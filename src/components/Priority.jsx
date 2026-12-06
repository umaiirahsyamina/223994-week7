import { PRIORITIES } from "../lib/validation";

export function PrioritySelect({ value, onChange, disabled, id, label = "Priority" }) {
  return (
    <label className="priority-select" htmlFor={id}>
      <span className="sr-only">{label}</span>
      <select id={id} className="field select" value={value} disabled={disabled}
        onChange={e => onChange(e.target.value)} aria-label={label}>
        {PRIORITIES.map(p => <option key={p} value={p}>{p} priority</option>)}
      </select>
    </label>
  );
}

export function PriorityBadge({ priority }) {
  return (
    <span className={`badge priority ${priority.toLowerCase()}`} title={`${priority} priority`}>
      <span className="priority-dot" aria-hidden="true" />
      {priority}
    </span>
  );
}

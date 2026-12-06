import { useState } from "react";
import { PlusIcon } from "./Icons";
import { PrioritySelect } from "./Priority";
import { validateTask, TITLE_MAX, DESCRIPTION_MAX, DEFAULT_PRIORITY } from "../lib/validation";

export default function AddTaskForm({ onAdd, inputRef, idPrefix = "new" }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState(DEFAULT_PRIORITY);
  const [showDescription, setShowDescription] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  const submit = async e => {
    e.preventDefault();
    const problem = validateTask(title, description);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setAdding(true);
    const ok = await onAdd({ title: title.trim(), description: description.trim(), priority });
    setAdding(false);
    if (ok) {
      setTitle("");
      setDescription("");
      setPriority(DEFAULT_PRIORITY);
      setShowDescription(false);
    }
  };

  const titleLen = title.trim().length;
  const descLen = description.trim().length;

  return (
    <form className="add-form" onSubmit={submit} noValidate>
      <div className="add-row">
        <div className="add-input">
          <input id={`${idPrefix}-title`} ref={inputRef} className={`field${error ? " invalid" : ""}`} value={title}
            maxLength={TITLE_MAX} disabled={adding} placeholder="What do you need to do?"
            aria-label="New task title" aria-invalid={!!error}
            aria-describedby={error ? `${idPrefix}-error` : undefined}
            onChange={e => { setTitle(e.target.value); if (error) setError(""); }} />
          <span className={`counter${titleLen > TITLE_MAX - 10 ? " warn" : ""}`}>{titleLen}/{TITLE_MAX}</span>
        </div>
        <PrioritySelect id={`${idPrefix}-priority`} value={priority} onChange={setPriority} disabled={adding}
          label="New task priority" />
        <button className="btn btn-primary" type="submit" disabled={adding} aria-busy={adding}>
          {adding ? <><span className="spinner" /> Adding…</> : <><PlusIcon /> Add Task</>}
        </button>
      </div>

      {showDescription ? (
        <div className="add-desc">
          <textarea className="field textarea" rows={3} value={description} maxLength={DESCRIPTION_MAX}
            disabled={adding} placeholder="Description (optional)" aria-label="New task description"
            onChange={e => setDescription(e.target.value)} />
          <span className={`counter bottom${descLen > DESCRIPTION_MAX - 25 ? " warn" : ""}`}>
            {descLen}/{DESCRIPTION_MAX}
          </span>
        </div>
      ) : (
        <button type="button" className="link-btn add-desc-toggle" onClick={() => setShowDescription(true)}>
          + Add a description
        </button>
      )}

      {error && <p id={`${idPrefix}-error`} className="field-error" role="alert">{error}</p>}
    </form>
  );
}

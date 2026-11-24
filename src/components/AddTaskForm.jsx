import { useState } from "react";
import { PlusIcon } from "./Icons";

export default function AddTaskForm({ onAdd, inputRef }) {
  const [title, setTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const trimmed = title.trim();

  const submit = async e => {
    e.preventDefault();
    if (!trimmed) return;
    setAdding(true);
    const ok = await onAdd(title);
    if (ok) setTitle("");
    setAdding(false);
  };

  return (
    <form className="add-row" onSubmit={submit}>
      <div className="add-input">
        <input ref={inputRef} className="field" value={title} maxLength={100}
          onChange={e => setTitle(e.target.value)} placeholder="What do you need to do?" aria-label="New task title" />
        <span className={`counter${trimmed.length > 90 ? " warn" : ""}`}>{trimmed.length}/100</span>
      </div>
      <button className="btn btn-primary" type="submit" disabled={adding || !trimmed}>
        {adding ? <span className="spinner" /> : <><PlusIcon /> Add Task</>}
      </button>
    </form>
  );
}

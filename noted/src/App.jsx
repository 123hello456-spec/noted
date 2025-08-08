import React, { useEffect, useRef, useState } from "react";

export default function App() {
  // --- State ---
  const [entries, setEntries] = useState(() => {
    try { return JSON.parse(localStorage.getItem("bubbleEntries") || "[]"); }
    catch { return []; }
  });
  const [input, setInput] = useState("");
  const [selectedTags, setSelectedTags] = useState([]);
  const [sortByTag, setSortByTag] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [typeFilter, setTypeFilter] = useState("all"); // all | notes | tasks
  const [statusFilter, setStatusFilter] = useState("all"); // all | incomplete | completed (tasks only)
  const [statusSort, setStatusSort] = useState("none"); // none | incompleteFirst | completedFirst

  // edit mode
  const [editingId, setEditingId] = useState(null);
  const [draftText, setDraftText] = useState("");

  const inputRef = useRef(null);

  // persist
  useEffect(() => {
    localStorage.setItem("bubbleEntries", JSON.stringify(entries));
  }, [entries]);

  // one-time migration to clean blank tags
  useEffect(() => {
    setEntries(prev =>
      prev.map(e => ({
        ...e,
        tags: Array.from(
          new Set((e.tags || []).map(t => (t || "").trim()).filter(Boolean))
        ),
        completed: !!e.completed,
      }))
    );
  }, []);

  // --- Helpers ---
  function extractTags(text) {
    return Array.from(new Set(
      (text.match(/#[\w-]+/g) || [])
        .map(t => t.slice(1).trim())
        .filter(Boolean)
    ));
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!input.trim()) return;
    const isTask = input.startsWith("/task") || input.startsWith("-") || input.startsWith("\t");
    const text = isTask ? input.replace(/^(\t|\-|\/task)\s*/, "") : input;
    const tags = extractTags(text);
    const item = {
      id: Date.now(),
      type: isTask ? "task" : "note",
      text,
      tags,
      createdAt: new Date().toISOString(),
      completed: false,
      completedAt: null,
    };
    setEntries(prev => [item, ...prev]);
    setInput("");
  }

  function toggleTagFilter(tag) {
    setSelectedTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  }

  function startEdit(entry) {
    setEditingId(entry.id);
    setDraftText(entry.text);
  }
  function cancelEdit() {
    setEditingId(null);
    setDraftText("");
  }
  function saveEdit(id) {
    setEntries(prev => prev.map(e =>
      e.id === id ? { ...e, text: draftText, tags: extractTags(draftText) } : e
    ));
    setEditingId(null);
    setDraftText("");
  }
  function deleteEntry(id) {
    setEntries(prev => prev.filter(e => e.id !== id));
  }
  function toggleType(id) {
    setEntries(prev => prev.map(e =>
      e.id === id ? { ...e, type: e.type === "task" ? "note" : "task" } : e
    ));
  }

  function toggleComplete(id) {
    setEntries(prev => prev.map(e => {
      if (e.id !== id) return e;
      const nowCompleted = !e.completed;
      return {
        ...e,
        completed: nowCompleted,
        completedAt: nowCompleted ? new Date().toISOString() : null,
      };
    }));
  }

  // --- Filtering pipeline ---
  const uniqueTags = Array.from(
    new Set((entries || []).flatMap(e => e.tags || []))
  ).filter(Boolean);

  const byTags = selectedTags.length
    ? entries.filter(e => e.tags.some(tag => selectedTags.includes(tag)))
    : entries;

  const byDate = selectedDate
    ? byTags.filter(e => e.createdAt.slice(0, 10) === selectedDate)
    : byTags;

  const byType = typeFilter === "all"
    ? byDate
    : byDate.filter(e => (typeFilter === "notes" ? e.type === "note" : e.type === "task"));

  const byStatus = statusFilter === "all"
    ? byType
    : byType.filter(e => e.type !== "task" ? true
        : (statusFilter === "completed" ? e.completed : !e.completed));

  let view = [...byStatus];

  // --- Sorting ---
  if (sortByTag) {
    view.sort((a, b) => (a.tags[0] || "").localeCompare(b.tags[0] || ""));
  } else if (statusSort !== "none") {
    const weight = (e) => {
      if (e.type !== "task") return 1;
      return statusSort === "incompleteFirst" ? (e.completed ? 2 : 0) : (e.completed ? 0 : 2);
    };
    view.sort((a, b) => weight(a) - weight(b));
  }

  // --- UI ---
  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <div className="max-w-4xl mx-auto mb-3">
        <div className="text-3xl font-extrabold tracking-tight">Noted</div>
      </div>

      <form onSubmit={handleSubmit} className="max-w-4xl mx-auto mb-2 flex gap-2">
        <textarea
          ref={inputRef}
          className="flex-1 border rounded-xl p-3 shadow-sm focus:outline-none resize-none bg-white"
          placeholder="Type a note. Start with /task, - or press Tab to make a task. Use #tag. Shift+Enter=new line, Enter=save."
          value={input}
          onChange={e => setInput(e.target.value)}
          rows={3}
          onKeyDown={e => {
            if (e.key === "Enter" && e.shiftKey) return;
            if (e.key === "Enter") { e.preventDefault(); handleSubmit(e); }
            if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); setInput(prev => "\t" + prev); }
          }}
        />
        <button className="px-4 py-2 bg-neutral-900 text-white rounded-xl" type="submit">Add</button>
      </form>

      <div className="max-w-4xl mx-auto text-xs text-neutral-500 mb-4">
        Tip: Click tag chips to filter. Use the date picker to view a single day. Toggle “Sort: Tag” to group by tag.
      </div>

      {/* Filters Row */}
      <div className="max-w-4xl mx-auto mb-4 flex flex-wrap gap-2 items-center">
        {uniqueTags.map(tag => (
          <button
            key={tag}
            onClick={() => toggleTagFilter(tag)}
            className={\`px-3 py-1 rounded-full border \${selectedTags.includes(tag) ? "bg-neutral-900 text-white" : "bg-white"}\`}
            title={\`Filter by #\${tag}\`}
          >
            #{tag}
          </button>
        ))}

        <button
          onClick={() => setSortByTag(prev => !prev)}
          className="px-3 py-1 rounded-full border bg-white"
        >
          {sortByTag ? "Sort: Tag ↑" : "Sort: None"}
        </button>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-3 py-1 rounded-full border bg-white"
        />
        {selectedDate && (
          <button
            onClick={() => setSelectedDate("")}
            className="px-3 py-1 rounded-full border bg-white"
          >
            Clear Date
          </button>
        )}

        <div className="ml-auto flex gap-1">
          <button
            className={\`px-3 py-1 rounded-full border \${typeFilter === "all" ? "bg-neutral-900 text-white" : "bg-white"}\`}
            onClick={() => setTypeFilter("all")}
          >All</button>
          <button
            className={\`px-3 py-1 rounded-full border \${typeFilter === "notes" ? "bg-neutral-900 text-white" : "bg-white"}\`}
            onClick={() => setTypeFilter("notes")}
          >Notes</button>
          <button
            className={\`px-3 py-1 rounded-full border \${typeFilter === "tasks" ? "bg-neutral-900 text-white" : "bg-white"}\`}
            onClick={() => setTypeFilter("tasks")}
          >Tasks</button>
        </div>
      </div>
    </div>
  );
}

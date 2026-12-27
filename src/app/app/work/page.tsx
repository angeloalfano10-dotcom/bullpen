"use client";

import * as React from "react";
import Link from "next/link";
import { useApp } from "@/components/app";
import { TaskCard } from "@/components/task-card";

export default function Work() {
  const { state, act } = useApp();
  const [target, setTarget] = React.useState("");
  React.useEffect(() => {
    const hash = window.location.hash.slice(1);
    setTarget(hash);
    if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
  }, []);

  return (
    <>
      <h1 className="text-5xl">Files</h1>
      <p className="mt-2 text-muted">Everything your team has written for you.</p>
      <div className="mt-8 space-y-3">
        {state.tasks.map((task, i) => <TaskCard key={`${task.id}${target}`} task={task} startOpen={task.id === target} index={i} />)}
        {state.tasks.length === 0 && (
          <div className="card p-8 text-center">
            <p className="text-muted">Nothing yet. Open your plan and have the team make the first piece.</p>
            <Link className="btn mt-4" href="/app/plan">Go to your plan</Link>
          </div>
        )}
      </div>
      <button className="mt-12 cursor-pointer text-sm text-muted underline"
        onClick={() => confirm("Start over? This deletes your plan, customers, quotes, chats, files and page.") && act({ type: "reset" })}>
        Start over with another business
      </button>
    </>
  );
}

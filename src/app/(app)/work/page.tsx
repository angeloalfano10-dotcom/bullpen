"use client";

import * as React from "react";
import Link from "next/link";
import { useApp } from "@/components/app";
import { TaskCard } from "@/components/task-card";

export default function Work() {
  const { state, act } = useApp();
  const [target, setTarget] = React.useState("");
  React.useEffect(() => setTarget(window.location.hash.slice(1)), []);

  return (
    <>
      <h1 className="title text-5xl">Work</h1>
      <p className="mt-2 text-muted">Everything your team has written for you.</p>
      <div className="mt-8 space-y-3">
        {state.tasks.map((task, i) => <TaskCard key={`${task.id}${target}`} task={task} startOpen={task.id === target} index={i} />)}
        {state.tasks.length === 0 && (
          <div className="card p-8 text-center">
            <p className="text-muted">Nothing yet. Start the next step on your path.</p>
            <Link className="btn mt-4" href="/">Go to Home</Link>
          </div>
        )}
      </div>
      <button className="mt-12 cursor-pointer text-sm text-muted underline"
        onClick={() => confirm("Start over? This deletes your business, chats, work and page.") && act({ type: "reset" })}>
        Start over with a new business
      </button>
    </>
  );
}

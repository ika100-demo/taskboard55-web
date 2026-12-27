import { addTask } from "@/app/actions";
import { listTasks } from "@/lib/tasks/api";

import { TaskForm } from "./_components/task-form";
import { TaskList } from "./_components/task-list";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const result = await listTasks();

  return (
    <main id="main-content">
      <div className="section-head">
        <h1 className="section-title">Task board</h1>
        <p className="lead">Note a task and find it again later.</p>
      </div>

      <section className="section" aria-labelledby="tasks-title">
        <div className="section-head">
          <h2 id="tasks-title" className="section-title">
            Tasks
          </h2>
        </div>
        <TaskList result={result} />
      </section>

      <section className="section" aria-labelledby="add-title">
        <div className="section-head">
          <h2 id="add-title" className="section-title">
            Add a task
          </h2>
        </div>
        <TaskForm action={addTask} />
      </section>
    </main>
  );
}

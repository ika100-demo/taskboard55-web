import { EMPTY_TEXT, LOAD_ERROR } from "@/lib/tasks/messages";
import type { ListResult } from "@/lib/tasks/types";

export function TaskList({ result }: { result: ListResult }) {
  if (!result.ok) return <p role="alert">{LOAD_ERROR}</p>;
  if (result.tasks.length === 0) return <p>{EMPTY_TEXT}</p>;
  return (
    <ol className="task-list">
      {result.tasks.map((task) => (
        <li key={task.id}>
          <span className="task-title">{task.title}</span>
          {task.due_date !== null && (
            <span className="task-due">
              Due <time dateTime={task.due_date}>{task.due_date}</time>
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

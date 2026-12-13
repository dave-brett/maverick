export type TaskStatus = "Todo" | "Complete" | "Late";
export type RecurrenceInterval = "weekly" | "monthly" | "quarterly";

export interface Task {
  id: number;
  title: string;
  description: string | null;
  due_date: string;
  status: TaskStatus;
  is_recurring: boolean;
  recurrence_interval: RecurrenceInterval | null;
  created_date: string;
  updated_date: string;
}

export interface TaskUpdateInput {
  title?: string;
  description?: string;
  due_date?: string;
  status?: "Todo" | "Complete";
  is_recurring?: boolean;
  recurrence_interval?: RecurrenceInterval | null;
}

const BASE = "/api";

async function unwrap<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `request failed: ${res.status}`;
    try {
      const body = await res.json();
      detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail ?? body);
    } catch {
      // response had no JSON body
    }
    throw new Error(detail);
  }
  return res.json();
}

export function listTasks(date: string): Promise<Task[]> {
  return fetch(`${BASE}/tasks?date=${date}`).then(unwrap<Task[]>);
}

export function createTask(input: {
  title: string;
  due_date: string;
  description?: string;
  is_recurring?: boolean;
  recurrence_interval?: RecurrenceInterval | null;
}): Promise<Task> {
  return fetch(`${BASE}/tasks`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  }).then(unwrap<Task>);
}

export function updateTask(id: number, patch: TaskUpdateInput): Promise<Task> {
  return fetch(`${BASE}/tasks/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  }).then(unwrap<Task>);
}

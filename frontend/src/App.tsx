import { useCallback, useEffect, useMemo, useState } from "react";
import { Container, Box, Button, Alert, CircularProgress, Stack } from "@mui/material";
import DayNav from "./DayNav";
import TaskCard from "./TaskCard";
import TaskDialog from "./TaskDialog";
import NewTaskDialog from "./NewTaskDialog";
import { listTasks, updateTask, createTask, type Task, type RecurrenceInterval } from "./api";
import { startOfDay, addDays, toISODate, formatCardTitle } from "./dateUtils";

const WINDOW_DAYS = 5;

export default function App() {
  const windowStart = useMemo(() => startOfDay(new Date()), []);
  const [dayOffset, setDayOffset] = useState(0);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [newTaskOpen, setNewTaskOpen] = useState(false);

  const currentDate = addDays(windowStart, dayOffset);
  const isoDate = toISODate(currentDate);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    listTasks(isoDate)
      .then(setTasks)
      .catch((err) => setError(err instanceof Error ? err.message : "failed to load tasks"))
      .finally(() => setLoading(false));
  }, [isoDate]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function goPrev() {
    setDayOffset((o) => (o - 1 + WINDOW_DAYS) % WINDOW_DAYS);
  }
  function goNext() {
    setDayOffset((o) => (o + 1) % WINDOW_DAYS);
  }
  function goToday() {
    setDayOffset(0);
  }

  async function handleToggleComplete(task: Task) {
    const nextStatus = task.status === "Complete" ? "Todo" : "Complete";
    try {
      await updateTask(task.id, { status: nextStatus });
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to update task");
    }
  }

  async function handleSaveTask(
    id: number,
    patch: {
      title: string;
      description: string;
      due_date: string;
      status: "Todo" | "Complete";
      is_recurring: boolean;
      recurrence_interval: RecurrenceInterval | null;
    },
  ) {
    await updateTask(id, patch);
    refresh();
  }

  async function handleCreateTask(input: {
    title: string;
    due_date: string;
    description?: string;
    is_recurring?: boolean;
    recurrence_interval?: RecurrenceInterval | null;
  }) {
    await createTask(input);
    refresh();
  }

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack direction="row" sx={{ mb: 2, justifyContent: "flex-end" }}>
        <Button variant="outlined" onClick={() => setNewTaskOpen(true)}>
          + Add task
        </Button>
      </Stack>
      <DayNav onPrev={goPrev} onNext={goNext} onToday={goToday} isToday={dayOffset === 0} />
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <TaskCard
          title={formatCardTitle(currentDate)}
          tasks={tasks}
          onToggleComplete={handleToggleComplete}
          onOpen={setActiveTask}
        />
      )}
      <TaskDialog task={activeTask} onClose={() => setActiveTask(null)} onSave={handleSaveTask} />
      <NewTaskDialog open={newTaskOpen} onClose={() => setNewTaskOpen(false)} onCreate={handleCreateTask} />
    </Container>
  );
}

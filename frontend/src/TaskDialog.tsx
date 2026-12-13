import { useEffect, useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Button,
  Stack,
  Alert,
} from "@mui/material";
import type { Task, RecurrenceInterval } from "./api";
import { toISODate, addDays } from "./dateUtils";
import RecurrenceFields from "./RecurrenceFields";

interface TaskDialogProps {
  task: Task | null;
  onClose: () => void;
  onSave: (
    id: number,
    patch: {
      title: string;
      description: string;
      due_date: string;
      status: "Todo" | "Complete";
      is_recurring: boolean;
      recurrence_interval: RecurrenceInterval | null;
    },
  ) => Promise<void>;
}

// status=Todo requires due_date >= today; stale due_dates get bumped to today+1d.
function resolveDueDateForStatus(status: "Todo" | "Complete", currentDueDate: string): { dueDate: string; autoAdjusted: boolean } {
  const today = toISODate(new Date());
  if (status === "Todo" && currentDueDate < today) {
    return { dueDate: toISODate(addDays(new Date(), 1)), autoAdjusted: true };
  }
  return { dueDate: currentDueDate, autoAdjusted: false };
}

export default function TaskDialog({ task, onClose, onSave }: TaskDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<"Todo" | "Complete">("Todo");
  const [autoAdjusted, setAutoAdjusted] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceInterval, setRecurrenceInterval] = useState<RecurrenceInterval | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description ?? "");
    const initialStatus = task.status === "Late" ? "Todo" : task.status;
    setStatus(initialStatus);
    const { dueDate: resolvedDueDate, autoAdjusted: resolvedAutoAdjusted } = resolveDueDateForStatus(initialStatus, task.due_date);
    setDueDate(resolvedDueDate);
    setAutoAdjusted(resolvedAutoAdjusted);
    setIsRecurring(task.is_recurring);
    setRecurrenceInterval(task.recurrence_interval);
    setError(null);
  }, [task]);

  if (!task) return null;

  function handleStatusChange(next: "Todo" | "Complete") {
    setStatus(next);
    const { dueDate: resolvedDueDate, autoAdjusted: resolvedAutoAdjusted } = resolveDueDateForStatus(next, dueDate);
    setDueDate(resolvedDueDate);
    setAutoAdjusted(resolvedAutoAdjusted);
  }

  async function handleSave() {
    if (!task) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(task.id, { title, description, due_date: dueDate, status, is_recurring: isRecurring, recurrence_interval: recurrenceInterval });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to save task");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={Boolean(task)} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Task details</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {task.status === "Late" && (
            <Alert severity="warning">This task is overdue. Mark it Complete or set a new due date.</Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} slotProps={{ htmlInput: { maxLength: 140 } }} fullWidth />
          <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} multiline minRows={3} fullWidth />
          <TextField
            label="Due date"
            type="date"
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              setAutoAdjusted(false);
            }}
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: autoAdjusted ? { style: { color: "#e65100", fontSize: "1.1rem", fontWeight: 600 } } : {},
            }}
            fullWidth
          />
          <TextField select label="Status" value={status} onChange={(e) => handleStatusChange(e.target.value as "Todo" | "Complete")} fullWidth>
            <MenuItem value="Todo">Todo</MenuItem>
            <MenuItem value="Complete">Complete</MenuItem>
          </TextField>
          <RecurrenceFields
            isRecurring={isRecurring}
            interval={recurrenceInterval}
            onChange={(next, nextInterval) => {
              setIsRecurring(next);
              setRecurrenceInterval(nextInterval);
            }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={handleSave} variant="contained" disabled={saving}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}

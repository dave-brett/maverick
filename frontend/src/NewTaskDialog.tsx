import { useState } from "react";
import { Dialog, DialogTitle, DialogContent, DialogActions, TextField, Button, Stack, Alert } from "@mui/material";
import RecurrenceFields from "./RecurrenceFields";
import type { RecurrenceInterval } from "./api";

interface NewTaskDialogProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    due_date: string;
    description?: string;
    is_recurring?: boolean;
    recurrence_interval?: RecurrenceInterval | null;
  }) => Promise<void>;
}

export default function NewTaskDialog({ open, onClose, onCreate }: NewTaskDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceInterval, setRecurrenceInterval] = useState<RecurrenceInterval | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function reset() {
    setTitle("");
    setDescription("");
    setDueDate("");
    setIsRecurring(false);
    setRecurrenceInterval(null);
    setError(null);
  }

  async function handleCreate() {
    setSaving(true);
    setError(null);
    try {
      await onCreate({
        title,
        due_date: dueDate,
        description: description || undefined,
        is_recurring: isRecurring,
        recurrence_interval: recurrenceInterval,
      });
      reset();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to create task");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>New task</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} slotProps={{ htmlInput: { maxLength: 140 } }} fullWidth autoFocus />
          <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} multiline minRows={2} fullWidth />
          <TextField
            label="Due date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
          />
          <RecurrenceFields isRecurring={isRecurring} interval={recurrenceInterval} onChange={(next, nextInterval) => { setIsRecurring(next); setRecurrenceInterval(nextInterval); }} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button
          onClick={() => {
            reset();
            onClose();
          }}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button onClick={handleCreate} variant="contained" disabled={saving || !title || !dueDate}>
          Create
        </Button>
      </DialogActions>
    </Dialog>
  );
}

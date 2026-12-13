import { FormControlLabel, Switch, TextField, MenuItem, Stack } from "@mui/material";
import type { RecurrenceInterval } from "./api";

interface RecurrenceFieldsProps {
  isRecurring: boolean;
  interval: RecurrenceInterval | null;
  onChange: (isRecurring: boolean, interval: RecurrenceInterval | null) => void;
}

export default function RecurrenceFields({ isRecurring, interval, onChange }: RecurrenceFieldsProps) {
  return (
    <Stack spacing={1}>
      <FormControlLabel
        control={
          <Switch
            checked={isRecurring}
            onChange={(e) => onChange(e.target.checked, e.target.checked ? (interval ?? "weekly") : null)}
          />
        }
        label="Repeats"
      />
      {isRecurring && (
        <TextField
          select
          label="Interval"
          value={interval ?? "weekly"}
          onChange={(e) => onChange(true, e.target.value as RecurrenceInterval)}
          fullWidth
        >
          <MenuItem value="weekly">Weekly</MenuItem>
          <MenuItem value="monthly">Monthly</MenuItem>
          <MenuItem value="quarterly">Quarterly</MenuItem>
        </TextField>
      )}
    </Stack>
  );
}

import { Card, CardHeader, List, ListItemButton, ListItemIcon, ListItemText, Checkbox, Typography, Stack } from "@mui/material";
import RepeatIcon from "@mui/icons-material/Repeat";
import type { Task } from "./api";

interface TaskCardProps {
  title: string;
  tasks: Task[];
  onToggleComplete: (task: Task) => void;
  onOpen: (task: Task) => void;
}

function statusSx(status: Task["status"]) {
  if (status === "Late") {
    return { color: "error.main", fontWeight: 700, fontSize: "1.1rem" };
  }
  if (status === "Complete") {
    return { color: "success.main", textDecoration: "line-through" };
  }
  return {};
}

export default function TaskCard({ title, tasks, onToggleComplete, onOpen }: TaskCardProps) {
  return (
    <Card>
      <CardHeader title={title} action={<Typography color="text.secondary" sx={{ mr: 2, mt: 2 }}>{tasks.length} tasks</Typography>} />
      {tasks.length === 0 ? (
        <Typography sx={{ px: 2, pb: 2 }} color="text.secondary">
          No tasks due.
        </Typography>
      ) : (
        <List disablePadding>
          {tasks.map((task) => (
            <ListItemButton key={task.id} onClick={() => onOpen(task)} divider>
              <ListItemIcon>
                <Checkbox
                  edge="start"
                  checked={task.status === "Complete"}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => onToggleComplete(task)}
                />
              </ListItemIcon>
              <ListItemText
                slotProps={{ primary: { sx: statusSx(task.status) } }}
                primary={
                  <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                    <span>{task.title}</span>
                    {task.is_recurring && <RepeatIcon fontSize="inherit" color="action" />}
                  </Stack>
                }
              />
            </ListItemButton>
          ))}
        </List>
      )}
    </Card>
  );
}

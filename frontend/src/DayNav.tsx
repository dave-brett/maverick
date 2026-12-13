import ArrowBackIosNewIcon from "@mui/icons-material/ArrowBackIosNew";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import { IconButton, Stack, Button } from "@mui/material";

interface DayNavProps {
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  isToday: boolean;
}

export default function DayNav({ onPrev, onNext, onToday, isToday }: DayNavProps) {
  return (
    <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: "center", justifyContent: "center" }}>
      <IconButton aria-label="previous day" onClick={onPrev}>
        <ArrowBackIosNewIcon fontSize="small" />
      </IconButton>
      <Button variant={isToday ? "contained" : "outlined"} onClick={onToday} size="small">
        Today
      </Button>
      <IconButton aria-label="next day" onClick={onNext}>
        <ArrowForwardIosIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}

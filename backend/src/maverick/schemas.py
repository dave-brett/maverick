from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator

RecurrenceInterval = Literal["weekly", "monthly", "quarterly"]


class TaskCreate(BaseModel):
    title: str = Field(max_length=140)
    due_date: date
    description: str | None = None
    is_recurring: bool = False
    recurrence_interval: RecurrenceInterval | None = None

    @model_validator(mode="after")
    def _check_recurrence(self) -> "TaskCreate":
        if self.is_recurring and self.recurrence_interval is None:
            raise ValueError("recurrence_interval is required when is_recurring is true")
        if not self.is_recurring and self.recurrence_interval is not None:
            raise ValueError("recurrence_interval must be omitted when is_recurring is false")
        return self


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=140)
    description: str | None = None
    due_date: date | None = None
    status: Literal["Todo", "Complete"] | None = None
    is_recurring: bool | None = None
    recurrence_interval: RecurrenceInterval | None = None

    @model_validator(mode="after")
    def _check_recurrence(self) -> "TaskUpdate":
        if self.is_recurring is True and self.recurrence_interval is None:
            raise ValueError("recurrence_interval is required when is_recurring is set to true")
        if self.is_recurring is False and self.recurrence_interval is not None:
            raise ValueError("recurrence_interval must be omitted when is_recurring is set to false")
        return self


class TaskOut(BaseModel):
    id: int
    title: str
    description: str | None
    due_date: date
    status: Literal["Todo", "Complete", "Late"]
    is_recurring: bool
    recurrence_interval: RecurrenceInterval | None
    created_date: datetime
    updated_date: datetime

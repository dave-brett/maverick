from datetime import date as date_type

from fastapi import FastAPI, HTTPException, Query

from . import db
from .schemas import TaskCreate, TaskOut, TaskUpdate

app = FastAPI(title="Maverick API")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/tasks", response_model=TaskOut, status_code=201)
def create_task(payload: TaskCreate) -> dict:
    if payload.due_date < date_type.today():
        raise HTTPException(status_code=400, detail="due_date must be >= today")
    conn = db.get_connection()
    return db.create_task(
        conn,
        payload.title,
        payload.due_date,
        payload.description,
        is_recurring=payload.is_recurring,
        recurrence_interval=payload.recurrence_interval,
    )


@app.get("/tasks", response_model=list[TaskOut])
def list_tasks(for_date: date_type = Query(default_factory=date_type.today, alias="date")) -> list[dict]:
    conn = db.get_connection()
    return db.list_tasks_for_date(conn, for_date)


@app.get("/tasks/{task_id}", response_model=TaskOut)
def get_task(task_id: int) -> dict:
    conn = db.get_connection()
    task = db.get_task(conn, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="task not found")
    return task


@app.patch("/tasks/{task_id}", response_model=TaskOut)
def update_task(task_id: int, payload: TaskUpdate) -> dict:
    conn = db.get_connection()
    try:
        task = db.update_task(
            conn,
            task_id,
            title=payload.title,
            description=payload.description,
            due_date=payload.due_date,
            status=payload.status,
            is_recurring=payload.is_recurring,
            recurrence_interval=payload.recurrence_interval,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if task is None:
        raise HTTPException(status_code=404, detail="task not found")
    return task

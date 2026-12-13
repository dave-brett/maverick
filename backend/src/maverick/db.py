import random
import sqlite3
import threading
from datetime import date as date_type
from datetime import timedelta

STATUS_TODO = 1
STATUS_COMPLETE = 2
STATUS_LATE = 3
STATUS_NAMES = {STATUS_TODO: "Todo", STATUS_COMPLETE: "Complete", STATUS_LATE: "Late"}
STATUS_IDS = {name: id_ for id_, name in STATUS_NAMES.items()}

SCHEMA = """
CREATE TABLE status_lut (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL UNIQUE
);

CREATE TABLE tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL CHECK (length(title) <= 140),
    description TEXT,
    due_date TEXT NOT NULL,
    status_id INTEGER NOT NULL DEFAULT 1 REFERENCES status_lut(id),
    is_recurring INTEGER NOT NULL DEFAULT 0,
    recurrence_interval TEXT,
    created_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now')),
    updated_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now'))
);

CREATE TRIGGER trg_tasks_updated_date
AFTER UPDATE ON tasks
FOR EACH ROW
WHEN NEW.updated_date IS OLD.updated_date
BEGIN
    UPDATE tasks SET updated_date = strftime('%Y-%m-%dT%H:%M:%f', 'now') WHERE id = NEW.id;
END;
"""

AIRLINE_TASKS = [
    ("Pre-flight walkaround inspection - N2214M", "Check tires, control surfaces, and fluid levels before departure."),
    ("File flight plan for charter run", "Submit route and fuel load to dispatch."),
    ("Replace brake pads - N884RT", "Worn past limit on last inspection, parts on order."),
    ("Order replacement altimeter", "Current unit failed calibration check."),
    ("Count hydraulic fluid stock", "Cycle count for quarterly audit."),
    ("Restock de-icing fluid", "Below reorder threshold in parts room B."),
    ("Pick up expedited part shipment", "Landing gear bushing arriving via overnight freight."),
    ("Log engine oil change - N7741K", "Record hours and oil analysis results."),
    ("Review weather briefing for morning run", "Check for icing and crosswind advisories."),
    ("Update aircraft logbook entries", "Enter last week's maintenance actions."),
    ("Verify parts bin labeling", "Audit flagged mislabeled bin in storage row 4."),
    ("Schedule annual inspection - N2214M", "Due within 30 days, coordinate with A&P."),
    ("Submit fuel reconciliation report", "Match fuel truck logs against invoices."),
    ("Inspect tie-down straps", "Check for fraying before next charter."),
    ("Confirm passenger manifest", "Verify weight and balance for afternoon flight."),
    ("Clean and inspect spark plugs - N884RT", "Routine 100-hour maintenance item."),
    ("Reorder shop rags and gloves", "Consumables running low in hangar."),
    ("Calibrate torque wrench", "Annual calibration due."),
    ("Check NOTAMs for destination airport", "Review before flight release."),
    ("Return core charge on starter motor", "Ship old unit back to vendor for credit."),
]

_lock = threading.Lock()
_conn: sqlite3.Connection | None = None


def _seed_demo_tasks(conn: sqlite3.Connection) -> None:
    random.seed(42)
    today = date_type.today()
    day_weights = [5, 3, 1, 4, 2]
    rows = []
    for _ in range(50):
        title, description = random.choice(AIRLINE_TASKS)
        day_offset = random.choices(range(5), weights=day_weights, k=1)[0]
        due = today + timedelta(days=day_offset)
        rows.append((title, description, due.isoformat()))
    conn.executemany("INSERT INTO tasks (title, description, due_date) VALUES (?, ?, ?)", rows)


def _build_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    conn.executemany("INSERT INTO status_lut (id, title) VALUES (?, ?)", STATUS_NAMES.items())
    _seed_demo_tasks(conn)
    conn.commit()
    return conn


def get_connection() -> sqlite3.Connection:
    global _conn
    if _conn is None:
        with _lock:
            if _conn is None:
                _conn = _build_connection()
    return _conn


def _row_to_dict(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "due_date": row["due_date"],
        "status": STATUS_NAMES[row["status_id"]],
        "is_recurring": bool(row["is_recurring"]),
        "recurrence_interval": row["recurrence_interval"],
        "created_date": row["created_date"],
        "updated_date": row["updated_date"],
    }


def _advance_due_date(current_due: date_type, interval: str) -> date_type:
    if interval == "weekly":
        return current_due + timedelta(days=7)
    if interval == "monthly":
        year, month = current_due.year, current_due.month + 1
        if month > 12:
            year, month = year + 1, 1
        return date_type(year, month, 1)
    if interval == "quarterly":
        quarter_start_months = (1, 4, 7, 10)
        next_month = next((m for m in quarter_start_months if m > current_due.month), None)
        if next_month is None:
            return date_type(current_due.year + 1, 1, 1)
        return date_type(current_due.year, next_month, 1)
    raise ValueError(f"unknown recurrence_interval: {interval}")


def apply_overdue_check(conn: sqlite3.Connection) -> None:
    today = date_type.today().isoformat()
    # Late = today > due_date (due_date is date-only; due_date == today is not yet Late).
    conn.execute(
        "UPDATE tasks SET status_id = ? WHERE status_id = ? AND due_date < ?",
        (STATUS_LATE, STATUS_TODO, today),
    )
    # A completed recurring task stays Complete (visible, closed) through its due_date.
    # Once that date has passed, roll it forward to the next occurrence and reopen it.
    rows = conn.execute(
        "SELECT id, due_date, recurrence_interval FROM tasks WHERE status_id = ? AND is_recurring = 1 AND due_date < ?",
        (STATUS_COMPLETE, today),
    ).fetchall()
    for row in rows:
        next_due = _advance_due_date(date_type.fromisoformat(row["due_date"]), row["recurrence_interval"])
        conn.execute(
            "UPDATE tasks SET due_date = ?, status_id = ? WHERE id = ?",
            (next_due.isoformat(), STATUS_TODO, row["id"]),
        )
    conn.commit()


def create_task(
    conn: sqlite3.Connection,
    title: str,
    due_date: date_type,
    description: str | None,
    is_recurring: bool = False,
    recurrence_interval: str | None = None,
) -> dict:
    with _lock:
        cur = conn.execute(
            "INSERT INTO tasks (title, description, due_date, status_id, is_recurring, recurrence_interval) VALUES (?, ?, ?, ?, ?, ?)",
            (title, description, due_date.isoformat(), STATUS_TODO, 1 if is_recurring else 0, recurrence_interval),
        )
        conn.commit()
        task_id = cur.lastrowid
    return get_task(conn, task_id)


def get_task(conn: sqlite3.Connection, task_id: int) -> dict | None:
    with _lock:
        apply_overdue_check(conn)
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return _row_to_dict(row) if row else None


def _sort_key(task: dict) -> tuple:
    if task["status"] == "Late":
        return (0, task["title"], "")
    return (1, task["due_date"], task["title"])


def list_tasks_for_date(conn: sqlite3.Connection, for_date: date_type) -> list[dict]:
    target = for_date.isoformat()
    with _lock:
        apply_overdue_check(conn)
        rows = conn.execute(
            """
            SELECT * FROM tasks
            WHERE due_date = ?
               OR (status_id = ? AND due_date < ?)
            """,
            (target, STATUS_LATE, target),
        ).fetchall()
    tasks = [_row_to_dict(row) for row in rows]
    tasks.sort(key=_sort_key)
    return tasks


def update_task(
    conn: sqlite3.Connection,
    task_id: int,
    title: str | None,
    description: str | None,
    due_date: date_type | None,
    status: str | None,
    is_recurring: bool | None,
    recurrence_interval: str | None,
) -> dict | None:
    with _lock:
        apply_overdue_check(conn)
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
        if row is None:
            return None
        current = _row_to_dict(row)

        today = date_type.today()
        if due_date is not None and due_date < today:
            raise ValueError("due_date must be >= today")

        effective_due = due_date if due_date is not None else date_type.fromisoformat(current["due_date"])
        if status == "Todo" and effective_due < today:
            raise ValueError("due_date must be >= today when status is Todo")

        effective_is_recurring = current["is_recurring"] if is_recurring is None else is_recurring
        effective_interval = current["recurrence_interval"] if recurrence_interval is None else recurrence_interval
        if not effective_is_recurring:
            effective_interval = None
        elif effective_interval is None:
            raise ValueError("recurrence_interval is required when is_recurring is true")

        fields, params = [], []
        if title is not None:
            fields.append("title = ?")
            params.append(title)
        if description is not None:
            fields.append("description = ?")
            params.append(description)
        if due_date is not None:
            fields.append("due_date = ?")
            params.append(due_date.isoformat())
        if status is not None:
            fields.append("status_id = ?")
            params.append(STATUS_IDS[status])
        if is_recurring is not None:
            fields.append("is_recurring = ?")
            params.append(1 if effective_is_recurring else 0)
        if recurrence_interval is not None or (is_recurring is not None and not effective_is_recurring):
            fields.append("recurrence_interval = ?")
            params.append(effective_interval)

        if fields:
            params.append(task_id)
            conn.execute(f"UPDATE tasks SET {', '.join(fields)} WHERE id = ?", params)
            conn.commit()

        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return _row_to_dict(row)

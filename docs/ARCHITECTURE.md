# Maverick: Architectual Proposal

Status: **proposal**

## 1. Customer Problems
  - **Other solutions overwhelming.** Keep UI simple, for example: index card of today's task, marking off tasks as complete.
  - **Repetitive tasks get forgotten/missed.** Examples: Monday morning briefs, Friday status roll-up, Quarterly currency paperwork
  - **Email reminders.** Arrive early but get lost in the day to day
  - **Notifications.** Everything is urgent so nothing is urgent. Recognizes notification are important, not sure how to solve

## 2. Tech Stack
- **Docker** --> required `docker compose up`
  - services: backend, frontend.  database will live under backend for demo
  - network: private network.  backend only accessible from frontend.
  - ports: map port to vite dev server port
  - no volumes required.  everything is transient
  - add health checks to confirm services are up and running
- **Database**
  - -SQLite
  - listweight in memory or persistant options
  - schema and demo data need to deploy at startup
  - any changes during demo are transient.  database base is reset at startup
  - **TODO:** review this choice if engagement goes forward.
    - deployment target: on-prem, cloud, security req.
    - performance: SLA, concurrent users, 
    - storage: persistence, DR, caching options (reddis, etc.) 
- **Backend**
  - uvicorn + Python + fastapi
  - well known + community support
  - easy to find resources with skills to build/maintain
  - **NOTES:**
    - build into a distro.  this will be used by docker and embedded into image/container
- **Frontend**
  - react + mui
  - well known, community support
  - easy to find resources with skills to build/maintain
  - **NOTES:** 
    - use vite dev server, setup of proxy to uvicorn
  - **TODO:** consider nginx or similar if engagement goes forward
    - deployment target: on-prem, cloud, security req.
    - performance: SLA, concurrent users

## 3. Data
- simple schema: 
  - **tasks**: id (autogen, PK), title (string max len 140), description (string), due_date (date, no time-of-day for now), status (status_lut), is_recurring (bool, default false), recurrence_interval (enum: weekly / monthly / quarterly, null unless is_recurring), created_date (datetime), updated_date (datetime)
    - triggers: on insert -> created_date.  on update -> updated_date
    - fk to status_lut
    - a recurring task is a single row, not a series: there is no separate template/instance table. Completing it advances due_date to the next occurrence and resets status to Todo instead of terminating (see Section 4 status change rules).
    - DEFERRED: handling of duplicate titles
  - **status_lut**: id (autogen, PK), title (string)
    - titles: Todo, Complete, Late
- create simple SQL scripts for schema and demo data.
  - demo data: 
    - number of tasks: 50
    - duration: 5 calendar days
    - distribution of tasks: uneven over duration. due_date is date-only, no time-of-day, for now
    - POV: tasks should be relatable to a very small airline; pilot, part manager, part supply clerk.
    - make due_date dynamic
      - use now as the start of 5 calendar day distribution
- SQLite database will be in-memory
## 4. Backend
- Simple end-points: create, update, retreive
  - create: title and due_date are required fields. is_recurring and recurrence_interval are optional.
    - recurring tasks (see Section 1, Repetitive tasks problem):
      - is_recurring: bool, default false
      - recurrence_interval: enum (weekly | monthly | quarterly). Required if is_recurring=true, forbidden (must be absent) otherwise.
      - due_date supplied here is the task's first occurrence. The user can pick any valid date (>= today); it does not need to already sit on a week/month/quarter boundary. Only occurrences AFTER the first snap to a calendar boundary (see the advance rule below).
    - violation: due_date must be >= today
    - DEFERRED: handling of duplicate titles
  - update: title, description, due_date, status, is_recurring, and recurrence_interval can be updated
    - violation: due_date must be >= today
    - status change:
      - Complete, non-recurring -> no further action
      - Complete, recurring -> stays Complete (shown as closed) for the remainder of its due_date, same as any completed task. It is NOT advanced at the moment of completion.
      - Todo -> due_date (existing or newly supplied) must satisfy >= today
      - Late -> User must change status: Complete or Todo.  This is a nag to user to get this task done.
      - Late is system-derived only (set by the overdue check below). Client cannot set status=Late directly via update; reject that request.
    - **recurrence advance rule** (applied by the overdue check below, lazily — NOT at the moment a task is marked Complete):
      - trigger: status=Complete AND is_recurring=true AND today > due_date (i.e. the completed occurrence's day has fully passed)
      1. weekly -> next due_date = current due_date + 7 days
      2. monthly -> next due_date = the 1st of the next calendar month after the current due_date
      3. quarterly -> next due_date = the 1st day of the next calendar quarter (Jan/Apr/Jul/Oct 1) after the current due_date
      - when the advance rule fires, status resets to Todo at the same time due_date moves forward. A recurring task never reaches a terminal Complete state; it just cycles forward one day after each completed occurrence's due_date passes.
      - recurring tasks are not pre-generated into future rows ahead of time; there is always exactly one row per recurring task, holding only its next due_date. A due_date computed outside the demo's 5-day data window is expected and simply won't appear in "fetch by date" until it's due — same as any other task with a far-future due_date.
  - retrieve: fetch by date (answers: what is due today), fetch by id (get details of a task)
    - **rules for fetching a list**
      1. default sort: due_date (asc), title (asc).  
      2. if status == Late -> Always 1st in list, highest priority.  title sort asc
        a. Late status continues forward until status changes
        - **TODO**: confirm this flow with customer! 
    
    - **check due_dates.** Runs on every read (fetch by date or by id), before the rules above are applied.
      - Definition: Late = (today > due_date) e.g. due_date occured in the past. due_date is date-only, so this is a plain date comparison. Strict: due_date == today is not yet Late (avoids overlapping with the Todo-transition rule's >= today boundary).
      - if task is Todo and past due:
        1. update status to Late.
        2. apply rules for fetching a list above
      - if task is Complete, is_recurring, and past due: apply the recurrence advance rule (Section 4, update) instead — due_date moves to the next occurrence and status resets to Todo.
  - DEFERRED: delete, this is a demo and database is reset at startup.
  - DEFFERED: email parsing to generate tasks. not enough time for demo.
  - DEFERRED: mobile app. notifications, capture personal interruptions (voice to task), today's todo list. not enough time for demo.
  
## 5. Frontend
- Simple layout must be easy to use and navigate
  - example from customer: index card with list of today's task
  - show list of todays tasks and status (checkbox)
    - title of card today date
    - list tasks for that day below.  1 task per line
  - ability to click to show task description (expand or new modal)?
    - explore ideas to expand card or show modal
  - visual cues for task status:
    1. if task status==Late red larger font
    2. if task status==Complete green
    3. if task is_recurring, show a small repeat icon next to the title (independent of status) so the user can tell at a glance it will come back
  - ability to navigate days to show todo list
    - simple DVR type nav.  left arrow day-1, today button, right arrow day+1
    - if you nav off the end wrap around
  - if updating a task:
    - same display option as showing details
    - if status = Todo and current due_date is in the past, automatically adjust due_date = today+1d
      - font larger and orange for date.  indicate implied date change.
      - user can change due_date >=today.  cannot be in the past.
    - if status = Todo and current due_date is already >= today, leave due_date unchanged
  - creating or editing a task (see Section 4 for the backend fields this controls):
    - "Repeats" toggle, off by default. When on, show an interval dropdown: Weekly / Monthly / Quarterly.
    - due_date field is always just the task's next occurrence; there is no separate "first day" input beyond the existing due_date field.
    - marking a recurring task Complete does not remove it from view — it reappears (as Todo) on its next computed due_date, per the backend's advance rule.

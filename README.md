# Taskline

Taskline includes a Today view with a suggested next task, editable next steps, a focus timer, and a Kanban board with search, priority filters, due dates, drag-and-drop, and a list view.

## Run with MySQL on Windows

1. Extract the ZIP and open the `Taskline` folder containing `pom.xml`.
2. Install JDK 21 and Maven. In PowerShell, run `mvn -v` to confirm Maven uses Java 21.
3. In MySQL Workbench, open your local administrator connection. Open `database/setup-mysql.sql`, replace the password placeholder in the editor, and run the script once. If you already created the database and app user, use that account instead.
4. In PowerShell, from the folder containing `pom.xml`, run:

```powershell
$env:TASKLINE_DB_PASSWORD = [System.Net.NetworkCredential]::new(
    '', (Read-Host 'MySQL password for taskline_app' -AsSecureString)
).Password
mvn spring-boot:run "-Dspring-boot.run.profiles=mysql"
```

The default connection is `jdbc:mysql://localhost:3306/taskline` as `taskline_app`. If your settings differ, set `TASKLINE_DB_URL` or `TASKLINE_DB_USER` in the same PowerShell window. Spring Boot creates the tables on first start. Open http://localhost:8080, register, and create a task. In Workbench run `SHOW TABLES FROM taskline;` and check for `taskline_account` and `task`. Restart the app and log in again to check that your task persisted.

## Run with H2

Install JDK 21 and Maven 3.6.3 or newer. In the folder containing `pom.xml` run:

```sh
mvn spring-boot:run
```

Open http://localhost:8080 and register an account. Each account has its own tasks and a profile with an editable name and focus duration. Existing local tasks are transferred to the first account registered after upgrading. H2 creates `data/taskline.mv.db` on first use and keeps tasks across restarts. Run Maven from the same folder each time so it opens the same database.

## Project structure

- `src/main/java/com/taskline` contains the Spring Boot entry point.
- `task/TaskController.java` exposes the REST API.
- `task/TaskService.java` handles task operations.
- `task/TaskRepository.java` uses Spring Data JPA and Hibernate to read and write H2.
- `src/main/resources/static` contains the interface.
- `src/main/resources/application.properties` configures the local database and server.

## REST endpoints

Register and sign in via `POST /api/account/register` and `POST /api/account/login`. Both return the profile and establish a cookie session. `GET /api/account` reads your profile, `PUT /api/account` updates the display name and focus duration, and `POST /api/account/logout` with a JSON body ends the session. Task endpoints require that session and only operate on the signed-in account's tasks.

The hosted demo keeps its accounts, tasks, and preferences in browser storage. Use sample credentials for registration or open the sample workspace.

| Method | Path | Result |
| --- | --- | --- |
| GET | /api/tasks | List tasks |
| GET | /api/tasks/{id} | Read one task |
| POST | /api/tasks | Create a task |
| PUT | /api/tasks/{id} | Replace a task's editable fields |
| DELETE | /api/tasks/{id} | Delete a task |

Example POST or PUT JSON:

```json
{
  "title": "Review the database schema",
  "description": "Check the Task entity and its fields.",
  "nextStep": "Compare Task fields against the form",
  "status": "TODO",
  "priority": "MEDIUM",
  "dueDate": null
}
```

Status values are `TODO`, `IN_PROGRESS`, and `DONE`. Priority values are `LOW`, `MEDIUM`, and `HIGH`. Dates use `YYYY-MM-DD`; use null for no due date.


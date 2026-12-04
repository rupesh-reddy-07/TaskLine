# TaskLine

TaskLine is a full-stack task manager built with Java 21, Spring Boot, and MySQL. It helps users see what’s due, decide what to work on next, and focus on one task at a time.

**[Live App](https://taskline-production-31218b80.up.railway.app)**

## Features

- **Personal workspaces** with account registration, login, and logout. Each account has its own tasks.
- **Kanban board and list view** for creating, editing, searching, filtering, and moving tasks between To do, In progress, and Done.
- **Today view** with due and overdue tasks and an **Up next** suggestion based on deadlines and priority.
- **Next small step** field to turn a broad task into a concrete action.
- **Task-linked focus timer** with pause, resume, and reset.
- **User profile** with an editable display name and preferred focus duration.

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | HTML, CSS, JavaScript |
| Backend | Java 21, Spring Boot, REST APIs, embedded Tomcat |
| Data access | Spring Data JPA, Hibernate |
| Database | MySQL, with H2 available for local testing |
| Build and deployment | Maven, Docker |

## Run locally with MySQL

**Requirements:** JDK 21, Maven, and a running local MySQL Server.

1. For a fresh setup, open `database/setup-mysql.sql` in MySQL Workbench. Replace the password placeholder in the SQL editor and run the script once using a MySQL admin connection. If you already have the `taskline` database and app user, skip this step.
2. Open PowerShell in the folder containing `pom.xml`. Run:

   ```powershell
   $env:TASKLINE_DB_PASSWORD = [System.Net.NetworkCredential]::new(
       '', (Read-Host 'MySQL password for taskline_app' -AsSecureString)
   ).Password

   mvn spring-boot:run "-Dspring-boot.run.profiles=mysql"
   ```

3. Open [http://localhost:8080](http://localhost:8080), register an account, and create a task.

The local MySQL profile defaults to `jdbc:mysql://localhost:3306/taskline` and the `taskline_app` user. Set `TASKLINE_DB_URL` or `TASKLINE_DB_USER` if your setup uses different values.

### Run from Eclipse

Open **Run Configurations → Java Application → TasklineApplication**. Set the main class to `com.taskline.TasklineApplication`, add `--spring.profiles.active=mysql` under **Program arguments**, and set `TASKLINE_DB_PASSWORD` under **Environment**. Click **Apply → Run**.

### Run with H2

To try the app locally with H2, run `mvn spring-boot:run` without activating the `mysql` profile. This uses a separate local database.

## Deploy with Docker and MySQL

Build the app using the root `Dockerfile`. The container activates the `mysql` and `production` profiles and listens on the platform’s `PORT` or `8080` by default.

Set these variables on the hosting platform:

| Variable | Value |
| --- | --- |
| `TASKLINE_DB_URL` | JDBC URL for the hosted MySQL database |
| `TASKLINE_DB_USER` | Hosted MySQL username |
| `TASKLINE_DB_PASSWORD` | Hosted MySQL password |

Expose the app over HTTPS so the browser can send its secure session cookie. Keep database credentials in the hosting platform’s environment settings.

## Project structure

| Path | Purpose |
| --- | --- |
| `src/main/java/com/taskline/account` | Registration, login, sessions, and profile settings |
| `src/main/java/com/taskline/task` | Task APIs, business logic, and database access |
| `src/main/resources/static` | Browser interface |
| `database/setup-mysql.sql` | Initial local MySQL setup |
| `Dockerfile` | Container build and startup |
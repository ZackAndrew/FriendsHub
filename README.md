# FriendsHub 🌍

**FriendsHub** helps friends find time to meet. Each user describes a weekly routine, optionally connects Google Calendar, and the app calculates the best common time slots for a group.

> Course / pet project by **Andrii Zakordonskyi**

## Features

* **Accounts:** registration, login with JWT, Google sign-in, password reset by email.
* **Friends:** send, accept and decline requests, remove friends.
* **Weekly routine:** recurring busy time (work, study, training).
* **Common slots:** the best time for several people, filtered by days, hours and duration.
* **Meetings:** direct invitations, or a poll where participants vote and the organizer picks the winner.
* **Google Calendar:** busy time is taken into account and confirmed meetings are added as events.
* **In-app notifications** about friend requests and meetings.

## Tech stack

| Part | Technologies |
| --- | --- |
| Backend | Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Lombok |
| Database | PostgreSQL 14, Liquibase migrations |
| Frontend | Vanilla JavaScript (ES modules, no build step), Tailwind CSS, nginx |
| API docs | springdoc OpenAPI (Swagger UI) |
| Infrastructure | Docker Compose |

## Getting started

### Requirements

* [Git](https://git-scm.com/)
* [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine with Compose)

Java and Node.js are only needed to run tests or to start the backend outside Docker.

### 1. Clone the repository

```bash
git clone https://github.com/ZackAndrew/FriendsHub.git
cd FriendsHub
```

### 2. Create the `.env` file

All environment variables are listed in [`.env.example`](.env.example). Copy it:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

`.env` is ignored by Git. Never commit it.

### 3. Set `JWT_SECRET`

This is the only value you **must** change: it has to be at least 32 characters long, and the backend does not start with the example value (`WeakKeyException`).

Generate one with:

```bash
openssl rand -hex 32
```

On Windows PowerShell:

```powershell
$b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })
```

The other example values are enough for a local start. Email and Google sign-in will not work until you replace them (see [Environment variables](#environment-variables)).

### 4. Start the application

```bash
docker compose up -d --build
```

The first build takes a few minutes. Liquibase creates the database schema on startup. To follow the backend log:

```bash
docker compose logs -f backend
```

The backend is ready when the log shows `Started FriendsHubApiApplication`.

### 5. Open it

| What | Address |
| --- | --- |
| Web app | http://localhost:5173 |
| Swagger UI | http://localhost:8060/swagger-ui/index.html |
| PostgreSQL | `localhost:5433` |

Register a new user in the web app. You can log in right away, without confirming the email. To try friends and meetings, register a second user in a private browser window. There is also a demo mode (button on the start page) that works with in-memory data.

## Environment variables

No real values are stored in the repository. Create your own as described below. If the team shares one set of credentials, ask the project owner to send them through a password manager, not through chat or Git.

| Variable | Needed for | Where to get it |
| --- | --- | --- |
| `JWT_SECRET` | **Startup** | Generate it yourself (step 3). |
| `DB_NAME` | Database | Keep `friendshub_db`. |
| `DATASOURCE_URL` | Database | Keep `jdbc:postgresql://db:5432/friendshub_db` for Docker. |
| `DATASOURCE_USERNAME` | Database | Keep `postgres` locally. |
| `DATASOURCE_PASSWORD` | Database | Keep `postgres` locally. |
| `SERVER_PORT` | Backend port | Keep `8060`: nginx expects it. |
| `FRONTEND_URL` | Links and redirects | Keep `http://localhost:5173`. |
| `MAIL_USERNAME` | Verification and password reset emails | Your Gmail address. |
| `MAIL_PASSWORD` | Same | A Google [app password](https://myaccount.google.com/apppasswords) (requires 2-Step Verification), not your account password. |
| `OAUTH_CLIENT_ID` | Google sign-in and Calendar | See below. |
| `OAUTH_CLIENT_SECRET` | Same | See below. |
| `TELEGRAM_BOT_TOKEN` | Nothing yet | The bot is currently disabled. Leave the example value. |
| `TELEGRAM_BOT_USERNAME` | Nothing yet | Same. |

After editing `.env`, apply the changes:

```bash
docker compose up -d
```

### Google sign-in and Calendar

1. Create a project in [Google Cloud Console](https://console.cloud.google.com/).
2. Enable the **Google Calendar API**.
3. Configure the OAuth consent screen and add your Google account as a test user.
4. Create an **OAuth client ID** of type *Web application*.
5. Add the authorized redirect URI: `http://localhost:5173/login/oauth2/code/google`
6. Copy the client ID and client secret into `.env`.

## Daily development

| Task | Command |
| --- | --- |
| Rebuild after Java changes | `docker compose up -d --build backend` |
| Apply `nginx.conf` changes | `docker compose restart frontend` |
| Stop | `docker compose down` |
| Stop and **delete all database data** | `docker compose down -v` |

Files in `frontend/` are mounted into nginx, so a page refresh is enough to see the changes. See [`frontend/README.md`](frontend/README.md).

### Spring profiles

| Profile | Use | What changes |
| --- | --- | --- |
| `dev` | local work | `DEBUG` logs, Swagger UI enabled, default database and a development `JWT_SECRET` |
| `prod` | server | `INFO`/`WARN` logs, Swagger UI disabled, no stack traces in errors, no default passwords or secrets |

Without any setting the backend starts with `prod`, so a forgotten setting never exposes development defaults. Docker Compose runs `dev`; to change it, set `SPRING_PROFILES_ACTIVE` in `.env`, for example `SPRING_PROFILES_ACTIVE=prod`.

Outside Docker pass the profile to the JVM (before `-jar`) or set it in the IDE run configuration:

```bash
java -Dspring.profiles.active=dev -jar target/friendshub-0.0.1-SNAPSHOT.jar
```

### Tests

Backend (requires JDK 21):

```bash
./mvnw test
```

On Windows use `.\mvnw.cmd test`.

Frontend (requires Node.js):

```bash
cd frontend
npm test
```

### Database schema changes

Hibernate only validates the schema. Add every change as a new Liquibase file in `src/main/resources/db/changelog/` and include it in `db.changelog-master.xml`. Do not edit migrations that are already applied.

### Running the backend from an IDE

For debugging you can run only the database in Docker:

```bash
docker compose up -d db
```

Then start `FriendsHubApiApplication` with the variables from `.env` in the run configuration (Spring Boot does not read `.env` by itself), changing one of them, and add the `dev` profile as a VM option:

```
DATASOURCE_URL=jdbc:postgresql://localhost:5433/friendshub_db
-Dspring.profiles.active=dev
```

The web app in Docker talks to the backend container, so use Swagger UI to test a backend started this way.

## Project structure

```
├── src/main/java/com/zack/friendshub/
│   ├── controller/     REST endpoints
│   ├── service/        business logic
│   ├── repository/     Spring Data repositories
│   ├── model/          JPA entities
│   ├── dto/            request and response objects
│   ├── security/       JWT filter and user details
│   └── config/         security and OpenAPI configuration
├── src/main/resources/
│   ├── application.properties
│   └── db/changelog/   Liquibase migrations
├── src/test/           backend tests
├── frontend/           web app and nginx configuration
├── docker-compose.yml
└── .env.example
```

## Troubleshooting

| Problem | Solution |
| --- | --- |
| `env file .env not found` | Create `.env` (step 2). |
| `WeakKeyException` in the backend log | `JWT_SECRET` is shorter than 32 characters (step 3). |
| `password authentication failed` | The database volume was created with another password. Restore it, or run `docker compose down -v` (deletes data). |
| Port 5173, 8060 or 5433 is busy | Stop the program that uses it, or change the left number under `ports` in `docker-compose.yml`. |
| Windows: `localhost:5433` refuses connections | Windows may reserve the port. Check with `netsh interface ipv4 show excludedportrange protocol=tcp`, then run `net stop winnat` and `net start winnat` as administrator. |
| Google shows `redirect_uri_mismatch` | The redirect URI in Google Cloud must match exactly (see above). |

# Campus Retrieve: Backend Layers, Components and Technology

## 1. Introduction

Campus Retrieve is a platform where students report lost items, report found items, search for them, and claim what belongs to them. An administrator checks every claim before an item is handed back. The PRD names the main problem: information about found items stays inside separate group chats, so owners never hear about it.

This file answers three questions about the backend:

1. Which layers does a request pass through, and in which steps?
2. What are the components of the backend?
3. Why did we choose our technology? 

This release (MVP) has eight features: login, lost reports, found reports, search and browse, ownership claims, administrator access, claim verification with status updates, and recording recoveries. Automatic verification, public access from outside campus, delivery of items and analytics are out of scope.

## 1. PRD points that shape the architecture

| PRD point | What it means | Decision it drives |
| --- | --- | --- |
| Guardrail: found reports must not reveal all identifying details | A found report has a public part and a private part | Search never returns the private part |
| Claims are compared with the original report by an administrator (FR-07) | A person decides, not the system | A claims component, a review screen and a clear claim status |
| Two kinds of user (students, administrator) | Different permissions | Role checks in the middleware on every protected route |
| Students see statuses (FR-10) | A report changes over time | A status lifecycle and a status history |
| Search by name, category, location and date (FR-04) | Students must find items quickly | Filters and text search in the model layer |
| Reliability: records must be accurate and consistent | One item must not go to two people | Changes that must happen together are saved together |
| Usability: simple interface | Students use it rarely and quickly | A website that works on a phone |
| Performance: target time not yet set | No number to design against | We state an assumption and set a target before building |

## 2. Architectural layers and steps

A layer is a part of the backend with one job. Layers describe how the code is organized. A step is one thing that happens to a request as it passes through. Steps describe what happens, in order.

### Our five layers

| Layer | Its one job | In Campus Retrieve |
| --- | --- | --- |
| Routes | Match the method and path of a request to the right controller | POST /api/reports goes to the reports controller |
| Middleware | Check the request before any real work | Is the user logged in? Is the user an administrator? Is the data valid? |
| Controller | Apply the rules of the app, call the model, send the reply | Checks that a report is still open before a claim is accepted |
| Model | Build and run the database queries | Saves a claim, and selects only public columns for search |
| Database | Store the data and enforce constraints | Keeps users, reports, claims, status history and recoveries |

The client (the browser) only talks to the server. It never reaches the database directly. This protects the private details of found reports, because only our server code decides what leaves.

### Roles and permissions

| Action | Not logged in | Student | Administrator |
| --- | --- | --- | --- |
| Register and log in | Yes | Yes | Yes |
| Submit a lost or found report | No | Yes | Yes |
| Search and view public reports | No | Yes | Yes |
| Submit a claim on a found report | No | Yes, but not on their own report | No |
| See own reports and claims with statuses | No | Yes | Not needed |
| See private details of a report | No | No | Yes |
| Review claims, approve or reject | No | No | Yes |
| Update statuses and record recoveries | No | No | Yes |

The middleware checks this table on every request. Registration always creates a student. Administrator accounts are added by an existing administrator.

### Item statuses

A report has a status, and students see it (FR-10). Several students may claim the same found item. The administrator reviews the claims, and approving one rejects the others.

```mermaid
stateDiagram-v2
    [*] --> Open: report submitted
    Open --> ClaimPending: a student submits a claim
    ClaimPending --> Open: all claims rejected
    ClaimPending --> Approved: administrator approves one claim
    Approved --> Recovered: administrator records the handover
    Open --> Closed: administrator closes the report
    Recovered --> [*]
    Closed --> [*]
```

### Flow 1: A student registers and logs in (FR-01)

The student sends POST /api/auth/register with {"name": "...", "email": "...", "password": "..."}.

| Step | Layer | What happens |
| --- | --- | --- |
| 1 | Routes | The request is matched to the auth controller |
| 2 | Middleware | validateRegister checks the email format, the password length and the campus rule (see the open question in Member Two's file) |
| 3 | Controller | Checks the email is not already used, then hashes the password |
| 4 | Model | Runs INSERT INTO users with the role set to student |
| 5 | Database | Saves the row and creates the user ID |
| 6 | Controller | Sends 201 Created without the password |

Login uses POST /api/auth/login. The controller compares the password with the stored hash and sends back a signed token. Wrong details give a 401 with a clear message, as the PRD's acceptance criteria require. The token is sent with every later request, and the middleware reads it.

### Flow 2: A student submits a found report (FR-03)

The student sends POST /api/reports with this body:

```json
{
  "report_type": "found",
  "category": "electronics",
  "title": "Wireless headphones",
  "public_description": "Black headphones, found near the window",
  "private_details": "Scratch on the left earcup, name sticker inside the case",
  "location": "Library, 2nd floor",
  "event_date": "2026-11-30"
}
```

public_description is shown to everyone. private_details is seen only by the administrator and is used to check claims.

| Step | Layer | What happens |
| --- | --- | --- |
| 1 | Routes | The request is matched to the reports controller |
| 2 | Middleware | requireLogin checks the token. validateReport checks that type, category, title, location and date are present and valid |
| 3 | Controller | Receives the valid request and sets the reporter from the token, not from the body |
| 4 | Model | Sets the status to open, runs INSERT INTO reports, and adds a first row to the status history |
| 5 | Database | Saves both rows together and creates the report ID |
| 6 | Controller | Sends 201 Created with the public fields only |

```mermaid
sequenceDiagram
    participant C as Client
    participant R as Routes
    participant MW as Middleware
    participant CT as Controller
    participant MD as Model
    participant DB as Database
    C->>R: POST /api/reports
    R->>MW: route matched
    MW->>MW: requireLogin, validateReport
    MW->>CT: valid request
    CT->>MD: create report
    MD->>DB: INSERT INTO reports
    DB-->>MD: new row with id
    MD-->>CT: report
    CT-->>C: 201 Created, public fields only
```

A lost report (FR-02) uses the same six steps. The only differences are that report_type is lost, and private_details is optional, because it is only needed to check claims on found items.

### Flow 3: A student searches (FR-04)

The student sends GET /api/reports?report_type=found&category=electronics&q=headphones&location=library.

| Step | Layer | What happens |
| --- | --- | --- |
| 1 | Routes | The request is matched to the search handler in the reports controller |
| 2 | Middleware | requireLogin checks the token. validateSearch checks the filters |
| 3 | Controller | Reads the filters and asks the model for matching reports |
| 4 | Model | Builds a query that selects only public columns and only reports that are not closed or recovered |
| 5 | Database | Runs the text search and filters, and returns the rows |
| 6 | Controller | Sends 200 OK with a list of public reports |

The key rule is in step 4: the query never selects private_details, so a mistake in the controller cannot leak it.

### Flow 4: A student submits a claim (FR-05)

The student sends POST /api/reports/:id/claims with { "claim_details": "Scratch on the left earcup and a sticker with my initials" }.

| Step | Layer | What happens |
| --- | --- | --- |
| 1 | Routes | The request is matched to the claims controller |
| 2 | Middleware | requireLogin checks the token. validateClaim checks that claim_details is present |
| 3 | Controller | Loads the report. Checks it is a found report that is open or claim pending, was not submitted by this student, and has no earlier claim from this student |
| 4 | Model | In one transaction: inserts the claim as submitted, sets the report to claim pending, and writes a status history row |
| 5 | Database | Commits all changes together, or none |
| 6 | Controller | Sends 201 Created with the claim and its status |

### Flow 5: The administrator verifies a claim and records the recovery (FR-06 to FR-09)

The administrator opens a claim with GET /api/admin/claims/:id and sees claim_details next to the report's private_details (FR-07). Then they send PATCH /api/admin/claims/:id with { "decision": "approved", "note": "Details match" }.

| Step | Layer | What happens |
| --- | --- | --- |
| 1 | Routes | The request is matched to the admin claims controller |
| 2 | Middleware | requireLogin, then requireAdmin, then validateDecision |
| 3 | Controller | Loads the claim and its report. Stops with 409 if the report is not claim pending |
| 4 | Model | In one transaction: marks this claim approved, marks the other claims on the report rejected, sets the report to approved, and writes the status history |
| 5 | Database | Commits all changes together, or none. One item can never be approved for two people |
| 6 | Controller | Sends 200 OK with the updated claim |

If the administrator rejects a claim and no other claims are waiting, the report goes back to open. When the item is handed over, the administrator sends POST /api/admin/reports/:id/recovery. The same layers run. The model adds a row to the recoveries table, sets the report to recovered, and writes the status history. This is how a successful recovery is recorded (FR-09).

### Flow 6: A student checks statuses (FR-10)

The student sends GET /api/my/reports or GET /api/my/claims. The middleware checks the login. The controller takes the user ID from the token, never from the request. The model selects only that student's rows with their current status. A student can never see another student's claim.

### When things go wrong

| Code | When | Stopped at |
| --- | --- | --- |
| 400 Bad Request | A required field is missing or invalid, such as a report with no location | Middleware |
| 401 Unauthorized | The user is not logged in, the token is invalid, or the login details are wrong | Middleware or controller |
| 403 Forbidden | A student calls an admin route, or claims their own report | Middleware or controller |
| 404 Not Found | The report or claim does not exist | Controller |
| 409 Conflict | The report is not open for claims, or the student already claimed it | Controller |

### Main API endpoints

| Endpoint | Who | Purpose | FR |
| --- | --- | --- | --- |
| POST /api/auth/register | Anyone | Create a student account | FR-01 |
| POST /api/auth/login | Anyone | Log in | FR-01 |
| POST /api/reports | Student | Submit a lost or found report | FR-02, FR-03 |
| GET /api/reports | Student, admin | Search and browse public reports | FR-04 |
| GET /api/reports/:id | Student, admin | View one report (public fields) | FR-04 |
| GET /api/my/reports | Student | See own reports and their status | FR-10 |
| POST /api/reports/:id/claims | Student | Submit a claim on a found report | FR-05 |
| GET /api/my/claims | Student | See own claims and their status | FR-10 |
| GET /api/admin/reports | Admin | View all reports with private details | FR-06 |
| GET /api/admin/claims | Admin | List claims waiting for review | FR-07 |
| GET /api/admin/claims/:id | Admin | See a claim next to the original report | FR-07 |
| PATCH /api/admin/claims/:id | Admin | Approve or reject a claim | FR-07, FR-08 |
| PATCH /api/admin/reports/:id/status | Admin | Update or close a report | FR-08 |
| POST /api/admin/reports/:id/recovery | Admin | Record a successful recovery | FR-09 |

## 3. Components of the backend

### The components

A component is one part of the backend with one clear job and its own data. We grouped the requirements that use the same data, named each group by its job, and checked that every requirement sits in exactly one component.

| Component | Requirements | Job | Data it owns |
| --- | --- | --- | --- |
| Authentication and access | FR-01 | Register, log in, and check roles on every protected route | users |
| Reports | FR-02, FR-03, FR-06 | Create lost and found reports, and let the administrator manage them | reports |
| Browse and search | FR-04 | Search public reports by name, category, location and date | None. It reads reports |
| Claims | FR-05, FR-07 | Accept claims and let the administrator compare them with the original report | claims |
| Status and recovery | FR-08, FR-09, FR-10 | Update statuses, record recoveries and show statuses to students | status_history, recoveries |
| Shared concerns | All | Validation, error handling and logging for every component | None |

FR-01 to FR-10 each appear once.

### How the components work together

```mermaid
flowchart LR
    AUTH["Authentication and access"]
    REP["Reports"]
    SRCH["Browse and search"]
    CLM["Claims"]
    STAT["Status and recovery"]
    SRCH -->|"reads public fields"| REP
    CLM -->|"reads private details"| REP
    STAT -->|"updates status of"| REP
    STAT -->|"updates status of"| CLM
    AUTH -.->|"role checks"| REP
    AUTH -.->|"role checks"| CLM
    AUTH -.->|"role checks"| STAT
```

Search only reads public fields. Claims is the only component that compares claim details with private details, and it does this only for the administrator. Every component asks Authentication and access whether the user may do something.

### Which components each flow uses

| Flow | Components |
| --- | --- |
| Register and log in | Authentication and access |
| Submit a found or lost report | Authentication and access, Reports, Status and recovery (first history row) |
| Search | Authentication and access, Browse and search |
| Submit a claim | Authentication and access, Claims, Reports, Status and recovery |
| Verify a claim and record a recovery | Authentication and access, Claims, Reports, Status and recovery |
| Check statuses | Authentication and access, Status and recovery |

## 4. Technology and why

### How we judged the options

We asked the same questions about every option and tied each one to the PRD.

| Question | What our PRD says | What we need |
| --- | --- | --- |
| Does it fit our requirements? | Usability: simple interface. Performance: no delays, target not set. Security and privacy: protect accounts and private details | A backend that handles forms, search and role checks simply |
| Can our team use it? | A team of four | None of us has a strong language already, so we need something easy to learn that does a lot for us |
| Is good help available? | Not stated | Strong documentation and examples |
| What does it cost? | Not stated | Free tools, so our time goes into features |
| Can it grow? | Scalability: more students and reports over time | Room to grow, though not needed on day one |
| Can we change it later? | Not stated | Each tool sits behind a layer so it can be replaced |

### Backend language and framework

We compared nine common options. A framework is a ready-made toolkit for building the backend, so the main difference between them is how much each one gives us and how much we must write ourselves.

| Option | Strength | Trade-off | Fit for Campus Retrieve |
| --- | --- | --- | --- |
| JavaScript with Node.js and Express | One language for the server and the web pages. Middleware is a natural fit for our login, role and validation checks | Few built-in rules, so we organise the code ourselves | Good. Our five layers map directly onto routes, middleware, controllers and models |
| TypeScript with NestJS | Ready-made structure (modules, controllers, services) and type checking that catches mistakes early | More to learn and more code for a small app | Good, but heavier than we need. Its modules match our modular monolith |
| Python with Django | Built-in admin panel, login system and database tools | A large framework to learn, and a second language if the web pages use JavaScript | Strong. The admin panel could cover part of the administrator screens (FR-06 to FR-09) |
| Python with FastAPI | Fast, readable, and it writes API documentation automatically | No built-in admin or login, so we add those ourselves | Good for the API, but we would still build the administrator screens |
| PHP with Laravel | Complete toolkit with login, validation and database tools built in, and PHP hosting is easy to find | PHP is a different language from the web pages, and the code can become loosely organised without discipline | Good, if our team already knows PHP |
| Java with Spring Boot | Very strong structure and security tools | Slow to set up and a long learning curve | Too heavy for a team of two |
| C# with ASP.NET Core | Fast, with strong security and login tools | Heavier set-up, and less common in student projects | Possible, but more than the first release needs |
| Ruby on Rails | Very quick to build with, with most things built in | Ruby is new to most students, and its community is smaller than it was | Fast to build, but unfamiliar to most teams |
| Go with Gin or Fiber | Very fast and simple to run | Much less built-in help, so we write login, validation and admin code ourselves | Speed we do not need at campus scale |

**Our pick:** Django has the parts our PRD needs most already built in: a login system with safe password storage, roles and permissions, a database toolkit that can save several changes together, and an admin panel. The admin panel gives us a working start for the administrator's screens (FR-06 to FR-09), so we only customise the claim review page to show the claim details next to the private details. None of us has a strong language already and Python is easy to read, so Django is a good one to learn. It prioritizes user security, data integrity, and rapid development. Because a lost and found system relies heavily on structured records—such as item descriptions, locations, photo uploads, and claim verifications—Django’s built-in database management and authentication tools ensure user information stays protected from day one.

### The client: website or mobile app

The PRD leaves this open. We chose a website that works well on phones. Students open it in a browser with nothing to install, and people who lose a belonging need it only now and then, so they are unlikely to install an app. The administrator can review claims on a laptop. One client is easier for a team of two to build and fix. What we give up is phone notifications, which the first release does not need. Our backend returns JSON, so a mobile app could use the same API later.

### Supporting tools

| Need | Choice | Why |
| --- | --- | --- |
| Passwords | Django's built-in password hashing | Passwords are never stored as plain text, and we write no security code ourselves |
| Login sessions | Django's built-in sessions, or tokens with Django REST Framework | The server can check who the user is on every request |
| Validation | Django forms or REST Framework serializers | Keeps the validation rules in one place |
| Database access | Django's built-in database toolkit (the ORM) | Only the model layer touches the database |

## 5. Summary of Decisions

| Decision | Choice | Main reason | What we give up |
| --- | --- | --- | --- |
| Layers | Routes, Middleware, Controller, Model, Database | One job per layer makes problems easy to find | A little extra code to pass requests along |
| Components | Five components plus shared concerns | Each requirement has exactly one home | Components must be kept separate by discipline |
| Backend | Django (Python) | Built-in login, roles, admin panel and database tools | Exact match with the layer names, and a larger framework to learn |
| Client | Website that works on phones | Nothing to install, one client to build | Phone notifications |

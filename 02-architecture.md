# CAMPUS RETRIEVE: SYSTEM DESIGN, DATABASE AND HOSTING

**BU-SEN 209 – Second Assignment – Member Two**

## Introduction

Campus Retrieve is a website that helps students report lost items and items they have found. Students can also search for reported items and submit claims if they believe an item belongs to them. An administrator will review the claims and confirm when an item has been returned to its owner.

This section explains how the system will be organised, how information will be stored, where the website will be hosted and which parts we plan to build ourselves.

# 1. SYSTEM ARCHITECTURE

## 1.1 Architecture Options

There are different ways we can organise the Campus Retrieve system.

**Monolithic Architecture**

This means building the entire application as one unit. It is simple to start with, but as the project grows, the code may become difficult to manage.

**Modular Monolithic Architecture**

This also keeps the application as one unit, but separates the code into different sections. For example, reports, claims and user accounts will each have their own modules. This makes the project easier to understand and maintain.

**Microservices Architecture**

This involves splitting the application into smaller independent services. Each service handles a particular task. Although this can be useful for large systems, it requires more setup and maintenance.

## 1.2 Our Chosen Architecture

For Campus Retrieve, we decided to use a **Modular Monolithic Architecture**.

We chose this because the project is not large enough to require several independent services. Since our team has only two members, using microservices would create extra work and make development more complicated.

With a modular monolith, everything runs as one application, but the code is separated into different modules:

- Authentication and Access
- Reports
- Browse and Search
- Claims
- Status and Recovery

Each module will handle its own responsibilities while working with the other modules when necessary.

For example, the Claims module will work with the Reports module because every claim must be connected to an existing report.

This approach will make the system easier to develop, test and maintain. If the project becomes much larger in the future, we can consider separating some modules into independent services.

## 1.3 Users and External Services

There are two main types of users in the system:

**Students**
- Create lost and found reports.
- Search for reported items.
- Submit claims for items they believe belong to them.

**Administrators**
- Review submitted claims.
- Approve or reject claims.
- Update the status of reports.
- Record when items have been recovered.

The system may also connect to other services. For example, a school identity system could help confirm that someone is a student. An email service could send notifications, while image storage may be needed if students are allowed to upload pictures.

### Diagram 1: How Campus Retrieve Connects to Users and Other Services

The diagram below shows how students and administrators use Campus Retrieve and how the website may communicate with external services.

**Written reprisentation**
 
 Campus Retrieve is a website that helps students report and find lost or found items on campus.

Students can use the website to:
- Report items they have lost.
- Report items they have found.
- Search for missing items.
- Submit claims when they find an item that belongs to them.
Administrators can use the website to:
- View and manage reported items.
- Review claims submitted by students.
- Approve or reject claims.
- Update the status of items.
- Record when an item has been successfully returned.
How the system works:

When a student reports a lost or found item, the information is saved in the system. Other students can search through the reports to find items they recognise. If a student claims an item, the administrator reviews the claim and decides whether it should be approved or rejected. Once the item is returned to its owner, its status is updated in the system.

In simple terms, Campus Retrieve connects students who have lost items with people who have found them, while administrators help ensure that items are returned to their rightful owners.


# 2. DATABASE DESIGN

## 2.1 Database Structure

We plan to use **PostgreSQL** as the database for Campus Retrieve.

The database will contain five main tables.

### 1. Users Table (`users`)

This table will store information about students and administrators, including:

- User ID
- Full name
- Email address
- Password hash
- User role

The user role will determine what each person is allowed to do on the website.

### 2. Reports Table (`reports`)

This table will contain information about lost and found items. It will store:

- Report ID
- Item title
- Category
- Description
- Location
- Date reported or found
- Current status
- User who created the report

It may also contain private item details that administrators can use when checking claims.

### 3. Claims Table (`claims`)

This table will store claims submitted by students who believe an item belongs to them.

It will contain the report ID, claimant's user ID, claim details and claim status.

A claim can have one of three statuses: submitted, approved or rejected.

### 4. Status History Table (`status_history`)

This table will keep a record of changes made to reports.

For example, when a report changes from open to claim pending, the system will save the change and the time it happened. This will help administrators track the progress of each report.

### 5. Recoveries Table (`recoveries`)

This table will store information about items that have successfully been returned to their owners.

It will contain the report involved, the approved claim, the administrator who recorded the handover and the date of recovery.

## 2.2 Relationship Between the Tables

The tables will be connected through their IDs.

A user can create several reports and submit several claims. A report can also receive claims from different users. When a claim is approved and the item is returned, a recovery record can be created.

### Diagram 2: Database Relationships

This Explanation shows how the five database tables are connected.

The Campus Retrieve system uses five main database tables to store and organise information.

1. Users: Stores information about students and administrators, such as their names, email addresses, passwords and account roles.

2. Reports: Stores details of lost and found items, including the item name, description, category, location and current status.

3. Claims: Stores information about students who claim that a reported item belongs to them.

4. Status History: Keeps a record of changes made to an item's status, including who made the change and when it happened.

5. Recoveries: Records items that have been successfully returned to their owners.
How the Tables Are Connected
- One user can create several item reports.
- One user can submit several claims.
- One report can receive several claims from different users.
- One report can have several status updates over time.
- A report can have a recovery record when the item is returned.
- An approved claim can be linked to the recovery record.
In simple terms: These five tables work together to keep track of users, reported items, claims, status updates and successfully recovered items. This helps the system organise information and makes it easier to manage the entire lost-and-found process.


## 2.3 Protecting User Information

Since the system will contain student information and details about lost items, privacy and security are important.

We will protect user information in the following ways:

- Students will only be able to view the public details of reports.
- Private item details will only be accessible to authorised administrators.
- Passwords will be stored as hashes instead of plain text.
- The system will check user permissions before allowing access to administrator features.
- Sensitive information will not be included in error logs.

This will help prevent unauthorised users from accessing information they should not see.

## 2.4 Maintaining Database Accuracy

The database must remain accurate whenever information is added or changed.

For example, when an administrator approves a claim, the system may need to update the claim status, change the report status and record the update in the status history table.

These changes should happen together. If one part fails, the system should cancel the operation instead of saving incomplete information. PostgreSQL transactions will help us achieve this.

We will also use database rules to prevent invalid records. For example, a claim must belong to an existing report and user.

The report statuses will be:

- Open
- Claim Pending
- Approved
- Recovered
- Closed

The claim statuses will be:

- Submitted
- Approved
- Rejected

Using consistent status names will make it easier to manage and track reports.

## 2.5 Searching for Items

Students should be able to search for items using details such as:

- Item name
- Category
- Location
- Date

PostgreSQL can handle these searches using its built-in search and filtering features.

We can also add indexes to commonly searched fields to improve search speed as the number of reports increases.

For the first version of the system, we do not need a separate search service.

## 2.6 Why We Chose PostgreSQL

We chose PostgreSQL because Campus Retrieve will contain different types of information that are connected.

For example, reports are connected to users, claims are connected to reports, and approved claims may lead to recovery records.

PostgreSQL supports these relationships and provides useful features such as transactions, data validation and text searching. It is also free to use and has good documentation.

We also considered MongoDB and Cloud Firestore. However, PostgreSQL is a better fit for our project because of the relationships between the different records and the need to update related information together.

The backend model layer will handle communication with the database. This will keep database operations organised instead of allowing every part of the application to connect directly to it.

## 2.7 Data Storage and Retention

The system will need rules for how long reports and user information should be stored.

For now, we assume that recovered and closed reports can be archived after a period agreed upon by the school and the development team.

We also need to decide what should happen to student accounts when someone leaves the campus.

The final retention period and account removal rules will be confirmed before the system is launched.

# 3. HOSTING AND DEPLOYMENT

## 3.1 Hosting Options

We considered three main hosting options.

**Managed Hosting Platforms**

Platforms such as Render and Railway provide services that make it easier to host applications and databases. They handle much of the server setup, which is useful for a small development team.

**Virtual Private Server (VPS)**

A VPS, such as one provided by DigitalOcean or AWS, gives us more control over the server. However, we would be responsible for more tasks, including server setup, security updates and maintenance.

**Serverless Hosting**

Services such as AWS Lambda and Vercel Functions run code when requests come in. They can be useful for certain applications, but they may require extra configuration for our Node.js and Express backend.

## 3.2 Our Hosting Choice

For Campus Retrieve, we plan to use a managed hosting platform for the backend and a managed PostgreSQL database.

We chose this option because it reduces the amount of server maintenance we have to handle. This will allow us to focus more on developing and testing the actual system.

The final hosting provider will be selected based on cost, available features and reliability.

## 3.3 How the System Will Work Online

When a student or administrator opens the website, their browser will communicate with the backend API.

The backend will process the request and communicate with the PostgreSQL database when information needs to be retrieved or saved.

The browser will not connect directly to the database. Only the backend will have direct access to it.

### Diagram 3: How the Website, Backend and Database Communicate

This diagram shows the basic flow of information when someone uses Campus Retrieve.

**How the Website Works**

This  explains how information moves between the user, the website, the backend and the database.

1. Student or Administrator: The user opens Campus Retrieve to report an item, search for an item or manage reports and claims.

2. Website (Browser): The website displays the pages and allows users to interact with the system.

3. Backend (Node.js and Express): The backend receives requests from the website and processes them. For example, when a student submits a report, the backend handles the information.

4. Database (PostgreSQL): The database stores information such as user accounts, lost and found reports, claims and recovery records.

5. Response: After processing the request, the backend sends the result back to the website, which displays it to the user.

In simple terms: The user interacts with the website, the backend processes their request, and the database stores or retrieves the necessary information. The result is then displayed on the website.
Is this conversation helpful so far?

**Example:** When a student searches for a lost phone, the browser sends the search request to the backend. The backend searches the database and returns matching reports to the browser.

## 3.4 Deployment Process

The deployment process will follow these steps:

1. Store the project code in a GitHub repository.
2. Connect the repository to the selected hosting platform.
3. Allow the platform to build and start the application.
4. Create the PostgreSQL database and connect it to the backend.
5. Add the required environment variables, such as database connection details.
6. Test the application before making it available to users.

Important information such as database passwords and secret keys should never be written directly into the source code or uploaded to GitHub.

## 3.5 Development and Production Environments

We will use two main environments during development.

**Development Environment**

This is where we will build and test the website on our computers. We should use sample information here instead of real student data.

**Production Environment**

This is the live version of the website that students and administrators will use. It will contain the actual reports and user information.

Any new feature should be tested in the development environment before being added to the live website. This will reduce the possibility of errors affecting users.

## 3.6 Security and Maintenance

To keep the system secure and reliable, we will follow some basic practices:

 **Password Protection:** Passwords will be hashed before they are stored.

**HTTPS:** The website will use HTTPS to protect information sent between the browser and backend.
 **Database Backups:** Regular backups will help us recover information if something goes wrong.
 **Environment Variables:** Sensitive details such as passwords and secret keys will be stored outside the source code.
 **Error Logging:** Logs will help us identify problems, but they should not contain private information.
 **Login Protection:** Repeated login attempts should be limited to reduce password guessing.

We will also check the limitations of the hosting plan. Some free hosting plans may pause applications when they are not being used, which could affect how quickly the website responds.

## 3.7 Future Growth

If the number of users increases, we can upgrade the hosting plan and improve database performance by adding indexes where necessary.

We can also monitor the system to identify which features require more resources.

There is no need to move to microservices immediately. We will only consider that option if the system grows enough to make separate services useful.

# 4. BUILD OR BUY DECISIONS

We will develop the main features of Campus Retrieve ourselves because they are the most important parts of the project.

These features include:

 Creating lost and found reports.
 Searching for reported items.
 Submitting claims.
 Reviewing and approving claims.
 Updating report statuses.
 Recording recovered items.

However, we do not need to build every supporting service from scratch.

For example, we can use an existing hosting provider to run the website and database. If the school already has an identity verification system, we may be able to connect to it instead of creating a new one.

We may also use an existing email service if notifications are included in the final version.

The decision to use external services will depend on their cost, reliability and whether they meet the school's requirements.

# 5. ASSUMPTIONS AND THINGS STILL TO BE CONFIRMED

There are a few things that still need to be confirmed before the project is completed:

1. How the system will verify that a user is a current student.
2. Whether students will be allowed to upload pictures of lost and found items.
3. Whether email notifications will be included.
4. How long reports and user accounts should be stored.
5. Which hosting provider will be used.
6. Whether the school has any special rules about storing student information.

These decisions may affect some details of the system, but the main design will remain the same.

Campus Retrieve will use a modular monolithic architecture, PostgreSQL as its database and a managed hosting platform. This approach is suitable for the size of the project and will allow us to maintain and improve the system as needed.
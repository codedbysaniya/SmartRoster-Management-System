# SmartRoster – Workforce & Roster Management System

## Project Overview

SmartRoster is a browser-based workforce and roster management application designed to help operations managers manage employees, brands, processes, pods, and monthly work schedules.

The application helps generate monthly rosters, manage employee availability, view schedules, and identify staffing conflicts and coverage gaps.

## Live Application

https://smart-roster-management-system-two.vercel.app/

## GitHub Repository

https://github.com/codedbysaniya/SmartRoster-Management-System

## Features

- Dashboard with workforce and roster information.
- Employee management.
- Brand management.
- Process management.
- Pod management.
- Monthly roster generation.
- Employee availability management.
- Public holiday management.
- Conflict detection and coverage alerts.
- Different roster views and schedule management.
- Demo data for testing.

## Technologies Used

- React
- JavaScript
- Vite
- CSS
- Browser LocalStorage for data persistence

## Project Structure

```text
SmartRoster/
├── src/
│   ├── components/
│   ├── data/
│   │   └── seedData.js
│   ├── utils/
│   │   ├── rosterEngine.js
│   │   └── storage.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── index.html
├── package.json
└── vite.config.ts
```

## Installation and Setup

### Prerequisites

- Node.js
- npm
- Git

### Steps

1. Clone the repository:

```bash
git clone https://github.com/codedbysaniya/SmartRoster-Management-System.git
```

2. Open the project folder:

```bash
cd SmartRoster-Management-System
```

3. Install dependencies:

```bash
npm install --legacy-peer-deps
```

4. Start the development server:

```bash
npm run dev
```

5. Open the local URL displayed in the terminal.

### Production Build

```bash
npm run build
```

The production files are generated in the `dist` folder.

## Data Model and Design Decisions

The application organises information around employees, brands, processes, and operational pods.

- Employees contain workforce and availability information.
- Brands represent clients or business accounts.
- Processes represent the operational activities assigned to brands.
- Pods organise employees under pod leads.
- Assignments connect employees with their respective brands and processes.

The application uses sample data to demonstrate workforce and roster management.

## Roster Generation and Validation

The roster engine is maintained separately in `src/utils/rosterEngine.js`.

The application uses roster generation logic to prepare monthly schedules based on configured assignments and availability.

The system displays scheduling conflicts and coverage warnings so that managers can identify issues before finalising a roster.

## Handling Single-Resource and Multi-Resource Brands

Single-resource brands are handled through their dedicated employee assignments.

Brands with multiple employees can distribute work across different processes and share responsibilities where required.

This helps represent different staffing arrangements across brands.

## Handling Employee Unavailability

When an employee becomes unavailable, the roster needs to be checked for affected assignments and coverage gaps.

The application provides availability management and conflict alerts to help managers identify the impact and consider alternative assignments.

## Conflicting Requirements and Insufficient Staffing

The application identifies scheduling conflicts and coverage warnings.

When staffing is insufficient or an employee is unavailable, the issue is presented for manager attention rather than assuming that coverage is available.

Managers can review the affected schedules and make changes.

## Automation and Human Control

Roster generation and conflict identification are handled by the application.

Managers remain responsible for reviewing schedules, deciding how to resolve conflicts, and making final scheduling decisions.

This keeps the process practical while allowing human supervision.

## Future Scalability

If the number of employees and brands doubled, I would improve the data architecture by introducing a central database and backend API.

I would also improve scheduling performance, validation, and reporting to support a larger workforce.

## Future Improvements

With one additional week, I would prioritise:

- Stronger scheduling and validation rules.
- Better coverage optimisation.
- Central database integration.
- Roster export to Excel or CSV.
- Improved testing and error handling.

## Author

Developed as part of the Smart Roster Management System internship assessment.

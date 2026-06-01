# RoleSignal Project Spec

## One-Sentence Description

RoleSignal is a company-focused job intelligence platform that ingests public job postings from ATS sources, normalizes inconsistent job data, ranks roles against user intent, and explains why each job matched or was excluded.

## Problem

Company career pages often have inconsistent job titles and weak filters.

A user searching for "Entry Level Software Engineer" may need to manually check titles like:

- Software Engineer I
- New Grad Software Engineer
- Early Career Software Engineer
- University Graduate Software Engineer
- Associate Software Engineer
- Junior Backend Engineer
- SWE, Campus

At the same time, the user wants to avoid irrelevant roles like:

- Senior Software Engineer
- Staff Engineer
- Principal Engineer
- Engineering Manager
- Sales Engineer

## Target User

A job seeker who has specific companies they care about and wants a focused way to discover relevant roles at those companies.

## Core Value

"I want to work at these specific companies. Show me only the roles related to my target role, even when company career pages use inconsistent titles, bad filters, or awkward ATS search systems."

## MVP Features

- Company watchlist
- Company source setup
- Seeded jobs first
- Search UI
- Role matching/ranking engine
- Match explanations
- PostgreSQL schema
- Express API
- Greenhouse connector
- Raw job storage
- Normalized job storage
- Basic ingestion run logging
- Basic admin/debug view
- Docker Compose local environment
- README with architecture and screenshots

## Out of Scope for MVP

- Workday scraping
- Resume tailoring
- Auto-applying to jobs
- Payments
- Chrome extension
- Mobile app
- Full AI chatbot
- Multi-tenant enterprise admin
- Every ATS connector
- Full semantic embedding search
- Salary prediction

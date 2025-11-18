San Antonio Eats

A modern, containerized full-stack web app showcasing restaurants around San Antonio. Built to demonstrate real-world DevOps + full-stack skills using React, Next.js, Node/Express, PostgreSQL, and Docker created in 24 hours with more features to come!

Overview

San Antonio Eats lets users browse and search local food spots. The project highlights:

Multi-container Docker setup

REST API development

React component architecture

PostgreSQL data handling

Environment variable management

Tech Stack

Frontend: React, Next.js
Backend: Node.js, Express
Database: PostgreSQL
DevOps: Docker, Docker Compose, .env configuration

Running with Docker
docker-compose up --build

Environment Variables

Create a .env file:

POSTGRES_USER=yourUser
POSTGRES_PASSWORD=yourPassword
POSTGRES_DB=saeats
DB_HOST=db
DB_PORT=5432
BACKEND_PORT=5000
FRONTEND_PORT=3000

Features

Search restaurants

Card-style layout

Details view for each restaurant

Responsive UI

Structure
frontend/   → React UI  
backend/    → Express API  
docker-compose.yml  

API Examples

GET /restaurants

GET /restaurants/:id

GET /search?q=

Future Enhancements

User accounts

Reviews/Favorites

CI/CD pipeline (Jenkins or GitHub Actions)

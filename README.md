
# CareerAI — AI-Driven Career Guidance System

CareerAI is a full-stack web application designed to help users make informed career decisions through AI-powered career analysis, resume evaluation, skill-gap identification, and personalized learning roadmaps.

## Live Demo

https://careerai-project.onrender.com

## Key Features

- AI-powered career recommendations
- Resume analysis and evaluation
- Skill-gap identification
- Personalized career roadmaps
- Career demand insights
- Interactive analytics dashboard
- AI career advisory chatbot
- JWT-based authentication
- OTP-based password recovery
- Analysis history management
- Responsive user interface

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| AI Integration | Google Gemini API |
| Authentication | JWT, bcrypt |
| Email Service | Nodemailer |
| File Upload | Multer |
| Deployment | Render |
| Version Control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    A[User] --> B[Frontend]
    B --> C[REST API]
    C --> D[Node.js and Express]
    D --> E[MongoDB Atlas]
    D --> F[Gemini API]
    D --> G[Email Service]
```

## Security

- Password hashing using bcrypt
- JWT-based authentication
- OTP verification for password recovery
- Environment-based configuration for credentials

## Future Enhancements

- Improved automated testing
- Advanced career recommendation algorithms
- Enhanced resume evaluation
- Improved scalability and deployment

## Contributors

- Samrat Sharma — Project Lead
- Kumar Pushkar
- Ridhyansh

## Project Status

Under active development.

Developed as a B.Tech Information Technology academic project at Amity University, Noida.

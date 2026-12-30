
# Mohit Gusain — Developer Portfolio

A personal developer portfolio built with **HTML, CSS, and JavaScript**, featuring a lightweight Node.js server, dynamic JSON-based content management, and a private admin dashboard.

The portfolio showcases my professional experience, technical skills, education, projects, and provides a way to get in touch.

## Overview

This portfolio is designed to present my journey as a Software Engineer, with a focus on **Backend Engineering, Generative AI, and scalable application development**.

It includes a custom-built admin dashboard that allows portfolio content to be managed without manually editing the underlying JSON files.

## Features

- **Personal Portfolio:** Dedicated pages for profile, education, experience, projects, and contact information.
- **Dynamic Content Management:** Portfolio content is stored in JSON files and can be updated through the admin dashboard.
- **Admin Dashboard:** Private dashboard for managing portfolio content and viewing contact submissions.
- **Project Management:** Add, edit, delete, and reorder project entries.
- **Experience & Education Management:** Maintain professional experience and academic details.
- **Contact Form:** Accepts messages and stores submissions server-side.
- **Private Inbox:** View contact form submissions through the authenticated admin dashboard.
- **Responsive Design:** Designed to provide a consistent experience across screen sizes.
- **Motion & Animations:** Includes scroll-based animations and respects reduced-motion preferences.
- **Zero Runtime Dependencies:** Uses native HTML, CSS, and JavaScript with a lightweight Node.js server.

## Tech Stack

| Category | Technologies |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Node.js |
| Data Storage | JSON files |
| Authentication | Admin login using environment variables |
| Architecture | Lightweight Node.js server with admin API |

## Project Structure

```
portfolio/
├── assets/
│   ├── css/
│   │   └── style.css
│   ├── files/
│   │   └── resume.pdf
│   ├── img/
│   │   ├── og-preview.png
│   │   └── portrait.png
│   └── js/
│       ├── admin.js
│       └── main.js
├── data/
│   ├── contact.json
│   ├── education.json
│   ├── experience.json
│   ├── profile.json
│   └── projects.json
├── .env
├── .gitignore
├── admin.html
├── contact.html
├── education.html
├── experience.html
├── index.html
├── package.json
├── projects.html
├── README.md
└── server.js
```

## Getting Started

### Prerequisites

- Node.js
- npm

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/mohitgusain8671/Personal-Portfolio.git
   ```

2. Navigate to the project directory:

   ```bash
   cd Personal-Portfolio
   ```

3. Install dependencies if required by the project:

   ```bash
   npm install
   ```

4. Create a `.env` file in the project root:

   ```env
   ADMIN_USERNAME=your_admin_username
   ADMIN_PASSWORD=your_secure_password
   ```

5. Start the application:

   ```bash
   npm start
   ```

6. Open the portfolio:

   ```text
   http://localhost:3000
   ```

## Available Routes

| Page | Route |
|---|---|
| Home | `/` |
| Education | `/education` |
| Projects | `/projects` |
| Work Experience | `/experience` |
| Contact | `/contact` |
| Admin Dashboard | `/admin` |

## Admin Dashboard

The admin dashboard provides a central place to manage portfolio content.

Sign in using the credentials configured through environment variables:

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`

### Available Management Features

**1. Profile Management**
- Update name and tagline.
- Edit home page introduction.
- Manage location and public email.
- Update social media links.
- Change portrait and resume paths.

**2. Education, Experience & Projects**
- Create new entries.
- Edit existing information.
- Reorder entries.
- Delete entries.
- Save changes directly to the corresponding JSON files.

**3. Contact Inbox**
- View messages submitted through the contact form.
- Read stored contact submissions.
- Use the direct email action to respond.

Contact submissions are stored in `data/contact.json` and are accessible only through the authenticated admin interface.

## Customization

Replace the following placeholder assets with your own:

| File | Purpose |
|---|---|
| `assets/img/portrait.png` | Profile photograph |
| `assets/img/og-preview.png` | Social sharing preview image |
| `assets/files/resume.pdf` | Downloadable resume |

Portfolio content can be updated through the admin dashboard.

## Implementation Highlights

- Built a lightweight Node.js server to serve portfolio pages and provide the admin API.
- Implemented JSON-based content management to keep portfolio data separate from presentation.
- Created an admin interface for managing profile information, projects, education, and experience.
- Implemented server-side storage and private access to contact form submissions.
- Added scroll-driven hero title animations, where the letters "M" and "G" dock into the navigation bar.
- Developed scroll-progress timeline animations for education and professional experience pages.
- Used transform and opacity-based animations while respecting the `prefers-reduced-motion` accessibility setting.

## Security Notes

- Keep `.env` out of version control.
- Never commit real admin credentials.
- Use strong admin credentials before deployment.
- Configure HTTPS and appropriate server-side access controls before exposing the admin dashboard publicly.
- Ensure contact data and administrative APIs are not publicly accessible.

## License

This project is maintained as a personal portfolio. Please contact me before reusing substantial portions of the implementation.

# StaySphere
Needs Java 17, Maven, Node 20+, and Docker (or a local MySQL 8).

Set variables in each terminal (PowerShell: $env:NAME="value"):

    export DB_PASSWORD=choose-one
    export JWT_SECRET=any-random-text-of-at-least-32-characters
    export ADMIN_PASSWORD=choose-one

1. docker compose up -d
2. cd backend && mvn spring-boot:run
3. cd frontend && npm install && npm run dev

Open http://localhost:5173. Admin email: admin@staysphere.local

## Photos and video
Put files in frontend/public: photos/hotel.jpg, videos/tour.mp4, and for each room photos/room-1.jpg, videos/room-1.mp4 (number = room id).
Use your own media or free-licence sites such as Pexels or Unsplash. Missing files are simply hidden.
Edit frontend/src/hotel.js for the location and amenities.

## Screenshots

![Rooms](screenshots/rooms.png)

![Hotel and location](screenshots/hotel.png)

![Services](screenshots/services.png)

![Admin add room](screenshots/admin.png)

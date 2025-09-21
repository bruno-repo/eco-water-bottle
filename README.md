# Eco Water Bottle - Full Stack Application

A modern, scalable e-commerce platform for eco-friendly water bottles built with Next.js, Node.js, and Docker. This application features a microservices architecture with load balancing, caching, monitoring, and auto-scaling capabilities.

## 🏗️ Architecture

This project implements a production-ready microservices architecture with the following components:

- **Frontend**: Next.js 15 with React 19, TypeScript, and Tailwind CSS
- **Backend**: Node.js with Express, TypeScript, and MongoDB
- **Database**: MongoDB with Mongoose ODM
- **Caching**: Redis cluster with master-replica setup
- **Load Balancer**: NGINX with health checks
- **Monitoring**: Prometheus + Grafana + Node Exporter
- **Containerization**: Docker with multi-container orchestration

## 🚀 Features

### Core Features
- User authentication and authorization (JWT-based)
- Product catalog and management
- Newsletter subscription
- Performance monitoring
- Real-time health checks
- Auto-scaling backend and frontend services

### Technical Features
- Load balancing across multiple service instances
- Redis caching for improved performance
- Comprehensive monitoring and metrics
- Docker containerization
- Production-ready configuration
- Security middleware (Helmet, CORS, Rate limiting)

## 📁 Project Structure

```
eco-water-bottle/
├── docker-compose.yml              # Multi-container orchestration
├── eco-water-bottle-backend/       # Node.js/Express API
│   ├── src/
│   │   ├── config/                # Database and service configurations
│   │   ├── controllers/           # API route handlers
│   │   ├── middleware/            # Custom middleware
│   │   ├── models/                # MongoDB schemas
│   │   ├── routes/                # API routes
│   │   ├── types/                 # TypeScript type definitions
│   │   └── utils/                 # Utility functions
│   └── Dockerfile
├── eco-water-bottle-frontend/      # Next.js React application
│   ├── src/
│   │   ├── app/                   # Next.js app router
│   │   ├── components/            # React components
│   │   ├── contexts/              # React contexts
│   │   └── lib/                   # Utility libraries
│   └── Dockerfile
├── monitoring/                     # Prometheus configuration
├── nginx/                         # NGINX load balancer config
└── README.md
```

## 🛠️ Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)
- npm or yarn

## 🚀 Quick Start

### Using Docker (Recommended)

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd eco-water-bottle
   ```

2. **Set up environment variables**
   ```bash
   cp eco-water-bottle-backend/env.example eco-water-bottle-backend/.env
   ```
   Edit the `.env` file with your configuration:
   ```env
   JWT_SECRET=your-super-secret-jwt-key-here
   MONGO_ROOT_USERNAME=admin
   MONGO_ROOT_PASSWORD=password
   MONGO_DB_NAME=eco-water-bottle
   GRAFANA_PASSWORD=admin
   ```

3. **Start all services**
   ```bash
   docker-compose up -d
   ```

4. **Access the application**
   - Frontend: http://localhost:80
   - Backend API: http://localhost:80/api
   - Grafana Dashboard: http://localhost:3001 (admin/admin)
   - Prometheus: http://localhost:9090

### Local Development

1. **Backend Setup**
   ```bash
   cd eco-water-bottle-backend
   npm install
   npm run dev
   ```

2. **Frontend Setup**
   ```bash
   cd eco-water-bottle-frontend
   npm install
   npm run dev
   ```

3. **Database Setup**
   - Install MongoDB locally or use Docker:
     ```bash
     docker run -d -p 27017:27017 --name mongodb mongo:7.0
     ```

## 🔧 Configuration

### Environment Variables

#### Backend (.env)
```env
NODE_ENV=production
PORT=3001
MONGODB_URI=mongodb://localhost:27017/eco-water-bottle
REDIS_HOST=localhost
REDIS_PORT=6379
JWT_SECRET=your-super-secret-jwt-key-here
REDIS_CLUSTER=false
```

#### Frontend
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### Docker Services

The application runs the following services:

- **3x Backend instances** (load balanced)
- **2x Frontend instances** (load balanced)
- **MongoDB** (primary database)
- **Redis cluster** (1 master + 2 replicas)
- **NGINX** (load balancer)
- **Prometheus** (metrics collection)
- **Grafana** (monitoring dashboard)
- **Node Exporter** (system metrics)
- **Redis Exporter** (Redis metrics)

## 📊 Monitoring

### Grafana Dashboard
Access the monitoring dashboard at http://localhost:3001
- Default credentials: admin/admin
- View system metrics, application performance, and Redis statistics

### Prometheus Metrics
Access Prometheus at http://localhost:9090
- Query metrics and set up alerts
- Monitor service health and performance

### Health Checks
All services include health check endpoints:
- Backend: `/health`
- Frontend: `/`
- Database and Redis: Built-in health checks

## 🔒 Security Features

- JWT-based authentication
- Password hashing with bcrypt
- Rate limiting
- CORS protection
- Helmet security headers
- Input validation with express-validator
- Environment variable protection

## 🚀 Deployment

### Production Deployment

1. **Update environment variables** for production
2. **Configure domain names** in NGINX
3. **Set up SSL certificates**
4. **Deploy with Docker Compose**:
   ```bash
   docker-compose -f docker-compose.yml up -d
   ```

### Scaling

The application is designed for horizontal scaling:
- Backend services can be scaled by adding more instances
- Frontend services can be scaled independently
- Redis cluster supports read scaling
- NGINX load balancer distributes traffic

## 🧪 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile (protected)

### Products
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get product by ID
- `POST /api/products` - Create product (protected)
- `PUT /api/products/:id` - Update product (protected)
- `DELETE /api/products/:id` - Delete product (protected)

### Newsletter
- `POST /api/newsletter/subscribe` - Subscribe to newsletter

## 🛠️ Development

### Available Scripts

#### Backend
```bash
npm run dev      # Start development server
npm run build    # Build for production
npm start        # Start production server
```

#### Frontend
```bash
npm run dev      # Start development server
npm run build    # Build for production
npm start        # Start production server
npm run lint     # Run ESLint
```

### Code Structure

- **Backend**: RESTful API with Express.js
- **Frontend**: Next.js with App Router
- **Database**: MongoDB with Mongoose schemas
- **Caching**: Redis for session and data caching
- **Styling**: Tailwind CSS with responsive design



### Common Issues

1. **Port conflicts**: Ensure ports 80, 3001, 9090, and 3001 are available
2. **Docker issues**: Run `docker-compose down` and `docker-compose up -d` to restart
3. **Database connection**: Check MongoDB container status
4. **Redis connection**: Verify Redis cluster is running


### Health Checks

Check service health:
```bash
curl http://localhost/health
curl http://localhost:3001/health
```

# AGRIVI AI Engage for Zimbabwe

Intelligent AgriFood Ecosystem Platform for Zimbabwean farmers and agricultural stakeholders.

## 🌾 Overview

AGRIVI AI Engage is a comprehensive SaaS platform that transforms agricultural engagement across Zimbabwe's agrifood value chain through AI-powered conversational assistants, intelligent agricultural insights, and personalized farmer services.

### Key Features

- **🤖 AI-Powered Agricultural Assistants**: 24/7 intelligent support in English, Shona, and Ndebele
- **📱 WhatsApp-First Design**: Accessible via widely-used communication channels
- **🌤️ Weather Intelligence**: District-level forecasts and agricultural alerts
- **📊 Market Intelligence**: Real-time pricing from AMA and local cooperatives
- **🌱 Product Recommendations**: SeedCo and Complex Holdings integration
- **🐛 Pest & Disease Diagnosis**: Photo-based identification and treatment advice
- **💼 Lead Generation**: Automated sales pipeline for agricultural businesses
- **📈 Business Analytics**: Comprehensive dashboards for suppliers and stakeholders

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- WhatsApp Business API access

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd agrivi-ai-engage
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Set up the database**
   ```bash
   # Using Docker (recommended)
   docker-compose up postgres -d

   # Run migrations
   npm run db:migrate

   # Seed initial data
   npm run db:seed
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

6. **Set up WhatsApp webhook**
   ```bash
   # Use ngrok for local development
   ngrok http 3000

   # Configure webhook URL in WhatsApp Business Manager
   # URL: https://your-ngrok-url.ngrok.io/api/v1/whatsapp/webhook
   # Verify Token: your_verify_token_from_env
   ```

## 🏗️ Architecture

### Tech Stack

- **Backend**: Node.js + TypeScript + Express
- **Database**: PostgreSQL + Redis + MongoDB
- **AI/ML**: Custom NLP models for agricultural domain
- **Communication**: WhatsApp Business API + SMS
- **Deployment**: Docker + Render
- **Monitoring**: Winston + custom analytics

### Project Structure

```
src/
├── config/          # Configuration files
├── controllers/     # Route controllers
├── middleware/      # Express middleware
├── models/          # Database models
├── routes/          # API routes
├── services/        # Business logic services
├── types/           # TypeScript type definitions
├── utils/           # Utility functions
└── database/        # Migration and seeding scripts
```

## 📚 API Documentation

### Authentication Endpoints

- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - Login user
- `POST /api/v1/auth/refresh` - Refresh access token
- `GET /api/v1/auth/me` - Get current user profile

### WhatsApp Integration

- `POST /api/v1/whatsapp/webhook` - WhatsApp webhook endpoint
- `POST /api/v1/whatsapp/send` - Send WhatsApp message (admin)

### Core Features

- `GET /api/v1/conversations` - Get user conversations
- `GET /api/v1/users/profile` - Get/update user profile

## 🌐 Deployment

### Development

```bash
# Using Docker Compose
docker-compose up

# Manual setup
npm run dev
```

### Production (Render)

1. Connect your GitHub repository to Render
2. Create a new Web Service
3. Set environment variables in Render dashboard
4. Deploy automatically on git push

### Environment Variables

See `.env.example` for all required environment variables:

- Database connection strings
- WhatsApp Business API credentials
- External API keys (weather, market data)
- JWT secrets
- Payment gateway configurations

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- AGRIVI team for agricultural expertise
- Zimbabwe agricultural stakeholders for domain knowledge
- Open source community for excellent tools and libraries

## 📞 Support

For support and questions:
- Email: support@agrivi.co.zw
- Documentation: [Link to docs]
- Issues: [GitHub Issues]

---

**Built with ❤️ for Zimbabwean farmers** 🌾

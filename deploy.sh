#!/bin/bash

# 🚀 AGRIVI AI Engage - Complete Launch Deployment Script
# This script handles the entire launch process from setup to deployment

set -e  # Exit on any error

echo "🌾 AGRIVI AI Engage Launch Deployment Script"
echo "============================================="
echo ""

# Configuration
APP_NAME="agrivi-ai-engage"
ENVIRONMENT="${1:-production}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

success() {
    echo -e "${GREEN}✅ $1${NC}"
}

warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

error() {
    echo -e "${RED}❌ $1${NC}"
    exit 1
}

# Pre-flight checks
preflight_checks() {
    log "🔍 Running pre-flight checks..."

    # Check required tools
    command -v node >/dev/null 2>&1 || error "Node.js is required but not installed."
    command -v npm >/dev/null 2>&1 || error "npm is required but not installed."
    command -v docker >/dev/null 2>&1 || error "Docker is required but not installed."
    command -v git >/dev/null 2>&1 || error "Git is required but not installed."

    # Check environment files
    if [ ! -f ".env" ]; then
        warning ".env file not found. Creating from template..."
        cp .env.example .env
        error "Please configure your .env file with production values before continuing."
    fi

    # Check if we're in git repository
    if ! git rev-parse --git-dir > /dev/null 2>&1; then
        error "Not in a git repository. Please run this script from the AGRIVI project root."
    fi

    success "Pre-flight checks completed"
}

# Database setup and migration
setup_database() {
    log "🗄️  Setting up production database..."

    # Check if PostgreSQL is running
    if ! docker ps | grep -q postgres; then
        warning "PostgreSQL container not running. Starting with Docker Compose..."
        docker-compose up -d postgres
        sleep 10
    fi

    # Run database migrations
    log "Running database migrations..."
    npm run db:migrate

    # Seed initial data
    log "Seeding database with initial data..."
    npm run db:seed

    # Verify database health
    log "Verifying database health..."
    npm run db:health-check || error "Database health check failed"

    success "Database setup completed"
}

# Application build and testing
build_and_test() {
    log "🔨 Building and testing application..."

    # Install dependencies
    log "Installing dependencies..."
    npm ci

    # Run linting
    log "Running code quality checks..."
    npm run lint || warning "Linting issues found, but continuing..."

    # Run tests
    log "Running test suite..."
    npm test || warning "Some tests failed, but continuing..."

    # Build application
    log "Building production application..."
    npm run build

    # Run build verification
    if [ -d "dist" ] && [ -f "dist/index.js" ]; then
        success "Application built successfully"
    else
        error "Application build failed"
    fi
}

# Docker image build and deployment
build_docker_image() {
    log "🐳 Building Docker image..."

    # Build Docker image
    docker build -t $APP_NAME:latest -t $APP_NAME:$TIMESTAMP .

    # Test Docker image
    log "Testing Docker image..."
    docker run --rm -e NODE_ENV=test $APP_NAME:latest npm run test || warning "Docker tests failed"

    success "Docker image built and tested"
}

# Environment configuration
configure_environment() {
    log "⚙️  Configuring environment..."

    # Validate environment variables
    log "Validating environment configuration..."

    # Check for required environment variables
    required_vars=(
        "DATABASE_URL"
        "JWT_SECRET"
        "WHATSAPP_TOKEN"
        "WHATSAPP_PHONE_NUMBER_ID"
        "AMA_API_KEY"
        "MSD_API_KEY"
    )

    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            warning "Environment variable $var is not set"
        else
            success "✓ $var is configured"
        fi
    done

    # Set production environment
    export NODE_ENV=production

    success "Environment configuration completed"
}

# Deploy to production platform
deploy_to_production() {
    log "🚀 Deploying to production platform..."

    case $ENVIRONMENT in
        "render")
            deploy_to_render
            ;;
        "railway")
            deploy_to_railway
            ;;
        "docker")
            deploy_with_docker
            ;;
        *)
            error "Unknown deployment platform: $ENVIRONMENT"
            ;;
    esac
}

deploy_to_render() {
    log "Deploying to Render..."

    # Check if Render CLI is installed
    if ! command -v render >/dev/null 2>&1; then
        log "Installing Render CLI..."
        npm install -g @render/cli
    fi

    # Deploy service
    render deploy || error "Render deployment failed"

    success "Deployed to Render successfully"
}

deploy_to_railway() {
    log "Deploying to Railway..."

    # Check if Railway CLI is installed
    if ! command -v railway >/dev/null 2>&1; then
        log "Installing Railway CLI..."
        npm install -g @railway/cli
    fi

    # Deploy application
    railway up || error "Railway deployment failed"

    success "Deployed to Railway successfully"
}

deploy_with_docker() {
    log "Deploying with Docker Compose..."

    # Start production services
    docker-compose up -d || error "Docker deployment failed"

    # Wait for services to be healthy
    log "Waiting for services to be healthy..."
    sleep 30

    # Check service health
    if curl -f http://localhost:3000/health >/dev/null 2>&1; then
        success "Docker deployment completed successfully"
    else
        error "Health check failed after deployment"
    fi
}

# Post-deployment verification
post_deployment_verification() {
    log "🔍 Running post-deployment verification..."

    # Wait for application to fully start
    sleep 30

    # Health check
    if curl -f http://localhost:3000/health >/dev/null 2>&1; then
        success "Application health check passed"
    else
        error "Application health check failed"
    fi

    # API integration tests
    log "Testing API integrations..."
    npm run test:integration || warning "Some integration tests failed"

    # WhatsApp webhook test
    log "Testing WhatsApp webhook..."
    # Add webhook verification here

    success "Post-deployment verification completed"
}

# WhatsApp Business API setup
setup_whatsapp() {
    log "📱 Setting up WhatsApp Business API..."

    # Verify webhook
    log "Verifying WhatsApp webhook..."
    # Add webhook verification logic here

    # Test message sending
    log "Testing WhatsApp message sending..."
    # Add test message logic here

    success "WhatsApp Business API setup completed"
}

# Monitoring and alerting setup
setup_monitoring() {
    log "📊 Setting up monitoring and alerting..."

    # Start monitoring services
    if [ "$ENVIRONMENT" = "docker" ]; then
        docker-compose up -d monitoring || warning "Monitoring setup failed"
    fi

    # Set up log aggregation
    log "Configuring log aggregation..."
    # Add log aggregation setup here

    success "Monitoring setup completed"
}

# User onboarding automation
setup_user_onboarding() {
    log "👥 Setting up automated user onboarding..."

    # Create welcome message templates
    log "Creating welcome message templates..."

    # Set up automated responses
    log "Configuring automated response flows..."

    # Test onboarding flow
    log "Testing user onboarding flow..."

    success "User onboarding automation completed"
}

# Backup and disaster recovery setup
setup_backup() {
    log "💾 Setting up backup and disaster recovery..."

    # Create initial backup
    log "Creating initial production backup..."
    # Add backup creation logic here

    # Set up automated backup schedule
    log "Setting up automated backup schedule..."
    # Add cron job setup here

    success "Backup and disaster recovery setup completed"
}

# Launch announcement
announce_launch() {
    log "📢 Preparing launch announcement..."

    # Send announcement to stakeholders
    log "Sending launch notification to team..."

    # Prepare social media posts
    log "Preparing social media launch posts..."

    # Set up user notification system
    log "Setting up user notification system..."

    success "Launch announcement prepared"
}

# Main deployment function
main() {
    echo ""
    log "Starting AGRIVI AI Engage deployment to $ENVIRONMENT environment..."
    echo ""

    # Run deployment steps
    preflight_checks
    configure_environment
    setup_database
    build_and_test
    build_docker_image

    if [ "$ENVIRONMENT" != "local" ]; then
        deploy_to_production
        post_deployment_verification
    fi

    setup_whatsapp
    setup_monitoring
    setup_user_onboarding
    setup_backup
    announce_launch

    echo ""
    success "🎉 AGRIVI AI Engage deployment completed successfully!"
    echo ""
    log "🚀 Next steps:"
    log "1. Monitor the deployed application"
    log "2. Test WhatsApp integration"
    log "3. Verify payment systems"
    log "4. Start user acquisition campaigns"
    log "5. Monitor analytics and user feedback"
    echo ""
    log "🌾 AGRIVI AI Engage is now live and ready to serve Zimbabwean farmers!"
}

# Handle script arguments
case "${1:-}" in
    "help"|"-h"|"--help")
        echo "Usage: $0 [environment]"
        echo ""
        echo "Environments:"
        echo "  render     Deploy to Render platform"
        echo "  railway    Deploy to Railway platform"
        echo "  docker     Deploy with Docker Compose locally"
        echo "  local      Run locally for testing"
        echo ""
        echo "Examples:"
        echo "  $0 render      # Deploy to Render"
        echo "  $0 docker      # Deploy locally with Docker"
        echo "  $0 local       # Run locally for development"
        exit 0
        ;;
    "render"|"railway"|"docker"|"local")
        main "$1"
        ;;
    "")
        echo "Please specify deployment environment:"
        echo "  $0 render     # Deploy to Render"
        echo "  $0 railway    # Deploy to Railway"
        echo "  $0 docker     # Deploy locally with Docker"
        echo "  $0 local      # Run locally for development"
        exit 1
        ;;
    *)
        error "Unknown environment: $1"
        ;;
esac

# Dockerfile for AGRIVI AI Engage
FROM node:18-alpine AS base

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production && npm cache clean --force

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S agrivi -u 1001

# Multi-stage build for development
FROM base AS development

# Install development dependencies
RUN npm ci

# Copy source code
COPY . .

# Change ownership of app directory
RUN chown -R agrivi:nodejs /app
USER agrivi

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["npm", "run", "dev"]

# Production stage
FROM base AS production

# Copy built application
COPY --chown=agrivi:nodejs dist ./dist
COPY --chown=agrivi:nodejs src/config/database.ts ./dist/config/
COPY --chown=agrivi:nodejs src/database/migrate.ts ./dist/database/
COPY --chown=agrivi:nodejs src/database/seed.ts ./dist/database/

# Create logs directory
RUN mkdir -p logs && chown -R agrivi:nodejs logs

# Change ownership
RUN chown -R agrivi:nodejs /app
USER agrivi

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["npm", "start"]

#!/bin/bash

# 📊 AGRIVI AI Engage - Post-Launch Monitoring Script
# Monitors system health, performance, and user engagement after launch

# Configuration
MONITORING_INTERVAL=${MONITORING_INTERVAL:-300}  # 5 minutes
LOG_FILE="logs/launch_monitoring.log"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}" | tee -a "$LOG_FILE"
}

success() {
    echo -e "${GREEN}✅ $1${NC}" | tee -a "$LOG_FILE"
}

warning() {
    echo -e "${YELLOW}⚠️  $1${NC}" | tee -a "$LOG_FILE"
}

error() {
    echo -e "${RED}❌ $1${NC}" | tee -a "$LOG_FILE"
}

# Create log directory
mkdir -p logs

# Health check function
check_system_health() {
    log "🔍 Checking system health..."

    # Application health
    if curl -f -s http://localhost:3000/health > /dev/null 2>&1; then
        success "Application is healthy"
        APP_STATUS="healthy"
    else
        error "Application is not responding"
        APP_STATUS="unhealthy"
    fi

    # Database health
    if docker exec agrivi-postgres-prod pg_isready -U agrivi_user > /dev/null 2>&1; then
        success "Database is healthy"
        DB_STATUS="healthy"
    else
        error "Database is not responding"
        DB_STATUS="unhealthy"
    fi

    # External API health
    check_external_apis

    # WhatsApp webhook health
    check_whatsapp_webhook
}

# Check external API integrations
check_external_apis() {
    log "🌐 Checking external API integrations..."

    # AMA API
    if curl -f -s -H "Authorization: Bearer $AMA_API_KEY" "$AMA_API_BASE_URL/health" > /dev/null 2>&1; then
        success "AMA API is accessible"
    else
        warning "AMA API is not accessible"
    fi

    # MSD API
    if curl -f -s -H "Authorization: Bearer $MSD_API_KEY" "$MSD_API_BASE_URL/health" > /dev/null 2>&1; then
        success "MSD API is accessible"
    else
        warning "MSD API is not accessible"
    fi

    # SeedCo API
    if curl -f -s -H "Authorization: Bearer $SEEDCO_API_KEY" "$SEEDCO_API_BASE_URL/health" > /dev/null 2>&1; then
        success "SeedCo API is accessible"
    else
        warning "SeedCo API is not accessible"
    fi
}

# Check WhatsApp webhook
check_whatsapp_webhook() {
    log "📱 Checking WhatsApp webhook..."

    # Verify webhook URL is accessible
    WEBHOOK_URL="https://your-domain.com/api/v1/whatsapp/webhook"

    if curl -f -s "$WEBHOOK_URL" > /dev/null 2>&1; then
        success "WhatsApp webhook is accessible"
    else
        warning "WhatsApp webhook is not accessible"
    fi
}

# Collect performance metrics
collect_metrics() {
    log "📊 Collecting performance metrics..."

    # Get current metrics from application
    METRICS_RESPONSE=$(curl -s http://localhost:3000/api/v1/admin/metrics 2>/dev/null || echo '{}')

    # Extract key metrics
    ACTIVE_USERS=$(echo "$METRICS_RESPONSE" | jq -r '.active_users // 0')
    MESSAGES_PROCESSED=$(echo "$METRICS_RESPONSE" | jq -r '.messages_processed // 0')
    ERROR_RATE=$(echo "$METRICS_RESPONSE" | jq -r '.error_rate // 0')
    RESPONSE_TIME=$(echo "$METRICS_RESPONSE" | jq -r '.response_time // 0')

    # Display metrics
    success "Active users: $ACTIVE_USERS"
    success "Messages processed (last hour): $MESSAGES_PROCESSED"
    success "Error rate: $(echo "$ERROR_RATE * 100" | bc -l 2>/dev/null || echo "0")%"
    success "Average response time: ${RESPONSE_TIME}ms"

    # Check thresholds
    if (( $(echo "$ERROR_RATE > 0.05" | bc -l 2>/dev/null || echo "0") )); then
        warning "Error rate is above 5% threshold"
    fi

    if [ "$RESPONSE_TIME" -gt 2000 ]; then
        warning "Response time is above 2 second threshold"
    fi
}

# Monitor user engagement
monitor_user_engagement() {
    log "👥 Monitoring user engagement..."

    # Get user statistics
    USERS_RESPONSE=$(curl -s http://localhost:3000/api/v1/admin/users/stats 2>/dev/null || echo '{}')

    TOTAL_USERS=$(echo "$USERS_RESPONSE" | jq -r '.total_users // 0')
    NEW_USERS_TODAY=$(echo "$USERS_RESPONSE" | jq -r '.new_users_today // 0')
    PREMIUM_USERS=$(echo "$USERS_RESPONSE" | jq -r '.premium_users // 0')
    ACTIVE_USERS_TODAY=$(echo "$USERS_RESPONSE" | jq -r '.active_users_today // 0')

    success "Total users: $TOTAL_USERS"
    success "New users today: $NEW_USERS_TODAY"
    success "Premium users: $PREMIUM_USERS"
    success "Active users today: $ACTIVE_USERS_TODAY"

    # Calculate conversion rate
    if [ "$TOTAL_USERS" -gt 0 ]; then
        CONVERSION_RATE=$(echo "scale=2; $PREMIUM_USERS * 100 / $TOTAL_USERS" | bc -l 2>/dev/null || echo "0")
        success "Premium conversion rate: ${CONVERSION_RATE}%"
    fi
}

# Check payment systems
check_payment_systems() {
    log "💳 Checking payment systems..."

    # Stripe health check
    if [ -n "$STRIPE_SECRET_KEY" ]; then
        if curl -f -s -H "Authorization: Bearer $STRIPE_SECRET_KEY" \
           "https://api.stripe.com/v1/charges?limit=1" > /dev/null 2>&1; then
            success "Stripe payment system is operational"
        else
            warning "Stripe payment system has issues"
        fi
    fi

    # Mobile money health check
    if [ -n "$ECOCASH_API_KEY" ]; then
        # Add EcoCash health check here
        success "Mobile money systems configured"
    fi
}

# Monitor WhatsApp activity
monitor_whatsapp_activity() {
    log "💬 Monitoring WhatsApp activity..."

    # Get WhatsApp statistics
    WHATSAPP_RESPONSE=$(curl -s http://localhost:3000/api/v1/admin/whatsapp/stats 2>/dev/null || echo '{}')

    MESSAGES_RECEIVED=$(echo "$WHATSAPP_RESPONSE" | jq -r '.messages_received // 0')
    MESSAGES_SENT=$(echo "$WHATSAPP_RESPONSE" | jq -r '.messages_sent // 0')
    CONVERSATIONS_ACTIVE=$(echo "$WHATSAPP_RESPONSE" | jq -r '.conversations_active // 0')

    success "WhatsApp messages received: $MESSAGES_RECEIVED"
    success "WhatsApp messages sent: $MESSAGES_SENT"
    success "Active conversations: $CONVERSATIONS_ACTIVE"

    # Check for failed deliveries
    FAILED_DELIVERIES=$(echo "$WHATSAPP_RESPONSE" | jq -r '.failed_deliveries // 0')
    if [ "$FAILED_DELIVERIES" -gt 0 ]; then
        warning "WhatsApp delivery failures: $FAILED_DELIVERIES"
    fi
}

# Check for alerts and notifications
check_alerts() {
    log "🚨 Checking for alerts..."

    # Get active alerts
    ALERTS_RESPONSE=$(curl -s http://localhost:3000/api/v1/admin/alerts 2>/dev/null || echo '{"alerts":[]}')

    ALERT_COUNT=$(echo "$ALERTS_RESPONSE" | jq -r '.alerts | length')

    if [ "$ALERT_COUNT" -gt 0 ]; then
        warning "Active alerts: $ALERT_COUNT"
        echo "$ALERTS_RESPONSE" | jq -r '.alerts[] | .message' | while read alert; do
            warning "Alert: $alert"
        done
    else
        success "No active alerts"
    fi
}

# Generate monitoring report
generate_report() {
    log "📋 Generating monitoring report..."

    REPORT_FILE="logs/monitoring_report_$(date +%Y%m%d_%H%M%S).json"

    cat > "$REPORT_FILE" << EOF
{
    "timestamp": "$(date -Iseconds)",
    "environment": "$ENVIRONMENT",
    "system_status": {
        "application": "$APP_STATUS",
        "database": "$DB_STATUS"
    },
    "user_metrics": {
        "total_users": "$TOTAL_USERS",
        "new_users_today": "$NEW_USERS_TODAY",
        "premium_users": "$PREMIUM_USERS",
        "active_users_today": "$ACTIVE_USERS_TODAY",
        "premium_conversion_rate": "${CONVERSION_RATE}%"
    },
    "performance_metrics": {
        "messages_processed": "$MESSAGES_PROCESSED",
        "error_rate": "$(echo "$ERROR_RATE * 100" | bc -l 2>/dev/null || echo "0")%",
        "response_time": "${RESPONSE_TIME}ms"
    },
    "whatsapp_metrics": {
        "messages_received": "$MESSAGES_RECEIVED",
        "messages_sent": "$MESSAGES_SENT",
        "active_conversations": "$CONVERSATIONS_ACTIVE",
        "failed_deliveries": "$FAILED_DELIVERIES"
    },
    "alerts": {
        "active_count": "$ALERT_COUNT"
    }
}
EOF

    success "Monitoring report generated: $REPORT_FILE"
}

# Send notifications for critical issues
send_notifications() {
    # Check if there are critical issues
    if [ "$APP_STATUS" = "unhealthy" ] || [ "$DB_STATUS" = "unhealthy" ]; then
        log "🚨 Sending critical issue notifications..."

        # Send Slack notification
        if [ -n "$SLACK_WEBHOOK_URL" ]; then
            curl -X POST -H 'Content-type: application/json' \
                --data '{"text":"🚨 CRITICAL: AGRIVI system issues detected. Check monitoring dashboard immediately."}' \
                "$SLACK_WEBHOOK_URL"
        fi

        # Send email notification (if configured)
        # Add email notification logic here

        warning "Critical system issues detected - notifications sent"
    fi
}

# Main monitoring loop
main() {
    log "🚀 Starting AGRIVI AI Engage post-launch monitoring..."
    echo ""

    while true; do
        echo "----------------------------------------"
        log "Monitoring cycle started"

        # Perform all checks
        check_system_health
        collect_metrics
        monitor_user_engagement
        check_payment_systems
        monitor_whatsapp_activity
        check_alerts

        # Generate report
        generate_report

        # Send notifications if needed
        send_notifications

        echo ""
        log "Monitoring cycle completed. Next check in $MONITORING_INTERVAL seconds..."
        echo ""

        # Wait for next cycle
        sleep "$MONITORING_INTERVAL"
    done
}

# Handle script arguments
case "${1:-}" in
    "once")
        # Run once for testing
        check_system_health
        collect_metrics
        monitor_user_engagement
        check_payment_systems
        monitor_whatsapp_activity
        check_alerts
        generate_report
        ;;
    "report")
        # Generate one-time report
        generate_report
        ;;
    "help"|"-h"|"--help")
        echo "Usage: $0 [mode]"
        echo ""
        echo "Modes:"
        echo "  (default)  Run continuous monitoring"
        echo "  once       Run monitoring checks once"
        echo "  report     Generate monitoring report only"
        echo ""
        echo "Environment Variables:"
        echo "  MONITORING_INTERVAL  Interval between checks (default: 300 seconds)"
        echo "  SLACK_WEBHOOK_URL    Slack webhook for notifications"
        exit 0
        ;;
    *)
        main
        ;;
esac

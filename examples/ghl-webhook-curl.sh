#!/usr/bin/env bash
# Example curl request for GHL student-created webhook
# Replace BASE_URL and GHL_WEBHOOK_SECRET with your values

BASE_URL="http://localhost:3000"
SECRET="your-ghl-webhook-secret-here"

curl -X POST "${BASE_URL}/api/webhooks/ghl/student-created" \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: ${SECRET}" \
  -d @examples/ghl-webhook-payload.json

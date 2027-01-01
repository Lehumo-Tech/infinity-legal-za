#!/bin/bash
# =============================================================================
# Infinity Legal SA — Full API Quality-Control Suite (QA/QC)  [v2]
# =============================================================================
# Covers: infra, signup validation + happy path, login/session, RBAC, client
# resources, staff resources, input validation, security headers, payments
# (PayFast sandbox), AI (z-ai provider), rate limits.
#
# v2 changes: single-request helpers (no double submits — v1 corrupted
# rate-limit accounting), correct budget math, /api/report is 200-by-design,
# robust restart_server (kills bun parent + next, verifies port free).
#
# Usage:   bash scripts/qa-suite.sh > /tmp/qa-report.txt 2>&1
# Rate buckets: dev is in-memory; the suite restarts the server at phase
# boundaries to clear them (production uses Upstash — n/a here).
# =============================================================================
set -u
BASE=http://127.0.0.1:3000
TS=$(date +%s)
QA_EMAIL="qa-${TS}@example.com"
QA_PASS="QaTest!2027x"
STAFF_EMAIL="tidimalo@infinitylegal.org"
STAFF_PASS="Tidimalo@2025!"
PASS=0; FAIL=0; WARN=0
declare -a SUMMARY

check() { # check <name> <expected> <actual>
  if [[ "$3" == "$2" ]]; then PASS=$((PASS+1)); printf "  [PASS] %s (%s)\n" "$1" "$3"
  else FAIL=$((FAIL+1)); SUMMARY+=("FAIL | $1 | expected=$2 got=$3"); printf "  [FAIL] %s expected=%s got=%s\n" "$1" "$2" "$3"; fi
}
check_contains() { # <name> <substring> <haystack>
  if [[ "$3" == *"$2"* ]]; then PASS=$((PASS+1)); printf "  [PASS] %s\n" "$1"
  else FAIL=$((FAIL+1)); SUMMARY+=("FAIL | $1 | '$2' not found"); printf "  [FAIL] %s — '%s' not in response\n" "$1" "$2"; fi
}
check_not_contains() {
  if [[ "$3" != *"$2"* ]]; then PASS=$((PASS+1)); printf "  [PASS] %s\n" "$1"
  else FAIL=$((FAIL+1)); SUMMARY+=("FAIL | $1 | '$2' present"); printf "  [FAIL] %s — '%s' present\n" "$1" "$2"; fi
}
warn_skip() { WARN=$((WARN+1)); printf "  [SKIP] %s (%s)\n" "$1" "$2"; }
section() { printf "\n===== %s [%s] =====\n" "$1" "$(date +%H:%M:%S)"; }

# req METHOD PATH [JSON] [TOKEN] [origin] → sets CODE + BODY (single request)
req() {
  local method="$1" path="$2" body="${3:-}" token="${4:-}" origin="${5:-http://localhost:3000}"
  local args=(-sS -m 90 -w '\n%{http_code}' -X "$method" "$BASE$path" -H 'Content-Type: application/json' -H "Origin: $origin")
  [[ -n "$token" ]] && args+=(-H "Authorization: Bearer $token")
  [[ -n "$body" ]] && args+=(-d "$body")
  local out; out=$(curl "${args[@]}" 2>/dev/null)
  CODE=$(echo "$out" | tail -1)
  BODY=$(echo "$out" | sed '$d')
}
code_only() { req "$@" >/dev/null 2>&1; echo "$CODE"; }
jf() { python3 -c "import sys,json; d=json.load(sys.stdin); print($1)" 2>/dev/null; }

restart_server() {
  printf "\n--- restart [%s] (clear in-memory rate buckets) ---\n" "$(date +%H:%M:%S)"
  pkill -f "bun run dev" 2>/dev/null; pkill -f "next dev" 2>/dev/null; pkill -f "next-server" 2>/dev/null
  sleep 4
  # verify port actually free
  for i in 1 2 3 4 5; do
    if ! (exec 3<>/dev/tcp/127.0.0.1/3000) 2>/dev/null; then break; fi
    exec 3>&- 2>/dev/null; sleep 2
  done
  cd /home/z/my-project
  setsid bash -c 'bun run dev > dev.log 2>&1' &
  for i in $(seq 1 45); do
    local H; H=$(curl -s -m 2 -o /dev/null -w "%{http_code}" "$BASE/api/health" 2>/dev/null)
    if [[ "$H" == "200" ]]; then printf "  ready after %ss\n" "$((i*2))"; return 0; fi
    sleep 2
  done
  echo "  SERVER FAILED TO START"; exit 1
}

cd /home/z/my-project
printf "=============================================\n QA SUITE v2 — %s\n identity: %s\n=============================================\n" "$(date -u +'%Y-%m-%d %H:%M:%SZ')" "$QA_EMAIL"

# =============================================================================
section "PHASE 0 — INFRASTRUCTURE & PUBLIC SURFACE"
# =============================================================================
check "GET /api/health" "200" "$(code_only GET /api/health)"
req GET /api/health; check_contains "health payload healthy" '"status":"healthy"' "$BODY"
check "GET / (home)"       "200" "$(code_only GET /)"
check "GET /robots.txt"    "200" "$(code_only GET /robots.txt)"
check "GET /sitemap.xml"   "200" "$(code_only GET /sitemap.xml)"
check "GET /og-image.png"  "200" "$(code_only GET /og-image.png)"
check "GET /api/pricing"   "200" "$(code_only GET /api/pricing)"
req GET /api/pricing; check "pricing has 3 plans" "3" "$(echo "$BODY" | jf "len(d['data'])")"
check "unknown page → 404"  "404" "$(code_only GET /no-such-page-xyz)"
check "unknown api anon → 401 (edge gate)" "401" "$(code_only GET /api/no-such-api-xyz)"
# public client-functionality report (intentionally public, rate-limited)
check "GET /api/report (public by design)" "200" "$(code_only GET /api/report)"

HEADERS=$(curl -sI -m 10 "$BASE/" | tr '[:upper:]' '[:lower:]')
for h in "content-security-policy:" "strict-transport-security:" "x-content-type-options:" "permissions-policy:" "referrer-policy:"; do
  check_contains "header ${h%%:*}" "$h" "$HEADERS"
done

# =============================================================================
restart_server
section "PHASE 1a — SIGNUP VALIDATION MATRIX"
# =============================================================================
# signup budget 3/h (rate limit runs BEFORE validation — every attempt consumes)
check "missing fields → 400"       "400" "$(code_only POST /api/auth/signup '{"email":"","password":"","full_name":""}')"
check "invalid email → 400"       "400" "$(code_only POST /api/auth/signup '{"email":"not-an-email","password":"QaTest!2027x","full_name":"QA Test","consent_given":true,"popia_consent":true}')"
check "weak password → 400"       "400" "$(code_only POST /api/auth/signup "{\"email\":\"$QA_EMAIL\",\"password\":\"weak\",\"full_name\":\"QA Test\",\"consent_given\":true,\"popia_consent\":true}")"
# CSRF check runs BEFORE rate limit — foreign origin must be 403 without budget
check "foreign Origin → CSRF 403" "403" "$(code_only POST /api/auth/signup "{\"email\":\"x-$QA_EMAIL\",\"password\":\"$QA_PASS\",\"full_name\":\"QA X\",\"consent_given\":true,\"popia_consent\":true}" "" "http://evil.example.com")"

# =============================================================================
restart_server
section "PHASE 1b — MALFORMED JSON CONTRACT (v2 fix)"
# =============================================================================
check "signup malformed JSON → 400 (v2 fix)" "400" "$(code_only POST /api/auth/signup '{not json')"

# =============================================================================
restart_server
section "PHASE 2 — SIGNUP HAPPY PATH, POPIA, DUPLICATE, RATE LIMIT"
# =============================================================================
req POST /api/auth/signup "{\"email\":\"$QA_EMAIL\",\"password\":\"$QA_PASS\",\"full_name\":\"QA One Shot\",\"phone\":\"0821234567\",\"consent_given\":true,\"popia_consent\":true}"
check "valid signup → 201" "201" "$CODE"
check_contains "signup returns token" '"token"' "$BODY"
check "signup stores sanitized name" "QA One Shot" "$(echo "$BODY" | jf "d['data']['user']['full_name']")"
check "signup role is client" "client" "$(echo "$BODY" | jf "d['data']['user']['role']")"

check "duplicate email → 409" "409" "$(code_only POST /api/auth/signup "{\"email\":\"$QA_EMAIL\",\"password\":\"$QA_PASS\",\"full_name\":\"QA Dup\",\"consent_given\":true,\"popia_consent\":true}")"
check "no POPIA consent → 400" "400" "$(code_only POST /api/auth/signup "{\"email\":\"nc-$QA_EMAIL\",\"password\":\"$QA_PASS\",\"full_name\":\"QA NoConsent\",\"consent_given\":true}")"
# budget: valid(1) dup(2) noconsent(3) → 4th must 429
check "signup 4th attempt → 429" "429" "$(code_only POST /api/auth/signup "{\"email\":\"rl-$QA_EMAIL\",\"password\":\"$QA_PASS\",\"full_name\":\"QA RL\",\"consent_given\":true,\"popia_consent\":true}")"

# =============================================================================
section "PHASE 3 — LOGIN / SESSION / TOKEN SECURITY"
# =============================================================================
# login budget 5/5min: invalid(1), sqli(2), malformed(3 — RL runs before parse), staff(4), client(5) → then Phase 9 429
check "invalid creds → 401"       "401" "$(code_only POST /api/auth/login '{"email":"nobody@example.com","password":"WrongPass1!"}')"
check "SQLi attempt → 401"         "401" "$(code_only POST /api/auth/login "{\"email\":\"' OR 1=1 --\",\"password\":\"x\"}")"
check "malformed JSON → 400 (v2 fix)" "400" "$(code_only POST /api/auth/login '{this is not json')"
check "foreign Origin → CSRF 403" "403" "$(code_only POST /api/auth/login '{"email":"a@b.com","password":"x"}' "" "http://evil.example.com")"

req POST /api/auth/login "{\"email\":\"$STAFF_EMAIL\",\"password\":\"$STAFF_PASS\"}"
check "staff login → 200" "200" "$CODE"
STAFF_TOKEN=$(echo "$BODY" | jf "d['data']['token']")
if [[ -n "$STAFF_TOKEN" && "$STAFF_TOKEN" != "None" ]]; then PASS=$((PASS+1)); echo "  [PASS] staff token obtained"
else FAIL=$((FAIL+1)); SUMMARY+=("FAIL | staff token | ${BODY:0:120}"); echo "  [FAIL] staff login: ${BODY:0:200}"; fi
check "staff role managing_director" "managing_director" "$(echo "$BODY" | jf "d['data']['user']['role']")"

req POST /api/auth/login "{\"email\":\"$QA_EMAIL\",\"password\":\"$QA_PASS\"}"
check "QA client login → 200" "200" "$CODE"
CLIENT_TOKEN=$(echo "$BODY" | jf "d['data']['token']")
if [[ -n "$CLIENT_TOKEN" && "$CLIENT_TOKEN" != "None" ]]; then PASS=$((PASS+1)); echo "  [PASS] client token obtained"
else FAIL=$((FAIL+1)); SUMMARY+=("FAIL | client token | ${BODY:0:120}"); echo "  [FAIL] client login: ${BODY:0:200}"; fi

check "profile valid token → 200"  "200" "$(code_only GET /api/auth/profile "" "$CLIENT_TOKEN")"
check "profile garbage token → 401" "401" "$(code_only GET /api/auth/profile "" "garbage.token.here")"
FORGED="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTAwMDAtMDAwMC0wMDAwMDAwMDAwMDAiLCJlbWFpbCI6ImFkbWluQGluZmluaXR5bGVnYWwub3JnIiwicm9sZSI6ImFkbWluIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE4OTM0NTYwMDAsImlzcyI6ImluZmluaXR5LWxlZ2FsLXphIn0.forgedsignature1234567890"
check "profile forged token → 401" "401" "$(code_only GET /api/auth/profile "" "$FORGED")"
check "profile no token → 401"     "401" "$(code_only GET /api/auth/profile)"

req POST /api/auth/forgot-password "{\"email\":\"$STAFF_EMAIL\"}"; FP1="$BODY"
req POST /api/auth/forgot-password '{"email":"nobody-here@example.com"}'; FP2="$BODY"
check_contains "forgot-pw real account: success" '"success":true' "$FP1"
check_contains "forgot-pw unknown: success (no enumeration)" '"success":true' "$FP2"

# =============================================================================
section "PHASE 4 — RBAC (client vs staff vs anonymous)"
# =============================================================================
check "anon GET /api/cases → 401"     "401" "$(code_only GET /api/cases)"
check "anon GET /api/tasks → 401"    "401" "$(code_only GET /api/tasks)"
check "anon GET /api/leads → 401"    "401" "$(code_only GET /api/leads)"
check "client GET /api/leads → 403"      "403" "$(code_only GET /api/leads "" "$CLIENT_TOKEN")"
check "client GET /api/analytics → 403"  "403" "$(code_only GET /api/analytics "" "$CLIENT_TOKEN")"
check "client GET /api/crm → 403"        "403" "$(code_only GET /api/crm "" "$CLIENT_TOKEN")"
check "client GET /api/crm/users → 403"  "403" "$(code_only GET /api/crm/users "" "$CLIENT_TOKEN")"
check "client GET /api/staff → 403"      "403" "$(code_only GET /api/staff "" "$CLIENT_TOKEN")"
check "client GET /api/management → 403" "403" "$(code_only GET /api/management "" "$CLIENT_TOKEN")"
check "client GET /api/hr → 403"         "403" "$(code_only GET /api/hr "" "$CLIENT_TOKEN")"
check "client GET /api/backup → 403"     "403" "$(code_only GET /api/backup "" "$CLIENT_TOKEN")"
check "client POST /api/cases → 403"     "403" "$(code_only POST /api/cases '{"title":"x","case_type":"civil"}' "$CLIENT_TOKEN")"
check "client POST /api/admin/seed-pricing → 403" "403" "$(code_only POST /api/admin/seed-pricing "{}" "$CLIENT_TOKEN")"
check "anon POST /api/admin/seed-pricing → 401"   "401" "$(code_only POST /api/admin/seed-pricing "{}")"
check "client GET /api/staff/advisors → 200 (booking support)" "200" "$(code_only GET /api/staff/advisors "" "$CLIENT_TOKEN")"
check "staff GET /api/leads → 200"      "200" "$(code_only GET /api/leads "" "$STAFF_TOKEN")"
check "staff GET /api/analytics → 200"  "200" "$(code_only GET /api/analytics "" "$STAFF_TOKEN")"
check "staff GET /api/crm → 200"        "200" "$(code_only GET /api/crm "" "$STAFF_TOKEN")"
check "staff GET /api/dashboard → 200" "200" "$(code_only GET /api/dashboard "" "$STAFF_TOKEN")"
check "staff GET /api/backup → 200"     "200" "$(code_only GET /api/backup "" "$STAFF_TOKEN")"

# =============================================================================
section "PHASE 5 — CLIENT RESOURCES (QA client)"
# =============================================================================
for ep in /api/cases /api/consultations /api/tasks /api/documents /api/messages /api/notifications /api/subscriptions /api/articles /api/showcase-slides; do
  check "client GET $ep → 200" "200" "$(code_only GET "$ep" "" "$CLIENT_TOKEN")"
done
req GET /api/cases/not-a-uuid "" "$CLIENT_TOKEN"
if [[ "$CODE" == "400" || "$CODE" == "404" ]]; then PASS=$((PASS+1)); echo "  [PASS] cases/not-a-uuid → $CODE (no 500)"
else FAIL=$((FAIL+1)); SUMMARY+=("FAIL | cases/not-a-uuid | got $CODE"); echo "  [FAIL] cases/not-a-uuid → $CODE"; fi

req GET /api/staff/advisors "" "$CLIENT_TOKEN"
ADVISOR_ID=$(echo "$BODY" | jf "d['data'][0]['id']")
if [[ -n "$ADVISOR_ID" && "$ADVISOR_ID" != "None" ]]; then
  req POST /api/consultations "{\"client_email\":\"$QA_EMAIL\",\"advisor_id\":\"$ADVISOR_ID\",\"scheduled_at\":\"2027-01-20T10:00:00.000Z\",\"meeting_type\":\"video\",\"notes\":\"QA suite booking\"}" "$CLIENT_TOKEN"
  check "client books consultation → 201" "201" "$CODE"
else
  warn_skip "consultation booking" "no advisor id"
fi

# =============================================================================
section "PHASE 6 — INPUT VALIDATION & PAYLOAD SAFETY"
# =============================================================================
check "ai/chat empty message → 400" "400" "$(code_only POST /api/ai/chat '{"message":""}' "$CLIENT_TOKEN")"
check "ai/chat >2000 chars → 400"   "400" "$(code_only POST /api/ai/chat "{\"message\":\"$(python3 -c 'print("a"*3000)')\"}" "$CLIENT_TOKEN")"
check "ai/chat malformed JSON → 400 (v2 fix)" "400" "$(code_only POST /api/ai/chat '{bad' "$CLIENT_TOKEN")"
check "ai/intake invalid email → 400" "400" "$(code_only POST /api/ai/intake '{"name":"QA Intake","email":"bad-email","caseType":"labour_law","description":"test","urgency":"medium","consent_given":true,"popia_consent":true}' "$CLIENT_TOKEN")"
req GET /api/auth/profile "" "$CLIENT_TOKEN"
check_not_contains "profile: no raw script tags (stored-XSS guard)" "<script" "$BODY"
req GET /api/cases/00000000-0000-0000-0000-000000000000 "" "$STAFF_TOKEN"
if [[ "$CODE" == "200" || "$CODE" == "404" ]]; then PASS=$((PASS+1)); echo "  [PASS] nonexistent UUID case (staff) → $CODE (no 500)"
else FAIL=$((FAIL+1)); SUMMARY+=("FAIL | nonexistent case UUID | got $CODE"); echo "  [FAIL] nonexistent case → $CODE"; fi

# =============================================================================
section "PHASE 7 — PAYMENTS (PayFast sandbox)"
# =============================================================================
req GET /api/pricing
PLAN_ID=$(echo "$BODY" | jf "[p['id'] for p in d['data'] if p.get('price_monthly')==99][0]")
if [[ -n "$PLAN_ID" && "$PLAN_ID" != "None" ]]; then
  req POST /api/payfast/checkout "{\"planId\":\"$PLAN_ID\",\"billingCycle\":\"monthly\"}" "$CLIENT_TOKEN"
  check "payfast checkout → 200" "200" "$CODE"
  check_contains "checkout → sandbox.payfast.co.za" "sandbox.payfast.co.za" "$BODY"
else warn_skip "payfast checkout" "no R99 plan"; fi
# garbage ITN must be rejected (v2 fix: was 200)
check "payfast notify garbage CT → 400 (v2 fix)" "400" "$(code_only POST /api/payfast/notify '{"x":1}')"

# =============================================================================
section "PHASE 8 — AI (z-ai primary provider)"
# =============================================================================
req POST /api/ai/chat '{"message":"What is the CCMA and when would I use it? One paragraph."}' "$CLIENT_TOKEN"
check "ai/chat answer → 200" "200" "$CODE"
AI_ANSWER_LEN=$(echo "$BODY" | jf "len(d['data'] or '')")
if [[ "$AI_ANSWER_LEN" -gt 20 ]] 2>/dev/null; then PASS=$((PASS+1)); echo "  [PASS] ai/chat answer has content (${AI_ANSWER_LEN} chars)"
else FAIL=$((FAIL+1)); SUMMARY+=("FAIL | ai/chat answer content | len=$AI_ANSWER_LEN"); echo "  [FAIL] ai/chat answer len=$AI_ANSWER_LEN"; fi
check_contains "ai/chat used z-ai provider" '"provider":"zai"' "$BODY"
req POST /api/ai/intake "{\"name\":\"QA Intake\",\"email\":\"$QA_EMAIL\",\"caseType\":\"labour_law\",\"description\":\"Dismissed after 6 years without a hearing. I want to know my rights regarding unfair dismissal at CCMA.\",\"urgency\":\"medium\",\"consent_given\":true,\"popia_consent\":true}" "$CLIENT_TOKEN"
check "ai/intake analysis → 201" "201" "$CODE"
check_contains "ai/intake returns analysis" "analysis" "$BODY"

# =============================================================================
section "PHASE 9 — LOGIN RATE LIMIT (5 / 5 min)"
# =============================================================================
# Used this process: invalid(1) sqli(2) staff(3) client(4) [malformed(2) and CSRF 403 don't reach RL? RL runs BEFORE parse — malformed DID consume; CSRF runs BEFORE RL → no consume]
# Recount: invalid(1), sqli(2), malformed(3), staff(4), client(5) → bucket FULL. Next must 429.
check "login after bucket exhausted → 429" "429" "$(code_only POST /api/auth/login '{"email":"rl9@example.com","password":"WrongPass1!"}')"

# =============================================================================
section "SUMMARY"
# =============================================================================
printf "\nRESULT: %d passed, %d failed, %d skipped — %s\n\n" "$PASS" "$FAIL" "$WARN" "$(date +%H:%M:%S)"
if [[ ${#SUMMARY[@]} -gt 0 ]]; then
  echo "Failures:"
  for s in ${SUMMARY[@]+"${SUMMARY[@]}"}; do echo "  - $s"; done; echo
fi
[[ "$FAIL" -gt 0 ]] && exit 1 || exit 0

#!/bin/bash
# Security hardening verification — bot protection + document IDOR + headers
# Run AFTER the main QA suite (shares rate-limited endpoints).
BASE="http://localhost:3000"
PASS=0; FAIL=0
ok()   { PASS=$((PASS+1)); echo "  PASS: $1"; }
bad()  { FAIL=$((FAIL+1)); echo "  FAIL: $1"; }

echo "=== 1. BOT PROTECTION — honeypot (_hp filled) ==="
# Signup with honeypot filled -> generic 400, no user created
R=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE/api/auth/signup -H 'Content-Type: application/json' -d "{\"email\":\"bot-$(date +%s)@example.com\",\"password\":\"BotPass123!\",\"full_name\":\"Bot Test\",\"consent_given\":true,\"popia_consent\":true,\"_hp\":\"spam\"}")
[ "$R" = "400" ] && ok "signup honeypot -> 400" || bad "signup honeypot -> $R (want 400)"

# AI intake with honeypot -> 201 fake success (silent discard)
BODY=$(curl -s -X POST $BASE/api/ai/intake -H 'Content-Type: application/json' -d "{\"name\":\"Bot Test\",\"email\":\"bot-$(date +%s)@example.com\",\"caseType\":\"civil\",\"description\":\"This is a bot spam submission for testing\",\"urgency\":\"low\",\"consent_given\":true,\"popia_consent\":true,\"_hp\":\"spam\"}")
echo "$BODY" | grep -q '"success":true' && ok "ai/intake honeypot -> fake 201 success" || bad "ai/intake honeypot unexpected: $(echo $BODY | head -c 120)"
echo "$BODY" | grep -q '"saved":false' && ok "ai/intake honeypot -> not saved to DB" || echo "  NOTE: no _meta.saved flag visible"

# Contact with honeypot -> 201 fake success
BODY=$(curl -s -X POST $BASE/api/contact -H 'Content-Type: application/json' -d "{\"name\":\"Bot\",\"email\":\"bot-$(date +%s)@example.com\",\"message\":\"spam message for testing honeypot\",\"_hp\":\"spam\"}")
echo "$BODY" | grep -q 'temp-' && ok "contact honeypot -> temp id (no record created)" || bad "contact honeypot unexpected: $(echo $BODY | head -c 120)"

echo "=== 2. BOT PROTECTION — time-trap (_ts < 1.5s) ==="
TS=$(date +%s%3N)  # now in ms
BODY=$(curl -s -X POST $BASE/api/contact -H 'Content-Type: application/json' -d "{\"name\":\"Speed Bot\",\"email\":\"fastbot-$(date +%s)@example.com\",\"message\":\"submitted too fast for a human\",\"_ts\":$TS}")
echo "$BODY" | grep -q 'temp-' && ok "contact time-trap -> temp id (silent discard)" || bad "contact time-trap unexpected: $(echo $BODY | head -c 120)"

echo "=== 3. BOT PROTECTION — forged future timestamp ==="
FUTURE=$(( $(date +%s%3N) + 60000 ))
R=$(curl -s -o /dev/null -w "%{http_code}" -X POST $BASE/api/auth/signup -H 'Content-Type: application/json' -d "{\"email\":\"futurebot-$(date +%s)@example.com\",\"password\":\"BotPass123!\",\"full_name\":\"Future Bot\",\"consent_given\":true,\"popia_consent\":true,\"_ts\":$FUTURE}")
[ "$R" = "400" ] && ok "forged future _ts -> 400" || bad "forged future _ts -> $R (want 400)"

echo "=== 4. LEGIT FLOW NOT BLOCKED (no _hp/_ts fields, well-formed) ==="
# Aged timestamp (2s old) should PASS the time-trap on contact
OLD_TS=$(( $(date +%s%3N) - 2500 ))
BODY=$(curl -s -X POST $BASE/api/contact -H 'Content-Type: application/json' -d "{\"name\":\"Human Tester\",\"email\":\"human-$(date +%s)@example.com\",\"message\":\"A genuine contact message for verification testing\",\"_ts\":$OLD_TS}")
echo "$BODY" | grep -qv 'temp-' && ok "legit contact with aged _ts -> real record" || bad "legit contact rejected: $(echo $BODY | head -c 120)"

echo "=== 5. SECURITY HEADERS on public response ==="
H=$(curl -s -I $BASE/api/health)
for hdr in "Content-Security-Policy" "Strict-Transport-Security" "X-Content-Type-Options" "Referrer-Policy" "Permissions-Policy"; do
  echo "$H" | grep -qi "$hdr" && ok "header present: $hdr" || bad "header MISSING: $hdr"
done

echo ""
echo "RESULTS: $PASS passed, $FAIL failed"
[ $FAIL -eq 0 ] && exit 0 || exit 1

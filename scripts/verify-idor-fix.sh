#!/bin/bash
# Documents IDOR fix + upload restriction verification
BASE="http://localhost:3000"
PASS=0; FAIL=0
ok()   { PASS=$((PASS+1)); echo "  PASS: $1"; }
bad()  { FAIL=$((FAIL+1)); echo "  FAIL: $1"; }

echo "=== 1. Login as MD (staff) ==="
MD_TOKEN=$(curl -s -X POST $BASE/api/auth/login -H 'Content-Type: application/json' -H "Origin: $BASE" -d '{"email":"tidimalo@infinitylegal.org","password":"Tidimalo@2025!"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['token'])" 2>/dev/null)
[ -n "$MD_TOKEN" ] && ok "MD login" || bad "MD login failed"

echo "=== 2. Signup fresh client ==="
TS=$(date +%s)
CLIENT_TOKEN=$(curl -s -X POST $BASE/api/auth/signup -H 'Content-Type: application/json' -H "Origin: $BASE" -d "{\"email\":\"idor-$TS@example.com\",\"password\":\"IdorTest123!\",\"full_name\":\"Idor Tester\",\"consent_given\":true,\"popia_consent\":true}" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['token'])" 2>/dev/null)
[ -n "$CLIENT_TOKEN" ] && ok "client signup + token" || bad "client signup failed"

echo "=== 3. Get a case the client does NOT own (via MD) ==="
CASE_ID=$(curl -s "$BASE/api/cases?perPage=5" -H "Authorization: Bearer $MD_TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin)['data']['data']; print(d[0]['id'] if d else '')" 2>/dev/null)
[ -n "$CASE_ID" ] && ok "found case: ${CASE_ID:0:8}..." || bad "no case found"

echo "=== 4. IDOR: client attaches document to foreign case -> expect 403 ==="
R=$(curl -s -o /tmp/idor-body.json -w "%{http_code}" -X POST $BASE/api/documents -H 'Content-Type: application/json' -H "Origin: $BASE" -H "Authorization: Bearer $CLIENT_TOKEN" -d "{\"case_id\":\"$CASE_ID\",\"file_name\":\"malicious.pdf\",\"file_path\":\"uploads/malicious.pdf\",\"document_type\":\"contract\"}")
[ "$R" = "403" ] && ok "client -> foreign case blocked (403)" || bad "client -> foreign case got $R: $(cat /tmp/idor-body.json | head -c 140)"

echo "=== 5. Upload restrictions ==="
R=$(curl -s -o /tmp/r1.json -w "%{http_code}" -X POST $BASE/api/documents -H 'Content-Type: application/json' -H "Origin: $BASE" -H "Authorization: Bearer $MD_TOKEN" -d "{\"case_id\":\"$CASE_ID\",\"file_name\":\"x.pdf\",\"file_path\":\"uploads/../../etc/passwd\",\"document_type\":\"contract\"}")
[ "$R" = "400" ] && ok "path traversal blocked (400)" || bad "path traversal got $R"

R=$(curl -s -o /tmp/r2.json -w "%{http_code}" -X POST $BASE/api/documents -H 'Content-Type: application/json' -H "Origin: $BASE" -H "Authorization: Bearer $MD_TOKEN" -d "{\"case_id\":\"$CASE_ID\",\"file_name\":\"x.exe\",\"file_path\":\"uploads/x.exe\",\"mime_type\":\"application/x-msdownload\",\"document_type\":\"contract\"}")
[ "$R" = "400" ] && ok "executable MIME blocked (400)" || bad "bad MIME got $R"

R=$(curl -s -o /tmp/r3.json -w "%{http_code}" -X POST $BASE/api/documents -H 'Content-Type: application/json' -H "Origin: $BASE" -H "Authorization: Bearer $MD_TOKEN" -d "{\"case_id\":\"$CASE_ID\",\"file_name\":\"huge.bin\",\"file_path\":\"uploads/huge.bin\",\"document_type\":\"contract\",\"file_size\":999999999}")
[ "$R" = "400" ] && ok "oversized file_size blocked (400)" || bad "oversize got $R"

echo "=== 6. Sanity: MD CAN attach to any case (staff path works) ==="
R=$(curl -s -o /tmp/r4.json -w "%{http_code}" -X POST $BASE/api/documents -H 'Content-Type: application/json' -H "Origin: $BASE" -H "Authorization: Bearer $MD_TOKEN" -d "{\"case_id\":\"$CASE_ID\",\"file_name\":\"legit.pdf\",\"file_path\":\"uploads/legit-$TS.pdf\",\"mime_type\":\"application/pdf\",\"file_size\":102400,\"document_type\":\"contract\"}")
[ "$R" = "201" ] && ok "staff upload to case works (201)" || bad "staff upload got $R: $(cat /tmp/r4.json | head -c 140)"
# cleanup test doc
DOC_ID=$(cat /tmp/r4.json | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['id'])" 2>/dev/null)
[ -n "$DOC_ID" ] && curl -s -o /dev/null -X DELETE $BASE/api/documents/$DOC_ID -H "Origin: $BASE" -H "Authorization: Bearer $MD_TOKEN"

echo ""
echo "RESULTS: $PASS passed, $FAIL failed"
[ $FAIL -eq 0 ] && exit 0 || exit 1

#!/bin/bash
# End-to-end: coffee coupon programme. Dev database only, freshly seeded:
#   pnpm db:seed && API=http://localhost:3000/api/v1 scripts/smoke-coffee.sh
# (the server needs SETTINGS_ENCRYPTION_KEY set)
B=${API:-http://localhost:3000/api/v1}; ORIGIN=${B%/api/v1}; J=$(mktemp -d); pass=0; fail=0
RUN=$RANDOM$RANDOM; IP="10.$((RANDOM % 250)).$((RANDOM % 250)).$((RANDOM % 250))"
req() { local jar=$1 m=$2 p=$3 d=$4; local args=(-s -c "$J/$jar" -b "$J/$jar" -X "$m" "$B$p" -H 'content-type: application/json' -H "origin: $ORIGIN" -H "x-real-ip: $IP" -w '\n%{http_code}'); [ -n "$d" ] && args+=(--data-raw "$d"); curl "${args[@]}"; }
idem() { local jar=$1 key=$2 d=$3; curl -s -c "$J/$jar" -b "$J/$jar" -X POST "$B/coffee/till/redeem" -H 'content-type: application/json' -H "origin: $ORIGIN" -H "idempotency-key: $key" --data-raw "$d" -w '\n%{http_code}'; }
check() { local name=$1 want=$2 out=$3; local code=$(echo "$out" | tail -1); if [ "$code" = "$want" ]; then pass=$((pass+1)); echo "  ok   $name ($code)"; else fail=$((fail+1)); echo "  FAIL $name: want $want got $code :: $(echo "$out" | head -1 | cut -c1-260)"; fi; }
truth() { if [ "$2" = "True" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1 ($2)"; fi; }
jget() { python3 -c "import json,sys;d=json.load(sys.stdin);print(eval(sys.argv[1]))" "$1"; }
first() { echo "$1" | head -1; }
login() { D="{\"email\":\"$2\",\"password\":\"${3:-studentpass}\"}"; req $1 POST /auth/login "$D" >/dev/null; }
TODAY=$(python3 -c "import datetime;print((datetime.datetime.utcnow()+datetime.timedelta(hours=5,minutes=30)).date())")
YDAY=$(python3 -c "import datetime;print((datetime.datetime.utcnow()+datetime.timedelta(hours=5,minutes=30)).date()-datetime.timedelta(days=1))")

login admin.jar admin@studentpass.example; login cash.jar cashier@sandbox-cafe.example
login stu.jar nethmi@example.com; login uom.jar kasun@example.com
login reg.jar registrar@inspire-college.example; login lec.jar lecturer@inspire-college.example

echo "Setup"
check "student sees 'not available' before setup" 200 "$(req stu.jar GET /coffee)"
o=$(req admin.jar GET /admin/coffee); check "platform admin opens setup" 200 "$o"
SC=$(first "$o" | jget "[m['id'] for m in d['merchants'] if m['name']=='Sandbox Café'][0]")
IC=$(first "$o" | jget "[i['id'] for i in d['institutions'] if i['shortName']=='IC'][0]")
UOM=$(first "$o" | jget "[i['id'] for i in d['institutions'] if i['shortName']=='UoM'][0]")
check "cashier can't open setup" 403 "$(req cash.jar GET /admin/coffee)"
D="{\"partnerId\":\"$SC\",\"sponsorIds\":[\"$IC\"]}"; check "set café partner, IC pays" 200 "$(req admin.jar PUT /admin/coffee "$D")"
D="{\"name\":\"Café Admin\",\"email\":\"cafe-admin-$RUN@sandbox-cafe.example\"}"; o=$(req admin.jar POST /admin/merchants/$SC/staff "$D"); check "add a café login" 201 "$o"
TP=$(first "$o" | jget "d['tempPassword']")
PADM_ID=$(req admin.jar GET /admin/coffee | head -1 | jget "[s['id'] for m in d['merchants'] for s in m['staff'] if s['email']=='cafe-admin-$RUN@sandbox-cafe.example'][0]")
check "make it a café admin" 200 "$(req admin.jar PATCH /admin/merchants/$SC/staff/$PADM_ID '{"merchantRole":"ADMIN"}')"
login padm.jar "cafe-admin-$RUN@sandbox-cafe.example" "$TP"
o=$(req cash.jar GET /coffee/till); check "till staff opens the till" 200 "$o"
truth "cashier is till staff" "$(first "$o" | jget "d['role']=='partner-staff'")"
LOC=$(first "$o" | jget "d['locations'][0]['id']")

echo "Access"
check "till staff can't see finances" 403 "$(req cash.jar GET /coffee/overview)"
check "till staff can't upload" 403 "$(req cash.jar POST /coffee/coupons/preview '{"xml":"<a/>"}')"
check "lecturer can't see coffee finances" 403 "$(req lec.jar GET /coffee/overview)"
check "student can't see finances" 403 "$(req stu.jar GET /coffee/overview)"
D="{\"token\":\"BC1.x\",\"locationId\":\"$LOC\"}"; check "student can't scan" 403 "$(req stu.jar POST /coffee/till/scan "$D")"
check "signed out" 401 "$(curl -s $B/coffee -w '\n%{http_code}')"
check "IC admin sees the overview" 200 "$(req reg.jar GET /coffee/overview)"

echo "Prices"
check "till staff can't set prices" 403 "$(req cash.jar POST /coffee/products '{"name":"Standard coffee","priceCents":100000}')"
o=$(req padm.jar POST /coffee/products '{"name":"Standard coffee","priceCents":100000}'); check "café admin sets LKR 1,000" 201 "$o"; PROD=$(first "$o" | jget "d['id']")

echo "Coupon upload"
check "broken XML refused" 400 "$(req padm.jar POST /coffee/coupons/preview '{"xml":"<coupons><coupon>"}')"
check "DOCTYPE refused" 400 "$(req padm.jar POST /coffee/coupons/preview '{"xml":"<!DOCTYPE a><coupons/>"}')"
X="<coupons><university name=\\\"IC\\\"><coupon><code>IC-$RUN-0001</code></coupon><coupon><code>IC-$RUN-0002</code></coupon><coupon><code>ic-$RUN-0001</code></coupon></university><coupon code=\\\"UOM-$RUN-01\\\" university=\\\"UoM\\\"/><coupon code=\\\"UOM-$RUN-02\\\" university=\\\"University of Moratuwa\\\"/><coupon><code>!!</code></coupon><coupon code=\\\"NOWHERE-$RUN\\\" university=\\\"Hogwarts\\\"/><coupon code=\\\"IC-$RUN-OLD\\\" university=\\\"IC\\\"><expiry>2020-01-01</expiry></coupon></coupons>"
D="{\"xml\":\"$X\"}"; o=$(req padm.jar POST /coffee/coupons/preview "$D"); check "preview" 200 "$o"
truth "preview: 8 found, 4 valid, 1 duplicate, 3 invalid" "$(first "$o" | jget "(d['total'],d['valid'],d['duplicates'],d['invalid'])==(8,4,1,3)")"
truth "preview: 2 for IC, 2 for UoM" "$(first "$o" | jget "sorted(b['count'] for b in d['byInstitution'])==[2,2]")"
truth "preview hides full codes" "$(first "$o" | jget "'$RUN-0001' not in json.dumps(d)")"
D="{\"xml\":\"$X\",\"fileName\":\"batch-$RUN.xml\"}"; o=$(req padm.jar POST /coffee/coupons/import "$D"); check "import" 201 "$o"
truth "imported 4" "$(first "$o" | jget "d['import']['imported']==4")"
D="{\"xml\":\"$X\"}"; check "same file again has nothing new" 400 "$(req padm.jar POST /coffee/coupons/import "$D")"
o=$(req padm.jar GET /coffee/coupons); truth "stock: IC 2 available" "$(first "$o" | jget "[s['AVAILABLE'] for s in d['stock'] if s['institutionId']=='$IC']==[2]")"

echo "Student QR"
o=$(req stu.jar GET /coffee); check "student opens Coffee Redeem" 200 "$o"
truth "IC student pays nothing" "$(first "$o" | jget "d['sponsored'] and d['coffee']['youPayCents']==0 and d['eligible']")"
o=$(req stu.jar POST /coffee/qr); check "QR issued" 200 "$o"; T1=$(first "$o" | jget "d['token']")
truth "QR is an opaque token, not the coupon code" "$(first "$o" | jget "d['token'].startswith('BC1.') and '$RUN' not in json.dumps(d) and d['ttlSeconds']==60")"
o=$(req stu.jar POST /coffee/qr); T2=$(first "$o" | jget "d['token']")
truth "refresh gives a new token" "$( [ "$T1" != "$T2" ] && echo True || echo False)"
D="{\"token\":\"$T1\",\"locationId\":\"$LOC\"}"; check "the old token stops working" 410 "$(req cash.jar POST /coffee/till/scan "$D")"
D="{\"token\":\"BC1.nottherealtoken\",\"locationId\":\"$LOC\"}"; check "made-up token refused" 404 "$(req cash.jar POST /coffee/till/scan "$D")"

echo "Scan and redeem"
D="{\"token\":\"$T2\",\"locationId\":\"$LOC\"}"; o=$(req cash.jar POST /coffee/till/scan "$D"); check "scan" 200 "$o"
truth "1,000 → 250 café discount, 750 paid by IC, student pays 0" "$(first "$o" | jget "(d['priceCents'],d['discountCents'],d['payableCents'],d['payer'],d['studentPaysCents'])==(100000,25000,75000,'INSTITUTION',0)")"
truth "till sees first name only" "$(first "$o" | jget "d['student']['firstName']=='Nethmi'")"
D="{\"token\":\"$T2\",\"locationId\":\"$LOC\"}"
idem cash.jar "race-a-$RUN" "$D" > $J/a & idem padm.jar "race-b-$RUN" "$D" > $J/b & wait
codes=$(echo "$(tail -1 $J/a) $(tail -1 $J/b)" | tr ' ' '\n' | sort | tr '\n' ' ')
truth "two tills at once: exactly one wins ($codes)" "$( [ "$codes" = "201 409 " ] && echo True || echo False)"
WIN=cash.jar; KEY="race-a-$RUN"; [ "$(tail -1 $J/b)" = "201" ] && { WIN=padm.jar; KEY="race-b-$RUN"; }
o=$(idem $WIN "$KEY" "$D"); check "retry with same key returns the same redemption" 200 "$o"
truth "retry is marked as replay" "$(first "$o" | jget "d['replay']==True")"
check "token can't be used again" 409 "$(req cash.jar POST /coffee/till/scan "$D")"
o=$(req stu.jar GET /coffee); truth "student sees it in history and waits for next week" "$(first "$o" | jget "len(d['history'])==1 and not d['eligible'] and 'Next one' in d['blockedMessage']")"
check "no second coffee this week" 409 "$(req stu.jar POST /coffee/qr)"

echo "Other university (student pays the rest)"
o=$(req uom.jar POST /coffee/qr); check "UoM student gets a QR" 200 "$o"; T3=$(first "$o" | jget "d['token']")
D="{\"token\":\"$T3\",\"locationId\":\"$LOC\"}"; o=$(req cash.jar POST /coffee/till/scan "$D")
truth "UoM: student pays 750" "$(first "$o" | jget "(d['payer'],d['studentPaysCents'])==('STUDENT',75000)")"
D="{\"token\":\"$T3\",\"locationId\":\"$LOC\"}"; check "redeem" 201 "$(idem cash.jar "uom-$RUN" "$D")"

echo "Price change keeps history"
check "price → LKR 1,200" 200 "$(req padm.jar PATCH /coffee/products/$PROD '{"priceCents":120000}')"
o=$(req padm.jar GET "/coffee/redemptions?from=$TODAY&to=$TODAY"); truth "past redemptions still LKR 1,000" "$(first "$o" | jget "all(r['priceCents']==100000 for r in d['redemptions']) and len(d['redemptions'])==2")"

echo "Settlement"
o=$(req padm.jar GET "/coffee/overview?from=$TODAY&to=$TODAY"); check "café overview" 200 "$o"
truth "overview: 2 coffees, 2,000 value, 500 discount, IC owes 750, students paid 750" "$(first "$o" | jget "(d['range']['redemptions'],d['range']['grossCents'],d['range']['discountCents'],d['range']['institutionPayableCents'],d['range']['studentPaidCents'])==(2,200000,50000,75000,75000)")"
truth "overview: 4 coupons, 2 used" "$(first "$o" | jget "(d['coupons']['total'],d['coupons']['used'])==(4,2)")"
o=$(req reg.jar GET "/coffee/settlements?from=$TODAY&to=$TODAY&institutionId=$UOM"); check "IC admin settlements" 200 "$o"
truth "IC admin only sees IC, even when asking for UoM" "$(first "$o" | jget "len(d['days'])==1 and d['days'][0]['institutionId']=='$IC' and d['days'][0]['status']=='PENDING' and d['days'][0]['payableCents']==75000")"
D="{\"day\":\"$TODAY\"}"; check "today can't be finalised yet" 400 "$(req reg.jar POST /coffee/settlements/finalize "$D")"
D="{\"institutionId\":\"$IC\",\"amountCents\":50000,\"paidOn\":\"$TODAY\",\"reference\":\"x\"}"; check "café admin can't record IC's payment" 403 "$(req padm.jar POST /coffee/payments "$D")"
D="{\"amountCents\":50000,\"paidOn\":\"$TODAY\",\"reference\":\"BANK-$RUN\"}"; o=$(req reg.jar POST /coffee/payments "$D"); check "IC records a 500 payment" 201 "$o"; PAY=$(first "$o" | jget "d['id']")
o=$(req reg.jar GET "/coffee/settlements?from=$TODAY&to=$TODAY")
truth "day is partially paid, 250 left" "$(first "$o" | jget "d['days'][0]['status']=='PARTIALLY_PAID' and d['days'][0]['remainingCents']==25000 and d['balances'][0]['outstandingCents']==25000")"
check "IC can't confirm its own payment" 403 "$(req reg.jar POST /coffee/payments/$PAY/confirm)"
check "café confirms receipt" 200 "$(req padm.jar POST /coffee/payments/$PAY/confirm)"
check "future payment date refused" 400 "$(req reg.jar POST /coffee/payments '{"amountCents":100,"paidOn":"2999-01-01","reference":"x"}')"
D="{\"institutionId\":\"$IC\",\"day\":\"$TODAY\",\"note\":\"Count looks off\"}"; check "café disputes today" 200 "$(req padm.jar POST /coffee/settlements/dispute "$D")"
truth "day shows Disputed" "$(req reg.jar GET "/coffee/settlements?from=$TODAY&to=$TODAY" | head -1 | jget "d['days'][0]['status']=='DISPUTED'")"
D="{\"day\":\"$TODAY\",\"note\":null}"; check "resolve dispute" 200 "$(req reg.jar POST /coffee/settlements/dispute "$D")"
D="{\"day\":\"$YDAY\"}"; check "IC finalises yesterday" 200 "$(req reg.jar POST /coffee/settlements/finalize "$D")"
D="{\"day\":\"$YDAY\"}"; check "can't finalise twice" 409 "$(req reg.jar POST /coffee/settlements/finalize "$D")"
D="{\"day\":\"$TODAY\",\"amountCents\":1000,\"reason\":\"Late receipt\"}"; check "open day can't take an adjustment" 409 "$(req reg.jar POST /coffee/settlements/adjust "$D")"
D="{\"institutionId\":\"$IC\",\"day\":\"$YDAY\",\"amountCents\":1000,\"reason\":\"Late receipt\"}"; check "café can't adjust" 403 "$(req padm.jar POST /coffee/settlements/adjust "$D")"
D="{\"day\":\"$YDAY\",\"amountCents\":10000,\"reason\":\"Late receipt\"}"; check "IC adjusts the finalised day" 201 "$(req reg.jar POST /coffee/settlements/adjust "$D")"
o=$(req reg.jar GET "/coffee/settlements?from=$YDAY&to=$TODAY")
truth "adjustment flows into the balance (250 + 100 = 350)" "$(first "$o" | jget "d['balances'][0]['outstandingCents']==35000")"
truth "monthly roll-up" "$(first "$o" | jget "len(d['months'])>=1")"

echo "Reports"
o=$(curl -s -b $J/reg.jar "$B/coffee/reports/redemptions?format=csv&from=$TODAY&to=$TODAY" -D $J/h -o $J/r.csv -w '%{http_code}'); truth "IC redemption CSV ($o)" "$( [ "$o" = 200 ] && grep -q 'Nethmi' $J/r.csv && ! grep -q 'Kasun' $J/r.csv && echo True || echo False)"
o=$(curl -s -b $J/padm.jar "$B/coffee/reports/daily?format=xlsx&from=$YDAY&to=$TODAY" -o $J/r.xlsx -w '%{http_code}'); truth "daily settlement Excel ($o)" "$( [ "$o" = 200 ] && [ "$(head -c 2 $J/r.xlsx)" = "PK" ] && echo True || echo False)"
check "IC can't download upload history" 403 "$(curl -s -b $J/reg.jar "$B/coffee/reports/imports?format=csv" -o /dev/null -w '\n%{http_code}')"
check "café stock report" 200 "$(curl -s -b $J/padm.jar "$B/coffee/reports/stock?format=csv" -o /dev/null -w '\n%{http_code}')"
o=$(req padm.jar GET /coffee/audit); truth "audit log has the upload, payment confirmation and price change" "$(first "$o" | jget "set(['coupons.import','payment.confirm','price.update']).issubset(set(a['action'] for a in d['audit']))")"

echo; echo "$pass passed, $fail failed"; rm -rf "$J"; [ $fail -eq 0 ]

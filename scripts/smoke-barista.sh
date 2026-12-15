#!/bin/bash
# End-to-end: Barista main account, outlets and team. Dev database only, freshly seeded (no café partner yet):
#   pnpm db:seed && API=http://localhost:3000/api/v1 scripts/smoke-barista.sh
B=${API:-http://localhost:3000/api/v1}; ORIGIN=${B%/api/v1}; J=$(mktemp -d); pass=0; fail=0
RUN=$RANDOM$RANDOM; IP="10.$((RANDOM % 250)).$((RANDOM % 250)).$((RANDOM % 250))"
req() { local jar=$1 m=$2 p=$3 d=$4; local args=(-s -c "$J/$jar" -b "$J/$jar" -X "$m" "$B$p" -H 'content-type: application/json' -H "origin: $ORIGIN" -H "x-real-ip: $IP" -w '\n%{http_code}'); [ -n "$d" ] && args+=(--data-raw "$d"); curl "${args[@]}"; }
check() { local name=$1 want=$2 out=$3; local code=$(echo "$out" | tail -1); if [ "$code" = "$want" ]; then pass=$((pass+1)); echo "  ok   $name ($code)"; else fail=$((fail+1)); echo "  FAIL $name: want $want got $code :: $(echo "$out" | head -1 | cut -c1-260)"; fi; }
truth() { if [ "$2" = "True" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1 ($2)"; fi; }
jget() { python3 -c "import json,sys;d=json.load(sys.stdin);print(eval(sys.argv[1]))" "$1"; }
first() { echo "$1" | head -1; }
login() { D="{\"email\":\"$2\",\"password\":\"${3:-studentpass}\"}"; req $1 POST /auth/login "$D"; }

login admin.jar admin@studentpass.example >/dev/null; login stu.jar nethmi@example.com >/dev/null; login cash.jar cashier@sandbox-cafe.example >/dev/null

echo "Main account"
check "students can't create it" 403 "$(req stu.jar POST /admin/coffee/partner '{"adminName":"X Y","adminEmail":"x@y.example"}')"
check "sponsors need an account first" 400 "$(req admin.jar PUT /admin/coffee '{"sponsorIds":[]}')"
D="{\"name\":\"Barista Test\",\"adminName\":\"Bara Admin\",\"adminEmail\":\"ba-$RUN@barista.example\"}"
o=$(req admin.jar POST /admin/coffee/partner "$D"); check "platform admin creates Barista + admin" 201 "$o"
TP=$(first "$o" | jget "d['tempPassword']")
o=$(req admin.jar GET /admin/coffee); truth "it is the coffee partner" "$(first "$o" | jget "[m['name'] for m in d['merchants'] if m['id']==d['partnerId']]==['Barista Test']")"
IC=$(first "$o" | jget "[i['id'] for i in d['institutions'] if i['shortName']=='IC'][0]")
D="{\"sponsorIds\":[\"$IC\"]}"; check "set paying universities" 200 "$(req admin.jar PUT /admin/coffee "$D")"
D="{\"adminName\":\"Second Admin\",\"adminEmail\":\"ba2-$RUN@barista.example\"}"; check "add a second admin" 201 "$(req admin.jar POST /admin/coffee/partner "$D")"
D="{\"adminName\":\"Dup\",\"adminEmail\":\"ba-$RUN@barista.example\"}"; check "duplicate email refused" 409 "$(req admin.jar POST /admin/coffee/partner "$D")"

echo "Barista signs in"
o=$(login ba.jar "ba-$RUN@barista.example" "$TP"); check "admin signs in" 200 "$o"
truth "login sends them to /barista" "$(first "$o" | jget "d['home']=='/barista'")"
truth "/me knows the café" "$(req ba.jar GET /me | head -1 | jget "d['cafe']['name']=='Barista Test' and d['cafe']['role']=='ADMIN'")"
o=$(req ba.jar GET /coffee/team); check "team page" 200 "$o"
truth "no outlets yet, two admins" "$(first "$o" | jget "len(d['outlets'])==0 and sorted(s['role'] for s in d['staff'])==['ADMIN','ADMIN']")"
truth "till has no outlets" "$(req ba.jar GET /coffee/till | head -1 | jget "d['locations']==[]")"
check "other merchants' staff can't see the team" 403 "$(req cash.jar GET /coffee/team)"
check "students can't see the team" 403 "$(req stu.jar GET /coffee/team)"
check "signed out" 401 "$(curl -s $B/coffee/team -w '\n%{http_code}')"

echo "Outlets"
o=$(req ba.jar POST /coffee/team/outlets '{"name":"Kollupitiya","code":"kol","district":"Colombo"}'); check "add outlet" 201 "$o"; KOL=$(first "$o" | jget "d['id']")
check "add second outlet" 201 "$(req ba.jar POST /coffee/team/outlets '{"name":"Kandy City","code":"KDY","district":"Kandy"}')"
check "duplicate code refused" 409 "$(req ba.jar POST /coffee/team/outlets '{"name":"Again","code":"KOL","district":"Colombo"}')"
check "bad district refused" 400 "$(req ba.jar POST /coffee/team/outlets '{"name":"Nowhere","code":"NOW","district":"Atlantis"}')"
check "students can't add outlets" 403 "$(req stu.jar POST /coffee/team/outlets '{"name":"X","code":"XX","district":"Colombo"}')"
truth "till lists both" "$(req ba.jar GET /coffee/till | head -1 | jget "len(d['locations'])==2")"
check "pause Kollupitiya" 200 "$(req ba.jar PATCH /coffee/team/outlets/$KOL '{"inProgramme":false}')"
truth "till hides the paused outlet" "$(req ba.jar GET /coffee/till | head -1 | jget "[l['name'] for l in d['locations']]==['Kandy City']")"
D="{\"token\":\"BC1.x\",\"locationId\":\"$KOL\"}"; o=$(req ba.jar POST /coffee/till/scan "$D"); truth "scanning at a paused outlet is refused" "$(first "$o" | jget "'outlet' in d['error']['message'].lower() or d['error']['code']!='INVALID_TOKEN'")"
check "reopen it" 200 "$(req ba.jar PATCH /coffee/team/outlets/$KOL '{"inProgramme":true}')"
check "other merchant can't touch it" 403 "$(req cash.jar PATCH /coffee/team/outlets/$KOL '{"inProgramme":false}')"

echo "Team"
D="{\"name\":\"Till One\",\"email\":\"till-$RUN@barista.example\",\"role\":\"STAFF\"}"; o=$(req ba.jar POST /coffee/team/staff "$D"); check "create till staff" 201 "$o"
TP2=$(first "$o" | jget "d['tempPassword']")
o=$(login till.jar "till-$RUN@barista.example" "$TP2"); check "till staff signs in" 200 "$o"
truth "till staff goes to the till app" "$(first "$o" | jget "d['home']=='/barista/till'")"
o=$(req till.jar GET /coffee/till); truth "till staff sees open outlets" "$(first "$o" | jget "d['role']=='partner-staff' and len(d['locations'])==2")"
truth "till shows today's count per outlet" "$(first "$o" | jget "all(l['today']==0 for l in d['locations']) and d['user']['name']=='Till One'")"
check "till staff can't see finance" 403 "$(req till.jar GET /coffee/overview)"
check "till staff can't manage team" 403 "$(req till.jar GET /coffee/team)"
check "Barista admin sees finance" 200 "$(req ba.jar GET /coffee/overview)"
check "Barista admin sees payments" 200 "$(req ba.jar GET /coffee/payments)"
ME=$(req ba.jar GET /coffee/team | head -1 | jget "d['me']")
TILL=$(req ba.jar GET /coffee/team | head -1 | jget "[s['id'] for s in d['staff'] if s['email']=='till-$RUN@barista.example'][0]")
A2=$(req ba.jar GET /coffee/team | head -1 | jget "[s['id'] for s in d['staff'] if s['email']=='ba2-$RUN@barista.example'][0]")
check "promote till staff to admin" 200 "$(req ba.jar PATCH /coffee/team/staff/$TILL '{"role":"ADMIN"}')"
check "…now sees finance" 200 "$(req till.jar GET /coffee/overview)"
check "demote back" 200 "$(req ba.jar PATCH /coffee/team/staff/$TILL '{"role":"STAFF"}')"
check "can't remove yourself" 400 "$(req ba.jar DELETE /coffee/team/staff/$ME)"
check "remove second admin" 200 "$(req ba.jar DELETE /coffee/team/staff/$A2)"
check "can't demote the last admin" 400 "$(req admin.jar PATCH /coffee/team/staff/$ME '{"role":"STAFF"}')"
check "remove till staff" 200 "$(req ba.jar DELETE /coffee/team/staff/$TILL)"
check "removed login is signed out" 401 "$(req till.jar GET /coffee/till)"
check "removed login can't sign in" 401 "$(login till2.jar "till-$RUN@barista.example" "$TP2")"
check "other merchant can't remove staff" 403 "$(req cash.jar DELETE /coffee/team/staff/$ME)"
o=$(req ba.jar GET /coffee/audit); truth "team changes are audited" "$(first "$o" | jget "set(['outlet.add','outlet.update','team.add','team.role','team.remove']).issubset({a['action'] for a in d['audit']})")"

rm -rf "${J:?}"
echo; echo "barista: $pass passed, $fail failed"; [ $fail -eq 0 ]

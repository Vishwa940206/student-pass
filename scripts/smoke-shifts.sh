#!/bin/bash
# End-to-end: staff shifts. Institution admin adds an HR person; HR, admins and platform admins
# edit shifts; lecturers, students and other institutions can't. Dev database only:
#   pnpm db:seed && API=http://localhost:3000/api/v1 scripts/smoke-shifts.sh
B=${API:-http://localhost:3000/api/v1}; ORIGIN=${B%/api/v1}; J=$(mktemp -d); pass=0; fail=0
RUN=$RANDOM$RANDOM; IP="10.$((RANDOM % 250)).$((RANDOM % 250)).$((RANDOM % 250))"
req() { local jar=$1 m=$2 p=$3 d=$4; local args=(-s -c "$J/$jar" -b "$J/$jar" -X "$m" "$B$p" -H 'content-type: application/json' -H "origin: $ORIGIN" -H "x-real-ip: $IP" -w '\n%{http_code}'); [ -n "$d" ] && args+=(--data-raw "$d"); curl "${args[@]}"; }
check() { local name=$1 want=$2 out=$3; local code=$(echo "$out" | tail -1); if [ "$code" = "$want" ]; then pass=$((pass+1)); echo "  ok   $name ($code)"; else fail=$((fail+1)); echo "  FAIL $name: want $want got $code :: $(echo "$out" | head -1 | cut -c1-220)"; fi; }
truth() { if [ "$2" = "True" ]; then pass=$((pass+1)); echo "  ok   $1"; else fail=$((fail+1)); echo "  FAIL $1 ($2)"; fi; }
jget() { python3 -c "import json,sys;d=json.load(sys.stdin);print(eval(sys.argv[1]))" "$1"; }
login() { D="{\"email\":\"$2\",\"password\":\"${3:-studentpass}\"}"; req $1 POST /auth/login "$D" >/dev/null; }

login admin.jar admin@studentpass.example; login reg.jar registrar@inspire-college.example
login lec.jar lecturer@inspire-college.example; login stu.jar nethmi@example.com

echo "HR account"
D="{\"name\":\"Natasha Test\",\"email\":\"hr-$RUN@inspire-college.example\",\"staffRole\":\"HR\"}"
o=$(req reg.jar POST /institution/staff "$D"); check "institution admin adds an HR person" 201 "$o"
TP=$(echo "$o" | head -1 | jget "d['tempPassword']"); login hr.jar "hr-$RUN@inspire-college.example" "$TP"
o=$(req hr.jar GET /institution); check "HR opens the portal" 200 "$o"
truth "HR's own shift starts unset" "$(echo "$o" | head -1 | jget "d['me']['shift'] is None and d['me']['staffRole']=='HR'")"
check "HR can't add staff" 403 "$(req hr.jar POST /institution/staff '{"name":"Xx","email":"x@x.example"}')"
check "HR can't see CRM" 403 "$(req hr.jar GET /institution/leads)"

echo "Editing shifts"
o=$(req hr.jar GET /institution/shifts); check "HR lists shifts" 200 "$o"
LEC=$(echo "$o" | head -1 | jget "[s['id'] for s in d['staff'] if s['staffRole']=='LECTURER'][0]")
REG=$(echo "$o" | head -1 | jget "[s['id'] for s in d['staff'] if s['staffRole']=='ADMIN'][0]")
D="{\"userIds\":[\"$LEC\",\"$REG\"],\"startTime\":\"09:00\",\"endTime\":\"18:00\",\"days\":[1,2,3,4,5],\"note\":\"Lunch 1-2\"}"
o=$(req hr.jar PUT /institution/shifts "$D"); check "HR sets 9-6 Mon-Fri for two people" 200 "$o"
truth "summary reads well" "$(echo "$o" | head -1 | jget "d['summary']=='09:00–18:00 · Mon–Fri · Lunch 1-2' and d['updated']==2")"
o=$(req lec.jar GET /institution); truth "lecturer sees their own shift" "$(echo "$o" | head -1 | jget "d['me']['shift']=='09:00–18:00 · Mon–Fri · Lunch 1-2'")"
D="{\"userIds\":[\"$LEC\"],\"startTime\":\"22:00\",\"endTime\":\"06:00\",\"days\":[5,6,7]}"
check "admin sets an overnight shift" 200 "$(req reg.jar PUT /institution/shifts "$D")"
o=$(req reg.jar GET /institution/shifts)
truth "overnight = 8 hours, Fri-Sun" "$(echo "$o" | head -1 | jget "[(s['shift']['hours'],s['shift']['days']) for s in d['staff'] if s['id']=='$LEC'][0]==(8,[5,6,7])")"
truth "history logs who changed what" "$(echo "$o" | head -1 | jget "len(d['history'])>=3 and d['history'][0]['changedByName']=='Dilani Jayasuriya'")"

echo "Validation"
check "bad time refused" 400 "$(req hr.jar PUT /institution/shifts "{\"userIds\":[\"$LEC\"],\"startTime\":\"25:00\",\"endTime\":\"18:00\",\"days\":[1]}")"
check "no days refused" 400 "$(req hr.jar PUT /institution/shifts "{\"userIds\":[\"$LEC\"],\"startTime\":\"09:00\",\"endTime\":\"18:00\",\"days\":[]}")"
check "same start and end refused" 400 "$(req hr.jar PUT /institution/shifts "{\"userIds\":[\"$LEC\"],\"startTime\":\"09:00\",\"endTime\":\"09:00\",\"days\":[1]}")"
check "day 8 refused" 400 "$(req hr.jar PUT /institution/shifts "{\"userIds\":[\"$LEC\"],\"startTime\":\"09:00\",\"endTime\":\"18:00\",\"days\":[8]}")"

echo "Who can't"
check "lecturer can't list shifts" 403 "$(req lec.jar GET /institution/shifts)"
check "lecturer can't edit shifts" 403 "$(req lec.jar PUT /institution/shifts "{\"userIds\":[\"$LEC\"],\"startTime\":\"09:00\",\"endTime\":\"18:00\",\"days\":[1]}")"
check "student can't list shifts" 403 "$(req stu.jar GET /institution/shifts)"
check "signed out can't list shifts" 401 "$(curl -s $B/institution/shifts -w '\n%{http_code}')"

echo "Other institutions"
INST2=$(curl -s $B/institutions | jget "[i['id'] for i in d['institutions'] if i['shortName']!='IC'][0]")
D="{\"institutionId\":\"$INST2\",\"name\":\"Other HR\",\"email\":\"hr2-$RUN@other.example\",\"staffRole\":\"HR\"}"
o=$(req admin.jar POST /admin/institution-staff "$D"); check "platform admin creates HR elsewhere" 201 "$o"
login hr2.jar "hr2-$RUN@other.example" "$(echo "$o" | head -1 | jget "d['tempPassword']")"
check "other institution's HR can't edit our staff" 400 "$(req hr2.jar PUT /institution/shifts "{\"userIds\":[\"$LEC\"],\"startTime\":\"09:00\",\"endTime\":\"18:00\",\"days\":[1]}")"
check "...or clear our shifts" 404 "$(req hr2.jar DELETE /institution/shifts/$LEC)"
truth "...or see them" "$(req hr2.jar GET /institution/shifts | head -1 | jget "all(s['id']!='$LEC' for s in d['staff'])")"

echo "Platform admin"
IC=$(curl -s $B/institutions | jget "[i['id'] for i in d['institutions'] if i['shortName']=='IC'][0]")
check "platform admin lists IC shifts" 200 "$(req admin.jar GET "/admin/shifts?institutionId=$IC")"
D="{\"institutionId\":\"$IC\",\"userIds\":[\"$LEC\"],\"startTime\":\"08:30\",\"endTime\":\"17:30\",\"days\":[1,2,3,4,5,6]}"
check "platform admin edits a shift" 200 "$(req admin.jar PUT /admin/shifts "$D")"
D="{\"institutionId\":\"$INST2\",\"userIds\":[\"$LEC\"],\"startTime\":\"08:30\",\"endTime\":\"17:30\",\"days\":[1]}"
check "...but only within the chosen institution" 400 "$(req admin.jar PUT /admin/shifts "$D")"
check "institution admin can't use platform route" 403 "$(req reg.jar GET "/admin/shifts?institutionId=$IC")"
check "platform admin clears a shift" 200 "$(req admin.jar DELETE /admin/shifts/$LEC)"
o=$(req lec.jar GET /institution); truth "lecturer's shift is now unset" "$(echo "$o" | head -1 | jget "d['me']['shift'] is None")"
check "HR clears the admin's shift" 200 "$(req hr.jar DELETE /institution/shifts/$REG)"

echo; echo "$pass passed, $fail failed"; rm -rf "$J"; [ $fail -eq 0 ]

#!/bin/bash
# Runs one program in every language that is installed here, and checks that
# they all say exactly the same thing. For Kotlin, set KOTLIN_STDLIB to kotlin-stdlib.jar.
# Use: tests/languages.sh program.meat [typed answer]
cd "$(dirname "$0")/.."
program=$1; typed=${2:-Zed}; out=$(mktemp -d); trap 'rm -rf "$out"' EXIT
for language in javascript python lua cpp csharp kotlin; do
    node meateorite.js "$program" $language "$out" > /dev/null || exit 1
done
cd "$out"
have() { command -v "$1" > /dev/null; }
say() { echo "$typed" | timeout 60 "${@:2}" > "$1.txt" 2>&1; }
say javascript node program.js &
have python3 && say python python3 program.py &
have lua5.4 && say lua lua5.4 program.lua &
have luajit && say luajit luajit program.lua &
have g++ && { g++ -std=c++17 -O0 program.cpp -o cpp 2> cpp.txt && say cpp ./cpp; } &
have mcs && { mcs -r:System.Numerics -r:Microsoft.CSharp program.cs -out:cs.exe > csharp.txt 2>&1 && say csharp mono cs.exe; } &
have kotlinc && [ -n "$KOTLIN_STDLIB" ] && { kotlinc program.kt -nowarn -d kt > kotlin.txt 2>&1 && say kotlin java -cp "kt:$KOTLIN_STDLIB" ProgramKt; } &
wait
sed -i '/^Picked up/d' ./*.txt
[ -n "$SHOW" ] && cat javascript.txt
bad=0
for f in *.txt; do
    if cmp -s javascript.txt "$f"; then echo "ok ${f%.txt}"; else echo "DIFFERENT ${f%.txt}"; diff javascript.txt "$f" | head -20; bad=1; fi
done
exit $bad

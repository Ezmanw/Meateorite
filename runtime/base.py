# Made by Meateorite. These helpers do the small jobs your program asks for.
import math
import random as random_module
import sys
import time


def stop(): sys.exit()
def show(v):
    if isinstance(v, bool): return "yes" if v else "no"
    if isinstance(v, list): return ", ".join(show(x) for x in v)
    if isinstance(v, str): return v
    text = f"{v:.12g}"
    if "e" in text: text = f"{float(text):.0f}" if abs(v) >= 1 else f"{float(text):.20f}".rstrip("0")
    return "0" if text == "-0" else text
def same(a, b): return abs(a - b) <= 1e-9 * max(1, abs(a), abs(b))
def divide(a, b):
    if b == 0: raise ValueError("I can't divide by zero.")
    return a / b
def random(low, high):
    if math.ceil(low) > math.floor(high): raise ValueError("the first random number has to be the smaller one.")
    return random_module.randint(math.ceil(low), math.floor(high))
def now(): return time.time()
def check(all, at):
    if at < 1 or at > len(all) or at % 1: raise ValueError(f"there is no item {show(at)}. The list has {len(all)}.")
    return int(at) - 1
def item(all, at): return all[check(all, at)]
def place(all, at, v): all[check(all, at)] = v
def add(all, v): all.append(v)
def drop(all, at): del all[check(all, at)]
def equal(a, b): return a is b or (same(a, b) if isinstance(a, (int, float)) and not isinstance(a, bool) else a == b)
def remove(all, v):
    for i, x in enumerate(all):
        if equal(x, v):
            del all[i]
            return
def sort(all): all.sort()
def contains(all, part): return part in all if isinstance(all, str) else any(equal(x, part) for x in all)
def every(all): return all[:]
def times(n): return range(1, max(0, math.floor(n)) + 1)
def each(start, end):
    n, by = start, 1 if start <= end else -1
    while n * by <= end * by:
        yield n
        n += by
def length(v): return len(v)
def uppercase(t): return t.upper()
def lowercase(t): return t.lower()
def number(t):
    import re
    if not re.fullmatch(r"\s*-?(\d+\.?\d*|\.\d+)\s*", t): raise ValueError(f'"{t}" isn\'t a number.')
    return float(t)
def pieces(t, by): return t.split(by) if by else [c for c in t]
def joined(all, by): return by.join(all)
def swapped(t, old, new): return t.replace(old, new) if old else t
def clock(s):
    all = math.floor(abs(s))
    h, m = all // 3600, all // 60 % 60
    return ("-" if s < 0 and all else "") + (f"{h}:{m:02}" if h else f"{m}") + f":{all % 60:02}"
def rounded(n): return math.floor(n + 0.5)
def whole(n): return math.trunc(n)
def root(n):
    if n < 0: raise ValueError("a number below zero has no root.")
    return math.sqrt(n)
def remainder(a, b):
    if b == 0: raise ValueError("I can't divide by zero.")
    return a % b
def power(a, b): return a ** b
def bigger(a, b): return max(a, b)
def smaller(a, b): return min(a, b)
def sine(d): return math.sin(math.radians(d))
def cosine(d): return math.cos(math.radians(d))
def wait(seconds): time.sleep(max(0, seconds))
def say(t): print(t, flush=True)
def ask(question):
    say(question)
    try: return input()
    except EOFError: return ""
def get(address):
    import urllib.request
    with urllib.request.urlopen(address) as answer: return answer.read().decode()



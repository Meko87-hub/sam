#!/usr/bin/env python3
"""Номера основателей: 1000 номеров из 10 цифр, «чуть лучше обычных».

Обычный бесплатный номер — 10 «запутанных» цифр без единого рисунка.
Номер основателя — те же запутанные первые шесть цифр, а последние четыре
образуют один простой рисунок: 3355 (пара-пара), 3838 (повтор пары) или 3883 (зеркало).
Список один и тот же при каждом запуске (зерно задано), номера не повторяются.
"""
import random, sys

def runs(d):
    """Есть ли три подряд одинаковые или три подряд по порядку (123, 321)."""
    for i in range(len(d) - 2):
        a, b, c = d[i], d[i + 1], d[i + 2]
        if a == b == c or (b - a == 1 and c - b == 1) or (a - b == 1 and b - c == 1):
            return True
    return False

def plain6(d):
    """Первые шесть цифр без рисунка: нет соседних одинаковых, нет лесенок, тройки разные и не зеркальные."""
    if any(d[i] == d[i + 1] for i in range(5)) or runs(d):
        return False
    a, b = d[:3], d[3:]
    return a != b and a != b[::-1] and a[0] != a[2] and b[0] != b[2] and len(set(d)) >= 5

def tail_kind(t):
    a, b, c, e = t
    if a == b and c == e and a != c: return 'пара-пара'
    if a == c and b == e and a != b: return 'повтор пары'
    if a == e and b == c and a != b: return 'зеркало'
    return ''

def is_plain(n):
    """Обычный бесплатный номер: ни одного рисунка во всех десяти цифрах."""
    d = [int(x) for x in n]
    return d[0] != 0 and plain6(d[:6]) and not tail_kind(d[6:]) and not runs(d) \
        and all(d[i] != d[i + 1] for i in range(9)) and len(set(d[6:])) >= 3

def is_founder(n):
    d = [int(x) for x in n]
    if d[0] == 0 or not plain6(d[:6]) or not tail_kind(d[6:]): return False
    if d[5] == d[6] or runs(d[4:8]): return False          # стык без лишнего рисунка
    return d[6] not in (0,) or True

def make(count=1000, seed=20261222):
    rnd, out, seen = random.Random(seed), [], set()
    while len(out) < count:
        head = [rnd.randint(1, 9)] + [rnd.randint(0, 9) for _ in range(5)]
        a, b = rnd.sample(range(10), 2)
        tail = rnd.choice([[a, a, b, b], [a, b, a, b], [a, b, b, a]])
        n = ''.join(map(str, head + tail))
        if n not in seen and is_founder(n):
            seen.add(n); out.append(n)
    return out

def show(n): return n[:3] + ' ' + n[3:6] + ' ' + n[6:]

if __name__ == '__main__':
    nums = make()
    assert len(nums) == len(set(nums)) == 1000
    assert all(len(n) == 10 and n.isdigit() and n[0] != '0' and is_founder(n) and not is_plain(n) for n in nums)
    kinds = {}
    for n in nums: kinds[tail_kind([int(x) for x in n[6:]])] = kinds.get(tail_kind([int(x) for x in n[6:]]), 0) + 1
    if '--check' in sys.argv:
        rnd = random.Random(1); plain = 0
        for _ in range(200000): plain += is_plain(str(rnd.randint(10**9, 10**10 - 1)))
        print('номеров:', len(nums), '| виды:', kinds, '| доля обычных среди случайных:', round(plain / 2000, 1), '%')
    else:
        print('\n'.join(show(n) for n in nums))

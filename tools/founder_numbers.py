#!/usr/bin/env python3
"""Личные номера основателей: 1000 штук по 7 цифр, «чуть лучше обычных».

Номер в приложении — 12 цифр: 3 страна + 1 регион + 1 город + 7 личных, например 101 11 482 7355.
Первые 1000 человек в каждой стране получают личную часть из этого списка, по порядку.
У основателя первые три цифры без рисунка, а последние четыре складываются в один простой рисунок:
3355 (пара-пара), 3838 (повтор пары) или 3883 (зеркало). Список один и тот же при каждом запуске.
"""
import random, sys

def run3(a, b, c): return (b - a == 1 and c - b == 1) or (a - b == 1 and b - c == 1) or a == b == c

def tail_kind(t):
    a, b, c, e = t
    if a == b and c == e and a != c: return 'пара-пара'
    if a == c and b == e and a != b: return 'повтор пары'
    if a == e and b == c and a != b: return 'зеркало'
    return ''

def is_founder(n):
    d = [int(x) for x in n]
    if len(d) != 7 or d[0] == 0: return False
    if d[0] == d[1] or d[1] == d[2] or d[0] == d[2] or run3(*d[:3]): return False     # первые три — без рисунка
    if not tail_kind(d[3:]): return False
    return d[2] != d[3] and not run3(*d[1:4]) and not run3(*d[2:5])                   # стык без лишнего рисунка

def is_plain(n):
    """Обычная личная часть: ни одного рисунка во всех семи цифрах."""
    d = [int(x) for x in n]
    if len(d) != 7 or d[0] == 0: return False
    if any(d[i] == d[i + 1] for i in range(6)) or any(run3(*d[i:i + 3]) for i in range(5)): return False
    if d[0] == d[2] or tail_kind(d[3:]) or len(set(d[3:])) < 3: return False
    return True

def make(count=1000, seed=20261224):
    rnd, out, seen = random.Random(seed), [], set()
    while len(out) < count:
        head = [rnd.randint(1, 9), rnd.randint(0, 9), rnd.randint(0, 9)]
        a, b = rnd.sample(range(10), 2)
        tail = rnd.choice([[a, a, b, b], [a, b, a, b], [a, b, b, a]])
        n = ''.join(map(str, head + tail))
        if n not in seen and is_founder(n):
            seen.add(n); out.append(n)
    return out

def show(n): return n[:3] + ' ' + n[3:]

if __name__ == '__main__':
    nums = make()
    assert len(nums) == len(set(nums)) == 1000
    assert all(is_founder(n) and not is_plain(n) for n in nums)
    if '--check' in sys.argv:
        rnd = random.Random(1); plain = sum(is_plain(str(rnd.randint(10**6, 10**7 - 1))) for _ in range(200000))
        print('номеров:', len(nums), '| доля обычных среди случайных:', round(plain / 2000, 1), '%')
    else:
        print('\n'.join(show(n) for n in nums))

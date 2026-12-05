#!/usr/bin/env python3
"""Cache US stock candles for the website (unofficial sources: Nasdaq screener list, Yahoo chart API)."""
import json, time, subprocess, concurrent.futures as cf
UA = {'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json'}
TOP = 500
def get(u, n=3):
    for i in range(n):
        try:
            out = subprocess.run(['curl', '-s', '-m', '25', '-H', 'User-Agent: Mozilla/5.0', '-H', 'Accept: application/json', u], capture_output=True, timeout=35).stdout
            return json.loads(out)
        except Exception:
            time.sleep(1.5 * (i + 1))
    return None
def num(x):
    try: return float(str(x).replace(',', '').replace('$', ''))
    except Exception: return 0.0
lst = get('https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=10000&download=true')
rows = (lst or {}).get('data', {}).get('rows', []) if lst else []
if len(rows) < 1000:
    raise SystemExit('screener list failed, keep old cache')
stocks = []
for r in rows:
    s = r['symbol'].strip()
    if not s or any(c in s for c in '^/ '): continue
    stocks.append([s, (r.get('name') or '')[:60], num(r.get('marketCap')), r.get('sector') or ''])
stocks.sort(key=lambda x: -x[2])
now = int(time.time())
def candles(s):
    d = get('https://query1.finance.yahoo.com/v8/finance/chart/%s?range=6mo&interval=1d' % s.replace('.', '-'))
    try:
        r = d['chart']['result'][0]; q = r['indicators']['quote'][0]; t = r['timestamp']
        keep = [i for i in range(len(t)) if None not in (q['open'][i], q['high'][i], q['low'][i], q['close'][i])]
        return s, {'t': [t[i] for i in keep], 'o': [round(q['open'][i], 2) for i in keep], 'h': [round(q['high'][i], 2) for i in keep],
                   'l': [round(q['low'][i], 2) for i in keep], 'c': [round(q['close'][i], 2) for i in keep], 'v': [q['volume'][i] or 0 for i in keep]}
    except Exception:
        return s, None
bars = {}
with cf.ThreadPoolExecutor(8) as ex:
    for s, b in ex.map(candles, [x[0] for x in stocks[:TOP]]):
        if b and b['t']: bars[s] = b
json.dump({'generated_at': now, 'source': 'Nasdaq screener (danh sách) + Yahoo Finance chart API (nến), nguồn không chính thức', 'listed': len(stocks), 'probed': len(stocks[:TOP]), 'ok': len(bars), 'stocks': stocks}, open('data/us-list.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump({'generated_at': now, 'bars': bars}, open('data/us-candles.json', 'w'), separators=(',', ':'))
print('listed', len(stocks), 'probed', min(TOP, len(stocks)), 'ok', len(bars))

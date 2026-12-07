"""Build bank.json for the daily stock-guessing game.

Inputs (same folder): constituents.csv, hq.csv, prices_adjclose.csv.gz,
prices_removed_adjclose.csv.gz, meta_current.txt, meta_removed.txt
Output: bank.json  (compact: weekly closes, delta-encoded log prices)
"""
import csv, json, math, sys
import pandas as pd

FAMOUS = set("""AAPL MSFT AMZN GOOGL META NVDA TSLA NFLX DIS NKE SBUX MCD KO PEP WMT COST TGT HD
JPM GS BAC V MA PYPL AXP BRK-B INTC AMD QCOM CSCO ORCL IBM ADBE CRM UBER ABNB DASH COIN HOOD PLTR
RDDT BA F GM DAL UAL LUV CCL RCL MAR HLT BKNG EXPE EBAY ETSY GME KSS M MAT HAS HOG XRX GT
PG JNJ PFE MRNA LLY MRK CVS UNH WBA XOM CVX DPZ CMG YUM HSY MDLZ KHC GIS CPB MNST TSN SPOT
LULU UAA TTWO EA SONY VZ T TMUS CMCSA CHTR SKYD FOXA NWSA LYV TKO TTD MTCH SE BBY ULTA EL
DELL HPQ SMCI MU AVGO TXN DE CAT GE LMT NOC RTX MMM ROST TJX LOW AZO KMX AAL ALK PENN CZR
LVS MGM WYNN BLK SCHW MS C WFC KR DG DLTR CL KMB CLX TAP STZ MO PM ZTS FDX UPS""".split())

ALIASES = {
    "GOOGL": ["Google"], "META": ["Facebook"], "BRK-B": ["Berkshire"], "XYZ": ["Square", "Block"],
    "SKYD": ["Paramount", "Paramount Skydance"], "MRSH": ["Marsh"], "LLY": ["Lilly"], "KO": ["Coke"],
    "TMUS": ["T-Mobile"], "PG": ["P&G"], "JNJ": ["J&J"], "HD": ["Home Depot"], "DIS": ["Disney"],
    "GE": ["General Electric"], "BKNG": ["Priceline"], "COR": ["AmerisourceBergen"], "ELV": ["Anthem"],
    "CPAY": ["Fleetcor"], "RVTY": ["PerkinElmer"], "BNY": ["Bank of New York"], "FISV": ["Fiserv"],
    "TKO": ["UFC", "WWE"], "AVGO": ["Broadcom"], "LUMN": ["CenturyLink"], "SLM": ["Sallie Mae"],
    "TTWO": ["Rockstar"], "CMCSA": ["NBC", "NBCUniversal"], "ORLY": ["O'Reilly"], "LOW": ["Lowes"],
    "MCD": ["McDonalds"], "WBD": ["Warner"], "EXE": ["Chesapeake"], "NOW": ["ServiceNow"],
    "SE": ["Shopee"], "MTCH": ["Tinder"], "YUM": ["KFC", "Taco Bell"], "DRI": ["Olive Garden"],
}

NAME_FIX = {
    "GOOGL": "Alphabet (Google)", "FOXA": "Fox Corporation", "NWSA": "News Corp", "LLY": "Eli Lilly",
    "BF-B": "Brown-Forman", "BRK-B": "Berkshire Hathaway", "COO": "The Cooper Companies",
    "SKYD": "Paramount Skydance", "MRSH": "Marsh McLennan", "XYZ": "Block (Square)",
    "HON": "Honeywell", "Q": "Qnity Electronics", "AES": "AES Corporation",
}

def clean_name(t, n):
    if t in NAME_FIX:
        return NAME_FIX[t]
    if n.endswith(" (The)"):
        n = "The " + n[:-6]
    return n

def main():
    prices = pd.read_csv("prices_adjclose.csv.gz", index_col=0, parse_dates=True)
    removed = pd.read_csv("prices_removed_adjclose.csv.gz", index_col=0, parse_dates=True)
    prices = prices.join(removed, how="outer", rsuffix="_rm")
    weekly = prices.resample("W-FRI").last()
    weekly = weekly[weekly.index <= prices.index.max() + pd.Timedelta(days=6)]
    week0 = weekly.index[0]

    cons = {r["ticker"].replace(".", "-"): r for r in csv.DictReader(open("constituents.csv"))}
    hq = {r["Symbol"].replace(".", "-"): r for r in csv.DictReader(open("hq.csv"))}

    entries = []
    for line in open("meta_current.txt", encoding="utf-8"):
        line = line.strip()
        if not line:
            continue
        t, ceo, desc = line.split("|")
        c = cons.get(t)
        h = hq.get(t, {})
        if not c:
            print("no constituent row", t, file=sys.stderr); continue
        founded = (h.get("Founded") or "").split(" ")[0].split("/")[0]
        entries.append(dict(t=t, n=clean_name(t, c["name"]), s=c["sector"], i=c["sub_industry"],
                            h=h.get("Headquarters Location", ""), f=founded, c=ceo, d=desc, x=0))
    for line in open("meta_removed.txt", encoding="utf-8"):
        line = line.strip()
        if not line:
            continue
        t, n, s, i, hloc, f, ceo, desc = line.split("|")
        entries.append(dict(t=t, n=n, s=s, i=i, h=hloc, f=f, c=ceo, d=desc, x=1))

    bank, skipped = [], []
    for e in entries:
        col = e["t"] if e["t"] in weekly.columns else None
        if col is None:
            skipped.append((e["t"], "no prices")); continue
        s = weekly[col].dropna()
        s = s[s > 0]
        if len(s) < 60:
            skipped.append((e["t"], f"{len(s)} weeks")); continue
        # forward-fill internal gaps on the weekly grid
        s = weekly[col].loc[s.index[0]:s.index[-1]].ffill()
        logs = [round(math.log(v) * 1000) for v in s.values]
        deltas = [logs[0]] + [logs[k] - logs[k - 1] for k in range(1, len(logs))]
        e["o"] = int((s.index[0] - week0).days // 7)
        e["p"] = deltas
        e["e"] = 1 if e["t"] in FAMOUS else 0
        if e["t"] in ALIASES:
            e["a"] = ALIASES[e["t"]]
        bank.append(e)

    out = dict(week0=week0.strftime("%Y-%m-%d"), last=weekly.index[-1].strftime("%Y-%m-%d"),
               asof=prices.index.max().strftime("%Y-%m-%d"), companies=bank)
    json.dump(out, open("bank.json", "w"), separators=(",", ":"), ensure_ascii=False)
    print(f"bank: {len(bank)} companies ({sum(b['e'] for b in bank)} easy), skipped: {skipped}")

if __name__ == "__main__":
    main()

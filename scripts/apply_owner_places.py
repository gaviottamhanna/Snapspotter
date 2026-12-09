#!/usr/bin/env python3
"""Load the owner's places (scripts/owner_places.json) into the live database.

Usage: SUPABASE_ACCESS_TOKEN=sbp_... python3 scripts/apply_owner_places.py [--dry-run]
Safe to run again: new places and rentals are upserted by id/name, never duplicated.
"""
import json, os, sys, urllib.request

REF = "xfzirpvpsnpabtssdnxa"
URL = f"https://api.supabase.com/v1/projects/{REF}/database/query"
HERE = os.path.dirname(os.path.abspath(__file__))
data = json.load(open(os.path.join(HERE, "owner_places.json")))


def lit(v):
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


stmts = []
for u in data["update"]:
    sets = ", ".join(f"{k} = {lit(u.get(k))}" for k in ("entry_status", "entry_fee", "entry_fee_ar"))
    stmts.append(f"update public.places set {sets} where id = {lit(u['id'])};")

for p in data["new"]:
    cols = dict(
        id=p["id"], owner_id=None, name=p["name"], name_ar=p["name_ar"], region=p["region"], type=p["type"],
        description=p["desc"], description_ar=p["desc_ar"], access="public", price_kind="free",
        lat=p["lat"], lng=p["lng"], exact_location_visible=True, is_rental=False, status="live",
        entry_status=p.get("entry_status"), entry_fee=p.get("entry_fee"), entry_fee_ar=p.get("entry_fee_ar"),
        warning=p.get("warning"), warning_ar=p.get("warning_ar"),
    )
    names = ", ".join(cols)
    vals = ", ".join(lit(v) for v in cols.values())
    upd = ", ".join(f"{k} = excluded.{k}" for k in cols if k not in ("id", "owner_id"))
    stmts.append(f"insert into public.places ({names}) values ({vals}) on conflict (id) do update set {upd};")

for i, r in enumerate(data["rentals"]):
    pid = "pl-r-" + "".join(ch for ch in r["name"].lower() if ch.isalnum())[:24]
    cols = dict(
        id=pid, owner_id=None, name=r["name"], name_ar=r["name_ar"], region=r["region"], type=r["type"],
        description=r["desc"], description_ar=r["desc_ar"], access="private",
        price_kind=r.get("price_kind", "ask"), price_amount=r.get("price_amount"),
        lat=r["lat"], lng=r["lng"], exact_location_visible=False, is_rental=True, status="live",
        allows_commercial=True,
    )
    names = ", ".join(cols)
    vals = ", ".join(lit(v) for v in cols.values())
    upd = ", ".join(f"{k} = excluded.{k}" for k in cols if k not in ("id", "owner_id"))
    stmts.append(f"insert into public.places ({names}) values ({vals}) on conflict (id) do update set {upd};")
    # Their public booking number, so "Book on WhatsApp" works until the owner claims the page.
    stmts.append(
        f"insert into public.contacts (page_kind, page_id, owner_id, whatsapp) values ('place', {lit(pid)}, null, {lit(r['whatsapp'])}) "
        f"on conflict (page_kind, page_id) do update set whatsapp = excluded.whatsapp;"
    )
    # Invite so the owner can claim the page (Admin → Pages & invites).
    stmts.append(
        f"insert into public.page_invites (page_kind, page_id, whatsapp) select 'place', {lit(pid)}, {lit(r['whatsapp'])} "
        f"where not exists (select 1 from public.page_invites where page_kind = 'place' and page_id = {lit(pid)});"
    )

sql = "begin;\n" + "\n".join(stmts) + "\ncommit;"
if "--dry-run" in sys.argv:
    print(sql)
    sys.exit()
req = urllib.request.Request(URL, data=json.dumps({"query": sql}).encode(), method="POST",
                             headers={"Content-Type": "application/json",
                                      "Authorization": "Bearer " + os.environ.get("SUPABASE_ACCESS_TOKEN", "proxy-injected")})
try:
    print(urllib.request.urlopen(req, timeout=120).read().decode()[:500])
except urllib.error.HTTPError as e:
    print("ERROR", e.code, e.read().decode()[:800])
    sys.exit(1)
print(f"{len(data['update'])} updated, {len(data['new'])} new places, {len(data['rentals'])} rentals")

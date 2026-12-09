#!/usr/bin/env python3
"""Back up all SnapSpotter data (public tables + sign-in accounts) to one JSON file.

Usage: SUPABASE_ACCESS_TOKEN=sbp_... python3 scripts/backup_db.py out.json
(The table structure itself is in supabase/migrations/, so this saves the rows.)
Never commit the output: it holds users' emails.
"""
import json, os, sys, urllib.request, datetime

REF = "xfzirpvpsnpabtssdnxa"
URL = f"https://api.supabase.com/v1/projects/{REF}/database/query"

def q(sql):
    req = urllib.request.Request(URL, data=json.dumps({"query": sql}).encode(), method="POST",
                                 headers={"Content-Type": "application/json",
                                          "Authorization": "Bearer " + os.environ.get("SUPABASE_ACCESS_TOKEN", "proxy-injected")})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)

out = {"project": REF, "taken_at": datetime.datetime.now(datetime.timezone.utc).isoformat(), "tables": {}}
tables = [r["table_name"] for r in q("select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1")]
for t in tables:
    rows = q(f'select coalesce(json_agg(x), \'[]\') as j from public."{t}" x')[0]["j"]
    out["tables"][t] = rows
out["auth_users"] = q("select coalesce(json_agg(x),'[]') as j from (select id, email, phone, created_at, last_sign_in_at, raw_user_meta_data from auth.users) x")[0]["j"]
out["storage_objects"] = q("select coalesce(json_agg(x),'[]') as j from (select bucket_id, name, created_at from storage.objects) x")[0]["j"]
json.dump(out, open(sys.argv[1], "w"), ensure_ascii=False, default=str)
print(f"{len(tables)} tables, {sum(len(v) for v in out['tables'].values())} rows, {len(out['auth_users'])} accounts, {len(out['storage_objects'])} stored files")

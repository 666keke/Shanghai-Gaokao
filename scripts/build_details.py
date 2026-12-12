#!/usr/bin/env python3
"""Build public/details.json: per-group plans, subject requirements and majors,
plus per-university full names, aliases, intros, logo positions and total plans.

Inputs live in data-sources/ (processed datasets originally produced for the
offline minitool). They are indexed the same way the minitool indexed them:
universities sorted by name, groups in first-seen order after sorting rows by
(year, 院校名, 组号). This script rebuilds that index from public/data.json and
re-keys everything by 院校名 / 组名 so the web app can join on names.

Run:  python3 scripts/build_details.py
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data-sources"
DATA = ROOT / "public" / "data.json"
TARGET = ROOT / "public" / "details.json"

PLAN_NOTES = {
    "2020": "2020 计划由招生计划表按专业合并；限选来自分专业投档表（1192/1292 组）。",
    "2021": "2021 计划由招生计划表与分专业投档表按专业合并（1286/1302 组）。",
    "2022": "2022 计划由招生计划表与分专业投档表按专业合并（1273/1286 组）。",
    "2023": "2023 组级计划按官方组代码与专业代码顺序重建（1181/1362 组）；标有「据专业表重建」的组为重建结果。",
    "2024": "2024 仅部分院校有公开组级计划（115/1353 组有计划，183 组有限选）；专业清单为行序校验候选（316 组）。",
    "2025": "2025 计划与限选由官方组代码对齐（1538/1538 组）。",
}

# Colloquial nicknames families actually type; added on top of the source aliases.
EXTRA_ALIASES = {
    "上海交大": ["上交", "交大", "SJTU"],
    "复旦大学": ["复旦", "FDU"],
    "同济大学": ["同济"],
    "华东师大": ["华师大", "华东师范"],
    "上海财大": ["上财"],
    "上海外大": ["上外"],
    "上海大学": ["上大"],
    "华东理工": ["华理"],
    "上海理工": ["上理"],
    "上海师大": ["上师大"],
    "华东政法": ["华政"],
    "上海中医": ["上中医"],
    "上海海事": ["海事大学"],
    "上海海大": ["海洋大学"],
    "中国人大": ["人大", "人民大学"],
    "北京航大": ["北航"],
    "中国科大": ["中科大", "科大"],
    "华中科大": ["华科"],
    "华南理工": ["华工"],
    "北师大": ["北京师范"],
    "西安交大": ["西交"],
    "浙江大学": ["浙大"],
    "南京大学": ["南大"],
}


def load(name):
    path = SRC / name
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def main() -> None:
    rows = json.loads(DATA.read_text(encoding="utf-8"))
    years = sorted({int(r["年份"]) for r in rows})
    unis = sorted({r["院校名"] for r in rows})

    group_names = []
    seen = set()
    for row in sorted(rows, key=lambda r: (int(r["年份"]), r["院校名"], r["组号"])):
        if row["组名"] not in seen:
            seen.add(row["组名"])
            group_names.append(row["组名"])

    aliases = load("university-aliases.json") or {}
    intros = load("university-intros.json") or []
    uplans = load("university-plans.json") or {}
    sprite = load("logo-sprite.json") or {"order": [], "cols": 20, "rows": 0, "cell": 72}
    logo_pos = {uni: pos for pos, uni in enumerate(sprite.get("order", []))}

    uni_out = {}
    for i, name in enumerate(unis):
        info = aliases.get(str(i), {})
        full = info.get("full") or name
        plans = {}
        for year in years:
            values = uplans.get(str(year), [])
            if i < len(values) and values[i]:
                plans[str(year)] = values[i]
        entry = {}
        if full != name:
            entry["f"] = full
        alias_list = []
        for a in (info.get("aliases") or []) + EXTRA_ALIASES.get(name, []):
            if a and a not in (name, full) and a not in alias_list:
                alias_list.append(a)
        if alias_list:
            entry["a"] = alias_list
        if i < len(intros) and intros[i]:
            entry["i"] = intros[i]
        if i in logo_pos:
            entry["l"] = logo_pos[i]
        if plans:
            entry["p"] = plans
        uni_out[name] = entry

    plan_data = load("admission-plans.json") or {}
    majors = load("group-majors.json") or {}
    hist_majors = load("group-majors-historical.json") or {}
    hist_sources = load("group-majors-sources.json") or {}

    reqs = []
    req_index = {}
    group_out = {}

    def group(idx):
        return group_out.setdefault(group_names[idx], {})

    for year in years:
        for key, info in plan_data.get(str(year), {}).items():
            idx = int(key)
            if idx >= len(group_names) or not info:
                continue
            req = info[1] or ""
            if req not in req_index:
                req_index[req] = len(reqs)
                reqs.append(req)
            record = [int(info[0]), req_index[req]]
            if info[2:] == ["reconstructed"]:
                record.append(1)
            group(idx).setdefault("p", {})[str(year)] = record

    for key, value in majors.items():
        if value and int(key) < len(group_names):
            group(int(key))["m"] = value
    for year, by_group in hist_majors.items():
        for key, value in by_group.items():
            if value and int(key) < len(group_names):
                group(int(key)).setdefault("h", {})[year] = value
    for year, by_group in hist_sources.items():
        for key, value in by_group.items():
            if value and int(key) < len(group_names):
                group(int(key)).setdefault("s", {})[year] = value

    payload = {
        "v": 1,
        "reqs": reqs,
        "planNotes": PLAN_NOTES,
        "logo": {"cols": sprite.get("cols", 20), "rows": sprite.get("rows", 0), "cell": sprite.get("cell", 72)},
        "unis": uni_out,
        "groups": group_out,
    }
    TARGET.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("unis=%d groups=%d reqs=%d bytes=%d" % (len(uni_out), len(group_out), len(reqs), TARGET.stat().st_size))


if __name__ == "__main__":
    main()

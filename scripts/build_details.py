#!/usr/bin/env python3
"""Build public/details.json: per-group plans, subject requirements and majors,
plus per-university full names, aliases, intros, logo positions and total plans.

Inputs live in data-sources/ (processed datasets originally produced for the
offline minitool). They are indexed the same way the minitool indexed them:
universities sorted by name, groups in first-seen order after sorting rows by
(year, 院校名, 组号). This script rebuilds that index from public/data.json and
re-keys everything by 院校名 / 组名 so the web app can join on names.

The index-keyed sources were built from the 2020–2025 rows, so those joins use only
rows up to SOURCE_LAST_YEAR; later years (2026 onwards) are appended without shifting
any index. Later-year details come from name-keyed files instead (catalogue-2026.json, with the
vacancy-table requirements in group-requirements-2026.json as a fallback).

Run:  python3 scripts/build_details.py
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data-sources"
DATA = ROOT / "public" / "data.json"
TARGET = ROOT / "public" / "details.json"

# Last year covered by the index-keyed minitool sources, and the year group-majors.json describes.
SOURCE_LAST_YEAR = 2025
SOURCE_MAJORS_YEAR = 2025
# The year of each group's current major list ("m"); older lists live in "h".
MAJORS_YEAR = 2026
CATALOGUE = {"2026": "catalogue-2026.json"}

# Name-keyed subject requirements for years after the minitool sources: {year: file}.
YEAR_REQUIREMENTS = {"2026": "group-requirements-2026.json"}

# Corrections for universities whose source full name / intro belonged to another school.
UNIVERSITY_FIXES = {
    "海医大": {"full": "海军军医大学", "lead": "海军军医大学，位于上海市，本科院校。", "aliases": ["第二军医大学", "二军大"]},
    "重庆科大": {"full": "重庆科技大学", "lead": "重庆科技大学，位于重庆市，本科院校。", "aliases": ["重庆科技学院"]},
    "河南医药": {"full": "河南医药大学", "lead": "河南医药大学，位于新乡市，本科院校。", "aliases": ["新乡医学院"]},
    "湖南科技": {"full": "湖南科技学院", "lead": "湖南科技学院，位于永州市，本科院校。", "aliases": []},
    "赣南科院": {"full": "赣南科技学院", "lead": "赣南科技学院，位于赣州市，本科院校。", "aliases": ["江西理工大学应用科学学院"]},
}

PLAN_NOTES = {
    "2020": "2020 计划由招生计划表按专业合并；限选来自分专业投档表（1192/1292 组）。",
    "2021": "2021 计划由招生计划表与分专业投档表按专业合并（1286/1302 组）。",
    "2022": "2022 计划由招生计划表与分专业投档表按专业合并（1273/1286 组）。",
    "2023": "2023 组级计划按官方组代码与专业代码顺序重建（1181/1362 组）；标有「据专业表重建」的组为重建结果。",
    "2024": "2024 仅部分院校有公开组级计划（115/1353 组有计划，183 组有限选）；专业清单为行序校验候选（316 组）。",
    "2025": "2025 计划与限选由官方组代码对齐（1538/1538 组）。",
    "2026": "2026 计划、限选与组内专业取自《2026 年上海市普通高等学校招生专业目录》（1843/1843 组），每所院校各组计划之和均与目录院校总计划一致。",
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
    # Index-keyed sources line up with the 2020–2025 universe only.
    legacy = [r for r in rows if int(r["年份"]) <= SOURCE_LAST_YEAR]
    unis = sorted({r["院校名"] for r in legacy})
    later_unis = sorted({r["院校名"] for r in rows} - set(unis))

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
        fix = UNIVERSITY_FIXES.get(name)
        if fix:
            entry["f"] = fix["full"]
            entry["a"] = [a for a in fix["aliases"] if a not in (name, fix["full"])]
            if not entry["a"]:
                del entry["a"]
            intro = entry.get("i", "")
            tail = re.search(r"\d{4} 年在上海", intro)
            entry["i"] = fix["lead"] + (intro[tail.start():] if tail else "")
        uni_out[name] = entry
    # Universities first seen after the sources: official full name and a short data-based intro.
    later_names = {k: v for k, v in (load("university-names-2026.json") or {}).items() if not k.startswith("_")}
    for name in later_unis:
        entry = {}
        full = later_names.get(name)
        if full and full != name:
            entry["f"] = full
        mine = [r for r in rows if r["院校名"] == name and r["最低排名"]]
        if mine:
            year = max(int(r["年份"]) for r in mine)
            groups_y = {r["组名"] for r in mine if int(r["年份"]) == year}
            best = min(r["最低排名"] for r in mine if int(r["年份"]) == year)
            entry["i"] = f"{full or name}。{year} 年在上海本科普通批设 {len(groups_y)} 个专业组，最低投档位次 {int(best):,}。"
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

    by_name = {name: i for i, name in enumerate(group_names)}

    def req_id(req):
        if req not in req_index:
            req_index[req] = len(reqs)
            reqs.append(req)
        return req_index[req]

    # Catalogue years: plan and requirement per group (name-keyed); the official vacancy tables
    # fill requirements the catalogue OCR could not read.
    vacancy = {"2026": load("group-requirements-2026.json") or {}}
    catalogue_majors = {}
    for year, file in CATALOGUE.items():
        doc = load(file) or {}
        for name, info in doc.get("groups", {}).items():
            if name not in by_name:
                continue
            req = info.get("req") or vacancy.get(year, {}).get(name) or ""
            if not info.get("plan") and not req:
                continue
            group(by_name[name]).setdefault("p", {})[year] = [int(info.get("plan") or 0), req_id(req)]
            if info.get("majors") and int(year) == MAJORS_YEAR:
                catalogue_majors[name] = info["majors"]
        for uni, total in doc.get("schools", {}).items():
            if uni in uni_out and total:
                uni_out[uni].setdefault("p", {})[year] = total
    for year, reqs_by_name in vacancy.items():
        for name, req in reqs_by_name.items():
            if name in by_name and year not in group(by_name[name]).get("p", {}):
                group(by_name[name]).setdefault("p", {})[year] = [0, req_id(req)]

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

    # The source "current" lists describe SOURCE_MAJORS_YEAR; file them as history and use the
    # catalogue's lists as the current ones.
    if MAJORS_YEAR != SOURCE_MAJORS_YEAR:
        for entry in group_out.values():
            if "m" in entry:
                entry.setdefault("h", {})[str(SOURCE_MAJORS_YEAR)] = entry.pop("m")
        for name, majors_list in catalogue_majors.items():
            group(by_name[name])["m"] = majors_list

    merge_renamed(uni_out, group_out)
    refresh_intro_stats(uni_out, rows)

    payload = {
        "v": 1,
        "reqs": reqs,
        "planNotes": PLAN_NOTES,
        "majorsYear": MAJORS_YEAR,
        "logo": {"cols": sprite.get("cols", 20), "rows": sprite.get("rows", 0), "cell": sprite.get("cell", 72)},
        "unis": uni_out,
        "groups": group_out,
    }
    TARGET.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("unis=%d groups=%d reqs=%d bytes=%d" % (len(uni_out), len(group_out), len(reqs), TARGET.stat().st_size))


def refresh_intro_stats(uni_out, rows):
    """End every intro with current figures from the (renamed) data: newest year, groups, lowest rank, seats."""
    renames = {k: v for k, v in (load("university-renames.json") or {}).items() if not k.startswith("_")}
    stats = {}
    for r in rows:
        if not r["最低排名"]:
            continue
        name, year = renames.get(r["院校名"], r["院校名"]), int(r["年份"])
        cur = stats.get(name)
        if cur is None or year > cur["year"]:
            stats[name] = cur = {"year": year, "groups": set(), "best": r["最低排名"]}
        if year == cur["year"]:
            cur["groups"].add(r["组号"])
            cur["best"] = min(cur["best"], r["最低排名"])
    for name, entry in uni_out.items():
        st = stats.get(name)
        if not st:
            continue
        intro = entry.get("i", "")
        cut = re.search(r"\d{4} 年在上海本科普通批", intro)
        lead = intro[: cut.start()] if cut else intro
        if lead and not lead.endswith("。"):
            lead += "。"
        seats = entry.get("p", {}).get(str(st["year"]))
        tail = f"{st['year']} 年在上海本科普通批设 {len(st['groups'])} 个专业组，最低投档位次 {int(st['best']):,}"
        entry["i"] = lead + tail + (f"，计划 {seats} 人。" if seats else "。")


def merge_renamed(uni_out, group_out):
    """Fold universities that changed short name into their current name (see university-renames.json).

    data.json keeps the official names of each year; the site's records are renamed the same way by
    scripts/compact-data.mjs, so histories, plans and logos line up under one university. The old
    short name stays searchable as an alias.
    """
    renames = {k: v for k, v in (load("university-renames.json") or {}).items() if not k.startswith("_")}
    for old, new in renames.items():
        src = uni_out.pop(old, None)
        if src is not None:
            dst = uni_out.setdefault(new, {})
            # A school renamed after the sources only has a generated intro; keep the richer old one.
            if src.get("i") and "位于" not in dst.get("i", "") and src.get("f") and dst.get("f"):
                dst["i"] = src["i"].replace(src["f"], f"{dst['f']}（原{src['f']}）", 1)
            for key in ("f", "i", "l"):
                if key not in dst and key in src:
                    dst[key] = src[key]
            plans = dict(src.get("p", {}))
            plans.update(dst.get("p", {}))
            if plans:
                dst["p"] = dict(sorted(plans.items()))
            aliases = list(dst.get("a", []))
            for a in [old] + src.get("a", []) + ([src["f"]] if src.get("f") and src.get("f") != dst.get("f") else []):
                if a and a not in aliases and a not in (new, dst.get("f")):
                    aliases.append(a)
            if aliases:
                dst["a"] = aliases
        prefix = old + "("
        for key in [k for k in group_out if k.startswith(prefix)]:
            src = group_out.pop(key)
            dst = group_out.setdefault(new + key[len(old):], {})
            for field in ("p", "h", "s"):
                if field in src:
                    merged = dict(src[field])
                    merged.update(dst.get(field, {}))
                    dst[field] = dict(sorted(merged.items()))
            if "m" in src and "m" not in dst:
                dst["m"] = src["m"]


if __name__ == "__main__":
    main()

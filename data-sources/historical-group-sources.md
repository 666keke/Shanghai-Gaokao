# 上海本科普通批历史专业组

`build_admission_plans.py` 生成组计划和限选，然后运行 `build_minitool_data.py` 生成离线数据。当前脚本使用 Python 的 pandas、PyMuPDF 和 openpyxl。首次构建时可先运行 `build_minitool_data.py` 生成基础组索引。

## 输入

- `/tmp/sh<年>-plan.csv` 和 `/tmp/sh<年>-major.csv` 来自 [Gaokao-Compass-11M](https://huggingface.co/datasets/choucsan/Gaokao-Compass-11M) 的 `data/<年>/shanghai/enrollment-plan.csv` 和 `major-admission.csv`。计划表用 2020、2021、2022、2023、2025 五年，分专业录取表用 2020–2022 三年。2025 年的两份考试院投档 PDF 保存在 `/tmp/sh2025-toudang.pdf`（[主表](https://www.shmeea.edu.cn/download/20250719/186.pdf)）和 `/tmp/sh2025-toudang-q.pdf`（[Q 组](https://www.shmeea.edu.cn/download/20250719/185.pdf)）。
- 仓库里的 Excel 提供 2021–2024 年组代码。2023 年的 1,362 条和 2024 年的 1,353 条组代码与考试院 PDF 逐条核对一致。[2023 主表](https://www.shmeea.edu.cn/download/20230721/11115.pdf) · [2023 Q 组](https://www.shmeea.edu.cn/download/20230721/1114.pdf) · [2024 主表](https://www.shmeea.edu.cn/download/20240719/198.pdf) · [2024 Q 组](https://www.shmeea.edu.cn/download/20240719/197.pdf)
- 从 [洛沃数据公开样表](https://github.com/HoukChen/gaokao-admission-data/tree/main/samples/%E4%B8%8A%E6%B5%B7) 补充有同年组代码和对应投档线的计划与限选。脚本从 `/tmp/gaokao-admission-data/samples/上海` 读取 `院校录取分数_上海_<年>_样例.xlsx` 和存在的 `专业录取分数_上海_<年>_样例.xlsx`。计划人数与录取人数为独立字段。
- `historical-school-plans.json` 的 2024 年记录来自 [上海大学招生计划查询](https://bks.shu.edu.cn/pub/plans.aspx)（2024 年、上海、一本／一本中外／单列组）、[上海政法学院](https://zs.shupl.edu.cn/Pages/Detail.aspx?DetailId=df2b966f-468f-419c-89cf-20cd61facc85)、[南开大学](https://zsb.nankai.edu.cn/Upload/file/20240617/1718612198186747.pdf)、[暨南大学](https://zsb.jnu.edu.cn/_s145/2024/0621/c4288a816429/page.psp) 和 [华东理工大学转载的上海理工大学招办信息](https://www.ecust.edu.cn/2024/0722/c767a182963/page.htm)。

### 征求志愿 PDF

文件放到 `/tmp/sh-plan-research`。脚本从组代码所在行读取限选科目。征求志愿人数是缺额，普通批原始计划数须来自招生计划来源。

| 年份 | 第一次 | 第二次 |
| --- | --- | --- |
| 2021 | [vac21a.pdf](https://www.shmeea.edu.cn/download/20210725/03.pdf) | [vac21b.pdf](https://www.shmeea.edu.cn/download/20210729/01.pdf) |
| 2022 | [vac22a.pdf](https://www.shmeea.edu.cn/download/20220816/02.pdf) | [vac22b.pdf](https://www.shmeea.edu.cn/download/20220818/02.pdf) |
| 2023 | [vac23a.pdf](https://www.shmeea.edu.cn/download/20230725/1031.pdf) | [vac23b.pdf](https://www.shmeea.edu.cn/download/20230728/032.pdf) |
| 2024 | [vac24a.pdf](https://www.shmeea.edu.cn/download/20240722/1.pdf) | [vac24b.pdf](https://www.shmeea.edu.cn/download/20240725/2.pdf) |

## 2023 年重建逻辑

按三位院校代码匹配同年的官方组号。专业代码和组号须各自从 01 连续编号，组内专业连续且具有相同限选。列出覆盖全校专业的所有可行分组，对照两轮征求志愿表的组限选和专业归组，再核对公开样表的组计划、限选和能够唯一匹配的专业。保留所有可行分组中起止边界一致的组。征求志愿表中出现、初次投档表中缺失的组也参与划分，展示数据只输出初次投档表中的组。组计划人数来自当年的专业计划。

初次投档主表和 Q 组表的 1,362 个代码逐条一致。重建得到 1,178 组，原规则重建的 1,070 组边界全部保持一致。留出征求志愿表的专业归组信息，能比较的 241 条全部吻合。留出公开样表的数据，仅用专业计划推断，能比较的 62 组计划人数和限选均吻合。

额外读取 Gaokao-Compass-11M 的 `/tmp/sh2023-major.csv`。仅比对院校和专业主名称能唯一挂接、最低分无歧义的记录。专业分全部可对齐的 118 组里，117 组的最低专业分吻合初次投档线。新疆农大 01 组在分专业数据里最低为 394 分，对应考试院第二次征求志愿线，初次投档线为 407 分。专业分只用于核验，计划数仍按专业计划汇总。[第二次征求志愿投档线](https://www.shmeea.edu.cn/download/20230730/01.pdf)

核验脚本还需要将 2023 主投档表和 Q 组投档表缓存为 `/tmp/sh-plan-research/cut23.pdf`、`cut23q.pdf`。报告记录逐组专业代码、计划人数、同年证据条数和分数核对情况。

```sh
python scripts/audit_2023_group_plans.py scripts/2023-group-plan-audit.json
```

## 2024 年镜像行序核验

对[用户指定的 2024 年 CSV](https://huggingface.co/datasets/snoppy258456/Gaokao-Compass-11M/raw/main/data/2024/shanghai/enrollment-plan.csv)核对 SHA-256 后，发现它与主仓的本地缓存逐字节相同。把 4,714 条本科普通批记录按专业代码重新出现 01 的位置切分，得到 601 块，其中 595 块内部连续编号。院校代码表用 2024 投档表和两轮征求志愿表组代码的前三位组成，共 596 个不同代码，其中 9 个只有征求志愿资料能识别。

CSV 从上海开始，大体按院校招生代码升序排列。江苏和浙江的中段有重复片段、断号及拼接，例如 CSV 第 217–221 块逐行重复出现在第 224–228 块，第 222 块的专业号为 01、02、03、04、05、03、04、05。核验只保留四段可对齐区间，覆盖 561 个院校代码和 4,337 条专业记录。区间内有 84 个院校代码在征求志愿表或公开样表中找到锚点，共 332 条去重后的「组代码、专业代码、专业主名称」记录，每一条都命中所在院校块。

组内清单仍需确定边界。仅见 01 组的院校可将整个块作为候选。对有多个组的院校，假设同一组的专业代码连续且组序号递增，再用已知组内专业收紧边界。只有起止点都唯一时才输出该组候选。对照 2025 年完整组代码，612 个院校代码中有 611 个符合组序号递增，仍有例外。2024 的候选按组保留同年直接匹配的专业条数，便于判断证据覆盖。CSV 的计划人数为空，行序核验不产生计划数。

用已缓存的 2024 征求志愿 PDF 和公开样表复现。生成的候选 JSON 用于核验，独立于小工具的离线数据构建。

```sh
python scripts/audit_2024_plan_order.py /path/to/2024-enrollment-plan.csv scripts/2024-plan-order-audit.json
```

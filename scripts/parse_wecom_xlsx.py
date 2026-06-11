from __future__ import annotations

import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
KEY_MAP = {
    "姓名": "name",
    "手机号": "phone",
    "当前跟进状态": "currentStatus",
    "公司名称": "company",
    "产品类型": "productType",
    "细分需求场景": "scenario",
    "首次建联日期": "firstContactDate",
    "线索创建时间": "createdAt",
    "行业分类": "industry",
    "进展": "progress",
    "原始聊天记录": "rawChat",
    "原始聊天记录-1": "rawChatExtra",
}


def column_index(cell_ref: str) -> int:
    letters = "".join(char for char in cell_ref if char.isalpha())
    index = 0
    for char in letters:
        index = index * 26 + (ord(char.upper()) - 64)
    return index - 1


def load_shared_strings(archive: zipfile.ZipFile) -> list[str]:
    root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
    return ["".join(node.text or "" for node in item.iter(f"{NS}t")) for item in root]


def parse_rows(xlsx_path: Path) -> list[list[str]]:
    with zipfile.ZipFile(xlsx_path) as archive:
        shared_strings = load_shared_strings(archive)
        worksheet = ET.fromstring(archive.read("xl/worksheets/sheet1.xml"))
        sheet_data = worksheet.find(f"{NS}sheetData")
        if sheet_data is None:
            return []

        rows: list[list[str]] = []
        for row in sheet_data:
            values: dict[int, str] = {}
            max_index = -1
            for cell in row.findall(f"{NS}c"):
                ref = cell.attrib.get("r", "")
                index = column_index(ref)
                max_index = max(max_index, index)
                raw_value = cell.find(f"{NS}v")
                if raw_value is None:
                    values[index] = ""
                    continue

                if cell.attrib.get("t") == "s":
                    values[index] = shared_strings[int(raw_value.text or "0")]
                else:
                    values[index] = raw_value.text or ""

            rows.append([values.get(i, "") for i in range(max_index + 1)])
        return rows


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: python3 scripts/parse_wecom_xlsx.py <xlsx_path> [output_path]", file=sys.stderr)
        return 1

    xlsx_path = Path(sys.argv[1]).expanduser().resolve()
    output_path = Path(sys.argv[2]).expanduser().resolve() if len(sys.argv) > 2 else None
    rows = parse_rows(xlsx_path)
    if not rows:
        print("[]")
        return 0

    headers = rows[0]
    records = []
    for row_number, row in enumerate(rows[1:], start=2):
        record = {"_row": row_number}
        for index, header in enumerate(headers):
            key = KEY_MAP.get(header, header or f"col_{index}")
            record[key] = row[index] if index < len(row) else ""
        records.append(record)

    payload = json.dumps(records, ensure_ascii=False, indent=2)
    if output_path:
        if output_path.suffix == ".ts":
            ts_payload = "\n".join(
                [
                    "export interface ImportedWecomLeadRow {",
                    "  _row: number",
                    "  name: string",
                    "  phone: string",
                    "  currentStatus: string",
                    "  company: string",
                    "  productType: string",
                    "  scenario: string",
                    "  firstContactDate: string",
                    "  createdAt: string",
                    "  industry: string",
                    "  progress: string",
                    "  rawChat: string",
                    "  rawChatExtra: string",
                    "}",
                    "",
                    f"export const importedWecomLeadRows: ImportedWecomLeadRow[] = {payload}",
                    "",
                ]
            )
            output_path.write_text(ts_payload, encoding="utf-8")
        else:
            output_path.write_text(payload, encoding="utf-8")
    else:
        print(payload)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

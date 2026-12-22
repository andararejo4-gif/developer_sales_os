#!/usr/bin/env python3
"""
Document Extractor untuk Developer Sales OS (F01, F02):
- Excel/CSV -> openpyxl / csv -> Markdown tabel
- PDF Digital -> PyMuPDF + pymupdf4llm -> Markdown per halaman
- Gambar / PDF Scan -> RapidOCR (ONNX Runtime) -> Markdown + skor confidence
Output selalu JSON ke stdout: { ok, method, pages: [{ page, method, confidence, markdown }] }
"""
import csv
import json
import os
import sys
import zipfile
from typing import Any, Dict, List

MAX_EXCEL_UNCOMPRESSED_BYTES = 50 * 1024 * 1024  # 50 MB anti zip-bomb
MAX_SPREADSHEET_ROWS = 5000
MAX_PDF_PAGES = 30


def _assert_safe_xlsx_zip(file_path: str) -> None:
    if zipfile.is_zipfile(file_path):
        total = 0
        with zipfile.ZipFile(file_path, "r") as zf:
            for info in zf.infolist():
                total += info.file_size
                if total > MAX_EXCEL_UNCOMPRESSED_BYTES:
                    raise ValueError("Ukuran file Excel setelah dekompresi melebihi batas aman (50 MB).")


def extract_excel(file_path: str) -> Dict[str, Any]:
    import openpyxl

    _assert_safe_xlsx_zip(file_path)
    wb = openpyxl.load_workbook(file_path, data_only=True, read_only=True)
    pages: List[Dict[str, Any]] = []
    for idx, sheet_name in enumerate(wb.sheetnames[:15], start=1):
        ws = wb[sheet_name]
        rows = []
        for r_idx, r in enumerate(ws.iter_rows(values_only=True)):
            if r_idx >= MAX_SPREADSHEET_ROWS:
                break
            rows.append(r)
        if not rows:
            continue
        md_lines = [f"### Sheet: {sheet_name}"]
        for r_i, row in enumerate(rows):
            cells = [str(c).replace("\n", " ").strip() if c is not None else "" for c in row]
            if not any(cells):
                continue
            md_lines.append("| " + " | ".join(cells) + " |")
            if r_i == 0:
                md_lines.append("| " + " | ".join(["---"] * len(cells)) + " |")
        pages.append({
            "page": idx,
            "method": "sheet",
            "confidence": 1.0,
            "markdown": "\n".join(md_lines),
        })
    return {"ok": True, "method": "openpyxl", "pages": pages}


def extract_csv(file_path: str) -> Dict[str, Any]:
    md_lines: List[str] = []
    with open(file_path, "r", encoding="utf-8-sig", errors="replace") as f:
        reader = csv.reader(f)
        for r_i, row in enumerate(reader):
            cells = [c.replace("\n", " ").strip() for c in row]
            if not any(cells):
                continue
            md_lines.append("| " + " | ".join(cells) + " |")
            if r_i == 0:
                md_lines.append("| " + " | ".join(["---"] * len(cells)) + " |")
    return {
        "ok": True,
        "method": "csv",
        "pages": [{"page": 1, "method": "sheet", "confidence": 1.0, "markdown": "\n".join(md_lines)}],
    }


def run_rapidocr_on_bytes(img_bytes: bytes, ocr_engine: Any) -> Dict[str, Any]:
    result, _ = ocr_engine(img_bytes)
    if not result:
        return {"text": "", "confidence": 0.0}
    lines = []
    scores = []
    for item in result:
        # RapidOCR format: [box, text, score]
        if len(item) >= 3:
            lines.append(str(item[1]))
            try:
                scores.append(float(item[2]))
            except (TypeError, ValueError):
                pass
    avg_conf = round(sum(scores) / len(scores), 3) if scores else 0.75
    return {"text": "\n".join(lines), "confidence": avg_conf}


def extract_pdf(file_path: str) -> Dict[str, Any]:
    import pymupdf

    try:
        import pymupdf4llm
    except ImportError:
        pymupdf4llm = None

    doc = pymupdf.open(file_path)
    pages: List[Dict[str, Any]] = []
    ocr_engine = None

    for page_idx in range(min(len(doc), MAX_PDF_PAGES)):
        page_num = page_idx + 1
        page = doc[page_idx]
        raw_text = page.get_text("text").strip()

        if len(raw_text) >= 40:
            if pymupdf4llm is not None:
                md = pymupdf4llm.to_markdown(doc, pages=[page_idx])
            else:
                md = raw_text
            pages.append({
                "page": page_num,
                "method": "text",
                "confidence": 0.99,
                "markdown": md.strip(),
            })
        else:
            # Halaman scan / gambar: render ke PNG lalu RapidOCR
            if ocr_engine is None:
                from rapidocr_onnxruntime import RapidOCR
                ocr_engine = RapidOCR()
            pix = page.get_pixmap(dpi=180)
            ocr_res = run_rapidocr_on_bytes(pix.tobytes("png"), ocr_engine)
            pages.append({
                "page": page_num,
                "method": "ocr",
                "confidence": ocr_res["confidence"],
                "markdown": ocr_res["text"],
            })

    return {"ok": True, "method": "pymupdf+rapidocr", "pages": pages}


def extract_image(file_path: str) -> Dict[str, Any]:
    from rapidocr_onnxruntime import RapidOCR

    ocr_engine = RapidOCR()
    with open(file_path, "rb") as f:
        ocr_res = run_rapidocr_on_bytes(f.read(), ocr_engine)
    return {
        "ok": True,
        "method": "rapidocr",
        "pages": [{
            "page": 1,
            "method": "ocr",
            "confidence": ocr_res["confidence"],
            "markdown": ocr_res["text"],
        }],
    }


def _build_structured_sheet(sheet_name: str, raw_rows: List[List[Any]]) -> Dict[str, Any]:
    non_empty_rows: List[List[str]] = []
    for row in raw_rows:
        cells = [str(c).replace("\n", " ").strip() if c is not None else "" for c in row]
        if any(cells):
            non_empty_rows.append(cells)

    if not non_empty_rows:
        return {"name": sheet_name, "headerRowIndex": 0, "headers": [], "rows": [], "totalRows": 0}

    # Deteksi baris header dalam 10 baris pertama: pilih baris dengan jumlah kolom terisi terbanyak (>= 2)
    header_idx = 0
    best_score = -1
    for idx, row in enumerate(non_empty_rows[:10]):
        filled = sum(1 for c in row if c != "")
        # Beri bobot lebih jika mayoritas sel bukan angka murni
        non_numeric = sum(1 for c in row if c != "" and not c.replace(".", "").replace(",", "").isdigit())
        score = filled * 2 + non_numeric
        if filled >= 2 and score > best_score:
            best_score = score
            header_idx = idx

    raw_headers = non_empty_rows[header_idx]
    # Trim trailing empty columns
    last_non_empty = len(raw_headers)
    while last_non_empty > 0 and raw_headers[last_non_empty - 1] == "":
        last_non_empty -= 1
    raw_headers = raw_headers[:last_non_empty]

    seen: Dict[str, int] = {}
    headers: List[str] = []
    for i, h in enumerate(raw_headers):
        base = h if h else f"Kolom_{i + 1}"
        count = seen.get(base, 0) + 1
        seen[base] = count
        headers.append(base if count == 1 else f"{base}_{count}")

    data_rows: List[Dict[str, str]] = []
    for row in non_empty_rows[header_idx + 1:]:
        record: Dict[str, str] = {}
        has_value = False
        for col_i, header in enumerate(headers):
            val = row[col_i] if col_i < len(row) else ""
            if val != "":
                has_value = True
            record[header] = val
        if has_value:
            data_rows.append(record)

    return {
        "name": sheet_name,
        "headerRowIndex": header_idx,
        "headers": headers,
        "rows": data_rows,
        "totalRows": len(data_rows),
    }


def extract_excel_structured(file_path: str) -> Dict[str, Any]:
    import openpyxl

    _assert_safe_xlsx_zip(file_path)
    wb = openpyxl.load_workbook(file_path, data_only=True, read_only=True)
    sheets: List[Dict[str, Any]] = []
    for sheet_name in wb.sheetnames[:15]:
        ws = wb[sheet_name]
        raw_rows = []
        for r_idx, r in enumerate(ws.iter_rows(values_only=True)):
            if r_idx >= MAX_SPREADSHEET_ROWS:
                break
            raw_rows.append(list(r))
        sheet_data = _build_structured_sheet(sheet_name, raw_rows)
        if sheet_data["headers"] and sheet_data["totalRows"] > 0:
            sheets.append(sheet_data)
    return {"ok": True, "method": "openpyxl_structured", "sheets": sheets}


def extract_csv_structured(file_path: str) -> Dict[str, Any]:
    with open(file_path, "r", encoding="utf-8-sig", errors="replace") as f:
        sample = f.read(4096)
        f.seek(0)
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
        except csv.Error:
            dialect = csv.excel
        raw_rows = []
        for r_idx, r in enumerate(csv.reader(f, dialect)):
            if r_idx >= MAX_SPREADSHEET_ROWS:
                break
            raw_rows.append(r)
    sheet_data = _build_structured_sheet("CSV", raw_rows)
    return {"ok": True, "method": "csv_structured", "sheets": [sheet_data] if sheet_data["headers"] else []}


def main() -> None:
    if len(sys.argv) < 2:
        print(json.dumps({"ok": False, "error": "Path file wajib diberikan."}))
        sys.exit(1)

    file_path = sys.argv[1]
    structured = "--structured" in sys.argv[2:]
    if not os.path.exists(file_path):
        print(json.dumps({"ok": False, "error": f"File tidak ditemukan: {file_path}"}))
        sys.exit(1)

    ext = os.path.splitext(file_path)[1].lower()
    try:
        if ext in (".xlsx", ".xlsm"):
            res = extract_excel_structured(file_path) if structured else extract_excel(file_path)
        elif ext == ".csv":
            res = extract_csv_structured(file_path) if structured else extract_csv(file_path)
        elif ext == ".pdf":
            res = extract_pdf(file_path)
        elif ext in (".png", ".jpg", ".jpeg", ".webp", ".bmp"):
            res = extract_image(file_path)
        else:
            print(json.dumps({"ok": False, "error": f"Format file belum didukung: {ext}"}))
            sys.exit(1)
        print(json.dumps(res, ensure_ascii=False))
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}))
        sys.exit(1)


if __name__ == "__main__":
    main()

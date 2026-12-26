import json
import os
import re
import sys
import tempfile
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
NS = {'m': MAIN}
ET.register_namespace('', MAIN)


def workbook_path():
    configured = os.environ.get('INVITATION_XLSX_PATH')
    if configured:
        return Path(configured)
    downloads_copy = Path.home() / 'Downloads' / 'invitation_list.xlsx'
    if downloads_copy.exists():
        return downloads_copy
    return Path(__file__).resolve().parent / 'invitation_list.xlsx'


def cell_value(cell, strings):
    kind = cell.get('t')
    if kind == 'inlineStr':
        inline = cell.find(f'{{{MAIN}}}is')
        return ''.join(inline.itertext()) if inline is not None else ''
    value = cell.findtext(f'{{{MAIN}}}v', default='')
    if kind == 's' and value:
        try:
            return strings[int(value)]
        except (ValueError, IndexError):
            return ''
    return value


def load_sheet(path):
    archive = zipfile.ZipFile(path, 'r')
    names = archive.namelist()
    strings = []
    if 'xl/sharedStrings.xml' in names:
        root = ET.fromstring(archive.read('xl/sharedStrings.xml'))
        strings = [''.join(item.itertext()) for item in root.findall(f'{{{MAIN}}}si')]
    sheet_name = next((name for name in names if re.fullmatch(r'xl/worksheets/sheet\d+\.xml', name)), None)
    if not sheet_name:
        archive.close()
        raise ValueError('Không tìm thấy worksheet trong file Excel.')
    root = ET.fromstring(archive.read(sheet_name))
    return archive, sheet_name, root, strings


def column_number(reference):
    letters = re.match(r'([A-Z]+)', reference or '')
    if not letters:
        return 0
    value = 0
    for char in letters.group(1):
        value = value * 26 + ord(char) - 64
    return value


def rows_and_status_column(root, strings):
    rows = root.findall('.//m:sheetData/m:row', NS)
    if not rows:
        raise ValueError('Sheet Excel đang trống.')
    headers = {}
    for cell in rows[0].findall('m:c', NS):
        text = cell_value(cell, strings).strip().casefold()
        if text:
            headers[re.match(r'[A-Z]+', cell.get('r', '')).group(0)] = text
    status_column = next((col for col, text in headers.items() if text == 'tham gia'), None)
    if not status_column:
        raise ValueError('Không tìm thấy cột có tiêu đề "Tham gia" ở hàng đầu.')
    return rows, status_column


def all_guests(root, strings):
    rows, status_column = rows_and_status_column(root, strings)
    results = []
    for row in rows[1:]:
        cells = {cell.get('r'): cell for cell in row.findall('m:c', NS)}
        name_cell = cells.get(f'B{row.get("r")}')
        if name_cell is None:
            continue
        name = cell_value(name_cell, strings).strip()
        if not name:
            continue
        status_cell = cells.get(f'{status_column}{row.get("r")}')
        raw_status = cell_value(status_cell, strings).strip() if status_cell is not None else ''
        status = int(raw_status) if raw_status in ('0', '1') else None
        results.append({'name': name, 'status': status})
    return results, status_column


def list_guests(path):
    archive, _, root, strings = load_sheet(path)
    try:
        guests, _ = all_guests(root, strings)
        return guests
    finally:
        archive.close()


def write_status(path, requested_name, status):
    archive, sheet_name, root, strings = load_sheet(path)
    try:
        _, status_column = rows_and_status_column(root, strings)
        rows = root.findall('.//m:sheetData/m:row', NS)
        matching_rows = []
        for row in rows[1:]:
            row_number = row.get('r')
            name_cell = next((cell for cell in row.findall('m:c', NS) if cell.get('r') == f'B{row_number}'), None)
            if name_cell is not None and cell_value(name_cell, strings).strip().casefold() == requested_name.casefold():
                matching_rows.append(row)
        if not matching_rows:
            raise LookupError('Tên này không có trong danh sách khách mời.')
        if len(matching_rows) > 1:
            raise LookupError('Tên này xuất hiện nhiều lần trong Excel; cần tên phân biệt để ghi RSVP.')

        row = matching_rows[0]
        cell_ref = f'{status_column}{row.get("r")}'
        cell = next((item for item in row.findall('m:c', NS) if item.get('r') == cell_ref), None)
        if cell is None:
            cell = ET.Element(f'{{{MAIN}}}c', {'r': cell_ref})
            inserted = False
            target_column = column_number(cell_ref)
            for position, current in enumerate(row.findall('m:c', NS)):
                if column_number(current.get('r')) > target_column:
                    row.insert(list(row).index(current), cell)
                    inserted = True
                    break
            if not inserted:
                row.append(cell)
        else:
            for child in list(cell):
                cell.remove(child)
        cell.attrib.pop('t', None)
        ET.SubElement(cell, f'{{{MAIN}}}v').text = str(status)

        fd, temp_name = tempfile.mkstemp(prefix='invitation-rsvp-', suffix='.xlsx', dir=str(path.parent))
        os.close(fd)
        try:
            with zipfile.ZipFile(temp_name, 'w', zipfile.ZIP_DEFLATED) as output:
                for info in archive.infolist():
                    content = ET.tostring(root, encoding='utf-8', xml_declaration=True) if info.filename == sheet_name else archive.read(info.filename)
                    output.writestr(info, content)
            archive.close()
            os.replace(temp_name, path)
        finally:
            if os.path.exists(temp_name):
                os.unlink(temp_name)
        return {'ok': True, 'name': requested_name, 'status': status}
    finally:
        archive.close()


def main():
    action = sys.argv[1] if len(sys.argv) > 1 else ''
    try:
        path = workbook_path()
        if action == 'list':
            result = {'guests': list_guests(path)}
        elif action == 'update' and len(sys.argv) == 4 and sys.argv[3] in ('0', '1'):
            result = write_status(path, sys.argv[2], int(sys.argv[3]))
        else:
            raise ValueError('Lệnh Excel không hợp lệ.')
        print(json.dumps(result, ensure_ascii=True))
    except Exception as error:
        print(json.dumps({'error': str(error)}, ensure_ascii=True))
        sys.exit(1)


if __name__ == '__main__':
    main()

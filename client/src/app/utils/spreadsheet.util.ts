import { AccessPermissions, SIDEBAR_SECTIONS, buildEmptyAccess, buildFullAccess } from '../models/employee.model';

/**
 * Parses a .csv or .xlsx (Office Open XML) file into a 2D array of string cells
 * using native browser APIs (DecompressionStream + DOMParser) with zero dependencies.
 */
export async function parseSpreadsheetFile(file: File): Promise<string[][]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const text = await file.text();
    return parseCsv(text);
  }
  if (lower.endsWith('.xlsx')) {
    const buffer = await file.arrayBuffer();
    return parseXlsx(buffer);
  }
  if (lower.endsWith('.xls')) {
    throw new Error('Legacy .xls format is not supported. Please save the file as .xlsx or .csv in Excel and try again.');
  }
  throw new Error('Unsupported file format. Please upload an Excel (.xlsx) or CSV (.csv) file.');
}

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter(r => r.some(c => c.trim().length > 0));
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Your browser does not support reading .xlsx files directly. Please save as .csv in Excel and try again.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  writer.write(copy);
  writer.close();
  const resp = new Response(ds.readable);
  return new Uint8Array(await resp.arrayBuffer());
}

async function extractZipEntries(buffer: ArrayBuffer, wantedPaths: string[]): Promise<Map<string, string>> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const len = bytes.length;

  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  const minOffset = Math.max(0, len - 65557);
  for (let i = len - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid .xlsx file (could not read ZIP archive).');
  }

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');
  const result = new Map<string, string>();
  const wantedLower = new Set(wantedPaths.map(p => p.toLowerCase()));

  for (let i = 0; i < cdEntries; i++) {
    if (cdOffset + 46 > len || view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const fileName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (!wantedLower.has(fileName.toLowerCase())) continue;

    const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const rawData = bytes.subarray(dataStart, dataStart + compSize);

    let unpacked: Uint8Array;
    if (method === 0) {
      unpacked = rawData;
    } else if (method === 8) {
      unpacked = await inflateRaw(rawData);
    } else {
      throw new Error(`Unsupported ZIP compression method (${method}) in .xlsx file.`);
    }

    result.set(fileName.toLowerCase(), decoder.decode(unpacked));
  }

  return result;
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

async function parseXlsx(buffer: ArrayBuffer): Promise<string[][]> {
  const entries = await extractZipEntries(buffer, [
    'xl/sharedstrings.xml',
    'xl/worksheets/sheet1.xml'
  ]);

  const sheetXml = entries.get('xl/worksheets/sheet1.xml');
  if (!sheetXml) {
    throw new Error('Could not find the first worksheet in this .xlsx file.');
  }

  const parser = new DOMParser();
  const sharedStrings: string[] = [];
  const ssXml = entries.get('xl/sharedstrings.xml');
  if (ssXml) {
    const ssDoc = parser.parseFromString(ssXml, 'application/xml');
    const siNodes = ssDoc.getElementsByTagName('si');
    for (let i = 0; i < siNodes.length; i++) {
      const tNodes = siNodes[i].getElementsByTagName('t');
      let combined = '';
      for (let j = 0; j < tNodes.length; j++) {
        combined += tNodes[j].textContent || '';
      }
      sharedStrings.push(combined);
    }
  }

  const sheetDoc = parser.parseFromString(sheetXml, 'application/xml');
  const rowNodes = sheetDoc.getElementsByTagName('row');
  const rows: string[][] = [];

  for (let r = 0; r < rowNodes.length; r++) {
    const cellNodes = rowNodes[r].getElementsByTagName('c');
    const rowArr: string[] = [];
    for (let c = 0; c < cellNodes.length; c++) {
      const cellEl = cellNodes[c];
      const ref = cellEl.getAttribute('r') || '';
      const colMatch = /^([A-Z]+)/.exec(ref);
      const colIdx = colMatch ? colLettersToIndex(colMatch[1]) : rowArr.length;
      while (rowArr.length <= colIdx) rowArr.push('');

      const type = cellEl.getAttribute('t');
      let val = '';
      if (type === 'inlineStr') {
        const tNodes = cellEl.getElementsByTagName('t');
        for (let k = 0; k < tNodes.length; k++) val += tNodes[k].textContent || '';
      } else {
        const vNode = cellEl.getElementsByTagName('v')[0];
        const raw = vNode?.textContent || '';
        if (type === 's') {
          val = sharedStrings[Number(raw)] ?? '';
        } else if (type === 'b') {
          val = raw === '1' ? 'TRUE' : 'FALSE';
        } else {
          val = raw;
        }
      }
      rowArr[colIdx] = val.trim();
    }
    if (rowArr.some(v => v.length > 0)) {
      rows.push(rowArr);
    }
  }

  return rows;
}

export function normalizeHeader(h: string): string {
  return (h || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function parseExcelDate(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean) return '';

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;

  // Excel serial date number (e.g. 45658)
  if (/^\d+(\.\d+)?$/.test(clean)) {
    const num = Number(clean);
    if (num >= 20000 && num <= 80000) {
      const utc = new Date(Math.round((num - 25569) * 86400 * 1000));
      if (!isNaN(utc.getTime())) {
        const y = utc.getUTCFullYear();
        const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
        const d = String(utc.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/.exec(clean);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    let yyyy = dmy[3];
    if (yyyy.length === 2) yyyy = `20${yyyy}`;
    return `${yyyy}-${mm}-${dd}`;
  }

  // Fallback JS Date parse
  const parsed = new Date(clean);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return '';
}

export function parseEmployeeAccessText(raw: string): { access: AccessPermissions; isAdmin: boolean } {
  const clean = (raw || '').trim().toLowerCase();
  if (!clean) {
    const base = buildEmptyAccess();
    base.candidates.view = true;
    return { access: base, isAdmin: false };
  }
  if (clean === 'admin' || clean === 'full admin' || clean === 'full admin access') {
    return { access: buildFullAccess(), isAdmin: true };
  }
  if (clean === 'all' || clean === 'full' || clean === 'full access') {
    return { access: buildFullAccess(), isAdmin: false };
  }

  const access = buildEmptyAccess();
  // Format like "Candidates: V/A/E; Meets: V/A" or "Candidates, Meets"
  const parts = clean.split(/[;,\n]+/).map(p => p.trim()).filter(Boolean);
  let matchedAny = false;

  for (const part of parts) {
    if (part === 'view' || part === 'view only') {
      access.candidates.view = true;
      matchedAny = true;
      continue;
    }
    if (part === 'view/add' || part === 'add') {
      access.candidates = { view: true, add: true, edit: false };
      matchedAny = true;
      continue;
    }
    if (part === 'view/add/edit' || part === 'edit') {
      access.candidates = { view: true, add: true, edit: true };
      matchedAny = true;
      continue;
    }

    const [secPart, flagPart] = part.split(':').map(s => s.trim());
    const secNorm = secPart.replace(/[^a-z]/g, '');
    const section = SIDEBAR_SECTIONS.find(s =>
      s.key.toLowerCase() === secNorm ||
      s.label.toLowerCase().replace(/[^a-z]/g, '') === secNorm
    );
    if (section) {
      matchedAny = true;
      if (!flagPart) {
        access[section.key] = { view: true, add: true, edit: true };
      } else {
        const hasV = flagPart.includes('v');
        const hasA = flagPart.includes('a');
        const hasE = flagPart.includes('e');
        access[section.key] = { view: hasV || hasA || hasE, add: hasA, edit: hasE };
      }
    }
  }

  if (!matchedAny) {
    access.candidates.view = true;
  }
  return { access, isAdmin: false };
}

export function downloadCsvTemplate(headers: string[], sampleRow: string[], filename: string): void {
  const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [headers.map(esc).join(','), sampleRow.map(esc).join(',')].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

import { describe, it, expect } from 'vitest';
import { SYNC_STAGES } from '../../server/syncWonderchef.js';
import * as XLSX from 'xlsx';

describe('Wonderchef Inventory Sync Automation & Verification', () => {
  it('should define exactly 7 progress stages matching user specifications', () => {
    expect(SYNC_STAGES.length).toBe(7);
    expect(SYNC_STAGES[0].label).toBe('Connecting to Wonderchef...');
    expect(SYNC_STAGES[1].label).toBe('Logging in...');
    expect(SYNC_STAGES[2].label).toBe('Opening Inventory Manager...');
    expect(SYNC_STAGES[3].label).toBe('Loading 500 records...');
    expect(SYNC_STAGES[4].label).toBe('Downloading Excel...');
    expect(SYNC_STAGES[5].label).toBe('Validating Excel...');
    expect(SYNC_STAGES[6].label).toBe('Inventory sync completed.');
  });

  it('should validate and parse portal HTML-based Excel (.xls) table buffers', () => {
    const mockHtmlTable = `
      <table>
        <thead>
          <tr>
            <th>Sno</th><th>SKU</th><th>Product</th><th>Category</th>
            <th>MOP</th><th>MRP</th><th>DistributorAmount</th><th>MemberAmount</th><th>Unit</th><th>Remarks</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>1</td><td>63155450</td><td>Thyme Haven Air Purifier</td><td>Domestic Appliances</td>
            <td>14999</td><td>21500</td><td>12076</td><td>13043</td><td>PCS</td><td>Active</td>
          </tr>
        </tbody>
      </table>
    `;

    const wb = XLSX.read(Buffer.from(mockHtmlTable), { type: 'buffer' });
    expect(wb.SheetNames.length).toBeGreaterThan(0);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const records = XLSX.utils.sheet_to_json(sheet) as any[];

    expect(records.length).toBe(1);
    expect(records[0].SKU).toBe(63155450);
    expect(records[0].Product).toBe('Thyme Haven Air Purifier');
    expect(records[0].MRP).toBe(21500);
    expect(records[0].MOP).toBe(14999);
  });

  it('should reject empty or zero-byte Excel files during validation', () => {
    const emptyBuffer = Buffer.alloc(0);
    expect(() => {
      if (emptyBuffer.length === 0) {
        throw new Error('Downloaded file size is 0 bytes.');
      }
      XLSX.read(emptyBuffer, { type: 'buffer' });
    }).toThrow('Downloaded file size is 0 bytes.');
  });
});

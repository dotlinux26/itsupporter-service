import assert from 'node:assert/strict';
import { after, mock, test } from 'node:test';
import * as XLSX from 'xlsx';
import { createMemoryDatabase } from './helpers/sqlite.js';

// Read back only files generated in this test, never an external uploaded workbook.
const memory = createMemoryDatabase();
const { db } = memory;
after(() => memory.close());
mock.module(new URL('../src/config/database.ts', import.meta.url).href, { namedExports: { getDb: () => db } });
const { generateExportData } = await import('../src/services/exportService.js');
const customerId = Number(db.prepare("INSERT INTO users (email, name, password_hash, role) VALUES ('export@example.test', '=1+1', 'test-hash', 'GUEST')").run().lastInsertRowid);
const packageId = Number(db.prepare("INSERT INTO service_packages (name, price, features) VALUES ('Bảo dưỡng máy tính', 100000, '[]')").run().lastInsertRowid);
const orderId = Number(db.prepare(`INSERT INTO orders (code, customer_id, package_id, scheduled_date, scheduled_start, scheduled_end,
  location, price, final_amount) VALUES ('EXPORT-TEST', ?, ?, '2026-12-07', '10:00', '11:00', 'Phòng 1603', 100000, 100000)`)
  .run(customerId, packageId).lastInsertRowid);
db.prepare(`INSERT INTO financial_transactions (transaction_code, order_id, type, amount, direction) VALUES ('EXPORT-FINANCE', ?, 'ORDER_REVENUE', 100000, 'IN')`).run(orderId);

test('updated SheetJS preserves Excel output, Vietnamese text, numeric amounts and formula-injection protection', () => {
  const output = generateExportData({ type: 'orders', format: 'xlsx' });
  assert.ok(output.filename.endsWith('.xlsx'));
  assert.equal(output.mimeType, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  assert.equal(output.buffer.subarray(0, 2).toString(), 'PK');
  const workbook = XLSX.read(output.buffer, { type: 'buffer' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  assert.equal(rows[0]['Khách hàng'], "'=1+1");
  assert.equal(rows[0]['Gói dịch vụ'], 'Bảo dưỡng máy tính');
  assert.equal(rows[0]['Tổng thanh toán (VNĐ)'], 100000);
  assert.equal(Object.values(sheet).some((cell) => typeof cell === 'object' && cell && 'f' in cell), false);
});

test('CSV output retains BOM, Vietnamese headings and escaped user content', () => {
  const output = generateExportData({ type: 'orders', format: 'csv' });
  assert.equal(output.buffer.subarray(0, 3).toString('hex'), 'efbbbf');
  assert.match(output.buffer.toString('utf8'), /Mã đơn/);
  assert.match(output.buffer.toString('utf8'), /'=1\+1/);
  assert.match(output.buffer.toString('utf8'), /Bảo dưỡng máy tính/);
});

test('financial and empty settlement exports remain valid workbooks and CSV files', () => {
  for (const type of ['financial', 'settlements'] as const) {
    for (const format of ['xlsx', 'csv'] as const) {
      const output = generateExportData({ type, format });
      assert.ok(output.buffer.length > 0);
      if (format === 'xlsx') assert.equal(XLSX.read(output.buffer, { type: 'buffer' }).SheetNames.length, 1);
      else assert.equal(output.buffer.subarray(0, 3).toString('hex'), 'efbbbf');
    }
  }
});

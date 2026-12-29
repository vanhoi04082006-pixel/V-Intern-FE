import type { LearningPackage } from "@/lib/api/template-materials";

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

export function taskTeamStarter(brief: string): LearningPackage {
  return {
    schemaVersion: 1,
    prerequisites: ["Node.js 22 trở lên", "Git và tài khoản GitHub đã liên kết", "SQL Server dùng cho phần lưu công việc"],
    setup: "Giải nén vào thư mục gốc của kho phiên. Chạy npm install. Commit cả package-lock.json sau lần cài đầu, rồi dùng npm ci ở những lần sau.",
    run: "Mở hai cửa sổ lệnh tại gốc kho. Chạy npm run dev:api và npm run dev:web. Mở http://localhost:5173 rồi chạy npm run test:smoke ở cửa sổ thứ ba.",
    starterFiles: [
      { path: ".gitignore", content: 'node_modules/\ndist/\n.env\n.env.*\n!.env.example\n' },
      { path: "README.md", content: `# Quản lý công việc nhóm nhỏ

## Bắt đầu

1. Dùng Node.js 22 trở lên. Chạy \`npm install\` và commit package-lock.json. Từ lần cài sau dùng \`npm ci\`.
2. Chạy \`npm run dev:api\` và \`npm run dev:web\` trong hai cửa sổ. Mở http://localhost:5173.
3. Chạy \`npm run test:smoke\` để xác nhận giao diện gọi được máy chủ qua /api/health. Đây là bước kiểm tra bộ khởi tạo.
4. Người làm máy chủ thêm kết nối SQL Server, migration và lệnh tạo dữ liệu thử. Người làm giao diện nối các luồng thật theo docs/API.md.

## Chia việc

- Giao diện làm trong apps/web. Máy chủ và migration nằm trong apps/api.
- Ghi thay đổi hợp đồng trong docs/API.md. Nhóm thống nhất một người cập nhật file cấu hình chung và khóa phụ thuộc.
- Tạo một nhánh task/<mã-nhiệm-vụ> và một PR cho mỗi việc. Nộp PR đang mở từ tài khoản GitHub đã liên kết. Khi xung đột, cập nhật từ nhánh đích và nộp lại commit đã sửa để kiểm tra.

## Bàn giao

Chạy bản đã ghép trên nhánh chính theo integration/ACCEPTANCE.md. Ghi cách thiết lập SQL Server, chạy migration, nạp dữ liệu thử và mã commit bàn giao.
` },
      { path: "docs/BRIEF.md", content: brief },
      { path: "docs/API.md", content: `# Hợp đồng quản lý công việc

Gọi API qua /api. Kiểm tra kết nối với GET /api/health. Nhóm chốt các ví dụ dưới đây trước khi hai vai trò làm song song.

| Thao tác | Gửi | Nhận |
| --- | --- | --- |
| GET /api/tasks | ?page=1&pageSize=10&status=todo&priority=high | 200 và {"items":[],"total":0,"page":1,"pageSize":10} |
| POST /api/tasks | {"title":"Rà tài liệu","description":"","priority":"high","dueDate":"2027-01-15"} | 201 và bản ghi có id, status todo, version 1 |
| PATCH /api/tasks/{id} | {"status":"done","version":1} | 200 và bản ghi có version 2 |

Ngày theo YYYY-MM-DD. Trạng thái gồm todo, doing, done. Mức ưu tiên gồm low, medium, high. Lọc trước khi phân trang. Tiêu đề từ 1 đến 200 ký tự sau khi bỏ khoảng trắng hai đầu.

Dữ liệu không hợp lệ trả 400, ví dụ {"code":"VALIDATION_ERROR","field":"title","message":"Nhập tiêu đề công việc."}. ID không tồn tại trả 404. Version cũ trả 409 để giao diện tải lại. Đổi trạng thái và ghi lịch sử trong cùng một giao dịch SQL.
` },
      { path: "package.json", content: json({ private: true, workspaces: ["apps/*"], scripts: {
        "dev:api": "npm run dev --workspace apps/api", "dev:web": "npm run dev --workspace apps/web",
        "test:smoke": "node --test integration/smoke.mjs",
      } }) },
      { path: "apps/api/package.json", content: json({ name: "task-team-api", private: true, scripts: { dev: "ts-node src/main.ts" },
        dependencies: { "@nestjs/common": "^11.0.0", "@nestjs/core": "^11.0.0", "@nestjs/platform-express": "^11.0.0", "reflect-metadata": "^0.2.2", rxjs: "^7.8.1" },
        devDependencies: { "@types/node": "^22.0.0", typescript: "~5.9.3", "ts-node": "^10.9.2" } }) },
      { path: "apps/api/tsconfig.json", content: json({ compilerOptions: { module: "commonjs", target: "es2022", strict: true, experimentalDecorators: true, emitDecoratorMetadata: true, skipLibCheck: true } }) },
      { path: "apps/api/src/main.ts", content: `import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

@Controller('health')
class HealthController {
  @Get()
  status() {
    return { status: 'ok' };
  }
}

@Module({ controllers: [HealthController] })
class AppModule {}

async function main() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  await app.listen(3000, '127.0.0.1');
}

void main();
` },
      { path: "apps/web/package.json", content: json({ name: "task-team-web", private: true, type: "module", scripts: { dev: "vite", build: "vite build" },
        dependencies: { react: "^19.0.0", "react-dom": "^19.0.0" }, devDependencies: { vite: "^7.0.0", typescript: "~5.9.3" } }) },
      { path: "apps/web/index.html", content: '<!doctype html>\n<html lang="vi">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Quản lý công việc nhóm nhỏ</title>\n<div id="root"></div>\n<script type="module" src="/src/main.tsx"></script>\n</html>\n' },
      { path: "apps/web/vite.config.mjs", content: `import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: 'localhost', port: 5173, strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
});
` },
      { path: "apps/web/src/main.tsx", content: `import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  const [status, setStatus] = useState('Đang kết nối máy chủ…');
  useEffect(() => {
    const request = new AbortController();
    fetch('/api/health', { signal: request.signal }).then(response => {
      if (!response.ok) throw Error('Service unavailable');
      return response.json();
    }).then(body => {
      if (body.status !== 'ok') throw Error('Service unavailable');
      setStatus('Đã kết nối máy chủ.');
    }).catch(() => {
      if (!request.signal.aborted) setStatus('Chưa kết nối được máy chủ.');
    });
    return () => request.abort();
  }, []);
  return <main><h1>Quản lý công việc nhóm nhỏ</h1><p role="status">{status}</p></main>;
}

createRoot(document.getElementById('root')!).render(<App />);
` },
      { path: "integration/smoke.mjs", content: `import assert from 'node:assert/strict';
import { test } from 'node:test';

test('web and API are connected', async () => {
  const origin = 'http://localhost:5173';
  const page = await fetch(origin, { signal: AbortSignal.timeout(3000) });
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Quản lý công việc nhóm nhỏ/);
  const health = await fetch(origin + '/api/health', { signal: AbortSignal.timeout(3000) });
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });
});
` },
      { path: "integration/ACCEPTANCE.md", content: `# Chạy thử bản đã ghép

1. Tải đúng commit trên nhánh chính vào thư mục mới. Làm theo README để cài và tạo cơ sở dữ liệu thử.
2. Mở giao diện, tạo công việc hợp lệ. Tải lại, rồi khởi động lại máy chủ và xác nhận công việc vẫn còn trong danh sách.
3. Tạo việc có tiêu đề trống hoặc ngày sai. Giao diện phải báo rõ lỗi và danh sách không tăng.
4. Lọc theo mức ưu tiên, mở chi tiết và chuyển một việc thành hoàn thành. Tải lại và kiểm tra lịch sử.
5. Dừng máy chủ giữa một lần tải và kiểm tra giao diện báo lỗi, cho thử lại sau khi máy chủ chạy.
6. Ghi lệnh, kết quả và bằng chứng của từng bước. Ghi cùng mã commit bàn giao trên V-INTERN.
` },
    ],
    sampleData: [{ path: "data/tasks.json", content: json([
      { title: "Chuẩn bị bản trình diễn", description: "Kiểm tra luồng nhập dữ liệu", status: "todo", priority: "high", dueDate: "2027-01-15" },
      { title: "Ghi lại cách cài đặt", description: "Soát lại README", status: "done", priority: "medium", dueDate: "2027-01-14" },
    ]) }],
  };
}

# IT Supporter Service

Hệ thống web cung cấp dịch vụ hỗ trợ, vệ sinh và bảo trì máy tính: đặt lịch kỹ thuật viên,
quản lý đơn hàng, trao đổi khách hàng – kỹ thuật viên, thanh toán, tài chính và vận hành nội bộ.

## Kiến trúc

```
itsupporter-service/
├── frontend/   # Vite + React + TypeScript (SPA, responsive)
├── backend/    # Node.js + Express + TypeScript + SQLite (layered)
├── database/   # migrations, seeds, backups
├── scripts/    # create-admin, backup, ...
├── nginx/      # reverse proxy config mẫu
└── uploads/    # avatar, QR, package images
```

## Công nghệ

- **Backend**: Node.js, TypeScript, Express, better-sqlite3, JWT, Argon2id, PM2
- **Frontend**: Vite, React 18, TypeScript, React Router, Zustand
- **Database**: SQLite (transaction, ledger-first cho tài chính)

## Roles

- `GUEST` – khách hàng (mặc định khi register, do admin nâng cấp role)
- `TECHNICIAN` – kỹ thuật viên
- `MANAGER` – quản lý vận hành/tài chính
- `ADMIN` – quản trị hệ thống (chỉ tạo bằng script, không register)

## Bắt đầu (dev)

```bash
npm install
cp .env.example backend/.env
npm run db:init
npm run create-admin
npm run dev
```

- Frontend: http://localhost:5172
- Backend API: http://localhost:4000

## Deployment

### 🚀 CÁC BƯỚC DEPLOY LÊN VPS / SERVER THỰC TẾ:

#### 1. Kéo code về Server:

```bash
git clone https://github.com/dotlinux26/itsupporter-service.git
cd itsupporter-service
npm install
```

#### 2. Cấu hình biến môi trường (`backend/.env`):

Tạo file `backend/.env` từ `.env.example`:

- `PUBLIC_BASE_URL=https://your-domain.com` *(**Rất quan trọng:** Thay localhost bằng domain thật để hyperlink trong tin nhắn Telegram bấm vào mở đúng đơn trên web)*
- `PORT=4000`
- `NODE_ENV=production`
- `JWT_SECRET=chuoi_bi_mat_rat_dai_ngau_nhien`
- `TELEGRAM_BOT_TOKEN=your_telegram_bot_token`
- `TELEGRAM_CHAT_ID=your_telegram_chat_id`
- `TURNSTILE_SITE_KEY=your_cloudflare_turnstile_site_key`
- `TURNSTILE_SECRET_KEY=your_cloudflare_turnstile_secret_key`

#### 3. Chạy Migration Database:

```bash
cd backend
npm run migrate
cd ..
```
*(Nếu là server mới tinh cần khởi tạo dữ liệu mẫu, có thể chạy `npm run db:init` và `npm run create-admin`)*

#### 4. Build Production (cả Backend và Frontend):

```bash
# Build Backend ra backend/dist/
cd backend && npm run build && cd ..

# Build Frontend ra frontend/dist/
cd frontend && npm run build && cd ..
```

#### 5. Khởi chạy tiến trình Backend qua PM2:

```bash
# Chạy background tự khởi động lại khi crash hoặc reboot server
pm2 start ecosystem.config.cjs --env production
pm2 save
pm2 startup
```

#### 6. Cấu hình Nginx & Cấp SSL (Let's Encrypt):

- Copy file mẫu `nginx/itsupporter.conf` vào `/etc/nginx/sites-available/itsupporter.conf` (hoặc tạo symlink sang `/etc/nginx/sites-enabled/`)
- Cập nhật `server_name` thành domain thật của bạn (`your-domain.com`).
- Trỏ thư mục `root` tới thư mục `frontend/dist` đã build (ví dụ `/var/www/itsupporter/frontend/dist` hoặc đường dẫn thư mục dự án).
- Kiểm tra cú pháp và reload Nginx:
  ```bash
  sudo nginx -t
  sudo systemctl reload nginx
  ```
- Cấp chứng chỉ HTTPS miễn phí bằng Certbot:
  ```bash
  sudo certbot --nginx -d your-domain.com -d www.your-domain.com
  sudo systemctl reload nginx
  ```

### Đổi lịch, hủy đơn và QR thanh toán của khách

Khách gửi yêu cầu trong chi tiết đơn; lịch cũ vẫn giữ nguyên đến khi KTV đang phụ trách hoặc quản lý chấp thuận. Đơn chưa phân công do quản lý duyệt. Mỗi đơn có tối đa một yêu cầu đang chờ.

- Đổi lịch: gửi trước giờ hẹn cũ ít nhất 2 giờ; lịch mới cách thời điểm duyệt ít nhất 2 giờ và trong 30 ngày tới. Hệ thống kiểm tra lại toàn bộ thời lượng, lịch trực, nghỉ và đơn trùng khi duyệt.
- Hủy đơn: phí **0%**, kể cả khi còn dưới 2 giờ. Khi được duyệt, đơn chuyển sang `CANCELLED`, số tiền cần thu về 0; không tự đánh dấu `PAID` hoặc ghi doanh thu.
- Chỉ áp dụng cho đơn `PENDING`/`CONFIRMED` chưa bắt đầu, chưa thanh toán và chưa có ghi nhận tài chính. Các trường hợp còn lại cần liên hệ quản lý.
- Yêu cầu vẫn theo đơn khi đổi người phụ trách; chỉ KTV hiện tại hoặc quản lý có quyền duyệt. Bắt đầu dịch vụ hoặc chuyển trạng thái kết thúc theo luồng cũ sẽ đóng yêu cầu chờ trong cùng transaction.
- Khách chỉ nhận QR động và QR dự phòng qua API chi tiết đơn khi dịch vụ đã xong, còn tiền cần thu và chưa thanh toán. Cần xác nhận nghiệm thu trước khi mở QR; dữ liệu thanh toán được tải lại ở bước này. QR chỉ là hướng dẫn chuyển khoản; nhân viên vẫn xác nhận đã thu tiền theo luồng hiện có.

Sau khi pull: chạy `npm ci --include=dev` tại thư mục gốc dự án để cài đúng các thư viện đã vá trong lockfile workspace và công cụ build. Chạy migration với cùng môi trường/database của backend đang chạy (ví dụ `NODE_ENV=production npm run migrate` trên server Linux) để thêm bảng/index của `025_order_change_requests.sql`, rồi `npm run build` và restart backend. Migration không sửa đơn hàng hoặc nội dung điều khoản đã lưu. Nội dung điều khoản trong admin cần thay bằng bản VI/EN trong `docs/legal/` để hiển thị đúng chính sách hủy 0%.

Chỉ duy trì `package-lock.json` ở thư mục gốc cho cả workspace, không dùng lockfile con riêng. SheetJS được khóa theo bản `0.20.3` từ CDN chính thức của nhà cung cấp thay cho bản npm cũ; cần truy cập được `cdn.sheetjs.com` khi cài dependency. Các định dạng xuất Excel/CSV và việc chống chèn công thức trong dữ liệu xuất đã được kiểm thử lại.

Rà soát thư viện ngày 07/12/2026: `npm audit --omit=dev` ghi nhận 0 cảnh báo; audit đầy đủ còn 11 cảnh báo mức Moderate trong chuỗi công cụ ESLint/dev, không có High hoặc Critical. Đây là kết quả theo dữ liệu advisory tại thời điểm kiểm tra.

Kiểm thử nghiệp vụ, bảo mật và hồi quy trên SQLite bộ nhớ (đã chạy với Node.js 24.22.1; không mở server hoặc dùng database vận hành):

```bash
node --experimental-test-module-mocks --import=tsx --test backend/tests/orderChangeService.test.ts backend/tests/orderChangePostGuard.test.ts backend/tests/orderChangeIntegration.test.ts backend/tests/customerPayment.test.ts
```

### Cập nhật SEO trên server đang chạy

Riêng thay đổi SEO không cần migration. Sau khi pull, chạy `npm run build` ở thư mục gốc và restart tiến trình backend hiện có. Backend đọc `frontend/dist/index.html`, nên cần build cả frontend trước khi restart.

Ghép các khối `location = /`, `location = /index.html`, `location /`, `location @seo`, `location = /sitemap.xml` và `location = /sitemap_index.xml` từ `nginx/itsupporter.conf` vào cấu hình đang dùng. Giữ nguyên domain, chứng chỉ SSL, đường dẫn thư mục và cổng backend thực tế. Chạy `sudo nginx -t` thành công rồi mới reload Nginx. Các trang ứng dụng sẽ nhận HTML có metadata từ backend; ảnh, CSS và JavaScript vẫn được Nginx phục vụ trực tiếp.

- Sitemap chính: `https://itsupporter.io.vn/sitemap.xml`. Sitemap động gồm trang công khai, các gói dịch vụ đang mở và hồ sơ kỹ thuật viên đang hoạt động.
- `frontend/public/sitemap.xml` chỉ là bản dự phòng gồm 6 trang cố định. Nếu chưa cập nhật Nginx, `https://itsupporter.io.vn/api/sitemap.xml` vẫn cung cấp sitemap động qua proxy API hiện có.
- URL canonical dùng domain chính thức `https://itsupporter.io.vn`; chuyển ngôn ngữ VI/EN trên cùng URL không tạo URL ngôn ngữ riêng.
- Trang tài khoản, đơn hàng và quản trị có `noindex`. `robots.txt` cho phép tải dữ liệu công khai và đọc chỉ dẫn này.

Sau triển khai, kiểm tra `/` và một link dịch vụ/hồ sơ kỹ thuật viên trả HTTP 200 cùng canonical tương ứng; link không tồn tại trả 404; `/login` có `X-Robots-Tag: noindex, follow`; `/sitemap.xml` có cả link dịch vụ và kỹ thuật viên đang hoạt động trong database. Nếu dùng cache CDN, làm mới cache HTML, robots và sitemap. Sau đó nạp lại URL sitemap trong Google Search Console.

Kiểm thử SEO không khởi chạy ứng dụng hoặc truy cập database vận hành:

```bash
# Node.js 22.13+ để chạy kiểm thử SQLite trong bộ nhớ bằng node:sqlite.
node --import=tsx --test backend/tests/seoHtml.test.ts backend/tests/seoController.test.ts backend/tests/sitemap.test.ts frontend/tests/seo.test.ts
```

---

## Chính sách quan trọng

- **Ledger là nguồn sự thật** (`BALANCE IS A RESULT, LEDGER IS THE SOURCE OF TRUTH`).
- Frontend không quyết định role/price/status/balance – backend xác thực mọi thứ.
- Tuyệt đối không `SELECT *` toàn bộ collection để render; dùng pagination (mặc định 10).

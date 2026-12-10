# WIP Stock Analysis — chạy local với React + Express + SQL Server

Bản source độc lập (không phụ thuộc nền tảng nào) của màn hình **WIP Stock Analysis**:

- `client/` — React 18 + Vite + React Router + React Query (giao diện giống bản đang chạy)
- `server/` — Node.js + Express + `mssql`, đọc/ghi trực tiếp trên **SQL Server**
- `db/` — script SQL Server: tạo bảng, seed dữ liệu mẫu, bộ query tham khảo

```
localhost-stack/
├─ db/01_schema.sql      # dim / wip / mat — SQL Server 2019+
├─ db/02_seed.sql        # 8 công đoạn, 27 style đang chạy, swipe, block log, BOM
├─ db/03_queries.sql     # query tham khảo cho từng màn hình
├─ server/               # Express API (port 4000)
│  ├─ src/index.js       # routes
│  ├─ src/wip.service.js # toàn bộ T-SQL + build response
│  └─ .env.example
└─ client/               # Vite dev server (port 5173, proxy /api -> 4000)
```

## 1. Yêu cầu

- Node.js **18+** (khuyến nghị 20/22)
- SQL Server **2019+** (Express / Developer / Docker đều được), bật **SQL authentication** và **TCP/IP**

## 2. Tạo database trên SQL Server

```bash
# 1) tạo database
sqlcmd -S localhost -U sa -P "YourStrong!Passw0rd" -Q "CREATE DATABASE WIPStock"

# 2) tạo bảng
sqlcmd -S localhost -U sa -P "YourStrong!Passw0rd" -d WIPStock -i db/01_schema.sql

# 3) nạp dữ liệu mẫu
sqlcmd -S localhost -U sa -P "YourStrong!Passw0rd" -d WIPStock -i db/02_seed.sql
```

Không có `sqlcmd` thì mở 3 file trong Azure Data Studio / SSMS và chạy lần lượt
`01_schema.sql` → `02_seed.sql` trên database `WIPStock`.

Kiểm tra nhanh sau khi seed:

```sql
SELECT COUNT(*) FROM wip.bi_stock WHERE ClosedAt IS NULL;   -- số style đang trong WIP
SELECT AsOfDate FROM wip.setting WHERE SettingKey = 'asOf'; -- 2026-11-26
```

## 3. Cấu hình kết nối

```bash
cd server
cp .env.example .env
# sửa SQLSERVER_PASSWORD (và HOST/PORT/DATABASE nếu khác)
```

```ini
SQLSERVER_HOST=localhost
SQLSERVER_PORT=1433
SQLSERVER_DATABASE=WIPStock
SQLSERVER_USER=sa
SQLSERVER_PASSWORD=YourStrong!Passw0rd
SQLSERVER_ENCRYPT=false
SQLSERVER_TRUST_SERVER_CERTIFICATE=true
PORT=4000
```

- Instance có tên (SQL Express): `SQLSERVER_HOST=localhost\SQLEXPRESS` (mặc định cổng 1433 không dùng, để trống `SQLSERVER_PORT` nếu dùng named pipe/TCP động).
- SQL Server chạy Docker: `SQLSERVER_HOST=localhost`, `SQLSERVER_PORT=1433`, `SQLSERVER_PASSWORD` là mật khẩu `sa` bạn đặt khi `docker run`.

## 4. Chạy

```bash
cd localhost-stack
npm install            # cài concurrently cho script dev
npm run install:all    # cài dependency cho server + client
npm run dev            # chạy song song API (4000) và web (5173)
```

Mở:

- Web: <http://localhost:5173>
- API: <http://localhost:4000/api/health>
- Kiểm tra kết nối DB: <http://localhost:4000/api/health/db> (trả về `asOf` của snapshot; lỗi 500 nghĩa là chưa nối được SQL Server — xem mục 6)

Chạy riêng từng bên khi cần: `npm run dev:server` / `npm run dev:client`.
Client gọi API qua proxy `/api` của Vite, nên không cần cấu hình CORS hay base URL.

## 5. API

| Method | Path | Việc |
|---|---|---|
| GET | `/api/health` | kiểm tra API sống |
| GET | `/api/health/db` | kiểm tra kết nối SQL Server, trả `asOf` |
| GET | `/api/wip/summary?audit=` | 4 thẻ tuổi tồn + tổng theo 8 công đoạn + số dòng trùng |
| GET | `/api/wip/lots?level=&q=&audit=` | danh sách style đang trong WIP (lọc theo nhóm tuổi, từ khoá style/WO/PO) |
| GET | `/api/wip/styles/:style` | header style + thanh công đoạn + bảng NPL |
| PATCH | `/api/wip/stocks/:stockId/remark` | ghi chú nghẽn (tối đa 120 ký tự) — đường ghi duy nhất |

Quy ước nghiệp vụ (giống bản chính):

- `AsOfDate` trong `wip.setting` là "hôm nay": `age = AsOf - IssueDate`, `idle = AsOf - LastSwipeDate`, `late = AsOf - LastestDate`.
- Nhóm tuổi: ≤14 xanh, 15–21 vàng, 22–28 cam, ≥29 đỏ.
- Style còn trong WIP khi `ClosedAt IS NULL`; dòng `IsDuplicate = 1` (đã nhập kho bán thành phẩm) bị ẩn, chỉ hiện khi `audit=1`.
- Công đoạn bị nghẽn khi khoảng lặng lớn nhất giữa 2 lần swipe ≥ 2 ngày; lý do lấy từ `Remark` hiện tại, công đoạn đã qua lấy từ `wip.block_log`.
- NPL = `mat.bom_recipe` (định mức/pcs × đơn giá) × số lượng đơn của style.

## 6. Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `Login failed for user 'sa'` | Bật **SQL Server and Windows Authentication mode**, restart service |
| `Failed to connect ... ECONNREFUSED` | Bật **TCP/IP** trong SQL Server Configuration Manager, kiểm tra cổng 1433 |
| `self signed certificate` | Đặt `SQLSERVER_ENCRYPT=false`, `SQLSERVER_TRUST_SERVER_CERTIFICATE=true` |
| `Invalid object name 'wip.bi_stock'` | Chưa chạy `01_schema.sql` / `02_seed.sql` trên đúng database |
| API trả 500 "Database query failed" | Xem log terminal của server; mở `/api/health/db` để xác nhận kết nối |
| Bảng trống | Chạy lại `db/02_seed.sql` |

## 7. Ghi chú

- Bản local **không có đăng nhập** (API mở trên máy bạn). Bản chạy trên nền tảng dùng `@NeedLogin()`; nếu deploy nội bộ, thêm middleware xác thực trước các route `/api/wip/*`.
- `db/03_queries.sql` là bộ query gốc (tham khảo, có `DECLARE` sẵn) — không cần chạy khi dùng app.
- Giao diện dùng `client/src/styles/wip.css` (giữ nguyên từ bản thiết kế), nên không cần Tailwind cho các màn WIP; Tailwind chỉ có mặt cho vài skeleton loading.

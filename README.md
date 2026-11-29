# Trang chúc mừng sinh nhật

Trang HTML tĩnh được phục vụ trên Vercel; API lưu điều ước vào Upstash Redis để dữ liệu còn tồn tại giữa các lần chạy serverless. Không lưu thông tin kết nối hoặc mật khẩu vào mã nguồn.

## Deploy lên Vercel

1. Tạo project từ repository Git trong [Vercel](https://vercel.com/new), hoặc chạy `npx vercel` tại thư mục dự án để deploy trực tiếp bằng CLI.
2. Tạo một Redis database trên [Upstash](https://console.upstash.com/redis), rồi lấy REST URL và REST token trong trang thông tin database.
3. Trong **Vercel → Project → Settings → Environment Variables**, thêm các biến sau cho môi trường **Production** (và Preview nếu cần):
   - `UPSTASH_REDIS_REST_URL`: HTTPS REST URL của database.
   - `UPSTASH_REDIS_REST_TOKEN`: REST token của database.
   - `ADMIN_USER`: tên đăng nhập trang quản lý.
   - `ADMIN_PASSWORD`: mật khẩu mạnh, ít nhất 12 ký tự.
4. Chọn framework preset **Other**, không cần build command hoặc output directory tùy chỉnh. Sau khi thêm biến môi trường, deploy production bằng `npx vercel --prod` (hoặc bấm Redeploy trong Vercel).

Vercel tự phục vụ `sinh-nhat.html` ở `/`, API nhận form tại `POST /api/wishes`, và trang quản lý ở `/wishes`. Đăng nhập bằng `ADMIN_USER` và `ADMIN_PASSWORD` để đọc danh sách điều ước. Sau khi đổi biến môi trường, tạo deployment mới để chúng có hiệu lực.

## Kiểm tra local

Có thể chạy backend file-based đã có trong dự án để kiểm tra giao diện mà không cần Upstash:

```powershell
$env:ADMIN_USER = "admin"
$env:ADMIN_PASSWORD = "mat-khau-manh-it-nhat-12-ky-tu"
node server.js
```

Mở `http://localhost:3000/`; trang quản lý nằm tại `http://localhost:3000/wishes`. Cách chạy này lưu dữ liệu trong `data/wishes.json`, còn khi deploy Vercel dữ liệu được lưu trong Upstash Redis.

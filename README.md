# Thiệp mời tốt nghiệp

Website nhỏ gồm thiệp mở bằng hoạt ảnh, hai lựa chọn RSVP và trang tổng hợp phản hồi. Khách được nhận diện bằng tên trong đường dẫn; không cần danh sách Excel.

## Chỉnh nội dung thiệp

Mở `invitation.json` và sửa tên, lời mời, ngày giờ, địa điểm, trang phục và lời nhắn. Nội dung được hiển thị trên thiệp.

## Chạy trên máy

Cần Node.js 18 trở lên. Trong thư mục project, chạy:

```sh
npm start
```

Mở `http://localhost:3000` để xem thiệp. Gửi mỗi khách một đường dẫn có tham số `Name`, ví dụ `https://ten-website.onrender.com/?Name=Lan%20Anh`. Tên được tự điền và khóa trong thiệp. RSVP được lưu trong `data/rsvps.json`; nếu khách trùng tên, phản hồi mới nhất sẽ cập nhật phản hồi cũ.

## Xem danh sách RSVP

Trước khi đưa website lên mạng, đặt biến môi trường `RSVP_ADMIN_KEY` thành một mã bí mật dài, khó đoán. Mở `/admin` trên website, nhập mã đó để xem tổng số và danh sách người tham gia / không tham gia. Không dùng giá trị mặc định `change-this-admin-key` trên website công khai.

Ví dụ PowerShell để chạy cục bộ với mã riêng:

```powershell
$env:RSVP_ADMIN_KEY = 'thay-bang-mot-ma-bi-mat-dai'
npm start
```

Khi deploy, ứng dụng cần Node.js 18 trở lên. Trên Render, để giữ RSVP qua các lần khởi động/deploy, gắn persistent disk tại `/var/data` và đặt `RSVP_DATA_DIR=/var/data`. Nếu không có ổ đĩa bền vững, dữ liệu có thể mất khi ứng dụng khởi động lại. Đặt biến `PORT` theo yêu cầu của host nếu cần.

## Chia sẻ

Sau khi deploy, gửi đường dẫn trang chính (`/`) cho bạn bè. Đường dẫn `/admin` chỉ dành cho chủ tiệc.

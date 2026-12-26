# Thiệp mời tốt nghiệp

Website nhỏ gồm thiệp mở bằng hoạt ảnh, hai lựa chọn RSVP và trang tổng hợp phản hồi.

## Chỉnh nội dung thiệp

Mở `invitation.json` và sửa tên, lời mời, ngày giờ, địa điểm, trang phục và lời nhắn. Nội dung được hiển thị trên thiệp.

## Chạy trên máy

Cần Node.js 18 trở lên. Trong thư mục project, chạy:

```sh
npm start
```

Mở `http://localhost:3000` để xem thiệp. RSVP được lưu trong `data/rsvps.json`; nếu khách trùng tên, phản hồi mới nhất sẽ cập nhật phản hồi cũ.

## Xem danh sách RSVP

Trước khi đưa website lên mạng, đặt biến môi trường `RSVP_ADMIN_KEY` thành một mã bí mật dài, khó đoán. Mở `/admin` trên website, nhập mã đó để xem tổng số và danh sách người tham gia / không tham gia. Không dùng giá trị mặc định `change-this-admin-key` trên website công khai.

Ví dụ PowerShell để chạy cục bộ với mã riêng:

```powershell
$env:RSVP_ADMIN_KEY = 'thay-bang-mot-ma-bi-mat-dai'
npm start
```

Khi deploy, dùng một dịch vụ có chạy được Node.js và hỗ trợ lưu trữ đĩa bền vững. Dữ liệu RSVP nằm trong `data/rsvps.json`, vì vậy nếu host chỉ có filesystem tạm thời thì dữ liệu có thể mất khi ứng dụng khởi động lại. Đặt biến `PORT` theo yêu cầu của host nếu cần.

## Chia sẻ

Sau khi deploy, gửi đường dẫn trang chính (`/`) cho bạn bè. Đường dẫn `/admin` chỉ dành cho chủ tiệc.

# Nhập điều khoản và quyền riêng tư vào admin

Bốn bản nội dung VI/EN đi kèm được soạn cho website IT Supporter HaUI, đối chiếu mã nguồn và chính sách chủ dịch vụ cung cấp ngày 07/12/2026. Mỗi file là một khối Markdown có thể sao chép vào ô tương ứng; hướng dẫn và nguồn đối chiếu nằm riêng ở đây. Chúng chưa được ghi vào cấu hình đang chạy. Nhãn ngày trong bản nội dung là ngày cập nhật bản soạn, không tự khẳng định đó là ngày chính sách đã có hiệu lực.

## Nội dung cần nhập

| Tab trong admin | Ngôn ngữ | File cần sao chép | Khóa cấu hình |
| --- | --- | --- | --- |
| Điều khoản & Cam kết | VI | `dieu-khoan-dich-vu.vi.md` | `terms_markdown` |
| Điều khoản & Cam kết | EN | `dieu-khoan-dich-vu.en.md` | `terms_markdown_en` |
| Quyền riêng tư | VI | `quyen-rieng-tu-va-bao-mat.vi.md` | `privacy_markdown` |
| Quyền riêng tư | EN | `quyen-rieng-tu-va-bao-mat.en.md` | `privacy_markdown_en` |

Sao chép toàn bộ nội dung file vào đúng tab và ngôn ngữ, sau đó lưu trong admin. Mỗi file là một bản liền mạch; không dán hướng dẫn này vào trang công khai. Cập nhật cả VI và EN để tránh hai ngôn ngữ hiển thị chính sách khác nhau. Các file trong repo và nội dung dự phòng trong code không tự thay điều khoản đã lưu trong database; cần nhập lại Markdown trong admin để trang công khai dùng chính sách hủy 0% mới.

## Điền và xác nhận trước khi công bố

| Trường cần hoàn thiện | Quyết định cần có |
| --- | --- |
| Ngày áp dụng | Chọn ngày áp dụng cho cả hai văn bản, bổ sung sau khi đã chốt; giữ bản lưu của phiên bản cũ. |
| Đơn vị chịu trách nhiệm | Xác định tên đầy đủ của tổ chức hoặc cá nhân thực sự cung cấp dịch vụ và kiểm soát dữ liệu, cùng thông tin nhận diện cần công bố. Bản soạn chỉ xác định đội là đầu mối vận hành và hỗ trợ, chưa thay thế thông tin pháp lý này. Không tự đồng nhất đội sinh viên, trường đại học và người phát triển phần mềm. |

Kiểm tra email, hotline, địa chỉ, giờ tiếp nhận và người trực xử lý yêu cầu dữ liệu. Thống nhất cách xác minh chủ tài khoản, phản hồi yêu cầu xem/chỉnh sửa/xóa dữ liệu, rút đồng ý và giải thích khi hồ sơ đối soát còn cần thiết.

## Chính sách và cấu hình hệ thống

1. **Giờ giấc:** cấu hình anh đã lưu trong database là phạt từ 10 phút, mức 15%, miễn phí từ 30 phút. Database được ưu tiên. Giá trị dự phòng trong backend, phần hiển thị kỹ thuật viên, seed database mới và file môi trường mẫu cũng đã đổi về 30 phút. Seed dùng `INSERT OR IGNORE`, không ghi đè cài đặt đã có; đợt sửa này không sửa database đang chạy.
2. **Đặt, đổi và hủy lịch:** đặt trước 4 giờ đến 30 ngày. Khách gửi yêu cầu đổi lịch trước giờ hẹn hiện tại ít nhất 2 giờ; giờ mới cần còn trống, còn ít nhất 2 giờ chuẩn bị khi được duyệt và không quá 30 ngày. Đổi/hủy cần kỹ thuật viên phụ trách hoặc quản lý duyệt; đơn chưa có kỹ thuật viên do quản lý xử lý. Lịch cũ vẫn giữ trong lúc chờ. **Phí hủy 0% ở mọi thời điểm, kể cả dưới 2 giờ**. Gửi yêu cầu không tự hủy đơn, tự thu phí hay tự hoàn tiền.
3. **Cách tính bồi hoàn:** văn bản nêu giảm 15% tổng giá trị đơn và miễn phí dịch vụ khi trễ từ 30 phút. Code hiện tính khoản phạt theo `order.price`; `extend_fee` vẫn được cộng trong công thức số tiền cuối cùng. Với đơn có phụ phí, bộ phận đối soát cần kiểm tra số tiền theo cam kết; thay mốc dự phòng không tự đổi công thức này.
4. **Điều kiện yêu cầu và địa điểm:** khách chỉ gửi yêu cầu khi đơn đang chờ tiếp nhận hoặc đã xác nhận, chưa bắt đầu và chưa thanh toán. Đơn đã bắt đầu hoặc đã có thanh toán cần liên hệ quản lý. Giữ thông tin tiếp nhận tại phòng làm việc hoặc địa điểm được xác nhận, không tự mô tả mọi đơn là có kỹ thuật viên di chuyển đến nhà khách.
5. **Ưu đãi và kỹ thuật viên:** đã bổ sung Sale Event, Gift Voucher dùng một lần, cộng dồn ưu đãi tri ân theo chương trình, thanh toán VietQR/tiền mặt, đánh giá 1–5 sao có Markdown; cùng ca trực, khấu trừ do trễ, quy trình vệ sinh 9 bước, ESD, keo tản nhiệt, trách nhiệm bảo toàn và xử lý sự cố.
6. **Bảo mật và xóa tài khoản:** giữ nội dung mới về xác nhận điều khoản, hai luồng TOTP, cứu trợ và xóa tài khoản. Thao tác xóa không tự xóa hết hồ sơ đối soát, bản sao lưu hoặc thông báo Telegram đã gửi. Trách nhiệm bảo vệ dữ liệu được mô tả bằng nghĩa vụ cụ thể, không hứa rằng không thể xảy ra sự cố.

## Xác nhận khi đăng ký

Cho người dùng mở đúng nội dung đang công bố trước khi chủ động xác nhận. Mở popup và cuộn tới cuối chỉ chứng minh giao diện đã cho xem nội dung; không chứng minh người dùng đã đọc hoặc hiểu hết. Không tự tích sẵn, tự đồng ý khi đóng popup, ép chấp thuận quảng cáo hoặc gộp mục đích không liên quan vào điều kiện đăng ký.

Backend hiện có kiểm tra `termsAccepted` và nhật ký đăng ký ghi ngôn ngữ, thời điểm đồng ý. Nếu cần chứng minh phiên bản đã được chấp thuận, bổ sung mã phiên bản hoặc dấu vân tay nội dung và lưu bản chính sách tương ứng; một cờ boolean không thể xác định nội dung đã hiển thị trước đó. Đừng ghi nhận như có đầy đủ bằng chứng này khi chưa triển khai.

## Căn cứ và nguồn đối chiếu

Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 có hiệu lực từ 01/01/2026. Các điều 4, 9 và 10 là những phần cần đối chiếu về quyền, sự đồng ý và rút lại sự đồng ý; không coi im lặng là xác nhận hoặc buộc đồng ý mục đích không liên quan. Nguồn: [bản công bố của Chính phủ](https://congbao.chinhphu.vn/van-ban/luat-so-91-2025-qh15-45578.htm), [toàn văn ký số](https://datafiles.chinhphu.vn/cpp/files/vbpq/2025/7/91qh.signed.pdf).

Nghị định 356/2025/NĐ-CP có hiệu lực từ 01/01/2026; điều 42 quy định Nghị định 13/2023/NĐ-CP hết hiệu lực từ thời điểm đó. Khi hoàn thiện hồ sơ dữ liệu và thông báo cho khách, đối chiếu quy định hiện hành thay vì chỉ trích Nghị định 13 cũ. Nguồn: [Công báo Chính phủ](https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-356-2025-nd-cp-468371.htm), [toàn văn ký số](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/01/356-nd.signed.pdf).

Đối chiếu nghĩa vụ thông tin, điều kiện giao dịch và quyền của khách với [Luật Bảo vệ quyền lợi người tiêu dùng số 19/2023/QH15 trên Công báo Chính phủ](https://congbao.chinhphu.vn/tai-ve-van-ban-so-19-2023-qh15-39843-45917). Những văn bản trên không chứng nhận website đã tuân thủ đầy đủ; việc áp dụng còn phụ thuộc chủ thể vận hành, luồng dữ liệu và quy trình thực tế.

Các đoạn mô tả sản phẩm được đối chiếu với `bookingService.ts`, `settingsService.ts`, `telegramService.ts`, `authController.ts`, `chatService.ts`, `auditService.ts`, `public.routes.ts` và luồng giao diện liên quan.

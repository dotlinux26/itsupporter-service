# Nhập điều khoản và quyền riêng tư vào admin

Hai bản nội dung đi kèm được soạn cho website IT Supporter HaUI, đối chiếu mã nguồn ngày 07/12/2026. Mỗi file là một khối Markdown có thể sao chép vào ô tương ứng; hướng dẫn và nguồn đối chiếu nằm riêng ở đây. Chúng chưa được ghi vào cấu hình đang chạy. Nhãn ngày trong bản nội dung là ngày cập nhật bản soạn, không tự khẳng định đó là ngày chính sách đã có hiệu lực.

## Nội dung cần nhập

- Sao chép `dieu-khoan-dich-vu.vi.md` vào ô **Điều khoản dịch vụ tiếng Việt**, khóa `terms_markdown`.
- Sao chép `quyen-rieng-tu-va-bao-mat.vi.md` vào ô **Quyền riêng tư tiếng Việt**, khóa `privacy_markdown`.
- Không dán hướng dẫn này vào trang công khai. Các ô tiếng Anh cần nội dung tương ứng; hiện API có thể trả nội dung tiếng Việt khi bản tiếng Anh trống. Nếu đã có bản tiếng Anh cũ thì cần cập nhật đồng thời, tránh hai ngôn ngữ nói khác nhau.

## Điền và xác nhận trước khi công bố

| Trường cần hoàn thiện | Quyết định cần có |
| --- | --- |
| Ngày áp dụng | Chọn ngày áp dụng cho cả hai văn bản, bổ sung sau khi đã chốt; giữ bản lưu của phiên bản cũ. |
| Đơn vị chịu trách nhiệm | Xác định tên đầy đủ của tổ chức hoặc cá nhân thực sự cung cấp dịch vụ và kiểm soát dữ liệu, cùng thông tin nhận diện cần công bố. Bản soạn chỉ xác định đội là đầu mối vận hành và hỗ trợ, chưa thay thế thông tin pháp lý này. Không tự đồng nhất đội sinh viên, trường đại học và người phát triển phần mềm. |

Kiểm tra email, hotline, địa chỉ, giờ tiếp nhận và người trực xử lý yêu cầu dữ liệu. Thống nhất cách xác minh chủ tài khoản, phản hồi yêu cầu xem/chỉnh sửa/xóa dữ liệu, rút đồng ý và giải thích khi hồ sơ đối soát còn cần thiết.

## Những điểm khác bản cũ cần chốt

1. **Chậm trễ:** nội dung terms mặc định cũ nói miễn phí từ 30 phút, nhưng `settingsService.ts` có mặc định `freeServiceAfterMinutes = 45`. Giá trị trong cấu hình đang chạy có thể khác. Bản mới không tự ấn định mốc; chốt một chính sách rồi đồng bộ giao diện, cấu hình, nội dung và cách đối soát. Cơ chế tính hiện tại giảm theo `order.price`; không tự hiểu mọi phụ phí đều thành 0.
2. **Hủy và đổi lịch:** chưa thấy đủ căn cứ trong luồng đã đọc để công bố phí hủy 15% hoặc một cam kết tự đổi lịch trước 2 giờ. Bản mới yêu cầu thông báo, thỏa thuận và xác nhận; chỉ thêm mức phí khi quy trình thực tế và căn cứ áp dụng đã được chốt.
3. **Địa điểm:** dịch vụ hiện hướng khách mang máy đến phòng làm việc; bỏ nội dung khiến người đọc hiểu là đến tận nhà hoặc có “phí dịch chuyển”.
4. **Bảo hành:** có cài đặt bật/tắt và nội dung theo cấu hình; không tự hứa mọi gói đều được bảo hành 30 ngày.
5. **Telegram:** khi bật, thông báo đơn chứa tên, số điện thoại, lịch và ghi chú; cứu trợ chứa thông tin liên hệ và lý do. Nội dung “tuyệt đối không chia sẻ” sẽ không phản ánh hoạt động này.
6. **Công khai:** `/api/public/orders` có địa điểm, lịch, mã đơn và tên che một phần; tên một từ còn có thể hiện nguyên. Hồ sơ kỹ thuật viên và đánh giá có nội dung công khai. Che tên không phải ẩn danh hoàn toàn. Cần cân nhắc giảm bớt trường công khai hoặc cung cấp lựa chọn phù hợp, không dùng chính sách để hợp thức hóa việc lộ dữ liệu không cần thiết.
7. **Xóa tài khoản:** tính năng đóng/xóa tài khoản không mặc nhiên xóa mọi bản ghi liên quan. Kiểm tra hành vi cuối cùng của triển khai, phạm vi dữ liệu được gỡ, hồ sơ đối soát, phiên đăng nhập cũ, đơn đang mở và nội dung công khai. Bản sao lưu và thông báo Telegram đã gửi cần được xử lý riêng khi có yêu cầu.

## Xác nhận khi đăng ký

Cho người dùng mở đúng nội dung đang công bố trước khi chủ động xác nhận. Mở popup và cuộn tới cuối chỉ chứng minh giao diện đã cho xem nội dung; không chứng minh người dùng đã đọc hoặc hiểu hết. Không tự tích sẵn, tự đồng ý khi đóng popup, ép chấp thuận quảng cáo hoặc gộp mục đích không liên quan vào điều kiện đăng ký.

Backend hiện có kiểm tra `termsAccepted` và nhật ký đăng ký ghi ngôn ngữ, thời điểm đồng ý. Nếu cần chứng minh phiên bản đã được chấp thuận, bổ sung mã phiên bản hoặc dấu vân tay nội dung và lưu bản chính sách tương ứng; một cờ boolean không thể xác định nội dung đã hiển thị trước đó. Đừng ghi nhận như có đầy đủ bằng chứng này khi chưa triển khai.

## Căn cứ và nguồn đối chiếu

Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 có hiệu lực từ 01/01/2026. Các điều 4, 9 và 10 là những phần cần đối chiếu về quyền, sự đồng ý và rút lại sự đồng ý; không coi im lặng là xác nhận hoặc buộc đồng ý mục đích không liên quan. Nguồn: [bản công bố của Chính phủ](https://congbao.chinhphu.vn/van-ban/luat-so-91-2025-qh15-45578.htm), [toàn văn ký số](https://datafiles.chinhphu.vn/cpp/files/vbpq/2025/7/91qh.signed.pdf).

Nghị định 356/2025/NĐ-CP có hiệu lực từ 01/01/2026; điều 42 quy định Nghị định 13/2023/NĐ-CP hết hiệu lực từ thời điểm đó. Khi hoàn thiện hồ sơ dữ liệu và thông báo cho khách, đối chiếu quy định hiện hành thay vì chỉ trích Nghị định 13 cũ. Nguồn: [Công báo Chính phủ](https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-356-2025-nd-cp-468371.htm), [toàn văn ký số](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/01/356-nd.signed.pdf).

Đối chiếu nghĩa vụ thông tin, điều kiện giao dịch và quyền của khách với [Luật Bảo vệ quyền lợi người tiêu dùng số 19/2023/QH15 trên Công báo Chính phủ](https://congbao.chinhphu.vn/tai-ve-van-ban-so-19-2023-qh15-39843-45917). Những văn bản trên không chứng nhận website đã tuân thủ đầy đủ; việc áp dụng còn phụ thuộc chủ thể vận hành, luồng dữ liệu và quy trình thực tế.

Các đoạn mô tả sản phẩm được đối chiếu với `bookingService.ts`, `settingsService.ts`, `telegramService.ts`, `authController.ts`, `chatService.ts`, `auditService.ts`, `public.routes.ts` và luồng giao diện liên quan.

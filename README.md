# PhongOS — Siêu App Cá Nhân Đa Chức Năng

Ứng dụng web cá nhân thiết kế **Mobile-First & PWA** (cài ra màn hình chính điện thoại như app), xây dựng bằng **Next.js 15 (App Router) + TypeScript + Tailwind CSS v4**, tích hợp **Google Gemini Cloud AI**.

## 5 Module tích hợp sẵn

1. **Gym & Dinh dưỡng**:
   - Tổng quan Calo, Macro (P/C/F), nước uống & checklist mục tiêu ngày.
   - Tracklog lịch tập gym (**Push / Pull / Legs / Upper / Lower**), tự copy mức tạ/rep, hiển thị PR cũ.
   - **Rest Timer** đếm ngược nghỉ giữa set (tự chạy khi tick set + chuông báo & rung).
   - **Máy tính bánh tạ (Plate Calculator) & 1RM (Epley)**.
   - **Gemini AI Vision**: Chụp ảnh bữa ăn hoặc **nhãn Nutrition Facts**, nhân khẩu phần (`0.5× / 1× / 1.5× / 2×`).
   - **Cơ thể & TDEE**: Theo dõi cân nặng, tính BMR/TDEE & áp dụng mục tiêu ngày 1 chạm, album ảnh check dáng lưu offline.
   - **AI Coach Chat**: Hỏi đáp trực tiếp, gửi ảnh, đính kèm log hôm nay.
2. **Tài chính (Làm, Dạy & Chi tiêu AI)**:
   - Tổng kết nổi bật **Thu nhập dự kiến** (`Lương đi làm + Học phí dạy + Thu khác`) & số dư dự kiến sau chi tiêu.
   - **Làm & Dạy**: Lịch riêng cho Đi làm (tùy chỉnh kỳ chốt công ngày 25 / tùy chọn ngày, lương/ngày) & lịch riêng từng học sinh, nút **Copy gửi PH** tự copy câu báo học phí + xuất ảnh PNG.
   - **Chi tiêu AI**: Gõ tự nhiên (*"cơm tấm 45k, gửi xe 5k, mua whey 1tr2"*) hoặc chụp hóa đơn → Gemini bóc tách & xếp danh mục tự động, hạn mức tháng & thống kê.
3. **Thói quen & Pomodoro**:
   - Theo dõi chuỗi streak hàng ngày kèm lưới 7 ngày trực quan.
   - Đồng hồ **Pomodoro Focus** (`25p / 5p / 15p`) có chuông báo và thống kê số phiên trong ngày.
4. **Ghi chú, To-do & Quét tài liệu AI**:
   - Quăng đoạn văn bản lộn xộn → **AI dọn thành Checklist** theo mức độ ưu tiên.
   - Ghi chú cá nhân tìm kiếm nhanh.
   - **Camera AI Scanner**: Chụp trang sách, tài liệu, nhãn tiếng Anh để **Tóm tắt / Dịch / Đọc chữ OCR / Giải thích** và lưu thẳng vào Ghi chú.
5. **Tiện ích bỏ túi**:
   - **Ví QR ngân hàng**: Tạo **VietQR tự động** (nhiều ngân hàng VN, hỗ trợ nhập sẵn số tiền) hoặc lưu ảnh QR offline, mở full-screen nền trắng sáng rõ.
   - **Chia tiền nhóm (Bill Splitter)** kèm VAT/tip & copy tin nhắn gửi Zalo/Messenger.
   - **Danh sách đi chợ** phân nhóm (Đạm / Rau củ / Tinh bột / Khác) kèm chip thêm nhanh đồ ăn gym.

## API Routes Gemini AI

- `GET /api/ai/status` — Kiểm tra `GEMINI_API_KEY` phía server
- `POST /api/ai/analyze-food` — Phân tích ảnh món ăn & nhãn Nutrition Facts (`scanMode: "meal" | "label"`)
- `POST /api/ai/parse-expense` — Bóc tách giao dịch thu/chi từ chữ hoặc ảnh hóa đơn
- `POST /api/ai/scan-doc` — Tóm tắt / dịch / OCR / giải thích tài liệu & dọn checklist To-do
- `POST /api/ai/chat` — Chat AI Coach kèm context log trong ngày

## Chạy trên máy & Cắm Gemini API Key

```bash
npm install
npm run dev
```

1. Lấy Gemini API Key miễn phí tại [Google AI Studio](https://aistudio.google.com/apikey).
2. Vào **Cài đặt (⚙️)** trên app để dán key trực tiếp, **hoặc** tạo file `.env.local`:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```
3. Đẩy lên **Vercel** (miễn phí) rồi bấm **Thêm vào Màn hình chính** trên iPhone/Android để dùng như app native bằng 4G mọi lúc mọi nơi.

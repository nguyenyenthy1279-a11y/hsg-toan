# Bồi dưỡng HSG Toán — Cô Nguyễn Yến Thy · Tâm Trí Education

Hệ thống học trực tuyến (LMS) gọn nhẹ:

- **Học sinh** tự đăng ký tài khoản → **cô duyệt** → cô **cấp quyền từng chuyên đề** ở 3 mức: *Khóa* / *Đề* / *Đề + Đáp án*.
- Học sinh đọc Đề / Đáp án ngay trên web (công thức Toán hiển thị đẹp), in hoặc lưu PDF, đánh dấu “đã học xong”.
- Cô xem được tiến độ của từng em: đã được mở bao nhiêu chuyên đề, đã xem, đã học xong.

**Cấu tạo:** giao diện nằm trên **GitHub Pages** (miễn phí). Tài khoản, phân quyền và kho tài liệu nằm trên **Supabase** (miễn phí). Nội dung đề/đáp án **không** nằm trên GitHub, nên người ngoài không đọc được.

---

## Bước 1 — Tạo dự án Supabase (khoảng 5 phút)

1. Vào <https://supabase.com>, bấm **Start your project**, đăng nhập bằng tài khoản GitHub hoặc email.
2. Bấm **New project**. Đặt tên, ví dụ `hsg-toan`, đặt mật khẩu cơ sở dữ liệu (cô tự lưu lại), chọn vùng **Southeast Asia (Singapore)**, rồi bấm **Create**.
3. Mở tệp `supabase-schema.sql` trong thư mục này bằng Notepad. Ở dòng có `EMAIL_CUA_CO@gmail.com`, thay bằng **email cô sẽ dùng để đăng nhập** (email này là tài khoản giáo viên).
4. Trong Supabase, mở **SQL Editor** → **New query**, dán toàn bộ nội dung `supabase-schema.sql` vào rồi bấm **Run**. Kết quả báo *Success* là xong.
5. Vào **Authentication → Sign In / Providers → Email**, **tắt "Confirm email"** rồi bấm **Save**.
   *(Dịch vụ email miễn phí của Supabase chỉ gửi được vài email mỗi giờ. Cô vẫn duyệt từng tài khoản, nên không cần bước xác nhận email.)*
6. Vào **Project Settings → API**, chép 2 giá trị:
   - **Project URL** (dạng `https://abcxyz.supabase.co`)
   - **anon public** key (một chuỗi dài)

## Bước 2 — Điền cấu hình

Mở tệp `config.js`, thay `SUPABASE_URL` và `SUPABASE_ANON_KEY` bằng 2 giá trị vừa chép. Khóa *anon* được phép công khai: mọi quyền đều do cơ sở dữ liệu kiểm soát.

## Bước 3 — Đưa lên GitHub Pages

1. Vào <https://github.com/new> và tạo kho tên ví dụ `hsg-toan`. Chọn **Public**, vì GitHub Pages miễn phí yêu cầu kho công khai. Kho chỉ chứa mã nguồn, không chứa tài liệu.
2. Trong kho mới, bấm **uploading an existing file** (hoặc **Add file → Upload files**). Kéo thả **tất cả tệp trong thư mục này** vào, gồm `index.html`, `app.js`, `style.css`, `config.js`, `README.md`, `supabase-schema.sql`, rồi bấm **Commit changes**.
   ⚠️ **Không** tải thư mục/tệp `noi-dung` lên GitHub.
3. Vào **Settings → Pages**. Ở mục *Source* chọn **Deploy from a branch**, nhánh **main**, thư mục **/ (root)**, rồi bấm **Save**.
4. Đợi 1–2 phút. Địa chỉ trang sẽ là `https://<tên-github-của-cô>.github.io/hsg-toan/`.
5. Quay lại Supabase → **Authentication → URL Configuration**. Điền địa chỉ trang ở trên vào **Site URL** và thêm vào **Redirect URLs**, để đường link “quên mật khẩu” trỏ về đúng trang.

## Bước 4 — Đăng nhập lần đầu và nhập tài liệu

1. Mở trang web, bấm **Đăng ký** bằng **đúng email giáo viên** đã ghi ở bước 1.3. Trang sẽ tự nhận cô là giáo viên.
2. Giải nén tệp `noi-dung.zip` trên máy tính.
3. Trên trang web, vào thẻ **Nhập tài liệu**, chọn thư mục `noi-dung` vừa giải nén, rồi bấm **Bắt đầu nhập**. Có 163 chuyên đề, khoảng 94 MB, mất vài phút tùy mạng. Nếu có tệp lỗi, cô bấm nhập lại; làm lại nhiều lần cũng không bị trùng.

## Sử dụng hằng ngày

| Việc | Ở đâu |
|---|---|
| Duyệt học sinh mới | **Tổng quan** → *Học sinh chờ duyệt* → **Duyệt** |
| Ghi lớp / nhóm cho học sinh | **Học sinh & quyền** → chọn em → *Lớp / nhóm* → **Lưu** |
| Cấp quyền từng chuyên đề | **Học sinh & quyền** → chọn em → chọn *Khóa / Đề / Đề + Đáp án* |
| Mở cả một bộ tài liệu | Lọc theo *Bộ tài liệu* → **Mở Đề tất cả** hoặc **Mở Đề + Đáp án tất cả** |
| Mở một chuyên đề cho cả lớp | **Kho tài liệu** → chọn chuyên đề → chọn lớp → **Mở Đề** |
| Sửa tên / khối / ẩn chuyên đề | **Kho tài liệu** → chọn chuyên đề → **Lưu thông tin** |
| Xem tiến độ | **Tổng quan** → bảng *Tiến độ học sinh* |

## Bảo mật

- Học sinh **chưa được duyệt** không thấy gì.
- Học sinh đã duyệt chỉ thấy **tên** các chuyên đề, trừ những chuyên đề bị “Ẩn”. Nội dung chỉ tải được khi đã được cấp quyền, và phần **Đáp án** chỉ mở ở mức *Đề + Đáp án*.
- Việc kiểm soát nằm trong cơ sở dữ liệu (Row Level Security), không phụ thuộc giao diện. Biết đường dẫn tệp cũng không tải được.
- Khóa lại một chuyên đề hay khóa tài khoản có hiệu lực ngay.

## Giới hạn gói miễn phí Supabase

Gói miễn phí có 500 MB cơ sở dữ liệu, 1 GB lưu trữ tệp và 50.000 người dùng/tháng, dư dùng cho lớp bồi dưỡng. Dự án không có người truy cập trong 7 ngày sẽ bị *tạm dừng*. Khi đó cô vào supabase.com bấm **Restore** là chạy lại, dữ liệu vẫn còn.

# Traffic Vision · Đồ án HCMUS

Nhóm **Lee Siblings and Bro Nguyen** thực hiện đồ án nhận diện và đếm phương tiện giao thông trong ảnh. Web xử lý ảnh trong trình duyệt. Bản ZIP có sẵn TensorFlow.js, bộ phát hiện COCO-SSD và model phân loại Traffic Vision đã huấn luyện. Demo chạy ngay khi được phục vụ qua HTTP hoặc HTTPS.

## Đưa lên GitHub Pages

1. Giải nén ZIP. Đưa **nội dung đã giải nén** lên nhánh `main` của repository, sao cho `index.html` nằm ở thư mục gốc. Giữ nguyên cấu trúc `assets/` và các tệp `.js`, `.css`. Nếu tải từ giao diện GitHub, tạo tệp `.nojekyll` rỗng ở thư mục gốc nếu tệp ẩn này bị bỏ qua.
2. Mở **Settings → Pages → Build and deployment**. Chọn **Deploy from a branch**, nhánh **main**, thư mục **/(root)** rồi bấm **Save**.
3. Khi GitHub báo triển khai xong, mở link trong **Settings → Pages**. Bấm **Dùng ảnh mẫu** để kiểm tra.

Không cần npm, khóa API hoặc backend. Để chạy thử trên máy, mở terminal tại thư mục đã giải nén:

```bash
python -m http.server 8000
```

Sau đó mở [http://localhost:8000](http://localhost:8000). Mở trực tiếp `index.html` bằng `file://` có thể làm trình duyệt chặn tải model.

## Thay hoặc huấn luyện thêm model

1. Mở [Teachable Machine](https://teachablemachine.withgoogle.com/train/image), chọn **Image Project → Standard image model**.
2. Tạo các lớp **Ô tô**, **Xe máy**, **Xe buýt**, **Xe tải**, **Xe đạp** tùy theo tập dữ liệu. Ảnh huấn luyện nên tập trung vào một chiếc xe, có nhiều góc chụp, điều kiện sáng và phông nền. Giữ riêng các ảnh kiểm thử trước khi huấn luyện.
3. Bấm **Train Model**. Kiểm tra các ảnh chưa dùng trong huấn luyện bằng phần Preview. Chọn **Export Model → TensorFlow.js**.
4. Có hai cách kết nối:
   - **Dùng URL.** Chọn **Upload my model** trong hộp xuất model. Mở mục **Model Teachable Machine** trên web, dán URL chia sẻ và bấm **Kết nối**. Kết nối theo cách này áp dụng cho phiên đang mở.
   - **Kèm model vào website.** Chọn **Download my model**. Chép `model.json`, `metadata.json` và toàn bộ tệp trọng số do Teachable Machine xuất vào `model/`. Giữ nguyên tên tệp. Sửa `config.js` thành:

     ```js
     window.trafficVisionConfig = { teachableMachine: "./model/" };
     ```

     Đẩy các tệp đã cập nhật lên GitHub. Website sẽ tải model của nhóm khi mở.

Nhóm có thể dùng nhãn tiếng Anh tương ứng `car`, `motorcycle`, `bus`, `truck`, `bicycle`. Cần ít nhất một nhãn phương tiện được hỗ trợ để kết nối model. Model Traffic Vision tự tải từ `model/`. Xem [hướng dẫn và kết quả kiểm thử](model/README.md). Nếu xuất model mới, sao lưu ba tệp hiện tại, chép bộ tệp mới vào `model/` và giữ nguyên cấu hình đường dẫn.

## Cách đọc kết quả

COCO-SSD dự đoán khung và loại xe. Web giữ dự đoán đạt ngưỡng phát hiện 43% rồi đếm mỗi khung hợp lệ một lần. Model Traffic Vision phân loại lại các vùng đủ lớn thuộc bốn lớp đã học nếu độ tin cậy đạt ít nhất 75%. Xe đạp, vùng nhỏ và dự đoán dưới ngưỡng giữ nhãn COCO-SSD. Tổng số xe phụ thuộc vào số khung của bước phát hiện.

Ảnh tối, xe ở xa hoặc bị che khuất có thể làm số đếm lệch. Chỉ số trong [báo cáo model](model/README.md) đo độ chính xác phân loại từng vùng xe. Để đánh giá số đếm khi thuyết trình, có thể đối chiếu kết quả trên ảnh đường phố với số đếm tay. Ảnh trong phần minh họa được tạo bằng AI. Nút **Dùng ảnh mẫu** chạy suy luận mới trên ảnh đó.

## Thành phần

- [TensorFlow.js 4.22.0](https://github.com/tensorflow/tfjs), [COCO-SSD 2.2.3, SSD Lite MobileNet V2](https://github.com/tensorflow/tfjs-models/tree/master/coco-ssd) và [Teachable Machine Image 0.8.5](https://github.com/googlecreativelab/teachablemachine-community/tree/master/libraries/image). Giấy phép Apache 2.0 ở `assets/vendor/`.
- [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), giấy phép SIL Open Font License ở `assets/fonts/OFL.txt`.

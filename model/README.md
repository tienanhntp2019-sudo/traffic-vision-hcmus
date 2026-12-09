# Model TensorFlow.js · Traffic Vision HCMUS (5 lớp · 5.000 ảnh · Colab MobileNetV2 v3)

Bộ model phân loại ảnh gồm ba tệp cần giữ cùng một thư mục:

| Tệp | Nội dung |
| --- | --- |
| `model.json` | Kiến trúc TensorFlow.js (`MobileNetV2`, `alpha=0.5`) và đường dẫn tới trọng số |
| `weights.bin` | Trọng số MobileNetV2 và lớp phân loại 5 lớp (~3,32 MB) |
| `metadata.json` | Tên model, 5 nhãn (`Khác`, `Ô tô`, `Xe buýt`, `Xe đạp`, `Xe máy`) và kích thước ảnh `224×224` |

## Huấn luyện và kiểm thử (Google Colab T4 GPU)

Huấn luyện chuyển giao (Transfer Learning + Fine-tuning 40 tầng cuối) trên `MobileNetV2 (alpha=0.5)` với **5.000 ảnh cân bằng** (**1.000 ảnh/lớp** — 4.000 train + 1.000 validation, chia 80/20), kết hợp dữ liệu nhóm (gồm bộ Ô tô Đoàn Phúc) và các bộ dữ liệu chuẩn trên Kaggle (`mohamedmaher5/vehicle-classification`, `prasunroy/natural-images`, `marquis03/vehicle-classification`, `puneet6060/intel-image-classification`).

| Lớp | Phân loại đúng / số mẫu kiểm thử | Tỉ lệ đúng |
| --- | ---: | ---: |
| Khác (vật lạ / nền) | 198 / 200 | 99,0% |
| Xe đạp | 188 / 200 | 94,0% |
| Xe máy | 183 / 200 | 91,5% |
| Ô tô | 182 / 200 | 91,0% |
| Xe buýt | 176 / 200 | 88,0% |
| **Tổng** | **927 / 1.000** | **92,7%** |

Biểu đồ quá trình huấn luyện và ma trận nhầm lẫn được lưu tại `training_summary.png` và `report.json`.

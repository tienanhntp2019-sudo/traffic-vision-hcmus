# YOLOv8n cho Traffic Vision

`yolov8n.onnx` là bản xuất từ [checkpoint YOLOv8n chính thức](https://github.com/ultralytics/assets/releases/download/v8.3.0/yolov8n.pt) bằng [Ultralytics 8.3.0](https://github.com/ultralytics/ultralytics/tree/v8.3.0). Model đã được huấn luyện trên COCO và dùng [giấy phép AGPL-3.0](LICENSE).

Cấu hình xuất, với Python 3.12, PyTorch 2.6.0 và ONNX 1.17.0:

```python
from ultralytics import YOLO

YOLO("yolov8n.pt").export(
    format="onnx", imgsz=640, opset=12,
    batch=1, dynamic=False, simplify=False, device="cpu",
)
```

Đầu vào `images` có kích thước `[1, 3, 640, 640]`. Đầu ra `output0` có kích thước `[1, 84, 8400]`. Web xử lý tọa độ và gộp khung trùng sau suy luận.

SHA-256 của checkpoint dùng để xuất:

```text
f59b3d833e2ff32e194b5bb8e08d211dc7c5bdf144b90d2c8412c47ccfc83b36
```

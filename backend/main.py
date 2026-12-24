import base64
import io

from PIL import Image
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from ultralytics import YOLO

from rag_answer_lab import *

app = FastAPI()

yolo_model = YOLO('yolov8n.pt')

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    query: str
    k: int = 5
    model: str = "llama3.2:3b"


@app.post("/api/rag")
def chat(request: ChatRequest):
    try:
        result = rag_answer(request.query, k=request.k)
        return {
            "answer": result["answer"],
            "context": result["context"],
            "time": result["time"]
        }
    except Exception as e:
        return {"error": str(e)}


class VisionRequest(BaseModel):
    query: str
    image_base64: str
    model: str = "llava:7b"


@app.post("/api/vision")
def vision_chat(request: VisionRequest):
    try:
        image_data = base64.b64decode(request.image_base64)
        image = Image.open(io.BytesIO(image_data))

        results = yolo_model(image, conf=0.25)

        detected_objects = []
        for r in results:
            for box in r.boxes:
                class_name = yolo_model.names[int(box.cls)]
                confidence = float(box.conf[0])
                detected_objects.append(f"{class_name} (уверенность: {confidence * 100:.1f}%)")

        if not detected_objects:
            answer = "На изображении не найдено известных объектов."
        else:
            answer = "На изображении найдены следующие объекты:\n" + "\n".join(detected_objects)

        return {"answer": answer}

    except Exception as e:
        return {"error": str(e)}

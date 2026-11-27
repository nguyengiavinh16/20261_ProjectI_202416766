# Docker image backend: API + sklearn + PyTorch CPU để chạy LSTM.
# Docker Compose map volume /app/runtime_data để giữ dataset/experiment khi restart.
# Production cần bổ sung auth, queue, giới hạn tài nguyên, scan upload trước khi public.
FROM python:3.11-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 ML_STUDIO_DATA_DIR=/app/runtime_data
COPY requirements.txt requirements-lstm.txt ./
RUN pip install --no-cache-dir -r requirements.txt -r requirements-lstm.txt
COPY app ./app
RUN useradd -m appuser && mkdir -p /app/runtime_data && chown -R appuser:appuser /app
USER appuser
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]

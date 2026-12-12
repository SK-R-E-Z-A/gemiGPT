from fastapi import FastAPI

app = FastAPI(title="GeminiGPT API", version="0.1.0")

@app.get("/")
def read_root():
    return {"message": "GeminiGPT API is running", "docs": "/docs"}

@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "geminigpt-backend"}

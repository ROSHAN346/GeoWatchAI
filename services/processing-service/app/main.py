from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.routes import processing, health
from app.core import config
import os

app = FastAPI(title="Processing Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, tags=["health"])
app.include_router(processing.router, tags=["processing"])

# Mount static tiles
os.makedirs(config.TILE_OUTPUT_PATH, exist_ok=True)
app.mount("/tiles", StaticFiles(directory=config.TILE_OUTPUT_PATH), name="tiles")
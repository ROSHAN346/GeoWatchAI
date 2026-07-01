# GeoWatch AI

AI-Powered Geospatial Monitoring & Advanced RAG Intelligence Platform

## Quick Start

### Prerequisites

- Docker Desktop
- Node.js 20+
- Ollama (for local LLM)

### Development

1. Start backend services:
```bash
docker-compose up -d
```

2. Start frontend:
```bash
cd apps/frontend
npm install
npm run dev
```

3. Start Ollama (for AI features):
```bash
ollama pull qwen3:1.5b
```

### Access

- Frontend: http://localhost:3000
- API Gateway: http://localhost:3001
- Satellite Service: http://localhost:8001
- Processing Service: http://localhost:8002
- Change Service: http://localhost:8003
- RAG Service: http://localhost:8004
- Report Service: http://localhost:8005
- PostgreSQL: localhost:5432
- Qdrant: http://localhost:6333

## Project Structure

```
GeoWatchAI/
├── apps/
│   └── frontend/          # Next.js 15 frontend
├── services/
│   ├── express-gateway/   # API Gateway (Node.js)
│   ├── satellite-service/ # Data ingestion (FastAPI)
│   ├── processing-service/# Image processing (FastAPI)
│   ├── change-service/    # Change detection (FastAPI)
│   ├── rag-service/       # RAG pipeline (FastAPI)
│   └── report-service/    # Report generation (FastAPI)
├── database/
│   └── migrations/        # SQL migrations
├── docker-compose.yml     # Docker orchestration
└── docs/                  # Documentation
```

## Documentation

- [DESIGN.md](DESIGN.md) - System design
- [ARCHITECTURE.md](ARCHITECTURE.md) - Architecture details
- [REQUIREMENTS.md](REQUIREMENTS.md) - Project requirements
# Multi-stage Dockerfile for Django backend
# Stage 1: Base image with system dependencies
FROM python:3.11-slim-bullseye AS base

# Metadata
LABEL maintainer="Euro Lottery Team"
LABEL version="1.0"
LABEL description="Euro Lottery Backend"

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONHASHSEED=random \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    TZ=UTC

# Install system dependencies in a single layer
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    libpq5 \
    gcc \
    gettext \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get autoremove -y \
    && apt-get clean

# Create non-root user early
RUN groupadd --gid 1000 appuser && \
    useradd --uid 1000 --gid appuser --shell /bin/bash --create-home appuser

# Stage 2: Dependencies installation
FROM base AS dependencies

# Set working directory
WORKDIR /app

# Copy requirements first for better caching
COPY requirements.txt ./

# Upgrade pip and install Python dependencies with optimizations
RUN pip install --upgrade pip setuptools wheel && \
    pip install --no-cache-dir --no-compile --disable-pip-version-check -r requirements.txt

# Stage 3: Application
FROM dependencies AS application

# Copy project files
COPY --chown=appuser:appuser . .

# Create required directories
RUN mkdir -p /app/logs /app/staticfiles /app/media && \
    chown -R appuser:appuser /app/logs /app/staticfiles /app/media

# Set correct permissions
RUN chmod +x /app/manage.py

# Switch to non-root user
USER appuser

# Collect static files (in production mode)
RUN python manage.py collectstatic --noinput --settings=lottery_core.settings || true

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD curl -f http://localhost:8000/api/users/health/ || exit 1

# Expose port
EXPOSE 8000

# Default command - using uvicorn for ASGI WebSocket support
CMD ["uvicorn", "lottery_core.asgi:application", "--host", "0.0.0.0", "--port", "8000", "--workers", "4", "--access-log", "--log-level", "info"]
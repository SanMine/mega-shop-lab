# Use Python 3.11 slim image
FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Copy the attacker script
COPY attacker.py .

# Make it executable
RUN chmod +x attacker.py

# Create log directory
RUN mkdir -p /app/logs

# Expose port
EXPOSE 8003

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8003/health').read()"

# Run the attacker server
CMD ["python", "attacker.py"]
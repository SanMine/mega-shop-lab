#!/usr/bin/env python3
"""
Educational Attacker Server - FOR LEARNING PURPOSES ONLY
=========================================================

⚠️  ETHICAL USE ONLY: This server is designed for educational security testing
    in controlled environments. DO NOT use this to attack third-party systems.
    Only use this in your own lab environment for learning purposes.

This server logs incoming HTTP requests to demonstrate:
- SSRF (Server-Side Request Forgery) attacks
- Data exfiltration scenarios  
- Internal network reconnaissance

Author: Security Education Lab
License: Educational Use Only
"""

import http.server
import socketserver
import json
import urllib.parse
from datetime import datetime
import os
import sys

PORT = 8003
LOG_FILE = "attacker.log"

class AttackerRequestHandler(http.server.BaseHTTPRequestHandler):
    
    def log_request_details(self, method):
        """Log all request details for security analysis"""
        timestamp = datetime.now().isoformat()
        
        # Collect request data
        request_data = {
            "timestamp": timestamp,
            "method": method,
            "path": self.path,
            "client_ip": self.client_address[0],
            "headers": dict(self.headers),
            "query_params": dict(urllib.parse.parse_qsl(urllib.parse.urlparse(self.path).query))
        }
        
        # Get request body for POST requests
        if method == "POST" and 'content-length' in self.headers:
            try:
                content_length = int(self.headers['content-length'])
                request_data["body"] = self.rfile.read(content_length).decode('utf-8')
            except Exception as e:
                request_data["body"] = f"Error reading body: {str(e)}"
        
        # Format log entry
        log_entry = f"\n{'='*80}\n"
        log_entry += f"🕐 TIMESTAMP: {timestamp}\n"
        log_entry += f"🌐 METHOD: {method} | PATH: {self.path}\n"
        log_entry += f"📡 CLIENT IP: {self.client_address[0]}:{self.client_address[1]}\n"
        
        log_entry += f"\n📋 HEADERS:\n"
        for header, value in self.headers.items():
            # Highlight security-relevant headers
            if header.lower() in ['x-internal-token', 'authorization', 'x-forwarded-for', 'user-agent']:
                log_entry += f"  🔥 {header}: {value}\n"
            else:
                log_entry += f"     {header}: {value}\n"
        
        if request_data.get("query_params"):
            log_entry += f"\n🔍 QUERY PARAMS:\n"
            for param, value in request_data["query_params"].items():
                log_entry += f"     {param}: {value}\n"
        
        if request_data.get("body"):
            log_entry += f"\n📦 BODY:\n{request_data['body']}\n"
        
        log_entry += f"{'='*80}\n"
        
        # Log to console
        print(log_entry)
        
        # Log to file
        try:
            with open(LOG_FILE, "a", encoding="utf-8") as f:
                f.write(log_entry)
        except Exception as e:
            print(f"❌ Error writing to log file: {e}")
        
        # Check for potential SSRF indicators
        self.check_ssrf_indicators(request_data)
    
    def check_ssrf_indicators(self, request_data):
        """Detect and highlight SSRF attack indicators"""
        ssrf_indicators = []
        
        # Check for internal tokens in headers
        for header, value in request_data["headers"].items():
            if "internal" in header.lower() or "secret" in header.lower():
                ssrf_indicators.append(f"Internal header detected: {header}")
        
        # Check User-Agent for backend services
        user_agent = request_data["headers"].get("user-agent", "").lower()
        if any(service in user_agent for service in ["backend", "server", "api", "crawler"]):
            ssrf_indicators.append(f"Backend service User-Agent: {user_agent}")
        
        # Check for forwarded headers
        if "x-forwarded-for" in request_data["headers"]:
            ssrf_indicators.append("Request forwarded through proxy/load balancer")
        
        if ssrf_indicators:
            print("🚨 SSRF ATTACK DETECTED! Indicators:")
            for indicator in ssrf_indicators:
                print(f"   ⚠️  {indicator}")
            print()
    
    def do_GET(self):
        """Handle GET requests"""
        self.log_request_details("GET")
        
        # Send response
        self.send_response(200)
        self.send_header('Content-type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        
        response = {
            "status": "success",
            "message": "attacker received it",
            "timestamp": datetime.now().isoformat(),
            "method": "GET",
            "path": self.path
        }
        
        self.wfile.write(json.dumps(response, indent=2).encode('utf-8'))
    
    def do_POST(self):
        """Handle POST requests"""
        self.log_request_details("POST")
        
        # Send response
        self.send_response(200)
        self.send_header('Content-type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        
        response = {
            "status": "success", 
            "message": "attacker received it",
            "timestamp": datetime.now().isoformat(),
            "method": "POST",
            "path": self.path
        }
        
        self.wfile.write(json.dumps(response, indent=2).encode('utf-8'))
    
    def do_OPTIONS(self):
        """Handle preflight CORS requests"""
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.end_headers()
    
    def log_message(self, format, *args):
        """Override default logging to keep our custom format"""
        pass

def main():
    print("🔴 EDUCATIONAL ATTACKER SERVER STARTING")
    print("="*60)
    print("⚠️  FOR LEARNING PURPOSES ONLY")
    print("   This server is designed for security education")
    print("   DO NOT use against third-party systems")
    print("="*60)
    print(f"🎯 Listening on port {PORT}")
    print(f"📝 Logging to: {LOG_FILE}")
    print(f"🌐 Access via: http://localhost:{PORT}/collect")
    print("="*60)
    
    # Clear log file at startup
    try:
        with open(LOG_FILE, "w") as f:
            f.write(f"# Attacker Server Log - Started {datetime.now().isoformat()}\n")
            f.write("# FOR EDUCATIONAL PURPOSES ONLY\n\n")
    except Exception as e:
        print(f"❌ Warning: Could not initialize log file: {e}")
    
    try:
        with socketserver.TCPServer(("", PORT), AttackerRequestHandler) as httpd:
            print("✅ Server ready for incoming requests")
            print("   Press Ctrl+C to stop")
            print()
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n🛑 Server stopped by user")
    except Exception as e:
        print(f"❌ Server error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
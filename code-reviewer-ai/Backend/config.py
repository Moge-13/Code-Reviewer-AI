import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    GEMINI_API_KEY = os.getenv('GEMINI_API_KEY')
    UPLOAD_FOLDER = '../frontend/uploads'
    MAX_CONTENT_LENGTH = 50 * 1024 * 1024  # 50MB max file size
    
    # Supported file extensions including .ipynb
    ALLOWED_EXTENSIONS = {
        'c', 'cpp', 'cc', 'cxx', 'h', 'hpp',  # C/C++
        'py', 'pyw', 'ipynb',  # Python including Jupyter notebooks
        'java',  # Java
        'php',  # PHP
        'ts', 'tsx',  # TypeScript
        'kt', 'kts',  # Kotlin
        'rb',  # Ruby
        'dockerfile', 'docker',  # Docker
        'dart',  # Dart
        'sql',  # SQL
        'json',  # JSON
        'yaml', 'yml',  # YAML
        'js', 'jsx',  # JavaScript
        'html', 'css'  # Web files
    }

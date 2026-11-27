from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import google.generativeai as genai
import os
import json
from werkzeug.utils import secure_filename
from config import Config

app = Flask(__name__)
app.config.from_object(Config)
CORS(app)

# Configure Gemini AI
genai.configure(api_key=Config.GEMINI_API_KEY)
model = genai.GenerativeModel('gemini-2.0-flash')

def extract_code_from_notebook(notebook_content):
    """Extract code cells from Jupyter notebook JSON with enhanced error handling"""
    try:
        notebook_data = json.loads(notebook_content)
        code_cells = []
        
        # Check if it's a valid notebook
        if 'cells' not in notebook_data:
            raise ValueError("Not a valid Jupyter notebook format")
        
        for i, cell in enumerate(notebook_data.get('cells', [])):
            if cell.get('cell_type') == 'code':
                # Join source lines
                source = cell.get('source', [])
                if isinstance(source, list):
                    code = ''.join(source)
                else:
                    code = str(source)
                
                # Skip empty cells and comment-only cells
                code = code.strip()
                if code and not code.startswith('#'):
                    code_cells.append(f"# Cell {i + 1}\n{code}")
        
        if not code_cells:
            raise ValueError("No executable code found in notebook")
        
        # Combine all code cells with clear separation
        combined_code = '\n\n# --- Next Cell ---\n\n'.join(code_cells)
        return combined_code
        
    except json.JSONDecodeError:
        raise ValueError("Invalid JSON format - not a valid notebook")
    except Exception as e:
        raise ValueError(f"Error processing notebook: {str(e)}")

def get_language_from_extension(filename):
    """Detect programming language from file extension"""
    ext = filename.rsplit('.', 1)[1].lower()
    language_map = {
        'py': 'Python', 'pyw': 'Python', 'ipynb': 'Python',  # Added ipynb -> Python
        'java': 'Java',
        'cpp': 'C++', 'cc': 'C++', 'cxx': 'C++', 'hpp': 'C++',
        'c': 'C', 'h': 'C',
        'php': 'PHP',
        'ts': 'TypeScript', 'tsx': 'TypeScript',
        'js': 'JavaScript', 'jsx': 'JavaScript',
        'kt': 'Kotlin', 'kts': 'Kotlin',
        'rb': 'Ruby',
        'dockerfile': 'Docker', 'docker': 'Docker',
        'dart': 'Dart',
        'sql': 'SQL',
        'json': 'JSON',
        'yaml': 'YAML', 'yml': 'YAML',
        'html': 'HTML',
        'css': 'CSS'
    }
    return language_map.get(ext, 'Unknown')

def create_enhanced_prompt(code, language):
    """Create optimized prompt for Gemini AI with better structure"""
    return f"""You are an expert code reviewer and software engineer. Analyze the following {language} code comprehensively.

CODE TO ANALYZE:
{code}

Provide your analysis in the following JSON format:

{{
    "explanation": "Clear explanation of what this {language} code does, its purpose, and how it works",
    "logic_breakdown": [
        "Step-by-step breakdown of the code logic",
        "Explain each major section or function"
    ],
    "antipatterns": [
        {{
            "pattern": "Name of anti-pattern found",
            "description": "Why this is problematic",
            "location": "Where in the code this occurs",
            "severity": "High/Medium/Low"
        }}
    ],
    "improvements": [
        {{
            "category": "Performance/Readability/Security/Best Practices",
            "suggestion": "Specific improvement suggestion",
            "reasoning": "Why this improvement is beneficial",
            "priority": "high/medium/low"
        }}
    ],
    "improved_code": "Complete improved version of the code with all suggested changes applied",
    "code_quality_score": "Score out of 10 with brief justification",
    "best_practices": [
        "Best practices this code follows or should follow"
    ]
}}

REQUIREMENTS:
- Analyze the actual code provided above
- If no issues found, use empty arrays for antipatterns/improvements  
- Provide constructive, specific feedback based on the actual code
- Ensure the improved_code contains meaningful improvements
- Make sure the JSON is valid and complete"""

@app.route('/')
def index():
    """Serve the main HTML page"""
    try:
        return send_from_directory('../frontend', 'index.html')
    except Exception as e:
        return f"Error loading page: {str(e)}", 404

@app.route('/<path:filename>')
def serve_static(filename):
    """Serve static files (CSS, JS, etc.)"""
    try:
        return send_from_directory('../frontend', filename)
    except Exception as e:
        return f"File not found: {filename}", 404

@app.route('/api/review-code', methods=['POST'])
def review_code():
    """Main endpoint for code review analysis"""
    try:
        data = request.get_json()
        code = data.get('code', '').strip() if data else ''
        language = data.get('language', 'Unknown') if data else 'Unknown'
        
        print(f"🔍 Analyzing {language} code ({len(code)} characters)...")
        print(f"📋 Code preview: {code[:150]}...")
        
        # Validate input
        if not code:
            return jsonify({'error': 'No code provided'}), 400
        
        if len(code) > 10000000:
            return jsonify({'error': 'Code too long (max 10000000 characters)'}), 400
        
        # Create prompt
        prompt = create_enhanced_prompt(code, language)
        
        try:
            response = model.generate_content(prompt)
            response_text = response.text.strip()
            print(f"✅ AI Response length: {len(response_text)}")
            
        except Exception as api_error:
            print(f"❌ Gemini API Error: {str(api_error)}")
            return jsonify({
                'error': f'AI service error: {str(api_error)}',
                'details': 'Please check your API key and try again'
            }), 500
        
        # Parse JSON response
        try:
            # Clean response text
            if response_text.startswith('```'):
                response_text = response_text[7:]
            if response_text.endswith('```'):
                response_text = response_text[:-3]
            
            review_data = json.loads(response_text.strip())
            
            # Ensure required fields with defaults
            required_fields = {
                'explanation': 'Code analysis completed',
                'logic_breakdown': ['Analysis provided in explanation section'],
                'antipatterns': [],
                'improvements': [],
                'improved_code': code,
                'code_quality_score': 'Analysis completed',
                'best_practices': ['Follow standard coding conventions']
            }
            
            for field, default in required_fields.items():
                if field not in review_data or not review_data[field]:
                    review_data[field] = default
            
            print("✅ Analysis completed successfully")
            
            return jsonify({
                'success': True,
                'review': review_data,
                'original_language': language,
                'code_length': len(code)
            })
            
        except json.JSONDecodeError:
            print("⚠️ JSON parsing failed, using fallback response")
            fallback_response = {
                'explanation': response_text,
                'logic_breakdown': ['Analysis provided in text format above'],
                'antipatterns': [],
                'improvements': [{
                    'category': 'Code Review',
                    'suggestion': 'Review the detailed analysis above',
                    'reasoning': 'AI provided comprehensive feedback in text format',
                    'priority': 'medium'
                }],
                'improved_code': code,
                'code_quality_score': 'Analysis completed (text format)',
                'best_practices': ['Review the detailed analysis provided above'],
                'raw_response': response_text
            }
            
            return jsonify({
                'success': True,
                'review': fallback_response,
                'original_language': language
            })
            
    except Exception as e:
        print(f"💥 Unexpected error: {str(e)}")
        return jsonify({
            'error': f'Server error: {str(e)}',
            'details': 'An unexpected error occurred during analysis'
        }), 500

@app.route('/api/upload-file', methods=['POST'])
def upload_file():
    """Handle file upload for code analysis with enhanced notebook support"""
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not allowed_file(file.filename):
            supported_ext = ', '.join(Config.ALLOWED_EXTENSIONS)
            return jsonify({
                'error': f'File type not supported. Supported: {supported_ext}'
            }), 400
        
        filename = secure_filename(file.filename)
        content = file.read().decode('utf-8')
        language = get_language_from_extension(filename)
        
        print(f"📁 File uploaded: {filename}")
        print(f"🏷️ Initial language detection: {language}")
        
        # Special handling for Jupyter notebooks
        if filename.lower().endswith('.ipynb'):
            try:
                print("📓 Processing Jupyter notebook...")
                extracted_code = extract_code_from_notebook(content)
                
                if not extracted_code:
                    return jsonify({'error': 'No executable code found in notebook'}), 400
                
                content = extracted_code
                language = 'Python'  # Force Python for notebooks
                print(f"✅ Notebook processed: extracted {len(content)} chars of Python code")
                
            except ValueError as e:
                print(f"❌ Notebook processing error: {str(e)}")
                return jsonify({'error': str(e)}), 400
        
        return jsonify({
            'success': True,
            'content': content,
            'filename': filename,
            'language': language,
            'file_type': 'jupyter_notebook' if filename.lower().endswith('.ipynb') else 'regular_file',
            'file_size': len(content)
        })
        
    except UnicodeDecodeError:
        return jsonify({'error': 'File encoding not supported (use UTF-8)'}), 400
    except Exception as e:
        print(f"💥 Upload error: {str(e)}")
        return jsonify({'error': f'Error processing file: {str(e)}'}), 500

def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in Config.ALLOWED_EXTENSIONS

@app.route('/api/supported-languages', methods=['GET'])
def get_supported_languages():
    """Return list of supported programming languages"""
    languages = [
        'Python', 'JavaScript', 'Java', 'C++', 'C', 'PHP', 'TypeScript',
        'Kotlin', 'Ruby', 'Docker', 'Dart', 'SQL', 'JSON', 'YAML', 'HTML', 'CSS'
    ]
    return jsonify({
        'languages': languages,
        'total_count': len(languages),
        'supported_extensions': list(Config.ALLOWED_EXTENSIONS)
    })

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'service': 'AI Code Reviewer & Explainer',
        'version': '2.0.0',
        'features': [
            'Automatic language detection',
            'Anti-pattern detection', 
            'Code improvement suggestions',
            'Jupyter notebook support',
            '15+ programming languages'
        ],
        'gemini_configured': bool(Config.GEMINI_API_KEY)
    })

if __name__ == '__main__':
    # Create uploads directory
    try:
        os.makedirs('../frontend/uploads', exist_ok=True)
    except Exception:
        pass
    
    # Print startup information
    print("🚀 Starting AI Code Reviewer & Explainer v2.0...")
    print("🌟 Features:")
    print("   ✅ Automatic language detection (no manual selection)")
    print("   ✅ Anti-pattern detection with severity levels") 
    print("   ✅ Code improvement suggestions")
    print("   ✅ Jupyter notebook support (.ipynb)")
    print("   ✅ Clear & New functionality")
    print("   ✅ Copy improved code")
    print("   ✅ 15+ programming languages")
    print("   ✅ Enhanced Python vs Kotlin detection")
    
    # Check API key
    if not Config.GEMINI_API_KEY:
        print("⚠️  WARNING: GEMINI_API_KEY not found!")
        print("   Add your API key to backend/.env file")
    else:
        print("✅ Gemini API configured")
    
    print("\n" + "="*60)
    print("🌐 Server URLs:")
    print("   Local:    http://127.0.0.1:5000")
    print("   Network:  http://localhost:5000")
    print("="*60 + "\n")
    
    app.run(debug=True, host='0.0.0.0', port=5000, threaded=True)

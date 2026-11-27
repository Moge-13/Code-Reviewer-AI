class CodeReviewer {
    constructor() {
        this.currentLanguage = 'Unknown';
        this.initializeElements();
        this.attachEventListeners();
        this.setupLanguageDetection();
    }

    initializeElements() {
        this.codeInput = document.getElementById('codeInput');
        this.fileInput = document.getElementById('fileInput');
        this.reviewBtn = document.getElementById('reviewBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.loading = document.getElementById('loading');
        this.results = document.getElementById('results');
        this.detectedLanguageDisplay = document.getElementById('detectedLanguageDisplay');
        this.languageDetection = document.getElementById('languageDetection');
        this.copyBtn = document.getElementById('copyImprovedCode');
    }

    attachEventListeners() {
        this.reviewBtn.addEventListener('click', () => this.reviewCode());
        this.clearBtn.addEventListener('click', () => this.clearAll());
        this.fileInput.addEventListener('change', (e) => this.handleFileUpload(e));
        this.copyBtn.addEventListener('click', () => this.copyImprovedCode());
        
        // Keyboard shortcuts
        this.codeInput.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'Enter') {
                this.reviewCode();
            }
            if (e.ctrlKey && e.key === 'Delete') {
                this.clearAll();
            }
        });
    }

    setupLanguageDetection() {
        // Detect language on code input change with debouncing
        let timeout;
        this.codeInput.addEventListener('input', () => {
            clearTimeout(timeout);
            timeout = setTimeout(() => {
                this.detectLanguageFromCode();
            }, 500); // 500ms debounce
        });
    }

    detectLanguageFromCode() {
        const code = this.codeInput.value.trim();
        if (!code) {
            this.updateLanguageDisplay('Language will be auto-detected', false);
            this.currentLanguage = 'Unknown';
            return 'Unknown';
        }

        const detectedLanguage = this.analyzeCodeLanguage(code);
        this.currentLanguage = detectedLanguage;
        this.updateLanguageDisplay(`Detected: ${detectedLanguage}`, true);
        return detectedLanguage;
    }

    analyzeCodeLanguage(code) {
        // Enhanced language detection with weighted scoring
        const patterns = {
            'Python': {
                strong: [
                    /^(\s*)(def |class |import |from |print\(|if __name__ == ['"]__main__['"])/m,
                    /@\w+/g, // decorators
                    /:\s*$/m, // colon at end of line
                    /^\s*(#.*|'''|"""|def |class |import |from |print\()/m
                ],
                medium: [
                    /\b(print|def|class|import|from|if|else|elif|for|while|try|except|with|lambda|range|len)\b/g,
                    /\bprint\(/g,
                    /\brange\(/g,
                    /except\s+\w+:/g,
                    /\bself\b/g
                ],
                weak: [
                    /^\s*#/m, // comments
                    /\b__\w+__\b/g, // dunder methods
                    /indent|indentation/i
                ]
            },
            'Kotlin': {
                strong: [
                    /^\s*(fun |class |interface |object |package |import )/m,
                    /\bfun\s+\w+\(/g,
                    /\b(val|var)\s+\w+/g
                ],
                medium: [
                    /\b(fun|class|interface|object|when|is|data|sealed)\b/g,
                    /\bprintln\(/g,
                    /:\s*\w+\??/g, // type annotations
                    /\?\./g // safe call operator
                ],
                weak: [
                    /\b(String|Int|Boolean|Double|Float)\b/g
                ]
            },
            'JavaScript': {
                strong: [
                    /^\s*(function |const |let |var |=>|console\.log|document\.|window\.)/m,
                    /\b(function|const|let|var|console|document|window)\b/g,
                    /\$\{.*\}/g // template literals
                ],
                medium: [
                    /(===|!==|\.length|\.push\(|\.pop\(|\.map\(|\.filter\()/g,
                    /\b(addEventListener|getElementById|querySelector)\b/g
                ],
                weak: [
                    /\/\/.*$/m // single line comments
                ]
            },
            'Java': {
                strong: [
                    /^\s*(public|private|protected|class|interface|package|import)/m,
                    /\b(public|private|protected|static|void|class|interface)\b/g,
                    /(System\.out\.println|public static void main)/g
                ],
                medium: [
                    /\b(extends|implements|String|int|boolean|new)\b/g,
                    /@Override|@Deprecated/g
                ],
                weak: []
            },
            'JSON': {
                strong: [
                    /^\s*[\[{]/,
                    /^[\s\[\{]*"[\w\s]+":/m,
                    /"cells":\s*\[/g, // Jupyter notebook specific
                    /"nbformat":\s*\d+/g // Jupyter notebook specific
                ],
                medium: [
                    /"[^"]*":\s*[{\[\"]/, // key-value pairs
                    /\{[\s\S]*"[\w\s]+":\s*[\[\{"][\s\S]*\}/
                ],
                weak: []
            }
        };

        // Special case: Check if it's a Jupyter notebook JSON
        if (this.isJupyterNotebook(code)) {
            return 'Python'; // Jupyter notebooks are Python
        }

        let bestMatch = 'Unknown';
        let maxScore = 0;

        for (const [language, langPatterns] of Object.entries(patterns)) {
            let score = 0;
            
            // Strong patterns (weight: 3)
            for (const pattern of langPatterns.strong) {
                const matches = code.match(pattern);
                if (matches) {
                    score += matches.length * 3;
                }
            }
            
            // Medium patterns (weight: 2)  
            for (const pattern of langPatterns.medium) {
                const matches = code.match(pattern);
                if (matches) {
                    score += matches.length * 2;
                }
            }
            
            // Weak patterns (weight: 1)
            for (const pattern of langPatterns.weak) {
                const matches = code.match(pattern);
                if (matches) {
                    score += matches.length * 1;
                }
            }
            
            if (score > maxScore) {
                maxScore = score;
                bestMatch = language;
            }
        }

        // Fallback detection for edge cases
        if (maxScore < 3) {
            return this.fallbackLanguageDetection(code);
        }

        return bestMatch;
    }

    // Detect Jupyter notebooks specifically
    isJupyterNotebook(code) {
        const jupyterIndicators = [
            /"nbformat":/,
            /"nbformat_minor":/,
            /"cells":\s*\[/,
            /"cell_type":\s*"code"/,
            /"metadata":\s*\{.*"colab"/,
            /"kernelspec":\s*\{/
        ];
        
        return jupyterIndicators.some(pattern => pattern.test(code));
    }

    // Fallback detection method
    fallbackLanguageDetection(code) {
        const codeStr = code.toLowerCase();
        
        if (codeStr.includes('def ') || codeStr.includes('import ') || codeStr.includes('print(')) {
            return 'Python';
        }
        if (codeStr.includes('fun ') || codeStr.includes('val ') || codeStr.includes('var ')) {
            return 'Kotlin';
        }
        if (codeStr.includes('function ') || codeStr.includes('const ')) {
            return 'JavaScript';
        }
        if (codeStr.includes('public class') || codeStr.includes('public static void main')) {
            return 'Java';
        }
        
        return 'Unknown';
    }

    detectLanguageFromFilename(filename) {
        const ext = filename.toLowerCase().split('.').pop();
        const extensionMap = {
            'py': 'Python',
            'ipynb': 'Python',  // Jupyter notebook support
            'js': 'JavaScript', 
            'jsx': 'JavaScript',
            'java': 'Java',
            'cpp': 'C++', 'cc': 'C++', 'cxx': 'C++', 'hpp': 'C++',
            'c': 'C', 'h': 'C',
            'php': 'PHP',
            'rb': 'Ruby',
            'ts': 'TypeScript', 'tsx': 'TypeScript',
            'kt': 'Kotlin',
            'sql': 'SQL',
            'html': 'HTML', 'htm': 'HTML',
            'css': 'CSS',
            'json': 'JSON',
            'yaml': 'YAML', 'yml': 'YAML',
            'dockerfile': 'Docker'
        };
        
        return extensionMap[ext] || 'Unknown';
    }

    updateLanguageDisplay(text, detected = false) {
        this.detectedLanguageDisplay.innerHTML = `<i class="fas fa-${detected ? 'check' : 'search'}"></i> ${text}`;
        this.languageDetection.classList.toggle('language-detected', detected);
    }

    async handleFileUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        try {
            const content = await this.readFile(file);
            this.codeInput.value = content;
            
            // Enhanced language detection for uploaded files
            let detectedLanguage;
            
            // Special handling for .ipynb files
            if (file.name.toLowerCase().endsWith('.ipynb')) {
                detectedLanguage = 'Python';
                this.updateLanguageDisplay(`Python Notebook (${file.name})`, true);
            } else {
                // Try filename detection first
                const fileLanguage = this.detectLanguageFromFilename(file.name);
                if (fileLanguage !== 'Unknown') {
                    detectedLanguage = fileLanguage;
                    this.updateLanguageDisplay(`${fileLanguage} (${file.name})`, true);
                } else {
                    // Fall back to content analysis
                    detectedLanguage = this.analyzeCodeLanguage(content);
                    this.updateLanguageDisplay(`${detectedLanguage} (detected from content)`, true);
                }
            }
            
            this.currentLanguage = detectedLanguage;
            this.showToast(`File loaded: ${file.name} (${detectedLanguage})`, 'success');
            
        } catch (error) {
            this.showToast(`Error loading file: ${error.message}`, 'error');
        }
    }

    readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = e => resolve(e.target.result);
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsText(file);
        });
    }

    async reviewCode() {
        const code = this.codeInput.value.trim();
        const detectedLanguage = this.currentLanguage || this.detectLanguageFromCode();
        
        console.log('🔍 Starting code review:', {
            codeLength: code.length,
            language: detectedLanguage
        });
        
        if (!code) {
            this.showToast('Please enter some code to review', 'warning');
            return;
        }

        if (detectedLanguage === 'Unknown') {
            this.showToast('Could not detect programming language. Please check your code.', 'warning');
            return;
        }

        this.setLoading(true);
        this.hideResults();

        try {
            const requestData = {
                code: code,
                language: detectedLanguage
            };
            
            const response = await fetch('/api/review-code', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestData)
            });

            const data = await response.json();
            console.log('📊 Analysis response:', data);

            if (data.success) {
                this.displayResults(data.review, detectedLanguage);
                this.showToast(`✅ Analysis completed for ${detectedLanguage}!`, 'success');
            } else {
                this.showToast(data.error || 'Error analyzing code', 'error');
            }
        } catch (error) {
            console.error('❌ Request failed:', error);
            this.showToast('Network error: ' + error.message, 'error');
        } finally {
            this.setLoading(false);
        }
    }

    displayResults(review, language) {
        // Quality Score
        document.getElementById('qualityScore').textContent = review.code_quality_score || 'N/A';

        // Explanation
        document.getElementById('explanation').innerHTML = this.formatText(review.explanation);

        // Logic Breakdown
        const logicList = this.createList(review.logic_breakdown);
        const logicContainer = document.getElementById('logicBreakdown');
        logicContainer.innerHTML = '';
        logicContainer.appendChild(logicList);

        // Anti-patterns
        this.displayAntipatterns(review.antipatterns);

        // Improvements
        this.displayImprovements(review.improvements);

        // Best Practices
        const practicesList = this.createList(review.best_practices);
        const practicesContainer = document.getElementById('bestPractices');
        practicesContainer.innerHTML = '';
        practicesContainer.appendChild(practicesList);

        // Improved Code
        this.displayImprovedCode(review.improved_code, language);

        this.showResults();
    }

    displayAntipatterns(antipatterns) {
        const container = document.getElementById('antipatterns');
        container.innerHTML = '';

        if (!antipatterns || antipatterns.length === 0) {
            container.innerHTML = '<div class="no-issues">✅ No anti-patterns detected! Your code follows good practices.</div>';
            return;
        }

        antipatterns.forEach(pattern => {
            const div = document.createElement('div');
            div.className = 'antipattern-item';
            
            const severityClass = `severity-${(pattern.severity || 'medium').toLowerCase()}`;
            
            div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
                    <div class="pattern-name">
                        <i class="fas fa-bug"></i>
                        ${this.escapeHtml(pattern.pattern || 'Anti-pattern')}
                    </div>
                    <span class="antipattern-severity ${severityClass}">${pattern.severity || 'Medium'}</span>
                </div>
                <p><strong>Issue:</strong> ${this.escapeHtml(pattern.description || 'No description provided')}</p>
                ${pattern.location ? `<p><strong>Location:</strong> ${this.escapeHtml(pattern.location)}</p>` : ''}
            `;
            
            container.appendChild(div);
        });
    }

    displayImprovements(improvements) {
        const container = document.getElementById('improvements');
        container.innerHTML = '';

        if (!improvements || improvements.length === 0) {
            container.innerHTML = '<div class="no-issues">✅ No specific improvements needed! Your code follows good practices.</div>';
            return;
        }

        improvements.forEach(improvement => {
            const div = document.createElement('div');
            const priority = (improvement.priority || 'medium').toLowerCase();
            div.className = `improvement-item improvement-${priority}`;
            
            div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px;">
                    <div class="suggestion">
                        <i class="fas fa-lightbulb"></i>
                        ${this.escapeHtml(improvement.suggestion || 'No suggestion provided')}
                    </div>
                    <span class="improvement-category">${priority.toUpperCase()}</span>
                </div>
                <p><strong>Reasoning:</strong> ${this.escapeHtml(improvement.reason || improvement.reasoning || 'No reasoning provided')}</p>
            `;
            
            container.appendChild(div);
        });
    }

    displayImprovedCode(code, language) {
        const codeElement = document.querySelector('#improvedCode code');
        const languageTag = document.getElementById('improvedLanguage');
        
        languageTag.textContent = language || 'Code';
        codeElement.textContent = code || 'No improved code provided';
        
        // Apply syntax highlighting if Prism is available
        if (window.Prism) {
            Prism.highlightElement(codeElement);
        }
    }

    copyImprovedCode() {
        const codeElement = document.querySelector('#improvedCode code');
        const text = codeElement.textContent;
        
        navigator.clipboard.writeText(text).then(() => {
            const btn = this.copyBtn;
            const originalText = btn.innerHTML;
            
            btn.innerHTML = '<i class="fas fa-check"></i> Copied!';
            btn.classList.add('copied');
            
            setTimeout(() => {
                btn.innerHTML = originalText;
                btn.classList.remove('copied');
            }, 2000);
            
            this.showToast('Code copied to clipboard!', 'success');
        }).catch(err => {
            console.error('Failed to copy code:', err);
            this.showToast('Failed to copy code', 'error');
        });
    }

    createList(items) {
        const ul = document.createElement('ul');
        
        if (!items || items.length === 0) {
            const li = document.createElement('li');
            li.textContent = 'No information available';
            ul.appendChild(li);
            return ul;
        }
        
        items.forEach(item => {
            const li = document.createElement('li');
            li.innerHTML = this.formatText(item);
            ul.appendChild(li);
        });
        
        return ul;
    }

    formatText(text) {
        if (!text) return 'No information available';
        
        return this.escapeHtml(text)
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`(.*?)`/g, '<code>$1</code>')
            .replace(/\n/g, '<br>');
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    setLoading(isLoading) {
        this.reviewBtn.disabled = isLoading;
        this.clearBtn.disabled = isLoading;
        this.loading.classList.toggle('hidden', !isLoading);
        
        if (isLoading) {
            this.reviewBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
        } else {
            this.reviewBtn.innerHTML = '<i class="fas fa-search"></i> Review Code';
        }
    }

    showResults() {
        this.results.classList.remove('hidden');
        this.results.scrollIntoView({ behavior: 'smooth' });
    }

    hideResults() {
        this.results.classList.add('hidden');
        // Clear previous results
        document.getElementById('explanation').innerHTML = '';
        document.getElementById('logicBreakdown').innerHTML = '';
        document.getElementById('antipatterns').innerHTML = '';
        document.getElementById('improvements').innerHTML = '';
        document.getElementById('bestPractices').innerHTML = '';
    }

    clearAll() {
        // Clear editor
        this.codeInput.value = '';
        
        // Reset language detection
        this.currentLanguage = 'Unknown';
        this.updateLanguageDisplay('Language will be auto-detected', false);
        
        // Clear file input
        this.fileInput.value = '';
        
        // Hide results
        this.hideResults();
        
        // Focus on editor
        this.codeInput.focus();
        
        this.showToast('✅ Everything cleared! Ready for new code.', 'success');
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        
        container.appendChild(toast);
        
        // Remove toast after 4 seconds
        setTimeout(() => {
            if (container.contains(toast)) {
                container.removeChild(toast);
            }
        }, 4000);
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 AI Code Reviewer & Explainer initialized');
    new CodeReviewer();
});

class BHSPDFSearch {
    constructor() {
        this.currentTab = 'search';
        this.pdfs = [];
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadPDFs();
    }

    setupEventListeners() {
        // Tab switching
        document.getElementById('searchTab').addEventListener('click', () => this.switchTab('search'));
        document.getElementById('adminTab').addEventListener('click', () => this.switchTab('admin'));

        // Search functionality
        document.getElementById('searchBtn').addEventListener('click', () => this.performSearch());
        document.getElementById('searchInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.performSearch();
        });

        // Upload functionality
        document.getElementById('uploadBtn').addEventListener('click', () => this.handleFileSelect());
        
        // File input change handler
        document.getElementById('pdfUpload').addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                this.uploadFile(e.target.files[0]);
            }
        });
        
        // Drag and drop
        const uploadArea = document.querySelector('.border-dashed');
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('border-blue-500', 'bg-blue-50');
        });
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('border-blue-500', 'bg-blue-50');
        });
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('border-blue-500', 'bg-blue-50');
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.uploadFile(files[0]);
            }
        });
    }

    async handleFileSelect() {
        try {
            // Use Electron API if available, otherwise fall back to file input
            if (window.electronAPI) {
                const filePath = await window.electronAPI.selectPDF();
                if (filePath) {
                    // For now, just use the file input as fallback since Electron file handling is complex
                    // This ensures we get the actual file data
                    document.getElementById('pdfUpload').click();
                }
            } else {
                // Fallback to file input
                document.getElementById('pdfUpload').click();
            }
        } catch (error) {
            console.error('File selection error:', error);
            this.showNotification('File selection failed', 'error');
        }
    }

    switchTab(tab) {
        this.currentTab = tab;
        
        // Update tab buttons
        document.querySelectorAll('.nav-tab').forEach(btn => {
            btn.classList.remove('bg-blue-700', 'text-white');
            btn.classList.add('text-blue-200', 'hover:bg-blue-700');
        });
        
        if (tab === 'search') {
            document.getElementById('searchTab').classList.add('bg-blue-700', 'text-white');
            document.getElementById('searchTab').classList.remove('text-blue-200', 'hover:bg-blue-700');
            document.getElementById('searchInterface').classList.remove('hidden');
            document.getElementById('adminInterface').classList.add('hidden');
        } else {
            document.getElementById('adminTab').classList.add('bg-blue-700', 'text-white');
            document.getElementById('adminTab').classList.remove('text-blue-200', 'hover:bg-blue-700');
            document.getElementById('adminInterface').classList.remove('hidden');
            document.getElementById('searchInterface').classList.add('hidden');
        }
    }

    async loadPDFs() {
        try {
            const response = await fetch('/api/pdfs');
            const data = await response.json();
            this.pdfs = data.pdfs || [];
            this.updatePDFFilter();
            this.updatePDFList();
        } catch (error) {
            console.error('Failed to load PDFs:', error);
            this.showNotification('Failed to load PDFs', 'error');
        }
    }

    updatePDFFilter() {
        const filter = document.getElementById('pdfFilter');
        filter.innerHTML = '<option value="">All PDFs</option>';
        
        this.pdfs.forEach(pdf => {
            const option = document.createElement('option');
            option.value = pdf.id;
            option.textContent = pdf.title || pdf.filename;
            filter.appendChild(option);
        });
    }

    updatePDFList() {
        const list = document.getElementById('pdfList');
        list.innerHTML = '';

        if (this.pdfs.length === 0) {
            list.innerHTML = '<p class="text-gray-500 text-center py-8">No PDFs uploaded yet</p>';
            return;
        }

        this.pdfs.forEach(pdf => {
            const item = document.createElement('div');
            item.className = 'flex items-center justify-between p-4 border border-gray-200 rounded-lg';
            item.innerHTML = `
                <div class="flex items-center space-x-4">
                    <i class="fas fa-file-pdf text-red-500 text-xl"></i>
                    <div>
                        <h4 class="font-medium text-gray-900">${pdf.title || pdf.filename}</h4>
                        <p class="text-sm text-gray-500">
                            ${pdf.page_count} pages • Uploaded ${new Date(pdf.uploaded_at).toLocaleDateString()}
                            ${pdf.processed ? '<span class="text-green-600 ml-2">✓ Processed</span>' : '<span class="text-yellow-600 ml-2">⏳ Processing</span>'}
                        </p>
                    </div>
                </div>
                <button onclick="app.deletePDF('${pdf.id}')" class="text-red-600 hover:text-red-800">
                    <i class="fas fa-trash"></i>
                </button>
            `;
            list.appendChild(item);
        });
    }

    async performSearch() {
        const query = document.getElementById('searchInput').value.trim();
        const pdfFilter = document.getElementById('pdfFilter').value;
        
        if (!query) {
            this.showNotification('Please enter a search term', 'warning');
            return;
        }

        this.showLoading(true);
        
        try {
            let url = `/api/search?q=${encodeURIComponent(query)}`;
            if (pdfFilter) {
                url += `&pdfId=${pdfFilter}`;
            }
            
            const response = await fetch(url);
            const data = await response.json();
            
            this.displaySearchResults(data);
        } catch (error) {
            console.error('Search failed:', error);
            this.showNotification('Search failed', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    displaySearchResults(data) {
        const resultsDiv = document.getElementById('searchResults');
        const resultsList = document.getElementById('resultsList');
        const resultCount = document.getElementById('resultCount');
        
        resultCount.textContent = `${data.total} results found`;
        resultsDiv.classList.remove('hidden');
        
        if (data.results.length === 0) {
            resultsList.innerHTML = '<p class="text-gray-500 text-center py-8">No results found</p>';
            return;
        }

        resultsList.innerHTML = '';
        
        data.results.forEach(result => {
            const resultItem = document.createElement('div');
            resultItem.className = 'border border-gray-200 rounded-lg p-4 hover:bg-gray-50';
            resultItem.innerHTML = `
                <div class="flex justify-between items-start mb-2">
                    <h4 class="font-medium text-blue-600">${result.pdfTitle}</h4>
                    <span class="text-sm text-gray-500">Page ${result.pageNum}</span>
                </div>
                <p class="text-gray-700 text-sm leading-relaxed">${this.highlightText(result.text, data.query)}</p>
                <div class="mt-2 text-xs text-gray-500">
                    Relevance: ${Math.round(result.score * 100)}%
                </div>
            `;
            resultsList.appendChild(resultItem);
        });
    }

    highlightText(text, query) {
        if (!query) return text;
        const regex = new RegExp(`(${query})`, 'gi');
        return text.replace(regex, '<span class="search-highlight">$1</span>');
    }

    async uploadFile(file) {
        if (!file.name.toLowerCase().endsWith('.pdf')) {
            this.showNotification('Please select a PDF file', 'warning');
            return;
        }

        const formData = new FormData();
        formData.append('pdf', file);

        this.showUploadProgress(true);

        try {
            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();
            
            if (response.ok) {
                this.showNotification('PDF uploaded successfully and is being processed', 'success');
                // Reload PDFs after a short delay to show the new upload
                setTimeout(() => this.loadPDFs(), 2000);
            } else {
                this.showNotification(data.error || 'Upload failed', 'error');
            }
        } catch (error) {
            console.error('Upload failed:', error);
            this.showNotification('Upload failed', 'error');
        } finally {
            this.showUploadProgress(false);
        }
    }

    async deletePDF(pdfId) {
        if (!confirm('Are you sure you want to delete this PDF?')) {
            return;
        }

        try {
            const response = await fetch(`/api/pdfs/${pdfId}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                this.showNotification('PDF deleted successfully', 'success');
                this.loadPDFs();
            } else {
                const data = await response.json();
                this.showNotification(data.error || 'Delete failed', 'error');
            }
        } catch (error) {
            console.error('Delete failed:', error);
            this.showNotification('Delete failed', 'error');
        }
    }

    showUploadProgress(show) {
        const progress = document.getElementById('uploadProgress');
        if (show) {
            progress.classList.remove('hidden');
            // Simulate progress
            let width = 0;
            const interval = setInterval(() => {
                width += Math.random() * 15;
                if (width > 90) width = 90;
                document.getElementById('progressBar').style.width = width + '%';
            }, 200);
            
            setTimeout(() => {
                clearInterval(interval);
                document.getElementById('progressBar').style.width = '100%';
                document.getElementById('progressText').textContent = 'Processing complete!';
            }, 3000);
        } else {
            progress.classList.add('hidden');
            document.getElementById('progressBar').style.width = '0%';
            document.getElementById('progressText').textContent = 'Processing...';
        }
    }

    showLoading(show) {
        const modal = document.getElementById('loadingModal');
        if (show) {
            modal.classList.remove('hidden');
        } else {
            modal.classList.add('hidden');
        }
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `fixed top-4 right-4 p-4 rounded-lg shadow-lg z-50 ${
            type === 'success' ? 'bg-green-500 text-white' :
            type === 'error' ? 'bg-red-500 text-white' :
            type === 'warning' ? 'bg-yellow-500 text-white' :
            'bg-blue-500 text-white'
        }`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        // Remove after 3 seconds
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }
}

// Initialize the application
const app = new BHSPDFSearch();

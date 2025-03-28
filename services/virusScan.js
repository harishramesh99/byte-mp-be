const axios = require('axios');
const s3Service = require('./s3.service');
const Product = require('../models/product.model');

// VirusTotal API configuration
const VIRUS_TOTAL_API_KEY = process.env.VIRUS_TOTAL_API_KEY;
const VIRUS_TOTAL_API_URL = 'https://www.virustotal.com/api/v3';

// Check if file already scanned by hash
exports.checkFileByHash = async (fileHash) => {
  try {
    const response = await axios.get(`${VIRUS_TOTAL_API_URL}/files/${fileHash}`, {
      headers: {
        'x-apikey': VIRUS_TOTAL_API_KEY
      }
    });
    
    return response.data;
  } catch (error) {
    if (error.response && error.response.status === 404) {
      // File not previously scanned
      return null;
    }
    throw new Error(`Error checking file hash: ${error.message}`);
  }
};

// Get a URL to upload a file to VirusTotal
exports.getUploadUrl = async () => {
  try {
    const response = await axios.get(`${VIRUS_TOTAL_API_URL}/files/upload_url`, {
      headers: {
        'x-apikey': VIRUS_TOTAL_API_KEY
      }
    });
    
    return response.data.data;
  } catch (error) {
    throw new Error(`Error getting upload URL: ${error.message}`);
  }
};

// Submit a file for scanning by URL
exports.scanUrl = async (url) => {
  try {
    const response = await axios.post(`${VIRUS_TOTAL_API_URL}/urls`, `url=${encodeURIComponent(url)}`, {
      headers: {
        'x-apikey': VIRUS_TOTAL_API_KEY,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    
    return response.data.data;
  } catch (error) {
    throw new Error(`Error submitting URL for scanning: ${error.message}`);
  }
};

// Check analysis results
exports.getAnalysisResults = async (analysisId) => {
  try {
    const response = await axios.get(`${VIRUS_TOTAL_API_URL}/analyses/${analysisId}`, {
      headers: {
        'x-apikey': VIRUS_TOTAL_API_KEY
      }
    });
    
    return response.data.data;
  } catch (error) {
    throw new Error(`Error getting analysis results: ${error.message}`);
  }
};

// Scan a file that was uploaded to S3
exports.scanS3File = async (productId) => {
  try {
    // Get the product with the file key
    const product = await Product.findById(productId);
    if (!product) {
      throw new Error('Product not found');
    }
    
    // Get a presigned URL for the file that VirusTotal can access
    const s3Url = await s3Service.getSignedDownloadUrl(product.fileKey, 'file-for-scanning');
    
    // Submit the URL for scanning
    const scanResult = await this.scanUrl(s3Url);
    
    // Update the product with the scan ID
    product.scanStatus = 'pending';
    await product.save();
    
    // Return the analysis ID for later checking
    return scanResult.id;
  } catch (error) {
    // Update product with error status
    if (productId) {
      await Product.findByIdAndUpdate(productId, { scanStatus: 'error' });
    }
    throw new Error(`Error scanning S3 file: ${error.message}`);
  }
};

// Process scan results and update product status
exports.processScanResults = async (analysisId, productId) => {
  try {
    const results = await this.getAnalysisResults(analysisId);
    
    // Get the product
    const product = await Product.findById(productId);
    if (!product) {
      throw new Error('Product not found');
    }
    
    // Process results
    if (results.attributes.status === 'completed') {
      const stats = results.attributes.stats;
      const isMalicious = stats.malicious > 0;
      
      // Update product status
      product.scanStatus = isMalicious ? 'infected' : 'clean';
      await product.save();
      
      return {
        success: true,
        isMalicious,
        stats
      };
    } else if (['queued', 'in-progress'].includes(results.attributes.status)) {
      // Still processing
      return {
        success: true,
        status: 'pending'
      };
    } else {
      // Error or other status
      product.scanStatus = 'error';
      await product.save();
      
      return {
        success: false,
        status: results.attributes.status
      };
    }
  } catch (error) {
    // Update product with error status
    if (productId) {
      await Product.findByIdAndUpdate(productId, { scanStatus: 'error' });
    }
    throw new Error(`Error processing scan results: ${error.message}`);
  }
};
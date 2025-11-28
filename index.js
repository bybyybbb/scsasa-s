const express = require('express');
const cors = require('cors');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
require('dotenv').config();

// Add stealth plugin to avoid detection
puppeteer.use(StealthPlugin());

const app = express();
const PORT = process.env.PORT || 3000;
const API_SECRET = process.env.API_SECRET;

// Middleware
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*'
}));
app.use(express.json());

// Authentication middleware
const authenticateRequest = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || authHeader !== `Bearer ${API_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

// Browser instance pool
let browserInstance = null;

async function getBrowser() {
  if (!browserInstance || !browserInstance.isConnected()) {
    console.log('Launching new browser instance...');
    browserInstance = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu'
      ]
    });
  }
  return browserInstance;
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Sync conversations endpoint
app.post('/sync-conversations', authenticateRequest, async (req, res) => {
  const { cookies, username } = req.body;

  if (!cookies || !cookies.sessionid) {
    return res.status(400).json({ error: 'Missing required cookies' });
  }

  let page = null;
  try {
    const browser = await getBrowser();
    page = await browser.newPage();

    // Set cookies
    const cookieObjects = Object.entries(cookies).map(([name, value]) => ({
      name,
      value,
      domain: '.tiktok.com',
      path: '/',
    }));

    await page.setCookie(...cookieObjects);

    // Set realistic viewport and user agent
    await page.setViewport({ width: 1920, height: 1080 });
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');

    console.log(`Navigating to TikTok messages for ${username}...`);
    
    // Navigate to messages page
    await page.goto('https://www.tiktok.com/messages', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    // Wait for conversations to load
    await page.waitForTimeout(3000);

    // Extract conversations using page.evaluate
    const conversations = await page.evaluate(() => {
      const convElements = document.querySelectorAll('[data-e2e="conversation-item"]');
      
      return Array.from(convElements).map((element, index) => {
        try {
          const usernameEl = element.querySelector('[data-e2e="conversation-username"]');
          const avatarEl = element.querySelector('img');
          const messageEl = element.querySelector('[data-e2e="conversation-last-message"]');
          const timeEl = element.querySelector('[data-e2e="conversation-time"]');
          const unreadEl = element.querySelector('[data-e2e="conversation-unread-count"]');

          return {
            conversation_id: element.getAttribute('data-conversation-id') || `conv_${Date.now()}_${index}`,
            participant_username: usernameEl?.textContent?.trim() || 'Unknown',
            participant_avatar: avatarEl?.src || null,
            last_message: messageEl?.textContent?.trim() || null,
            last_message_at: timeEl?.textContent?.trim() || null,
            unread_count: unreadEl ? parseInt(unreadEl.textContent) : 0
          };
        } catch (err) {
          console.error('Error parsing conversation element:', err);
          return null;
        }
      }).filter(conv => conv !== null);
    });

    console.log(`Found ${conversations.length} conversations`);

    await page.close();
    
    res.json({
      success: true,
      conversations,
      count: conversations.length
    });

  } catch (error) {
    console.error('Error syncing conversations:', error);
    if (page) await page.close().catch(() => {});
    
    res.status(500).json({
      error: error.message,
      details: 'Browser automation failed. Check if cookies are valid and TikTok is accessible.'
    });
  }
});

// Send message endpoint
app.post('/send-message', authenticateRequest, async (req, res) => {
  const { cookies, conversation_id, content } = req.body;

  if (!cookies || !cookies.sessionid || !conversation_id || !content) {
    return res.status(400).json({ error: 'Missing required parameters' });
  }

  let page = null;
  try {
    const browser = await getBrowser();
    page = await browser.newPage();

    // Set cookies
    const cookieObjects = Object.entries(cookies).map(([name, value]) => ({
      name,
      value,
      domain: '.tiktok.com',
      path: '/',
    }));

    await page.setCookie(...cookieObjects);

    await page.setViewport({ width: 1920, height: 1080 });
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');

    console.log(`Navigating to conversation ${conversation_id}...`);
    
    // Navigate to specific conversation
    await page.goto(`https://www.tiktok.com/messages?conversation_id=${conversation_id}`, {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    await page.waitForTimeout(2000);

    // Find message input and type message
    const inputSelector = '[data-e2e="message-input"], textarea[placeholder*="message"], textarea[placeholder*="Message"]';
    await page.waitForSelector(inputSelector, { timeout: 10000 });
    
    await page.type(inputSelector, content);
    await page.waitForTimeout(500);

    // Find and click send button
    const sendButtonSelector = '[data-e2e="send-button"], button[aria-label*="Send"], button[aria-label*="send"]';
    await page.click(sendButtonSelector);
    
    await page.waitForTimeout(2000);

    console.log('Message sent successfully');

    await page.close();
    
    res.json({
      success: true,
      message_id: `msg_${Date.now()}`,
      sent_at: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error sending message:', error);
    if (page) await page.close().catch(() => {});
    
    res.status(500).json({
      error: error.message,
      details: 'Failed to send message. Verify conversation ID and cookies are valid.'
    });
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Shutting down gracefully...');
  if (browserInstance) {
    await browserInstance.close();
  }
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`🚀 TikTok Automation Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

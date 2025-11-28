# TikTok Automation Server

A Puppeteer-based automation server for TikTok message management.

## Prerequisites

- Node.js 18+ installed
- A server or hosting platform (Railway, Render, Heroku, etc.)

## Local Development

1. Install dependencies:
```bash
cd automation-server
npm install
```

2. Create `.env` file from example:
```bash
cp .env.example .env
```

3. Edit `.env` and set:
   - `API_SECRET` - Generate a random secure string (use a password generator)
   - `ALLOWED_ORIGINS` - Your Lovable app URL

4. Start the server:
```bash
npm run dev
```

5. Test health endpoint:
```bash
curl http://localhost:3000/health
```

## Deployment Options

### Railway (Recommended)
1. Install Railway CLI: `npm install -g @railway/cli`
2. Login: `railway login`
3. Initialize project: `railway init`
4. Deploy: `railway up`
5. Add environment variables in Railway dashboard

### Render
1. Create new Web Service on render.com
2. Connect your GitHub repo
3. Set build command: `cd automation-server && npm install`
4. Set start command: `cd automation-server && npm start`
5. Add environment variables in Render dashboard

### Heroku
1. Install Heroku CLI
2. Login: `heroku login`
3. Create app: `heroku create your-app-name`
4. Add buildpack for Puppeteer:
```bash
heroku buildpacks:add jontewks/puppeteer
```
5. Deploy: `git push heroku main`
6. Set environment variables: `heroku config:set API_SECRET=your-secret`

## Environment Variables

Required variables for deployment:

- `API_SECRET` - Secret key for API authentication
- `ALLOWED_ORIGINS` - Comma-separated list of allowed origins
- `PORT` - Port number (auto-set by most platforms)

## API Endpoints

### POST /sync-conversations
Syncs TikTok conversations using browser automation.

**Headers:**
```
Authorization: Bearer YOUR_API_SECRET
Content-Type: application/json
```

**Body:**
```json
{
  "cookies": {
    "sessionid": "...",
    "msToken": "...",
    "tt_csrf_token": "..."
  },
  "username": "tiktok_username"
}
```

### POST /send-message
Sends a message to a TikTok conversation.

**Headers:**
```
Authorization: Bearer YOUR_API_SECRET
Content-Type: application/json
```

**Body:**
```json
{
  "cookies": {
    "sessionid": "...",
    "msToken": "..."
  },
  "conversation_id": "conv_123",
  "content": "Your message text"
}
```

## Security Notes

- Keep `API_SECRET` secure and never commit it to Git
- Use HTTPS in production
- Restrict `ALLOWED_ORIGINS` to your app domain only
- Monitor server logs for suspicious activity
- TikTok may still detect and block automation - use responsibly

## Troubleshooting

### Browser won't launch
- Ensure all Puppeteer dependencies are installed
- On Linux: `apt-get install -y chromium-browser`
- Check server has enough memory (minimum 512MB)

### TikTok blocks the automation
- Ensure cookies are fresh (logged in recently)
- Use residential IP addresses if possible
- Add delays between actions
- TikTok actively fights automation - this may break

### Slow performance
- Browser automation is inherently slow (5-15 seconds per action)
- Consider implementing connection pooling
- Use headless mode in production

## Next Steps

After deploying:
1. Note your server URL (e.g., https://your-app.railway.app)
2. Save your API_SECRET
3. Update your Supabase secrets with these values

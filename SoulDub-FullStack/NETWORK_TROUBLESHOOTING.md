# Network Troubleshooting Guide

## Gemini API Connection Timeout Issues

If you're experiencing timeout errors when connecting to Google's Gemini API, try these solutions:

### 1. Check Your Internet Connection
```cmd
ping google.com
```

### 2. Check Firewall Settings
- Windows Firewall might be blocking Python
- Add Python to allowed apps in Windows Defender Firewall
- Path: `Control Panel > System and Security > Windows Defender Firewall > Allow an app`

### 3. Check Antivirus Software
- Some antivirus software blocks API connections
- Temporarily disable to test (remember to re-enable)

### 4. Use a VPN (if in restricted region)
- Some regions have restrictions on Google APIs
- Try using a VPN to a different region

### 5. Configure Proxy (if behind corporate firewall)

If you're behind a corporate proxy, set these environment variables:

**Windows CMD:**
```cmd
set HTTP_PROXY=http://proxy.company.com:8080
set HTTPS_PROXY=http://proxy.company.com:8080
```

**Windows PowerShell:**
```powershell
$env:HTTP_PROXY="http://proxy.company.com:8080"
$env:HTTPS_PROXY="http://proxy.company.com:8080"
```

**Add to .env file:**
```
HTTP_PROXY=http://proxy.company.com:8080
HTTPS_PROXY=http://proxy.company.com:8080
```

### 6. Increase Timeout (if slow connection)

Edit `backend/app/processor.py` and increase retry delays:
```python
retry_delay = 10  # Increase from 5 to 10 seconds
max_retries = 5   # Increase from 3 to 5 attempts
```

### 7. Test Gemini API Directly

Test if you can reach Gemini API:

```python
import google.generativeai as genai

genai.configure(api_key="YOUR_API_KEY")
model = genai.GenerativeModel('gemini-pro')
response = model.generate_content("Hello")
print(response.text)
```

### 8. Check DNS Resolution

Sometimes DNS issues cause timeouts:

```cmd
nslookup generativelanguage.googleapis.com
```

If this fails, try changing DNS servers:
- Google DNS: 8.8.8.8, 8.8.4.4
- Cloudflare DNS: 1.1.1.1, 1.0.0.1

### 9. Disable IPv6 (if causing issues)

Sometimes IPv6 can cause connection problems:
1. Open Network Connections
2. Right-click your network adapter
3. Properties > Uncheck "Internet Protocol Version 6 (TCP/IPv6)"

### 10. Check System Time

Incorrect system time can cause SSL/TLS errors:
- Ensure your system clock is accurate
- Sync with internet time server

## Error Messages and Solutions

### "WinError 10060: Connection attempt failed"
- **Cause:** Network timeout, firewall blocking, or slow connection
- **Solution:** Check firewall, increase timeout, use VPN

### "SSL: CERTIFICATE_VERIFY_FAILED"
- **Cause:** SSL certificate issues
- **Solution:** Update Python certificates or check system time

### "Connection refused"
- **Cause:** Proxy or firewall blocking
- **Solution:** Configure proxy settings or disable firewall temporarily

## Still Having Issues?

1. Check the backend logs for detailed error messages
2. Try using a different network (mobile hotspot)
3. Contact your network administrator if behind corporate firewall
4. Check Google Cloud Status: https://status.cloud.google.com/

## Alternative: Use Modal's Gemini Integration

If direct Gemini API access continues to fail, you can deploy the translation logic to Modal and call it remotely (similar to how TTS and BGM separation work).

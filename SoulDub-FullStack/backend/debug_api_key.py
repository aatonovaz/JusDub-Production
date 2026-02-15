import requests
import sys

URL = "http://localhost:8000/api/auth/generate-api-key"
TOKEN = "INVALID_TOKEN_FOR_TEST"

try:
    print(f"Testing {URL} with token: {TOKEN}")
    response = requests.post(URL, headers={"Authorization": f"Bearer {TOKEN}"})
    print(f"Status Code: {response.status_code}")
    print(f"Response Body: {response.text}")
except Exception as e:
    print(f"Request failed: {e}")

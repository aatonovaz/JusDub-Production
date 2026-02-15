import os
import sys

# Ensure we can import from app
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

from supabase import create_client, Client
from app.config import settings

def test_key():
    print(f"URL: {settings.supabase_url}")
    print(f"Service Role Key: {settings.supabase_service_role_key[:10]}...")
    
    try:
        supabase: Client = create_client(settings.supabase_url, settings.supabase_service_role_key)
        # Try a simple admin query
        print("Attempting to list users (requires valid Service Role Key)...")
        users = supabase.auth.admin.list_users(page=1, per_page=1)
        print("✅ Service Role Key is VALID!")
    except Exception as e:
        print(f"❌ Service Role Key seems INVALID: {e}")
        
    print("-" * 20)
    print(f"Anon Key: {settings.supabase_anon_key[:10]}...")
    try:
        supabase_anon: Client = create_client(settings.supabase_url, settings.supabase_anon_key)
        # Try a simple public query
        print("Attempting public query...")
        supabase_anon.table("profiles").select("count", count="exact").head().execute()
        print("✅ Anon Key is VALID!")
    except Exception as e:
         print(f"❌ Anon Key seems INVALID: {e}")

if __name__ == "__main__":
    test_key()

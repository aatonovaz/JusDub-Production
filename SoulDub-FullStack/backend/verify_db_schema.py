import os
import sys

# Ensure we can import from app
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

from supabase import create_client, Client
from app.config import settings

def verify_schema():
    print("Verifying 'profiles' table schema...")
    supabase: Client = create_client(settings.supabase_url, settings.supabase_service_role_key)
    
    # We can't easily "describe" table via PostgREST.
    # But we can select * from profiles limit 1 and see the keys.
    try:
        # Get one row
        res = supabase.table("profiles").select("*").limit(1).execute()
        if res.data:
            print("Found row. Keys:", res.data[0].keys())
            if "api_key" in res.data[0]:
                print("✅ 'api_key' column EXISTS.")
            else:
                print("❌ 'api_key' column MISSING in the response data.")
        else:
            print("⚠️ No data in 'profiles' table to verify columns.")
            # If no data, we can't be sure, but we can try to insert a dummy row with api_key specificially?
            # Or try to select just api_key
            try:
                print("Attempting to select 'api_key' specifically...")
                supabase.table("profiles").select("api_key").limit(1).execute()
                print("✅ 'api_key' column SELECT succeeded (it exists).")
            except Exception as e:
                print(f"❌ 'api_key' column SELECT failed: {e}")

    except Exception as e:
        print(f"Error checking schema: {e}")

if __name__ == "__main__":
    verify_schema()

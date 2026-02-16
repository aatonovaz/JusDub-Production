
import os
import sys
from dotenv import load_dotenv

# Load env from .env file
load_dotenv()

from supabase import create_client

def test_supabase():
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_ANON_KEY")
    
    print(f"URL: {url}")
    print(f"Key: {key[:10]}... (len={len(key) if key else 0})")
    
    if not url or not key:
        print("Missing credentials!")
        return

    try:
        supabase = create_client(url, key)
        print("Client initialized.")
        
        # 1. Test Storage
        print("\n--- Testing Storage ---")
        try:
            buckets = supabase.storage.list_buckets()
            print(f"Buckets: {[b.name for b in buckets]}")
            
            bucket_name = "dubbed-videos"
            if bucket_name not in [b.name for b in buckets]:
                print(f"Bucket '{bucket_name}' not found. Attempting to create...")
                try:
                    supabase.storage.create_bucket(bucket_name, options={"public": True})
                    print("Bucket created.")
                except Exception as e:
                    print(f"Bucket creation failed: {e}")
            
            # Text Upload
            print("Uploading test file...")
            res = supabase.storage.from_(bucket_name).upload("test.txt", b"Hello World", {"upsert": "true"})
            print(f"Upload result: {res}")
            
            url = supabase.storage.from_(bucket_name).get_public_url("test.txt")
            print(f"Public URL: {url}")
            
        except Exception as e:
            print(f"Storage Error: {e}")

        # 2. Test DB
        print("\n--- Testing DB (Projects) ---")
        try:
            res = supabase.table("projects").select("*").limit(5).execute()
            print(f"Projects found: {len(res.data)}")
            if len(res.data) > 0:
                print(f"Sample: {res.data[0]['name']} ({res.data[0]['id']})")
        except Exception as e:
            print(f"DB Error: {e}")

    except Exception as e:
        print(f"General Error: {e}")

if __name__ == "__main__":
    test_supabase()

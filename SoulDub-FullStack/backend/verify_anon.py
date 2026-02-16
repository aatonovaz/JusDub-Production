
import os
from dotenv import load_dotenv
from supabase import create_client
import uuid

load_dotenv()

def test_anon():
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_ANON_KEY") # Explicitly using ANON KEY
    
    print(f"Using Anon Key: {key[:10]}...")
    
    supabase = create_client(url, key)
    
    # 1. Try Insert
    print("\n--- Testing Insert (Anon) ---")
    try:
        data = {
            "id": str(uuid.uuid4()),
            "user_id": "test-user-id", # Might fail if foreign key constraint exists 
            "name": "Test Project Anon", 
            "status": "pending",
            "target_language": "Hindi"
        }
        # Note: user_id usually maps to auth.users. If RLS checks auth.uid(), this insert might fail if I'm not logged in as a user.
        # But here I am just using the Anon Key client (no user session).
        # So this checks if "Public/Anon Insert" is allowed.
        
        # If user_id is foreign key to auth.users, I can't insert a random string. 
        # I need a real user ID.
        # But I don't have one easily. 
        # I'll try to fetch a user first (if I can listing profiles?)
        
        # Actually, let's try to just sign up a dummy user or just insert and see error.
        
        res = supabase.table("projects").insert(data).execute()
        print(f"Insert Result: {res.data}")
    except Exception as e:
        print(f"Insert Error: {e}")

    # 2. Try Storage
    print("\n--- Testing Storage (Anon) ---")
    bucket = "dubbed-videos"
    try:
        # Upload
        res = supabase.storage.from_(bucket).upload("test_anon.txt", b"Anon was here", {"upsert": "true"})
        print(f"Upload Result: {res}")
        
    except Exception as e:
        print(f"Storage Error: {e}")

if __name__ == "__main__":
    test_anon()

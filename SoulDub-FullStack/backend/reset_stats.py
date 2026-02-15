import asyncio
import os
import sys

# Ensure we can import from app
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

from supabase import create_client, Client
from app.config import settings

async def reset_stats():
    print("\n--- SoulDub User Stats Restorer ---")
    user_input = input("Enter the User ID (UUID) OR Email to reset: ").strip()
    
    if not user_input:
        print("Error: Input cannot be empty.")
        return

    print(f"\nConnecting to Supabase at {settings.supabase_url}...")
    
    # Use service role key if available for admin privileges (REQUIRED for list_users)
    key = settings.supabase_service_role_key or settings.supabase_anon_key
    supabase: Client = create_client(settings.supabase_url, key)
    
    user_id = user_input
    
    try:
        # 1. Resolve Email to UUID if needed
        if "@" in user_input:
            print(f"Looking up UUID for Email: {user_input}...")
            try:
                # Attempt to use auth admin to list users
                # This requires SERVICE_ROLE_KEY to work
                # Note: list_users returns a UserList object which might contain 'users' property or be iterable
                users_response = supabase.auth.admin.list_users(page=1, per_page=1000)
                
                # Check structure of response
                users = getattr(users_response, 'users', users_response)
                
                found_user = None
                for u in users:
                    if u.email == user_input:
                        found_user = u
                        break
                
                if found_user:
                    user_id = found_user.id
                    print(f"✅ Resolved Email to UUID: {user_id}")
                else:
                    print("❌ Error: Email not found in Supabase Auth Users list.")
                    return
            except Exception as e:
                print(f"⚠️ Could not resolve email via Auth Admin: {e}")
                print("Logic: 'profiles' table does not have 'email' column, so we tried looking up via Auth Admin.")
                print("Please enter the known UUID directly to bypass this.")
                return

        # 2. Lookup Profile
        print(f"Looking up profile for ID: {user_id}...")
        res = supabase.table("profiles").select("*").eq("id", user_id).execute()
        
        if not res.data:
            print(f"❌ Error: User profile for ID {user_id} not found in 'profiles' table.")
            return

        user_data = res.data[0]
        # Try to get name/email from profile if available, else generic
        name = user_data.get('full_name') or user_data.get('username') or "User"
        
        print(f"Found Profile: {name}")
        print(f"Current Stats: Credits={user_data.get('credits')}, Completed={user_data.get('projects_completed')}")
        
        confirm = input("\nAre you sure you want to reset stats for this user? (y/n): ")
        if confirm.lower() != 'y':
            print("Operation cancelled.")
            return

        updates = {
            "credits": 10,
            "total_minutes_dubbed": 0,
            "projects_completed": 0,
            "projects_deleted": 0
        }
        
        supabase.table("profiles").update(updates).eq("id", user_id).execute()
        print("\n✅ Success! User stats have been reset to default values.")
        print("- Credits: 10")
        print("- Total Minutes: 0")
        print("- Projects Completed: 0")
        print("- Projects Deleted: 0")
        
    except Exception as e:
        print(f"\n❌ An error occurred: {e}")

if __name__ == "__main__":
    asyncio.run(reset_stats())
